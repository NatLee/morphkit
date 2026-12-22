import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useI18n } from '../i18n';
import { mixDuration } from '../lib/audioEngine';
import { ACCEPT, formatBytes, type Kind } from '../lib/formats';
import { listAssets } from '../lib/idb';
import { extractMeta, fmtDuration, type FileMeta } from '../lib/metadata';
import { primaryAsset } from '../lib/projectDoc';
import { assetFile } from '../lib/projectFiles';
import { filterCounts, groupByAge, liveFilter, matchesFilter, matchesQuery, PROJECT_TYPES, TYPE_META, typeOf, type ProjectFilter } from '../lib/projectList';
import { projectThumb, type Thumb } from '../lib/projectThumbs';
import { BACKUP_EXT } from '../lib/projectZip';
import { sumBy, usedPct } from '../lib/sizeStats';
import { backupState, emptyMixer, TRASH_DAYS, trashDaysLeft, type ProjectRec, type ProjectType } from '../lib/studioTypes';
import { useBlobUrlOwner } from '../lib/useBlobUrlOwner';
import { useMediaQuery } from '../lib/useMediaQuery';
import { MoreMenu } from './MoreMenu';
import { Overlay } from './Overlay';
import { Meter } from './SizeViz';
import { takesNames } from './StartPanel';
import { TypeGlyph } from './TypeGlyph';

/** From this many days left, a trashed project's countdown turns to the warning colour. */
const TRASH_WARN_DAYS = 7;

type Layout = 'grid' | 'list';
type SortBy = 'updated' | 'name' | 'size';
type Stats = Record<string, { n: number; bytes: number }>;

/** A choice remembered in this browser. */
function useStored<T extends string>(key: string, first: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => (localStorage.getItem(key) as T | null) ?? first);
  return [value, (v) => { setValue(v); try { localStorage.setItem(key, v); } catch { /* not remembered */ } }];
}

interface Props {
  projects: readonly ProjectRec[];
  trash: readonly ProjectRec[];
  onOpen: (p: ProjectRec) => void;
  onCreate: (type: ProjectType) => void;
  /** files to start from, backups included */
  onFiles: (files: File[]) => void;
  onBackup: (p: ProjectRec) => void;
  onTrash: (p: ProjectRec) => void;
  onRestore: (p: ProjectRec) => void;
  onPurge: (list: readonly ProjectRec[], all: boolean) => void;
}

/** The Projects page: every project with its state, the ways to start one, and the trash. */
export function ProjectList({ projects, trash, onOpen, onCreate, onFiles, onBackup, onTrash, onRestore, onPurge }: Props) {
  const { t } = useI18n();
  // what the browser lets this site store, for the "N MB of about X" line (null = it would not say)
  const [quota, setQuota] = useState<number | null>(null);
  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setQuota(e.quota ?? null)).catch(() => { /* not supported */ });
  }, []);
  const [layout, setLayout] = useStored<Layout>('mk-layout', 'grid');
  const [sortBy, setSortBy] = useStored<SortBy>('mk-sort', 'updated');
  const [filter, setFilter] = useState<ProjectFilter>('all');
  const [query, setQuery] = useState('');
  const phone = useMediaQuery('(max-width: 640px)'); // cards are always rows there

  // the "new project" picker as a dialog (the first visit shows it in the page instead)
  const [npOpen, setNpOpen] = useState(false);
  const [npHot, setNpHot] = useState(false);
  const filesRef = useRef<HTMLInputElement>(null);
  const backupRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!npOpen) return;
    (document.querySelector('.np-modal .pj-use') as HTMLElement | null)?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setNpOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [npOpen]);
  const take = (files: File[]) => { if (files.length) { setNpOpen(false); onFiles(files); } };

  /** files and bytes per project */
  const [pjStats, setPjStats] = useState<Stats>({});

  // ---- project details ----
  const [metaPj, setMetaPj] = useState<ProjectRec | null>(null);
  // facts of the main file, keyed by project so a slow probe never lands on another project's rows
  const [metaFacts, setMetaFacts] = useState<{ id: string; name: string; meta: FileMeta } | null>(null);
  const openMeta = async (p: ProjectRec) => {
    setMetaPj(p);
    setMetaFacts(null);
    const main = primaryAsset(p, await listAssets(p.id));
    if (!main) return;
    const { preview, ...meta } = await extractMeta(assetFile(main), main.kind as Kind);
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview); // only the numbers are wanted
    setMetaFacts({ id: p.id, name: main.name, meta });
  };

  /** Info rows for the open project — per type, so an image never shows track counts. */
  const metaRows = useMemo<[string, string][]>(() => {
    const p = metaPj;
    if (!p) return [];
    const ty = p.type ?? 'audio';
    const facts = metaFacts?.id === p.id ? metaFacts : null;
    const dims = facts?.meta.width && facts.meta.height
      ? `${facts.meta.width}×${facts.meta.height}`
      : null;
    const rows: [string, string][] = [
      [t('fileType'), t(TYPE_META[ty].labelKey)],
      [t('createdLabel'), new Date(p.createdAt).toLocaleString()],
      [t('updatedLabel'), new Date(p.updatedAt).toLocaleString()],
      [
        t('assetsLabel'),
        `${t('filesCount', { n: String(pjStats[p.id]?.n ?? 0) })} · ${formatBytes(pjStats[p.id]?.bytes ?? 0)}`,
      ],
    ];
    if (ty !== 'audio' && ty !== 'pdf' && facts) rows.push([t('sourceLabel'), facts.name]);

    if (ty === 'audio' || ty === 'video') {
      const mix = ty === 'video' ? p.videoDoc?.mixer ?? emptyMixer() : p.mixer;
      const span = mixDuration(mix);
      rows.push([t('tracksLabel'), String(mix.tracks.length)]);
      rows.push([t('clipsLabel'), String(mix.tracks.reduce((s, tr) => s + tr.clips.length, 0))]);
      if (span > 0) rows.push([t('timelineLabel'), fmtDuration(span)]);
    }
    if (ty === 'video') {
      if (dims) rows.push([t('dimensionsLabel'), dims]);
      if (facts?.meta.duration != null) rows.push([t('duration'), fmtDuration(facts.meta.duration)]);
      const d = p.videoDoc;
      if (d && d.trimEnd > 0) rows.push([t('trim'), `${fmtDuration(d.trimStart)} – ${fmtDuration(d.trimEnd)}`]);
    }
    if (ty === 'image') {
      if (dims) rows.push([t('canvasLabel'), dims]);
      rows.push([t('layers'), String(p.imageDoc?.layers?.length ?? 0)]);
      rows.push([t('bgLayer'), p.imageDoc?.bg ?? t('transparentBg')]);
    }
    if (ty === 'gif' && p.gifDoc) {
      rows.push([t('dimensionsLabel'), `${p.gifDoc.w}×${p.gifDoc.h}`]);
      rows.push([t('framesLabel'), String(p.gifDoc.frames.length)]);
    }
    if (ty === 'sheet' && facts?.meta.sheets?.length) rows.push([t('docSheets'), facts.meta.sheets.join(', ')]);
    if (ty === 'text' && facts) {
      if (facts.meta.words != null) rows.push([t('docWords'), facts.meta.words.toLocaleString()]);
      if (facts.meta.lines != null) rows.push([t('docLines'), facts.meta.lines.toLocaleString()]);
    }
    if (ty === 'pdf' && p.pdfDoc) rows.push([t('pdfPages'), String(p.pdfDoc.pages.length)]);
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metaPj, metaFacts, pjStats, t]);

  // ---- sizes and pictures ----
  const [thumbs, setThumbs] = useState<Record<string, Thumb>>({});
  // Thumbnails are replaced, never revoked up front: the old set stays valid until the new one
  // is on screen (the owner revokes after commit), and a rebuild overtaken by a newer one drops
  // only the URLs it created itself.
  useBlobUrlOwner(Object.values(thumbs).map((th) => th.url));
  useEffect(() => {
    if (!projects.length) return;
    let stale = false;
    void (async () => {
      const stats: Stats = {};
      const pics: Record<string, Thumb> = {};
      for (const p of projects) {
        const list = await listAssets(p.id);
        stats[p.id] = { n: list.length, bytes: list.reduce((s, a) => s + a.blob.size, 0) };
        const pic = await projectThumb(p, list);
        if (pic) pics[p.id] = pic;
      }
      if (stale) { // a newer rebuild owns the screen
        for (const { url } of Object.values(pics)) if (url.startsWith('blob:')) URL.revokeObjectURL(url);
        return;
      }
      setPjStats(stats);
      setThumbs(pics);
    })();
    return () => { stale = true; };
  }, [projects]);

  // what the trash holds (files and bytes per project), for its rows
  const [trashStats, setTrashStats] = useState<Stats>({});
  useEffect(() => {
    let stale = false;
    void (async () => {
      const stats: Stats = {};
      for (const p of trash) {
        const list = await listAssets(p.id);
        stats[p.id] = { n: list.length, bytes: list.reduce((s, a) => s + a.blob.size, 0) };
      }
      if (!stale) setTrashStats(stats);
    })();
    return () => { stale = true; };
  }, [trash]);

  const totalBytes = useMemo(() => Object.values(pjStats).reduce((sum, s) => sum + s.bytes, 0), [pjStats]);
  // the same bytes as pictures: per project type (the rail bars, scaled to the biggest type), the trash,
  // and the largest project (the scale of the card bars)
  const typeBytes = sumBy(projects, PROJECT_TYPES, (p) => p.type ?? 'audio', (p) => pjStats[p.id]?.bytes ?? 0);
  const largestType = Math.max(0, ...typeBytes.map((x) => x.value));
  const trashBytes = trash.reduce((sum, p) => sum + (trashStats[p.id]?.bytes ?? 0), 0);
  const storedBytes = totalBytes + trashBytes;
  const largestBytes = Math.max(0, ...projects.map((p) => pjStats[p.id]?.bytes ?? 0));
  const counts = filterCounts(projects, trash.length);
  const shown = liveFilter(filter, projects, trash.length);

  const sortedProjects = useMemo(() => {
    const list = projects.filter((p) => matchesFilter(p, shown) && matchesQuery(p, query));
    if (sortBy === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === 'size') list.sort((a, b) => (pjStats[b.id]?.bytes ?? 0) - (pjStats[a.id]?.bytes ?? 0));
    else list.sort((a, b) => b.updatedAt - a.updatedAt);
    return list;
  }, [projects, sortBy, pjStats, shown, query]);
  const shownTrash = trash.filter((p) => matchesQuery(p, query));

  /** The kinds of project + "start from files": in the page on the first visit, as a dialog later. */
  const picker = (
    <div className="np">
      <div className="pj-uses-head">
        <h3 id="np-title">{t(projects.length ? 'pjUsesMore' : 'pjUsesFirst')}</h3>
        <span>{t('pjTypeFixed')}</span>
      </div>
        <button
          type="button"
          className={`np-drop${npHot ? ' hot' : ''}`}
          onClick={() => filesRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setNpHot(true); }}
          onDragLeave={() => setNpHot(false)}
          onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setNpHot(false); take([...e.dataTransfer.files]); }}
        >
          <svg className="dz-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0 5-5m-5 5-5-5M4 20h16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span><b>{t('npFromFile')}</b><small>{t('npFromFileHint')}</small></span>
        </button>
      <div className="pj-uses">
        {PROJECT_TYPES.map((tp) => (
          <button key={tp} type="button" className={`pj-use ut-${tp}`} onClick={() => onCreate(tp)}>
            <span className="k-tile"><TypeGlyph type={tp} size={22} /></span>
            <span className="type-name">{t(TYPE_META[tp].labelKey)}</span>
            <b>{t(TYPE_META[tp].useKey)}</b>
            <span className="pj-use-desc">{t(TYPE_META[tp].descKey)}</span>
            <span className="pj-use-takes">{t('projectTakes', { names: takesNames(tp, t) })}</span>
          </button>
        ))}
      </div>
    </div>
  );
  /** One project in the list: open it with a click, everything else is in its "⋯" menu. */
  const card = (p: ProjectRec) => {
    const ty = p.type ?? 'audio';
    const bytes = pjStats[p.id]?.bytes ?? 0;
    const bk = backupState(p);
    return (
      <div className="pj-card" key={p.id} style={{ '--c': TYPE_META[ty].color } as CSSProperties}>
        <button className="pj-open" onClick={() => onOpen(p)}>
          <span className="pj-thumb">
            {thumbs[p.id] ? (
              thumbs[p.id].video
                ? <video src={thumbs[p.id].url} muted preload="metadata" />
                : <img src={thumbs[p.id].url} alt="" draggable={false} />
            ) : (
              <TypeGlyph type={ty} size={32} />
            )}
          </span>
          <span className="pj-body">
            <span className="pj-name">{p.name}</span>
            <span className="pj-meta">
              {new Date(p.updatedAt).toLocaleDateString()} · {t('filesCount', { n: String(pjStats[p.id]?.n ?? 0) })} · {formatBytes(bytes)}
            </span>
            <span className="pj-tags">
              <span className={`type-name ut-${ty}`}>{t(TYPE_META[ty].labelKey)}</span>
              <span className={`pj-backup bk-${bk}`} title={t(`backup_${bk}`)}>{t(`backup_${bk}`)}</span>
            </span>
            {/* a bar only where sizes are being compared */}
            {sortBy === 'size' && projects.length > 1 && <Meter value={bytes} max={largestBytes} label={t('sizeOfLargest', { size: formatBytes(bytes) })} />}
          </span>
        </button>
        <MoreMenu
          label={t('pjMore', { name: p.name })}
          items={[
            { key: 'info', label: t('projectInfo'), onSelect: () => void openMeta(p) },
            { key: 'export', label: t('exportProject'), hint: t('pjExportHint'), onSelect: () => onBackup(p) },
            { key: 'delete', label: t('deleteProject'), hint: t('pjDeleteHint', { days: String(TRASH_DAYS) }), onSelect: () => onTrash(p) },
          ]}
        />
      </div>
    );
  };
  /** One rail row = one filter; type rows (and the trash) also draw the space they take. */
  const railRow = (key: ProjectFilter, name: string, opts: { color?: string; bytes?: number; warn?: boolean } = {}) => (
    <button
      key={key}
      type="button"
      className={`pj-f${shown === key ? ' on' : ''}${opts.warn ? ' warn' : ''}`}
      aria-pressed={shown === key}
      style={opts.color ? ({ '--c': opts.color } as CSSProperties) : undefined}
      onClick={() => setFilter(key)}
    >
      <span className="pj-f-dot" aria-hidden="true" />
      <span className="pj-f-name">{name}</span>
      <span className="pj-f-n">{counts[key]}</span>
      {opts.bytes != null && (
        <>
          <Meter value={opts.bytes} max={Math.max(largestType, opts.bytes)} color={opts.color} label={t('railBytes', { type: name, size: formatBytes(opts.bytes) })} />
          <span className="pj-f-size">{formatBytes(opts.bytes)}</span>
        </>
      )}
    </button>
  );
  return (
    // files dropped anywhere on the page start a project
    <div className="studio st-launcher" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); take([...e.dataTransfer.files]); }}>
      <div className="st-bar">
        <h2 className="launcher-title">{t('projectsTitle')}</h2>
        {/* starting one is the first thing on the page, however long the list gets */}
        {projects.length > 0 && (
          <button type="button" className="btn btn-accent pj-new" aria-haspopup="dialog" onClick={() => setNpOpen(true)}>
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
            {t('pjNew')}
          </button>
        )}
        {projects.length + trash.length > 1 && (
          <input
            type="search"
            className="pj-search"
            value={query}
            placeholder={t('pjSearch')}
            aria-label={t('pjSearch')}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}
        <span className="opt-spacer" />
        {projects.length > 0 && shown !== 'trash' && (
          <>
            <select className="tb-select" aria-label={t('sortLabel')} value={sortBy} onChange={(e) => setSortBy(e.target.value as SortBy)}>
              <option value="updated">{t('sortUpdated')}</option>
              <option value="name">{t('sortName')}</option>
              <option value="size">{t('sortSize')}</option>
            </select>
            {!phone && <div className="ed-seg" role="group">
              <button className={layout === 'grid' ? 'active' : ''} onClick={() => setLayout('grid')} title={t('layoutGrid')} aria-label={t('layoutGrid')}>
                <svg viewBox="0 0 24 24" width="14" height="14"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
              </button>
              <button className={layout === 'list' ? 'active' : ''} onClick={() => setLayout('list')} title={t('layoutList')} aria-label={t('layoutList')}>
                <svg viewBox="0 0 24 24" width="14" height="14"><path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              </button>
            </div>}
          </>
        )}
        <button className="btn btn-ghost" onClick={() => backupRef.current?.click()}>
          {t('importProject')}
        </button>
      </div>

      {projects.length === 0 && trash.length === 0 ? (
        // first visit: say what a project is, and offer the ways to start one right here
        <section className="pj-first">
          <p className="pj-explain">{t('pjExplain')}</p>
          {picker}
        </section>
      ) : (
        <div className="pj-layout">
          <aside className="pj-side">
            <nav className="pj-rail" aria-label={t('pjFilterLabel')}>
              {railRow('all', t('pjFilterAll'))}
              <p className="pj-rail-h">{t('pjRailTypes')}</p>
              {PROJECT_TYPES.filter((tp) => counts[tp] > 0).map((tp) =>
                railRow(tp, t(TYPE_META[tp].labelKey), { color: TYPE_META[tp].color, bytes: typeBytes[PROJECT_TYPES.indexOf(tp)].value })
              )}
              {(counts.unsaved > 0 || trash.length > 0) && <p className="pj-rail-h">{t('pjRailState')}</p>}
              {counts.unsaved > 0 && railRow('unsaved', t('pjFilterUnsaved'), { warn: true })}
              {trash.length > 0 && railRow('trash', t('trashTitle'), { color: 'var(--line-strong)', bytes: trashBytes })}
            </nav>
            {/* the facts: how much is kept, that it lives in this browser, and how much of its allowance that is */}
            <div className="pj-store">
              <p className="pj-note">
                <b>{t('pjNoteCount', { n: String(projects.length), size: formatBytes(totalBytes) })}</b>
                <span>{t('pjNoteLocal')}</span>
              </p>
              {quota != null && storedBytes > 0 && (
                <p className="pj-quota">
                  <Meter value={storedBytes} max={quota} label={t('storageOf', { used: formatBytes(storedBytes), quota: formatBytes(quota), pct: usedPct(storedBytes, quota) })} />
                  <span>{t('storageOf', { used: formatBytes(storedBytes), quota: formatBytes(quota), pct: usedPct(storedBytes, quota) })}</span>
                </p>
              )}
            </div>
          </aside>

          <div className="pj-main">
            {shown === 'trash' ? (
              <section className="pj-trash" aria-label={t('trashTitle')}>
                <div className="pj-trash-head">
                  <h3>{t('trashTitle')}</h3>
                  <span>{t('trashHint', { days: String(TRASH_DAYS) })}</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => onPurge(trash, true)}>{t('trashEmpty')}</button>
                </div>
                {!shownTrash.length && <p className="pj-empty">{t('pjNoMatch', { q: query.trim() })}</p>}
                <ul className="pj-trash-list">
                    {shownTrash.map((p) => (
                      <li key={p.id}>
                        <span className={`type-name ut-${p.type ?? 'audio'}`}>{t(TYPE_META[p.type ?? 'audio'].labelKey)}</span>
                        <span className="pj-trash-name">{p.name}</span>
                        <Meter
                          value={trashDaysLeft(p, Date.now())}
                          max={TRASH_DAYS}
                          tone={trashDaysLeft(p, Date.now()) <= TRASH_WARN_DAYS ? 'warn' : 'accent'}
                          label={t('trashLeft', { n: String(trashDaysLeft(p, Date.now())) })}
                        />
                        <span className="pj-meta">
                          {t('trashLeft', { n: String(trashDaysLeft(p, Date.now())) })} · {t('filesCount', { n: String(trashStats[p.id]?.n ?? 0) })} · {formatBytes(trashStats[p.id]?.bytes ?? 0)}
                        </span>
                        <button className="btn btn-ghost btn-sm" onClick={() => onRestore(p)}>{t('trashRestore')}</button>
                        <button className="btn btn-ghost btn-sm pj-purge" onClick={() => onPurge([p], false)}>{t('confirmPurge')}</button>
                      </li>
                    ))}
                </ul>
              </section>
            ) : projects.length === 0 ? (
              <section className="pj-first">
                <p className="pj-explain">{t('pjExplain')}</p>
                {picker}
              </section>
            ) : (
              <>
                {!sortedProjects.length && <p className="pj-empty">{t('pjNoMatch', { q: query.trim() })}</p>}
                {(sortBy === 'updated' ? groupByAge(sortedProjects, Date.now()) : [{ key: 'all' as const, items: sortedProjects }]).map((g) => (
                  <section className="pj-group" key={g.key} aria-label={g.key === 'all' ? undefined : t(`age_${g.key}`)}>
                    {g.key !== 'all' && <h3 className="pj-group-h">{t(`age_${g.key}`)} <span>{g.items.length}</span></h3>}
                    <div className={layout === 'list' || phone ? 'pj-list' : 'pj-grid'}>{g.items.map(card)}</div>
                  </section>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      {/* both pickers live outside the dialog: it closes before the files are read */}
      <input ref={filesRef} type="file" accept={ACCEPT} multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; take(f); }} />
      <input ref={backupRef} type="file" accept=".zip" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; take(f); }} />
      {npOpen && (
        <Overlay onClick={() => setNpOpen(false)}>
          <div className="editor mini-modal np-modal" role="dialog" aria-modal="true" aria-labelledby="np-title" onClick={(e) => e.stopPropagation()}>
            {picker}
            <div className="ed-foot-main">
              <button className="btn btn-ghost" onClick={() => setNpOpen(false)}>{t('close')}</button>
            </div>
          </div>
        </Overlay>
      )}

      {/* project metadata modal — rows differ per project type (see metaRows) */}
      {metaPj && (
        <Overlay onClick={() => setMetaPj(null)}>
          <div className="editor mini-modal" onClick={(e) => e.stopPropagation()}>
            <p className="mx-label">{t('projectInfo')}</p>
            <dl className="fc-details meta-list">
              {metaRows.map(([label, value]) => (
                <div className="fc-detail-row" key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <div className="ed-foot-main">
              <button className="btn btn-ghost" onClick={() => setMetaPj(null)}>{t('close')}</button>
            </div>
          </div>
        </Overlay>
      )}
    </div>
  );
}
