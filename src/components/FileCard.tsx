import { useState, type CSSProperties } from 'react';
import { useI18n } from '../i18n';
import { MoreMenu, type MoreMenuItem } from './MoreMenu';
import {
  formatBytes, formatLabel, lineColor, lineOf, lineOfFile, outputsFor, sourceLabel,
  LARGE_FILE_BYTES, HUGE_FILE_BYTES,
} from '../lib/formats';
import { fmtDuration } from '../lib/metadata';
import { MIN_QUALITY } from '../lib/imageConvert';
import type { Item, Status } from '../types';
import { projectTypeFor } from '../lib/projectFiles';
import { KIND_ICONS } from '../lib/kindIcons';
import { RouteLine, type RouteState } from './RouteLine';
import { SettingControl } from './SettingControl';
import { Meter, SizeCompare } from './SizeViz';
import { sizeChange } from '../lib/sizeStats';
import { activeOverrides, effectiveSettings, fieldsFor, showValue, type SettingValue } from '../lib/settingFields';
import type { Settings } from '../lib/settings';
import { suggestionsFor, taskActive } from '../lib/tasks';

interface Props {
  item: Item;
  /** the defaults (settings drawer); the card shows what this file overrides */
  settings: Settings;
  onOption: (id: string, key: keyof Settings, value: SettingValue) => void;
  onResetOptions: (id: string) => void;
  /** one of the suggested tasks was picked (lib/tasks) */
  onTask: (id: string, taskId: string) => void;
  onTarget: (id: string, target: string) => void;
  onQuality: (id: string, q: number) => void;
  onConvert: (id: string) => void;
  onRemove: (id: string) => void;
  onEdit: (id: string) => void;
  /** send this file to Studio as a new typed project */
  onToProject: (item: Item) => void;
  /** encrypted PDF: ask for its password */
  onUnlock: (id: string) => void;
  /** image with a QR code: open the QR tool on its payload */
  onQr: (text: string) => void;
  /** the only file in the list: its options start open, and its button is the main one on the page */
  alone?: boolean;
}

const ROUTE_STATE: Record<Status, RouteState> = { ready: 'ready', queued: 'waiting', converting: 'running', done: 'done', error: 'failed' };

export function FileCard({ item, settings, onOption, onResetOptions, onTask, onTarget, onQuality, onConvert, onRemove, onEdit, onToProject, onUnlock, onQr, alone = false }: Props) {
  const { t } = useI18n();
  const [showDetails, setShowDetails] = useState(false);
  const [optsOpen, setOptsOpen] = useState(alone);

  // this file's options: the settings that change its conversion, and the ones it overrides
  const fields = fieldsFor(item.kind, item.target);
  const eff = effectiveSettings(settings, item.opts);
  const overrides = activeOverrides(settings, item.opts, item.kind, item.target);
  // the jobs most often done with this kind of file
  const suggestions = suggestionsFor(item.kind, item.file);
  // the size target this conversion ran under, if any (drawn as a tick on the result bar)
  const sizeTarget = (fields.some((f) => f.key === 'imageTargetSize') && eff.imageTargetSize) || (fields.some((f) => f.key === 'videoTargetSize') && eff.videoTargetSize) || 0;
  const [copied, setCopied] = useState(false);

  const copyResult = async () => {
    if (!item.outUrl) return;
    try {
      const blob = await fetch(item.outUrl).then((r) => r.blob());
      let png = blob;
      if (blob.type !== 'image/png') {
        const bmp = await createImageBitmap(blob);
        const c = document.createElement('canvas');
        c.width = bmp.width;
        c.height = bmp.height;
        c.getContext('2d')!.drawImage(bmp, 0, 0);
        bmp.close();
        const converted = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
        if (!converted) return;
        png = converted;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard unavailable for this type */ }
  };
  const busy = item.status === 'converting' || item.status === 'queued';
  const showQuality =
    (item.kind === 'image' || item.kind === 'pdf') && (item.target === 'jpeg' || item.target === 'webp');
  const huge = item.file.size > HUGE_FILE_BYTES;
  const large = !huge && item.file.size > LARGE_FILE_BYTES && item.kind !== 'image';
  const locked = item.kind === 'pdf' && !!item.meta?.encrypted && !item.pdfPassword;
  const kindKey = item.kind === 'image' ? 'kindImage' : item.kind === 'audio' ? 'kindAudio' : item.kind === 'pdf' ? 'kindPdf' : item.kind === 'doc' ? 'kindDoc' : 'kindVideo';

  const editSummary: string[] = [];
  if (item.edit) {
    const e = item.edit;
    if (e.trimStart != null || e.trimEnd != null) {
      editSummary.push(`${fmtDuration(e.trimStart ?? 0)}–${e.trimEnd != null ? fmtDuration(e.trimEnd) : '…'}`);
    }
    if (e.speed) editSummary.push(`${e.speed}×`);
    if (e.volume != null) editSummary.push(`${Math.round(e.volume * 100)}%`);
    if (e.rotate) editSummary.push(`${e.rotate}°`);
    if (e.mute) editSummary.push(t('mutedChip'));
    if (e.audioTrack) editSummary.push(t('audioReplaced'));
  }

  const m = item.meta;
  const hasDetails = !!m;
  // one line under the name: how big, how long, how many
  const facts = [formatBytes(item.file.size)];
  if (item.kind === 'pdf' && m?.pages != null) facts.push(t('pdfPagesN', { n: String(m.pages) }));
  if (item.kind === 'doc' && m?.pages != null) facts.push(t('docSlidesN', { n: String(m.pages) }));
  if (item.kind === 'doc' && m?.words != null) facts.push(t('docWordsN', { n: m.words.toLocaleString() }));
  if (item.kind !== 'pdf' && m?.width != null && m?.height != null) facts.push(`${m.width}×${m.height}`);
  if (m?.duration != null) facts.push(fmtDuration(m.duration));
  const projectType = projectTypeFor({ name: item.file.name, kind: item.kind, mime: item.file.type });
  const detailRows: [string, string][] = [];
  if (m) {
    // common file info
    if (m.mime) detailRows.push([t('fileType'), m.mime]);
    if (m.modified) detailRows.push([t('modified'), m.modified]);
    // per-kind info: images get pixel stats, audio/video get stream stats
    if (item.kind === 'image') {
      if (m.mp) detailRows.push([t('megapixels'), m.mp]);
      if (m.aspect) detailRows.push([t('aspect'), m.aspect]);
    } else if (item.kind === 'doc') {
      if (m.pages != null) detailRows.push([t('docSlides'), String(m.pages)]);
      if (m.words != null) detailRows.push([t('docWords'), m.words.toLocaleString()]);
      if (m.chars != null) detailRows.push([t('docChars'), m.chars.toLocaleString()]);
      if (m.lines != null) detailRows.push([t('docLines'), m.lines.toLocaleString()]);
      if (m.sheets?.length) detailRows.push([t('docSheets'), m.sheets.join(', ')]);
      if (m.title) detailRows.push([t('tagTitle'), m.title]);
    } else if (item.kind === 'pdf') {
      if (m.pages != null) detailRows.push([t('pdfPages'), String(m.pages)]);
      if (m.width != null && m.height != null) detailRows.push([t('pdfPageSize'), `${m.width} × ${m.height} pt`]);
      if (m.aspect) detailRows.push([t('aspect'), m.aspect]);
      if (m.title) detailRows.push([t('tagTitle'), m.title]);
      if (m.author) detailRows.push([t('pdfAuthor'), m.author]);
    } else {
      if (m.duration != null) detailRows.push([t('duration'), fmtDuration(m.duration)]);
      if (m.aspect) detailRows.push([t('aspect'), m.aspect]);
      if (m.bitrate) detailRows.push([t('bitrate'), `~${m.bitrate}`]);
      if (m.title) detailRows.push([t('tagTitle'), m.title]);
      if (m.artist) detailRows.push([t('tagArtist'), m.artist]);
      if (m.album) detailRows.push([t('tagAlbum'), m.album]);
      if (m.hasCover) detailRows.push([t('tagCover'), '✓']);
    }
    // photo EXIF
    if (m.camera) detailRows.push([t('camera'), m.camera]);
    if (m.lens) detailRows.push([t('lens'), m.lens]);
    if (m.iso) detailRows.push([t('iso'), String(m.iso)]);
    if (m.exposure) detailRows.push([t('exposure'), m.exposure]);
    if (m.aperture) detailRows.push([t('aperture'), m.aperture]);
    if (m.focal) detailRows.push([t('focalLength'), m.focal]);
    if (m.taken) detailRows.push([t('taken'), m.taken]);
  }

  // what the row can still say about the result: nothing yet, how far, how big, or that it failed
  // a document's size says nothing about the result: 200 bytes of notes always become a "10000% larger" PDF
  const verdict = item.status === 'done' && item.outSize != null && !item.edited && item.kind !== 'doc' ? sizeChange(item.file.size, item.outSize) : null;
  const status =
    item.status === 'converting' ? `${t('converting')} ${Math.round(item.progress * 100)}%`
    : item.status === 'queued' ? t('queued')
    : item.status === 'error' ? t('failed')
    : item.status === 'done' ? (item.outSize != null ? formatBytes(item.outSize) : t('edited'))
    : t('notConverted');
  const outs = outputsFor(item.kind, item.file);
  const canAdjust = fields.length > 0 || showQuality || suggestions.length > 0;
  const routeName = `${sourceLabel(item.file.name) || t(kindKey)} → ${formatLabel(item.target)}`;

  // less-used actions: one menu, so a row stays a row
  const more: MoreMenuItem[] = [];
  if (projectType) more.push({ key: 'project', label: t('openAsProject'), hint: t('tipOpenAsProject'), disabled: busy, onSelect: () => onToProject(item) });
  if (item.status === 'done' && item.outUrl && item.kind === 'image') more.push({ key: 'copy', label: t('copyResult'), hint: t('copyResultTip'), onSelect: () => void copyResult() });
  if (hasDetails) more.push({ key: 'details', label: t(showDetails ? 'detailsHide' : 'details'), hint: t('detailsTip'), onSelect: () => setShowDetails((v) => !v) });
  more.push({ key: 'remove', label: t('remove'), hint: t('removeTip'), disabled: busy, onSelect: () => onRemove(item.id) });

  return (
    <article className={`file-card kind-${item.kind} status-${item.status}`} style={{ '--c': lineColor(lineOfFile(item.file.name, item.kind)) } as CSSProperties}>
      <div className="fc-main">
        <div className="fc-what">
          {m?.preview ? (
            <div className="fc-thumb" aria-hidden="true">
              <img src={m.preview} alt="" loading="lazy" draggable={false} />
            </div>
          ) : (
            <div className="fc-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d={KIND_ICONS[item.kind]} fill="currentColor" fillRule="evenodd" /></svg>
            </div>
          )}
          <div className="fc-meta">
            <p className="fc-name" title={item.file.name}>{item.file.name}</p>
            <p className="fc-info">
              {facts.join(' · ')}
              {item.kind === 'pdf' && m?.encrypted && (
                <span className={`fc-tag${locked ? ' warn' : ''}`}>{t(locked ? 'pdfEncrypted' : 'pdfUnlockedChip')}</span>
              )}
              {(editSummary.length > 0 || item.edited) && (
                <span className="fc-tag">{editSummary.length ? editSummary.join(' · ') : t('edited')}</span>
              )}
              {m?.qr && (
                <button type="button" className="fc-tag fc-qr" title={m.qr} onClick={() => onQr(m.qr as string)}>
                  QR · {m.qr.length > 28 ? m.qr.slice(0, 28) + '…' : m.qr}
                </button>
              )}
            </p>
          </div>
        </div>

        <div className="fc-route">
          <b className="fc-from">{sourceLabel(item.file.name) || t(kindKey)}</b>
          <RouteLine from={lineOfFile(item.file.name, item.kind)} to={lineOf(item.target)} state={ROUTE_STATE[item.status]} progress={item.progress} label={`${routeName}: ${status}`} />
          <select className="fc-target" aria-label={t('targetLabel')} value={item.target} disabled={busy} onChange={(e) => onTarget(item.id, e.target.value)}>
            {outs.map((o) => <option key={o} value={o}>{formatLabel(o)}</option>)}
          </select>
        </div>

        <p className={`fc-status${verdict ? ` sc-${verdict.dir}` : ''}`}>
          <b>{copied ? t('copied') : status}</b>
          {verdict && <span>{verdict.dir === 'same' ? t('sizeSame') : verdict.dir === 'smaller' ? t('sizeSmaller', { pct: String(verdict.savedPct) }) : t('sizeLarger', { pct: String(-verdict.savedPct) })}</span>}
          {verdict && item.outSize != null && <Meter value={item.outSize} max={Math.max(item.file.size, item.outSize)} label={`${formatBytes(item.file.size)} → ${formatBytes(item.outSize)}`} />}
        </p>

        <div className="fc-controls">
          {item.status === 'done' && item.outUrl ? (
            <a className="btn btn-accent" href={item.outUrl} download={item.outName}>{t('download')}</a>
          ) : locked ? (
            <button type="button" className="btn btn-strong" disabled={busy} onClick={() => onUnlock(item.id)}>{t('pdfUnlock')}</button>
          ) : (
            <button type="button" className={`btn ${alone ? 'btn-accent' : 'btn-strong'}`} disabled={busy} onClick={() => onConvert(item.id)}>
              {t(item.status === 'error' ? 'retry' : 'convert')}
            </button>
          )}
          <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => (locked ? onUnlock(item.id) : onEdit(item.id))}>{t('edit')}</button>
          {canAdjust && (
            <button type="button" className={`btn btn-quiet fc-adjust${optsOpen ? ' on' : ''}`} aria-expanded={optsOpen} disabled={busy} onClick={() => setOptsOpen((v) => !v)}>{t('optionsAdjust')}</button>
          )}
          <MoreMenu label={t('more')} items={more} />
        </div>
      </div>

      {/* what this file does differently from the defaults: always in sight, one click to undo */}
      {overrides.length > 0 && (
        <div className="fc-overrides">
          {overrides.map((f) => (
            <span className="fc-opt-chip" key={f.key}>
              {t(f.labelKey)}：{showValue(f, eff[f.key], t)}
              <button type="button" disabled={busy} aria-label={t('optionReset', { name: t(f.labelKey) })} title={t('optionReset', { name: t(f.labelKey) })} onClick={() => onOption(item.id, f.key, settings[f.key])}>×</button>
            </span>
          ))}
          {overrides.length > 1 && <button type="button" className="link-btn" disabled={busy} onClick={() => onResetOptions(item.id)}>{t('optionsResetAll')}</button>}
        </div>
      )}

      {canAdjust && optsOpen && (
        <div className="fc-opts">
          {suggestions.length > 0 && (
            <div className="fc-tasks" role="group" aria-label={t('tasksOften')}>
              <b>{t('tasksOften')}</b>
              {suggestions.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  className={`btn btn-sm btn-ghost fc-task${taskActive(task, item, settings) ? ' on' : ''}`}
                  aria-pressed={task.run === 'convert' ? taskActive(task, item, settings) : undefined}
                  disabled={busy}
                  title={t(`task_${task.id}_d`)}
                  onClick={() => onTask(item.id, task.id)}
                >
                  {t(`task_${task.id}`)}
                </button>
              ))}
            </div>
          )}
          {showQuality && (
            <label className="fc-quality">
              <b>{t('quality')}</b>
              <input type="range" min={MIN_QUALITY} max={1} step={0.01} value={item.quality} disabled={busy} onChange={(e) => onQuality(item.id, Number(e.target.value))} />
              <span>{Math.round(item.quality * 100)}%</span>
            </label>
          )}
          {fields.length > 0 && (
            <div className="sp-grid">
              {fields.filter((f) => f.visible?.(eff) ?? true).map((f) => (
                <SettingControl key={f.key} field={f} settings={eff} onChange={(key, value) => onOption(item.id, key, value)} />
              ))}
            </div>
          )}
          {item.outSize != null && verdict && <SizeCompare before={item.file.size} after={item.outSize} target={sizeTarget} />}
        </div>
      )}

      {showDetails && hasDetails && (
        <dl className="fc-details">
          {detailRows.map(([k, v]) => (
            <div className="fc-detail-row" key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
          {m?.gps && (
            <div className="fc-detail-row">
              <dt>{t('location')}</dt>
              <dd>
                {m.gps.lat.toFixed(5)}, {m.gps.lon.toFixed(5)}{' '}
                <a href={`https://www.google.com/maps?q=${m.gps.lat},${m.gps.lon}`} target="_blank" rel="noreferrer">{t('openMap')} ↗</a>
              </dd>
            </div>
          )}
        </dl>
      )}

      {item.status === 'error' && <p className="fc-error">{t(item.error ?? 'failed')}</p>}
      {huge && <p className="fc-warn danger">{t('warnHuge')}</p>}
      {large && <p className="fc-warn">{t('warnLarge', { size: formatBytes(item.file.size) })}</p>}
    </article>
  );
}
