import { useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { detectKind } from '../lib/formats';
import { storeProject } from '../lib/idb';
import { projectFromFiles, type StartFile } from '../lib/projectDoc';
import { projectTypeFor, projectTypesFor, type FileLike } from '../lib/projectFiles';
import { TYPE_META } from '../lib/projectList';
import { isBackupName, unpackProject } from '../lib/projectZip';
import type { ProjectRec, ProjectType } from '../lib/studioTypes';
import { Overlay } from './Overlay';
import { TypeGlyph } from './TypeGlyph';

/** Names shown in the dialog before "and N more". */
const SHOWN_NAMES = 6;

const like = ({ file }: StartFile): FileLike => ({ name: file.name, kind: detectKind(file) ?? '', mime: file.type });

/**
 * "Open these files as a project", the same from the home page and the Projects page. One file opens
 * the project its kind makes. Several files ask first: together in one project (which kinds can take
 * them all comes from `projectTypesFor`), or a project each. Backup ZIPs are restored.
 * `onOpen` gets what was made, `say` anything the user should know.
 */
export function useStartFromFiles({ onOpen, say }: { onOpen: (made: ProjectRec[]) => void; say: (msg: string) => void }): {
  start: (files: readonly StartFile[]) => Promise<void>;
  dialog: ReactNode;
} {
  const { t } = useI18n();
  const [ask, setAsk] = useState<{ files: StartFile[]; types: ProjectType[] } | null>(null);

  const make = async (files: readonly StartFile[], type: ProjectType | 'each') => {
    setAsk(null);
    const made: ProjectRec[] = [];
    try {
      if (type !== 'each') made.push(await storeProject(projectFromFiles(files, type, t('projectUntitled'))));
      else for (const f of files) made.push(await storeProject(projectFromFiles([f], projectTypeFor(like(f))!, t('projectUntitled'))));
    } catch (e) {
      console.error('Could not store the project', e);
      say(t('saveFailedHint'));
    }
    if (made.length) onOpen(made);
  };

  const restore = async (files: readonly File[]) => {
    const made: ProjectRec[] = [];
    for (const file of files) {
      const backup = await unpackProject(file).catch(() => null);
      if (!backup) { say(t('backupUnreadable', { name: file.name })); continue; }
      try { made.push(await storeProject(backup)); } catch (e) {
        console.error('Could not store the backup', e);
        say(t('saveFailedHint'));
      }
    }
    if (made.length) onOpen(made);
  };

  const start = async (all: readonly StartFile[]) => {
    const backups = all.filter((f) => isBackupName(f.file.name)).map((f) => f.file);
    const rest = all.filter((f) => !isBackupName(f.file.name));
    const files = rest.filter((f) => projectTypeFor(like(f)));
    const unknown = rest.filter((f) => !files.includes(f));
    if (unknown.length) say(t('unsupported', { names: unknown.map((f) => f.file.name).join(', ') }));
    if (backups.length) await restore(backups);
    if (!files.length) return;
    if (files.length === 1) { await make(files, 'each'); return; }
    const types = projectTypesFor(files.map(like));
    if (types.length) { setAsk({ files, types }); return; }
    say(t('startApart'));
    await make(files, 'each');
  };

  const dialog = ask && (
    <Overlay onClick={() => setAsk(null)}>
      <div className="editor mini-modal start-ask" role="dialog" aria-modal="true" aria-labelledby="start-ask-title" onClick={(e) => e.stopPropagation()}>
        <h3 id="start-ask-title">{t('startAskTitle', { n: String(ask.files.length) })}</h3>
        <ol className="start-names">
          {ask.files.slice(0, SHOWN_NAMES).map((f, i) => <li key={i}>{f.file.name}</li>)}
          {ask.files.length > SHOWN_NAMES && <li className="more">{t('startMoreFiles', { n: String(ask.files.length - SHOWN_NAMES) })}</li>}
        </ol>
        <div className="start-options">
          {ask.types.map((type, i) => (
            <button key={type} type="button" autoFocus={i === 0} className={`start-option ut-${type}`} onClick={() => void make(ask.files, type)}>
              <span className="k-tile" aria-hidden="true"><TypeGlyph type={type} size={22} /></span>
              <span><b>{t(TYPE_META[type].useKey)}</b><small>{t(`together_${type}`)}</small></span>
            </button>
          ))}
          <button type="button" className="start-option" onClick={() => void make(ask.files, 'each')}>
            <span className="k-tile" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg></span>
            <span><b>{t('startEach')}</b><small>{t('startEachHint', { n: String(ask.files.length) })}</small></span>
          </button>
        </div>
        <div className="ed-foot-main"><button className="btn btn-ghost" onClick={() => setAsk(null)}>{t('cancel')}</button></div>
      </div>
    </Overlay>
  );
  return { start, dialog };
}
