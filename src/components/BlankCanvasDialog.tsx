import { useState } from 'react';
import { useI18n } from '../i18n';
import { Overlay } from './Overlay';

const MIN_SIDE = 8;
const MAX_SIDE = 4096;

/** Common canvas sizes offered when starting a blank image project. */
const CANVAS_PRESETS = [
  { label: 'HD', w: 1280, h: 720 },
  { label: 'FHD', w: 1920, h: 1080 },
  { label: '2K', w: 2560, h: 1440 },
  { label: 'Square', w: 1080, h: 1080 },
  { label: 'Story', w: 1080, h: 1920 },
  { label: 'A4 150dpi', w: 1240, h: 1754 },
  { label: 'Icon', w: 512, h: 512 },
  { label: 'Banner', w: 1500, h: 500 },
];

/** Asks for the size of a blank canvas: a preset or typed numbers. */
export function BlankCanvasDialog({ onPick, onClose }: { onPick: (w: number, h: number) => void; onClose: () => void }) {
  const { t } = useI18n();
  const [w, setW] = useState(CANVAS_PRESETS[0].w);
  const [h, setH] = useState(CANVAS_PRESETS[0].h);
  const fit = (n: number) => Math.min(MAX_SIDE, Math.max(MIN_SIDE, Math.round(n)));
  const side = (label: string, value: number, set: (n: number) => void) => (
    <label className="size-field">
      <span>{label}</span>
      <input type="number" min={MIN_SIDE} max={MAX_SIDE} value={value} onChange={(e) => set(Number(e.target.value))} />
    </label>
  );
  return (
    <Overlay onClick={onClose}>
      <div className="editor mini-modal canvas-modal" role="dialog" aria-modal="true" aria-label={t('blankCanvas')} onClick={(e) => e.stopPropagation()}>
        <p className="mx-label">{t('blankCanvas')}</p>
        <div className="preset-grid">
          {CANVAS_PRESETS.map((p) => (
            <button key={p.label} className={`preset${w === p.w && h === p.h ? ' active' : ''}`} onClick={() => { setW(p.w); setH(p.h); }}>
              <span className="preset-name">{p.label}</span>
              <span className="preset-dim">{p.w}×{p.h}</span>
            </button>
          ))}
        </div>
        <div className="size-row">
          {side('W', w, setW)}
          <button className="tool-btn" title={t('swapSides')} onClick={() => { setW(h); setH(w); }}>⇄</button>
          {side('H', h, setH)}
          <span className="asset-size">px · max {MAX_SIDE}</span>
        </div>
        <div className="ed-foot-main">
          <button className="btn btn-ghost" onClick={onClose}>{t('cancel')}</button>
          <button className="btn btn-accent" onClick={() => onPick(fit(w), fit(h))}>{t('applyLabel')}</button>
        </div>
      </div>
    </Overlay>
  );
}
