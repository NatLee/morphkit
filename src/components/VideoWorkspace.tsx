import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { Mixer } from './Mixer';
import { DualRange } from './DualRange';
import { InfoTip } from './InfoTip';
import { mixDuration } from '../lib/audioEngine';
import { extractAudio } from '../lib/ffmpegClient';
import { assetFile } from '../lib/projectFiles';
import { useSplitter } from '../lib/useSplitter';
import type { AssetRec, VideoDoc } from '../lib/studioTypes';

/* Video project (openreel-style): preview + trim on top,
   multi-track audio timeline below. The workspace's download button exports it. */

interface Props {
  videoAsset: AssetRec | null;
  /** shown in the preview's place while there is no video */
  empty: ReactNode;
  /** shown in the timeline's place while there is no sound */
  emptyMix: ReactNode;
  doc: VideoDoc;
  onDoc: (fn: (d: VideoDoc) => VideoDoc) => void;
  onRecorded: (blob: Blob, atSec: number) => void;
  /** trimmed video audio extracted as WAV — Studio turns it into an asset + track */
  onAudioExtracted: (wav: Blob, srcName: string) => Promise<void>;
  bufVer: number;
  names: Record<string, string>;
  activeTrackId: string | null;
  onActiveTrack: (id: string) => void;
}

function fmtT(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}.${Math.floor((sec % 1) * 10)}`;
}

export function VideoWorkspace({
  videoAsset, empty, emptyMix, doc, onDoc, onRecorded, onAudioExtracted, bufVer, names, activeTrackId, onActiveTrack,
}: Props) {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  // phone pane switch (video ↔ audio tracks) — desktop shows both, tabs hidden via CSS
  const [pane, setPane] = useState<'video' | 'audio'>('video');
  // draggable layout: side-panel width + preview height (desktop only, CSS hides gutters ≤760)
  const sideSplit = useSplitter('morphkit-vwsw', 250, 200, 460, { invert: true });
  const prevSplit = useSplitter('morphkit-vwph', Math.round(window.innerHeight * 0.34), 140, 600, { axis: 'y' });

  const url = useMemo(
    () => (videoAsset ? URL.createObjectURL(videoAsset.blob) : ''),
    [videoAsset?.id, videoAsset?.blob]  // eslint-disable-line react-hooks/exhaustive-deps
  );
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const onLoaded = () => {
    const el = videoRef.current;
    if (!el || !Number.isFinite(el.duration)) return;
    setDuration(el.duration);
    if (doc.trimEnd === 0) onDoc((d) => ({ ...d, trimEnd: el.duration }));
  };

  const onTrim = (s: number, e: number) => {
    const el = videoRef.current;
    if (el) {
      if (Math.abs(s - doc.trimStart) > 0.001) el.currentTime = s;
      else if (Math.abs(e - doc.trimEnd) > 0.001) el.currentTime = e;
    }
    onDoc((d) => ({ ...d, trimStart: Math.max(0, s), trimEnd: Math.min(duration || e, e) }));
  };

  /** Separate the video's own audio into an editable mixer track. */
  const extract = async () => {
    if (!videoAsset || busy) return;
    setBusy(true);
    setNote('');
    try {
      const wav = await extractAudio(
        assetFile(videoAsset),
        doc.trimStart,
        doc.trimEnd || duration
      );
      await onAudioExtracted(wav, videoAsset.name);
    } catch {
      setNote(t('extractNoAudio'));
      window.setTimeout(() => setNote(''), 4000);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`vw vw-pane-${pane}`}>
      {/* phones (CSS-gated): the cramped stacked layout splits into two panes —
          video (preview + trim) and the audio-track timeline */}
      <div className="ed-seg vw-tabs">
        <button className={pane === 'video' ? 'active' : ''} onClick={() => setPane('video')}>{t('vwTabVideo')}</button>
        <button
          className={pane === 'audio' ? 'active' : ''}
          onClick={() => { videoRef.current?.pause(); setPane('audio'); }}
        >
          {t('vwTabAudio')}
        </button>
      </div>
      <div
        className="vw-top"
        style={{ '--vw-side-w': `${sideSplit.size}px`, '--vw-ph': `${prevSplit.size}px` } as CSSProperties}
      >
        <div className="vw-preview">
          {videoAsset ? (
            <video ref={videoRef} src={url} controls playsInline onLoadedMetadata={onLoaded} />
          ) : empty}
        </div>
        <div className="split-gutter" role="separator" aria-orientation="vertical" {...sideSplit.gutterProps} />
        <div className="vw-side">
          <span className="sp-label">
            {t('trim')} <InfoTip text={t('tipVideoWs')} />
          </span>
          <span className="sp-val">{fmtT(doc.trimStart)} – {fmtT(doc.trimEnd || duration)}</span>
          <DualRange
            min={0}
            max={Math.max(duration, 0.1)}
            start={doc.trimStart}
            end={doc.trimEnd || duration}
            gap={0.1}
            onChange={onTrim}
            format={fmtT}
          />
          <div className="vw-extract">
            <button className="btn btn-ghost" onClick={() => void extract()} disabled={busy || !videoAsset}>
              {busy ? t('processing') : t('extractAudio')}
            </button>
            <InfoTip text={t('tipExtract')} />
          </div>
          {note && <p className="vw-note">{note}</p>}
          {/* the tracks replace the film's own sound: say so before the download does it */}
          {videoAsset && mixDuration(doc.mixer) > 0 && <p className="vw-note">{t('vwReplacesSound')}</p>}
        </div>
      </div>

      <div className="split-gutter h" role="separator" aria-orientation="horizontal" {...prevSplit.gutterProps} />

      <Mixer
        doc={doc.mixer}
        onChange={(m) => onDoc((d) => ({ ...d, mixer: m }))}
        onRecorded={onRecorded}
        bufVer={bufVer}
        names={names}
        activeTrackId={activeTrackId}
        onActiveTrack={onActiveTrack}
        empty={emptyMix}
      />
    </div>
  );
}
