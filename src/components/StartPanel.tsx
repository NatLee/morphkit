import { useRef, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { detectKind, formatLabel } from '../lib/formats';
import {
  acceptFor, BLANK_EXT, formatsOf, notTakenBy, projectFormats, projectTypeFor, STARTS, takenBy, type FileClass,
} from '../lib/projectFiles';
import { TYPE_META } from '../lib/projectList';
import type { ProjectType } from '../lib/studioTypes';
import { TypeGlyph } from './TypeGlyph';

type T = ReturnType<typeof useI18n>['t'];

/** Formats named per kind of file; the rest are behind the "…". */
const SHOWN_FORMATS = 4;

const names = (classes: readonly FileClass[], t: T) => classes.map((c) => t(`cls_${c}`)).join(t('listSep'));

/** "PDFs, pictures, …": everything a project takes, in one line. */
export const takesNames = (type: ProjectType, t: T): string => names(takenBy(type).flatMap((r) => r.classes), t);

const upper = (formats: readonly string[]) => formats.map(formatLabel);

function examples(classes: readonly FileClass[], t: T): string {
  const all = [...new Set(upper(classes.flatMap(formatsOf)))];
  if (all.length < 2) return ''; // PDF: the name says it
  return all.slice(0, SHOWN_FORMATS).join(t('listSep')) + (all.length > SHOWN_FORMATS ? '…' : '');
}

interface Props {
  type: ProjectType;
  onFiles: (files: File[]) => void;
  /** "start from nothing" buttons (a blank canvas, a new note) */
  children?: ReactNode;
  /** only the sentence and the button: the rest of the editor is on screen already */
  brief?: boolean;
}

/**
 * What an empty project shows: what it makes, which files go in and what each becomes, what does not
 * fit, and what can be downloaded at the end — all read from the table in lib/projectFiles. Dropping
 * works everywhere in the workspace, so this is not a drop target of its own.
 */
export function StartPanel({ type, onFiles, children, brief }: Props) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const blank = BLANK_EXT[type];
  const formats = projectFormats(type, blank ? { name: `x.${blank}` } : undefined);
  return (
    <div className={`start-panel ut-${type}`}>
      <div className="start-in">
        <h3>{t(`start_${type}`)}</h3>
        {!brief && <ul className="start-takes" aria-label={t('startTakes')}>
          {takenBy(type).map(({ becomes, classes }) => (
            <li key={becomes} className={`ut-${STARTS[classes[0]]}`}>
              <span className="start-glyph"><TypeGlyph type={STARTS[classes[0]]} size={20} /></span>
              <span className="start-what"><b>{names(classes, t)}</b><small>{examples(classes, t)}</small></span>
              <span className="start-arrow" aria-hidden="true" />
              <span className="start-becomes">{t(`becomes_${becomes}`)}</span>
            </li>
          ))}
        </ul>}
        <div className="start-actions">
          <button type="button" className="btn btn-accent" onClick={() => input.current?.click()}>{t('startPick')}</button>
          {children}
          <span className="start-hint">{t('startDrop')}</span>
        </div>
        {!brief && <dl className="start-facts">
          <div><dt>{t('startNot')}</dt><dd>{t('startNotHint', { names: names(notTakenBy(type), t) })}</dd></div>
          <div><dt>{t('startGet')}</dt><dd>{upper(formats).join(t('listSep'))}</dd></div>
        </dl>}
      </div>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={acceptFor(type)}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (files.length) onFiles(files);
        }}
      />
    </div>
  );
}

/** Files this project has no use for: say so, say what fits, and offer the project they belong in. */
export function MisfitNotice({ type, files, onStart, onClose }: { type: ProjectType; files: File[]; onStart: (files: File[]) => void; onClose: () => void }) {
  const { t } = useI18n();
  const own = [...new Set(files.map((f) => projectTypeFor({ name: f.name, kind: detectKind(f) ?? '', mime: f.type })))];
  const label = t(TYPE_META[type].labelKey);
  return (
    <section className="st-misfit" role="alert">
      {own[0] && <span className={`start-glyph ut-${own[0]}`}><TypeGlyph type={own[0]} size={20} /></span>}
      <div className="st-misfit-text">
        <b>{t('misfitTitle', { names: files.map((f) => f.name).join(t('listSep')), type: label })}</b>
        <span>{t('misfitHint', { type: label, names: takesNames(type, t) })}</span>
      </div>
      <button type="button" className="btn btn-accent btn-sm" onClick={() => onStart(files)}>
        {own.length === 1 && own[0] ? t('misfitStart', { type: t(TYPE_META[own[0]].labelKey) }) : t('misfitStartMany')}
      </button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>{t('misfitClose')}</button>
    </section>
  );
}
