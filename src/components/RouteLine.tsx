import type { CSSProperties } from 'react';
import { lineColor, type Line } from '../lib/formats';

export type RouteState = 'ready' | 'waiting' | 'running' | 'done' | 'failed';

/**
 * A conversion drawn as a journey: a round station in the colour of what you have, a line, and the
 * station of what it becomes — round when it stays on the same line, square when it changes to
 * another. The line fills as the work goes on, with a train at the front of it.
 */
export function RouteLine({ from, to, state, progress, label }: {
  from: Line; to: Line; state: RouteState;
  /** 0…1 while running */
  progress: number;
  label: string;
}) {
  const pct = state === 'done' ? 100 : state === 'running' ? Math.round(progress * 100) : 0;
  const style = { '--from': lineColor(from), '--to': lineColor(to), '--p': pct / 100 } as CSSProperties;
  return (
    <span
      className={`route rt-${state}${from === to ? '' : ' rt-change'}`}
      style={style}
      {...(state === 'running'
        ? { role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': label }
        : { role: 'img', 'aria-label': label })}
    >
      <i className="rt-rail" />
      <i className="rt-fill" />
      <i className="rt-stop rt-a" />
      <i className="rt-stop rt-b" />
      {state === 'running' && <i className="rt-train" />}
    </span>
  );
}
