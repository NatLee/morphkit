import { LINE_GLYPHS, TYPE_META } from '../lib/projectList';
import type { ProjectType } from '../lib/studioTypes';

/** The icon of a project type, in the colour of the text around it. */
export function TypeGlyph({ type, size }: { type: ProjectType; size: number }) {
  const line = LINE_GLYPHS.has(type);
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d={TYPE_META[type].glyph} fill={line ? 'none' : 'currentColor'} fillRule="evenodd" stroke={line ? 'currentColor' : 'none'} strokeWidth="1.8" />
    </svg>
  );
}
