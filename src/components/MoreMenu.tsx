import { useEffect, useRef, useState, type ReactNode } from 'react';

export interface MoreMenuItem {
  key: string;
  label: string;
  /** one line under the label: what it does */
  hint?: string;
  disabled?: boolean;
  /** the one in effect, in a menu that picks one of several */
  current?: boolean;
  onSelect: () => void;
}

/**
 * The "⋯" button and its menu, for actions used less often than the ones on the row itself
 * (file cards, project cards, project files), and any other small menu: `trigger` replaces the "⋯"
 * (the download button's format list). Closes on a pick, a click elsewhere and Escape.
 */
export function MoreMenu({ label, items, trigger, triggerClass = 'btn btn-ghost fc-remove', disabled }: {
  label: string; items: readonly MoreMenuItem[]; trigger?: ReactNode; triggerClass?: string; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    ref.current?.querySelector('.fc-menu')?.scrollIntoView?.({ block: 'nearest' }); // the last row of a scrolling list
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="fc-more" ref={ref}>
      <button
        type="button"
        className={`${triggerClass}${open ? ' active' : ''}`}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setOpen((v) => !v)}
      >
        {trigger ?? <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="5" cy="12" r="1.7" fill="currentColor" /><circle cx="12" cy="12" r="1.7" fill="currentColor" /><circle cx="19" cy="12" r="1.7" fill="currentColor" /></svg>}
      </button>
      {open && (
        <div className="fc-menu" role="menu">
          {items.map((it) => (
            <button key={it.key} type="button" role={it.current == null ? 'menuitem' : 'menuitemradio'} aria-checked={it.current} disabled={it.disabled} onClick={() => { setOpen(false); it.onSelect(); }}>
              <b>{it.label}</b>
              {it.hint && <span>{it.hint}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
