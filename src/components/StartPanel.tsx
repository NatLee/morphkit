import { useRef, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { acceptFor } from '../lib/projectFiles';
import type { ProjectType } from '../lib/studioTypes';
import { TypeGlyph } from './TypeGlyph';

interface Props {
  type: ProjectType;
  onFiles: (files: File[]) => void;
  /** "start from nothing" buttons (a blank canvas, a new note) */
  children?: ReactNode;
  /** another sentence than the type's own */
  text?: string;
}

/**
 * What an empty project shows: one sentence on what happens to the files, and a button to pick them.
 * Dropping works everywhere in the workspace, so this is not a drop target of its own.
 */
export function StartPanel({ type, onFiles, children, text }: Props) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className={`start-panel ut-${type}`}>
      <span className="start-glyph"><TypeGlyph type={type} size={34} /></span>
      <p>{text ?? t(`start_${type}`)}</p>
      <div className="start-actions">
        <button type="button" className="btn btn-accent" onClick={() => input.current?.click()}>{t('startPick')}</button>
        {children}
      </div>
      <p className="start-hint">{t('startDrop')}</p>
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
