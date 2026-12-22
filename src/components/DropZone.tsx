import { useState, type DragEvent } from 'react';
import { useI18n } from '../i18n';

/**
 * Where files go in. The whole area takes a drop or a click; the button is the way in for a
 * keyboard. `compact`: the slim strip above a list that already has files.
 */
export function DropZone({ onFiles, onBrowse, compact = false, onNewNote }: {
  onFiles: (files: File[]) => void;
  /** open the file picker */
  onBrowse: () => void;
  compact?: boolean;
  onNewNote?: () => void;
}) {
  const { t } = useI18n();
  const [over, setOver] = useState(false);

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    onFiles(Array.from(e.dataTransfer.files));
  };

  return (
    <div
      className={`dropzone${compact ? ' dz-compact' : ''}${over ? ' over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={handleDrop}
      onClick={onBrowse}
    >
      <svg className="dz-glyph" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3.5v11.5M7 10.5l5 5 5-5M4.5 20h15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p className="dz-title">{t(compact ? 'dropMore' : 'dropTitle')}</p>
      <div className="dz-do" onClick={(e) => e.stopPropagation()}>
        <button type="button" className={`btn ${compact ? 'btn-onsign' : 'btn-accent btn-lg'}`} onClick={onBrowse}>{t('chooseFiles')}</button>
        {onNewNote && <button type="button" className={`btn btn-onsign${compact ? '' : ' btn-lg'}`} onClick={onNewNote}>{t('dzNewNote')}</button>}
      </div>
      <p className="dz-kbd"><kbd>Ctrl</kbd> + <kbd>V</kbd> {t('dzPasteHint')}</p>
    </div>
  );
}
