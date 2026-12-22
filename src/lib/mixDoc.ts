import { uid, type Clip, type MixerDoc, type Track } from './studioTypes';

/** Pure edits of a mixer document (audio projects, and the sound of video projects). */

/** Track names sit in a narrow head: a file name is cut to this. */
const MAX_TRACK_NAME = 14;

export const newTrack = (name: string, clips: Clip[] = []): Track => ({ id: uid(), name, gain: 1, muted: false, solo: false, clips });

/** A clip of a sound: all of it, or the part a trim left. */
export function soundClip(assetId: string, sourceSec: number, opts: { trim?: [number, number]; gain?: number; at?: number } = {}): Clip {
  const from = Math.min(Math.max(0, opts.trim?.[0] ?? 0), sourceSec);
  const to = Math.min(sourceSec, opts.trim?.[1] ?? sourceSec);
  // a trim that lies outside the file means nothing: take the whole sound
  const [offset, duration] = to > from ? [from, to - from] : [0, sourceSec];
  return { id: uid(), assetId, start: opts.at ?? 0, offset, duration, gain: opts.gain ?? 1 };
}

/**
 * A new sound gets a track of its own, so it can be moved, muted and turned down without touching the
 * others. Only an empty track the user has selected takes it instead: that is what it was added for.
 */
export function withSound(doc: MixerDoc, fileName: string, clip: Clip, selected: string | null = null): { mixer: MixerDoc; trackId: string } {
  const free = doc.tracks.find((t) => t.id === selected && !t.clips.length);
  if (free) return { mixer: { tracks: doc.tracks.map((t) => (t === free ? { ...t, clips: [clip] } : t)) }, trackId: free.id };
  const track = newTrack(fileName.replace(/\.[^.]+$/, '').slice(0, MAX_TRACK_NAME) || `${doc.tracks.length + 1}`, [clip]);
  return { mixer: { tracks: [...doc.tracks, track] }, trackId: track.id };
}

const clipsOf = (doc: MixerDoc): Clip[] => doc.tracks.flatMap((t) => [...t.clips].sort((a, b) => a.start - b.start));

/**
 * Play everything one after another, from the top track down: an intro, an interview and an outro
 * become one recording. Clips stay on their tracks, only their start changes.
 */
export function arrangeInSequence(doc: MixerDoc): MixerDoc {
  const start = new Map<string, number>();
  let at = 0;
  for (const c of clipsOf(doc)) { start.set(c.id, at); at += c.duration; }
  return { tracks: doc.tracks.map((t) => ({ ...t, clips: t.clips.map((c) => ({ ...c, start: start.get(c.id)! })) })) };
}

/** Would `arrangeInSequence` move anything? (tolerance: half a millisecond of rounding) */
export function isInSequence(doc: MixerDoc): boolean {
  let at = 0;
  for (const c of clipsOf(doc)) {
    if (Math.abs(c.start - at) > 0.0005) return false;
    at += c.duration;
  }
  return true;
}
