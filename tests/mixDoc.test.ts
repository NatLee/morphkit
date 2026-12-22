import { describe, expect, it } from 'vitest';
import { arrangeInSequence, isInSequence, newTrack, soundClip, withSound } from '../src/lib/mixDoc';
import { emptyMixer } from '../src/lib/studioTypes';

describe('sounds on the timeline', () => {
  // Regression: imported sounds only landed in the file list; the timeline stayed empty
  it('gives every sound a track of its own, named after the file', () => {
    const one = withSound(emptyMixer(), 'interview.mp3', soundClip('a', 10)).mixer;
    const two = withSound(one, 'a very long file name.wav', soundClip('b', 5)).mixer;
    expect(two.tracks.slice(-2).map((t) => [t.name, t.clips.map((c) => c.assetId)])).toEqual([['interview', ['a']], ['a very long fi', ['b']]]);
  });

  it('fills an empty track only when it is the selected one', () => {
    const empty = newTrack('Voice');
    const doc = { tracks: [empty] };
    expect(withSound(doc, 'x.mp3', soundClip('a', 1)).mixer.tracks).toHaveLength(2);
    const { mixer, trackId } = withSound(doc, 'x.mp3', soundClip('a', 1), empty.id);
    expect(mixer.tracks).toHaveLength(1);
    expect(trackId).toBe(empty.id);
    expect(mixer.tracks[0].name).toBe('Voice');
  });

  it('uses the trimmed part, and the whole sound when the trim makes no sense', () => {
    expect(soundClip('a', 10, { trim: [2, 6] })).toMatchObject({ offset: 2, duration: 4, start: 0, gain: 1 });
    expect(soundClip('a', 10, { trim: [8, 60] })).toMatchObject({ offset: 8, duration: 2 });
    expect(soundClip('a', 10, { trim: [20, 30] })).toMatchObject({ offset: 0, duration: 10 });
  });

  it('plays everything one after another, from the top track down', () => {
    let doc = withSound({ tracks: [] }, 'intro.mp3', soundClip('a', 3)).mixer;
    doc = withSound(doc, 'talk.mp3', soundClip('b', 7)).mixer;
    doc = withSound(doc, 'outro.mp3', soundClip('c', 2)).mixer;
    expect(isInSequence(doc)).toBe(false);
    const row = arrangeInSequence(doc);
    expect(row.tracks.map((t) => t.clips[0].start)).toEqual([0, 3, 10]);
    expect(isInSequence(row)).toBe(true);
    expect(doc.tracks[1].clips[0].start).toBe(0); // the document before stays as it was (undo)
  });
});
