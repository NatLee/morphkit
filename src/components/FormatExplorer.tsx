import { useEffect, useState, type CSSProperties } from 'react';
import { useI18n } from '../i18n';
import { formatLabel, KINDS, lineColor, type DocType, type Kind } from '../lib/formats';
import { KIND_ICONS } from '../lib/kindIcons';
import {
  allOutputs, branchesOf, describeKey, DOC_TYPES, formatRows, inputsOf, needsFor, optionsFor, outputsOf, ownLine, searchFormats, tasksFor,
  type FormatHit,
} from '../lib/formatMap';
import { formatTask, taskById, taskName, type Task } from '../lib/tasks';

interface Props {
  /** the task (or format pick) chosen and waiting for files */
  chosen: string | null;
  /** a task or a format was picked: the app asks for the files */
  onPick: (task: Task) => void;
}

/** Per kind: its colour and name key (lib/formats KINDS), and what its editor can do. */
const KIND_COLOR = Object.fromEntries(KINDS.map((k) => [k.kind, k.color])) as Record<Kind, string>;
const KIND_NAME = Object.fromEntries(KINDS.map((k) => [k.kind, k.nameKey])) as Record<Kind, string>;
const EDIT_KEY: Record<Kind, string> = { image: 'mxEditImage', audio: 'mxEditAudio', video: 'mxEditVideo', pdf: 'mxEditPdf', doc: 'mxEditDoc' };
const KIND_STORE = 'mk-fx-kind';

function savedKind(): Kind {
  try {
    const k = localStorage.getItem(KIND_STORE);
    if (k && k in KIND_COLOR) return k as Kind;
  } catch { /* storage off */ }
  return KINDS[0].kind;
}

/**
 * Home page: "I have a ___ file and want…", drawn as a route map. The kind you have is the line you
 * start on; every format it can become is a station — on the same line, or on another one after a
 * change. Pick a station to read what it is good for and to choose the files; the usual jobs are one
 * click below. "All formats" is the whole map as a table. Everything comes from lib/formatMap, which
 * reads the converter's own registries.
 */
export function FormatExplorer({ chosen, onPick }: Props) {
  const { t } = useI18n();
  const [kind, setKindState] = useState<Kind>(savedKind);
  const [doc, setDoc] = useState<DocType>(DOC_TYPES[0]);
  const [out, setOut] = useState<string>(() => outputsOf(savedKind(), DOC_TYPES[0])[0]);
  const [view, setView] = useState<'kind' | 'all'>('kind');
  const [query, setQuery] = useState('');
  const [hit, setHit] = useState('');

  /** Show a kind (and a document sub-type, an output, a format to point at). */
  const show = (k: Kind, opts: { doc?: DocType; out?: string; hit?: string } = {}) => {
    const d = opts.doc ?? (k === 'doc' ? doc : DOC_TYPES[0]); // staying on documents keeps the sub-type
    const outs = outputsOf(k, d);
    setKindState(k);
    setDoc(d);
    setOut(opts.out && outs.includes(opts.out) ? opts.out : outs[0]);
    setHit(opts.hit ?? '');
    setView('kind');
    try { localStorage.setItem(KIND_STORE, k); } catch { /* storage off */ }
  };

  // a task chosen elsewhere (a search hit, a card) brings its kind into view
  const chosenTask = taskById(chosen);
  useEffect(() => {
    if (chosenTask && chosenTask.kind !== 'other' && chosenTask.kind !== kind) show(chosenTask.kind, { out: chosenTask.target });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen]);

  const name = (task: Task) => taskName(task, t);
  const kindName = (k: Kind) => t(KIND_NAME[k]);
  const rowName = (k: Kind, d?: DocType) => (k === 'doc' && d ? t(`docSub_${d}`) : kindName(k));
  const hits = searchFormats(query, (task) => `${name(task)} ${t(`task_${task.id}_d`)}`);

  const pickHit = (h: FormatHit) => {
    setQuery('');
    if (h.type === 'input') show(h.kind, { doc: h.doc, hit: h.format });
    else if (h.type === 'output') show(h.kind, { doc: h.doc, out: h.format });
    else {
      if (h.task.kind !== 'other') show(h.task.kind, { out: h.task.target });
      onPick(h.task);
    }
  };

  const own = ownLine(kind, doc);
  const opts = optionsFor(kind, out);
  const what = rowName(kind, doc);
  const mapOn = view === 'kind' && !query.trim();

  return (
    <section className="fx" aria-labelledby="fx-title">
      <div className="fx-q">
        <h2 id="fx-title">{t('fxBefore')}</h2>
        <div className="fx-kinds" role="group" aria-label={t('fxKindLabel')}>
          {KINDS.map((k) => {
            const on = mapOn && k.kind === kind;
            return (
              <button key={k.kind} type="button" className={`fx-kind${on ? ' on' : ''}`} aria-pressed={on} style={{ '--c': k.color } as CSSProperties} onClick={() => { setQuery(''); show(k.kind); }}>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d={KIND_ICONS[k.kind]} fill="currentColor" fillRule="evenodd" /></svg>
                {t(k.nameKey)}
              </button>
            );
          })}
        </div>
        <span className="fx-after">{t('fxAfter')}</span>
        <div className="fx-find">
          <input type="search" className="fx-search" value={query} placeholder={t('fxSearch')} aria-label={t('fxSearchLabel')} onChange={(e) => setQuery(e.target.value)} />
          <button type="button" className="link-btn" aria-pressed={view === 'all'} onClick={() => { setQuery(''); setView((v) => (v === 'all' ? 'kind' : 'all')); }}>{t(view === 'all' ? 'fxByKind' : 'fxAll')}</button>
        </div>
      </div>

      {query.trim() ? (
        hits.length ? (
          <ul className="fx-hits">
            {hits.map((h, i) => (
              <li key={i}>
                <button type="button" style={{ '--c': h.type === 'task' ? (h.task.kind === 'other' ? 'var(--ink)' : KIND_COLOR[h.task.kind]) : KIND_COLOR[h.kind] } as CSSProperties} onClick={() => pickHit(h)}>
                  <small>{t(`fxHit_${h.type}`)}</small>
                  {h.type === 'task' ? (
                    <span><b>{name(h.task)}</b> · {t(`task_${h.task.id}_d`)}</span>
                  ) : h.type === 'input' ? (
                    <span><b>{formatLabel(h.format)}</b> · {rowName(h.kind, h.doc)}</span>
                  ) : (
                    <span>{rowName(h.kind, h.doc)} → <b>{formatLabel(h.format)}</b> · {t(describeKey(h.kind, h.format), { fmt: formatLabel(h.format) })}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="fx-none">{t('fxNoMatch', { q: query.trim() })}</p>
        )
      ) : view === 'all' ? (
        <Overview onCell={(k, d, o) => show(k, { doc: d, out: o })} rowName={rowName} />
      ) : (
        <>
          {kind === 'doc' && (
            <div className="fx-subs" role="group" aria-label={t('fxDocLabel')}>
              {DOC_TYPES.map((d) => (
                <button key={d} type="button" className={d === doc ? 'on' : ''} aria-pressed={d === doc} onClick={() => show('doc', { doc: d })}>{t(`docSub_${d}`)}</button>
              ))}
            </div>
          )}

          <div className="fx-body">
            <div className="rm" role="group" aria-label={t('fxOuts')} style={{ '--from': lineColor(own) } as CSSProperties}>
              {branchesOf(kind, doc).map((b, i) => (
                <div key={b.line} className={`rm-branch${b.line === own ? ' rm-own' : ''}${i === 0 ? ' rm-first' : ''}`} style={{ '--c': lineColor(b.line) } as CSSProperties}>
                  <span className="rm-turn" aria-hidden="true" />
                  <b className="rm-name">{t(b.line === own ? `rtStay_${b.line}` : kind === 'video' && b.line === 'audio' ? 'rtSoundOnly' : `rtTo_${b.line}`)}</b>
                  <div className="rm-stops">
                    {b.outputs.map((f) => (
                      <button key={f} type="button" className={`rm-stop${f === out ? ' on' : ''}`} aria-pressed={f === out} onClick={() => setOut(f)}>
                        <b>{formatLabel(f)}</b>
                        {/* a line of its own says what kind of change it is; the station only what the format is good for */}
                        <span>{t(b.outputs.length > 1 ? `fmt_${f}` : describeKey(kind, f), { fmt: formatLabel(f) })}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="fx-detail" aria-live="polite">
              <h3>{what} → {formatLabel(out)}</h3>
              <p>{t(describeKey(kind, out), { fmt: formatLabel(out) })}</p>
              <p>{opts.length ? t('fxOptions', { list: opts.map((k) => t(k)).join(t('listSep')) }) : t('fxNoOptions')}</p>
              <p className="fx-needs">{t(`needs_${needsFor(kind, out)}`)}</p>
              <button type="button" className="btn btn-accent btn-lg" onClick={() => onPick(formatTask(kind, out))}>{t('fxGo')}</button>
            </div>
          </div>

          <div className="fx-tasks" role="group" aria-label={t('fxTasks')}>
            <b>{t('fxTasks')}</b>
            {tasksFor(kind, undefined, kind === 'doc' ? doc : undefined).map((task) => (
              <button key={task.id} type="button" className={`btn btn-ghost fx-task${chosen === task.id ? ' on' : ''}`} title={t(`task_${task.id}_d`)} onClick={() => onPick(task)}>{name(task)}</button>
            ))}
          </div>

          <p className="fx-ins">
            {t('fxOpens')}{' '}
            {inputsOf(kind, kind === 'doc' ? doc : undefined).map((f) => <span key={f} className={hit === f ? 'hit' : undefined}>{formatLabel(f)} </span>)}
            <br />{t(EDIT_KEY[kind])}
          </p>
        </>
      )}
    </section>
  );
}

/** Every way in (rows) against every format out (columns); a filled cell converts. */
function Overview({ onCell, rowName }: { onCell: (k: Kind, d: DocType | undefined, out: string) => void; rowName: (k: Kind, d?: DocType) => string }) {
  const { t } = useI18n();
  const rows = formatRows();
  const cols = allOutputs(rows);
  return (
    <div className="fx-all">
      <div className="fx-table-wrap">
        <table className="fx-table">
          <caption>{t('fxAllHint')}</caption>
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">{t('fxHave')}</span></th>
              {cols.map((c) => <th key={c} scope="col"><span>{formatLabel(c)}</span></th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.kind}-${r.doc ?? ''}`} style={{ '--c': KIND_COLOR[r.kind] } as CSSProperties}>
                <th scope="row">
                  {rowName(r.kind, r.doc)}
                  <small>{r.inputs.map(formatLabel).join(' ')}</small>
                </th>
                {cols.map((c) => (
                  <td key={c}>
                    {r.outputs.includes(c) && (
                      <button
                        type="button"
                        aria-label={`${rowName(r.kind, r.doc)} → ${formatLabel(c)}`}
                        title={`${rowName(r.kind, r.doc)} → ${formatLabel(c)}: ${t(describeKey(r.kind, c), { fmt: formatLabel(c) })}`}
                        onClick={() => onCell(r.kind, r.doc, c)}
                      />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
