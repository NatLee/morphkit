import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../i18n';
import { downloadBlob, safeFileName } from '../lib/download';
import { formatBytes } from '../lib/formats';
import { deleteProject, listAssets, listProjects, putProject } from '../lib/idb';
import type { OcrConsent } from '../lib/ocr';
import { upgradeProject, type StartFile } from '../lib/projectDoc';
import { BACKUP_EXT, packProject } from '../lib/projectZip';
import { Saver, type SaveState } from '../lib/saver';
import { emptyProject, isTrashed, TRASH_DAYS, trashExpired, type ProjectRec, type ProjectType } from '../lib/studioTypes';
import { ConfirmDialog } from './ConfirmDialog';
import { ProjectList } from './ProjectList';
import { ProjectWorkspace } from './ProjectWorkspace';
import { useStartFromFiles } from './StartFromFiles';

/** How long the "moved to the trash — restore" toast stays. */
const TRASH_TOAST_MS = 8000;
/** How long any other message stays. */
const NOTE_MS = 6000;
/** A burst of changes becomes one write, this long after the last. */
const SAVE_DELAY_MS = 500;

interface StudioProps {
  /** skip the list and open this project directly (one-shot, read at mount) */
  enterProjectId?: string | null;
  /** told whenever the number of projects changes (the app's nav shows it) */
  onProjectCount?: (n: number) => void;
  askOcr: OcrConsent;
}

type Pending = { trash: ProjectRec; files: number; bytes: number } | { purge: readonly ProjectRec[]; all: boolean };

/**
 * The "Projects" place of the app (the code keeps its original name, Studio). It owns the project
 * records and everything that stores or deletes them; `ProjectList` shows them, `ProjectWorkspace`
 * edits the one that is open.
 */
export function Studio({ enterProjectId = null, onProjectCount, askOcr }: StudioProps) {
  const { t } = useI18n();
  const [projects, setProjects] = useState<ProjectRec[]>([]);
  /** deleted projects, kept for TRASH_DAYS (newest first) */
  const [trash, setTrash] = useState<ProjectRec[]>([]);
  const [curId, setCurId] = useState<string | null>(null);
  const cur = projects.find((p) => p.id === curId) ?? null;
  /** the open project, ahead of React's next render: bursts of changes build on each other */
  const curRef = useRef<ProjectRec | null>(null);
  /** ids in IndexedDB; a new project nobody put anything into is dropped on the way out */
  const stored = useRef<Set<string>>(new Set());
  useEffect(() => { onProjectCount?.(projects.length); }, [projects.length, onProjectCount]);

  const [note, setNote] = useState('');
  const noteTimer = useRef(0);
  const say = (msg: string) => {
    setNote(msg);
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNote(''), NOTE_MS);
  };

  // ---- saving ----
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const saver = useMemo(() => new Saver(SAVE_DELAY_MS, setSaveState), []);
  useEffect(() => {
    // whatever still waits is written when the page is hidden, closed or left for the home page
    const now = () => void saver.flush();
    const hidden = () => { if (document.visibilityState === 'hidden') now(); };
    const closing = (e: BeforeUnloadEvent) => { if (saver.state !== 'saved') { now(); e.preventDefault(); } };
    window.addEventListener('pagehide', now);
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('beforeunload', closing);
    return () => {
      window.removeEventListener('pagehide', now);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('beforeunload', closing);
      now();
    };
  }, [saver]);

  /**
   * Change the open project. `touch: false` is for bookkeeping that is not an edit (the backup stamp,
   * the chosen download format): it must not move `updatedAt`.
   */
  const patch = (id: string, p: Partial<ProjectRec>, touch = true) => {
    const c = curRef.current;
    if (c?.id !== id) return; // a job of a project that was left or deleted meanwhile
    const next = { ...c, ...p, ...(touch ? { updatedAt: Date.now() } : {}) };
    curRef.current = next;
    stored.current.add(next.id);
    setProjects((prev) => prev.map((x) => (x.id === next.id ? next : x)));
    saver.schedule(`p:${next.id}`, () => putProject(next));
  };

  // ---- opening and leaving ----
  const open = (p: ProjectRec) => {
    curRef.current = p;
    setCurId(p.id);
  };
  const leave = async () => {
    // the list reads the files again: they must be written by then
    if (!(await saver.flush())) say(t('saveFailedHint'));
    const c = curRef.current;
    if (c && !stored.current.has(c.id)) setProjects((prev) => prev.filter((p) => p.id !== c.id));
    curRef.current = null;
    setCurId(null);
  };

  useEffect(() => {
    void (async () => {
      const all = (await listProjects()).map(upgradeProject);
      // the trash empties itself: whatever has waited TRASH_DAYS goes for good, with its files
      const now = Date.now();
      for (const p of all.filter((x) => trashExpired(x, now))) await deleteProject(p.id);
      setTrash(all.filter((p) => isTrashed(p) && !trashExpired(p, now)).sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0)));
      const list = all.filter((p) => !isTrashed(p));
      for (const p of list) stored.current.add(p.id);
      // MERGE, never clobber: a project created while this load ran must survive it
      setProjects((prev) => {
        const known = new Set(prev.map((p) => p.id));
        return [...prev, ...list.filter((p) => !known.has(p.id))].sort((a, b) => b.updatedAt - a.updatedAt);
      });
      const enter = list.find((p) => p.id === enterProjectId);
      if (enter && !curRef.current) open(enter);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- new projects ----
  const create = (type: ProjectType) => {
    const p: ProjectRec = { ...emptyProject(type, t('projectUntitled')), autoNamed: true };
    setProjects((prev) => [p, ...prev]);
    open(p);
  };
  /** Projects just written to IndexedDB (from files, a backup, a file of another project). */
  const adopt = (made: readonly ProjectRec[]) => {
    for (const p of made) stored.current.add(p.id);
    setProjects((prev) => [...made, ...prev]);
  };
  const { start, dialog } = useStartFromFiles({ say, onOpen: (made) => {
    adopt(made);
    if (made.length === 1) open(made[0]);
    else if (curRef.current) say(t('startedMany', { n: String(made.length) })); // the list would show them
  } });
  const spunOff = async (p: ProjectRec) => {
    await saver.flush();
    adopt([p]);
    open(p);
  };

  // ---- deleting ----
  const [pending, setPending] = useState<Pending | null>(null);
  const [justTrashed, setJustTrashed] = useState<ProjectRec | null>(null);
  const toastTimer = useRef(0);
  useEffect(() => () => { window.clearTimeout(noteTimer.current); window.clearTimeout(toastTimer.current); }, []);

  const askTrash = async (p: ProjectRec) => {
    const files = await listAssets(p.id);
    setPending({ trash: p, files: files.length, bytes: files.reduce((s, a) => s + a.blob.size, 0) });
  };
  /** The one way a project is deleted: it moves to the trash with its files, for TRASH_DAYS. */
  const moveToTrash = async (p: ProjectRec) => {
    const isOpen = curRef.current?.id === p.id;
    const latest = isOpen ? curRef.current! : p; // edits not written yet go along
    if (isOpen) {
      saver.cancel(`p:${p.id}`); // it would write the project back as a live one
      curRef.current = null;     // editors closing below must not change a deleted project
      setCurId(null);
    }
    await saver.flush();
    setProjects((prev) => prev.filter((x) => x.id !== p.id));
    if (!stored.current.delete(p.id)) return; // never saved: there is nothing to keep
    const rec: ProjectRec = { ...latest, deletedAt: Date.now() };
    await putProject(rec);
    setTrash((prev) => [rec, ...prev]);
    setJustTrashed(rec);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setJustTrashed(null), TRASH_TOAST_MS);
  };
  const forget = (ids: ReadonlySet<string>) => {
    setTrash((prev) => prev.filter((x) => !ids.has(x.id)));
    setJustTrashed((j) => (j && ids.has(j.id) ? null : j));
  };
  const restore = async (p: ProjectRec) => {
    const { deletedAt: _gone, ...rec } = p;
    await putProject(rec);
    forget(new Set([p.id]));
    adopt([rec]);
  };
  /** Remove trashed projects for good, files included. */
  const purge = async (list: readonly ProjectRec[]) => {
    for (const p of list) await deleteProject(p.id);
    forget(new Set(list.map((p) => p.id)));
  };

  // ---- backup ----
  const backup = async (p: ProjectRec) => {
    await saver.flush();
    const latest = curRef.current?.id === p.id ? curRef.current : p;
    downloadBlob(await packProject(latest, await listAssets(p.id)), `${safeFileName(latest.name, 'project')}${BACKUP_EXT}`);
    // remember it; not an edit, so `updatedAt` stays (backupState compares the two)
    const exportedAt = Date.now();
    if (curRef.current?.id === p.id) { patch(p.id, { exportedAt }, false); return; }
    const rec = { ...latest, exportedAt };
    setProjects((prev) => prev.map((x) => (x.id === p.id ? rec : x)));
    await putProject(rec);
  };

  const confirm = pending && ('trash' in pending ? (
    <ConfirmDialog
      title={t('confirmDeleteProjectTitle')}
      message={t('confirmDeleteProjectMsg', { name: pending.trash.name, files: t('filesCount', { n: String(pending.files) }), size: formatBytes(pending.bytes), days: String(TRASH_DAYS) })}
      confirmLabel={t('confirmTrash')}
      onCancel={() => setPending(null)}
      onConfirm={() => { setPending(null); void moveToTrash(pending.trash); }}
    />
  ) : (
    <ConfirmDialog
      title={t('confirmPurgeTitle')}
      message={pending.all ? t('confirmEmptyTrashMsg', { n: String(pending.purge.length) }) : t('confirmPurgeMsg', { name: pending.purge[0].name })}
      confirmLabel={t('confirmPurge')}
      onCancel={() => setPending(null)}
      onConfirm={() => { setPending(null); void purge(pending.purge); }}
    />
  ));

  return (
    <>
      {cur ? (
        <ProjectWorkspace
          key={cur.id}
          project={cur}
          latest={() => (curRef.current?.id === cur.id ? curRef.current : cur)}
          patch={(p, touch) => patch(cur.id, p, touch)}
          saver={saver}
          saveState={saveState}
          onLeave={() => void leave()}
          onBackup={() => void backup(cur)}
          onDelete={() => void askTrash(cur)}
          onOpen={(p) => void spunOff(p)}
          onStart={(files) => void saver.flush().then(() => start(files.map((file): StartFile => ({ file }))))}
          askOcr={askOcr}
        />
      ) : (
        <ProjectList
          projects={projects}
          trash={trash}
          onOpen={open}
          onCreate={create}
          onFiles={(files) => void start(files.map((file): StartFile => ({ file })))}
          onBackup={(p) => void backup(p)}
          onTrash={(p) => void askTrash(p)}
          onRestore={(p) => void restore(p)}
          onPurge={(list, all) => setPending({ purge: list, all })}
        />
      )}
      {dialog}
      {confirm}
      {note && createPortal(<div className="banner info st-note" role="status">{note}</div>, document.body)}
      {justTrashed && !cur && createPortal(
        <div className="banner info st-note pj-undo" role="status">
          <span>{t('trashedToast', { name: justTrashed.name, days: String(TRASH_DAYS) })}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => void restore(justTrashed)}>{t('trashRestore')}</button>
        </div>,
        document.body,
      )}
    </>
  );
}
