import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { detectKind } from '../src/lib/formats';
import { acceptFor, downloadFormat, fileLetter, formatsOf, hasResult, mayFit, notTakenBy, projectFormats, projectNameFrom, projectTypeFor, projectTypesFor, takenBy, useIn, type FileLike } from '../src/lib/projectFiles';
import { emptyProject, type ProjectType } from '../src/lib/studioTypes';

const like = (name: string, mime = ''): FileLike => ({ name, mime, kind: detectKind(new File([], name, { type: mime })) ?? '' });

describe('the project a file starts', () => {
  it.each<[string, ProjectType | null]>([
    ['poster.png', 'image'], ['sticker.gif', 'gif'], ['sticker.apng', 'gif'], ['intro.mp3', 'audio'], ['trip.mov', 'video'], ['guide.pdf', 'pdf'],
    ['notes.md', 'text'], ['readme.txt', 'text'], ['data.json', 'text'],
    // Regression: Word, slides and spreadsheets could not start any project
    ['letter.docx', 'text'], ['deck.pptx', 'text'], ['budget.xlsx', 'sheet'], ['list.csv', 'sheet'],
    ['mystery.bin', null],
  ])('%s → %s', (name, type) => expect(projectTypeFor(like(name))).toBe(type));

  it('knows a pasted animation by its type', () => {
    expect(projectTypeFor({ name: 'pasted', kind: 'image', mime: 'image/gif' })).toBe('gif');
  });
});

describe('what a project does with a file', () => {
  it('makes pages of everything that can be one', () => {
    for (const f of ['a.pdf', 'scan.jpg']) expect(useIn('pdf', like(f))).toBe('as-is');
    for (const f of ['letter.docx', 'notes.md', 'budget.xlsx']) expect(useIn('pdf', like(f))).toEqual({ to: 'pdf' });
    expect(useIn('pdf', like('song.mp3'))).toBeNull();
  });

  it('lets the user pick the moment of a video for pictures and GIFs', () => {
    expect(useIn('image', like('trip.mp4'))).toBe('frames');
    expect(useIn('gif', like('trip.mp4'))).toBe('frames');
  });

  it('offers only useful files in the picker', () => {
    const audio = acceptFor('audio').split(',');
    expect(audio).toEqual(expect.arrayContaining(['.mp3', '.mp4']));
    expect(audio).not.toContain('.pdf');
  });
});

// People could not tell what a project takes until they tried ("I put a sound into a PDF project")
describe('what an empty project says', () => {
  const TYPES: ProjectType[] = ['audio', 'image', 'gif', 'video', 'pdf', 'text', 'sheet'];
  it('lists every file it takes once, and the rest as not fitting', () => {
    for (const type of TYPES) {
      const taken = takenBy(type).flatMap((r) => r.classes);
      const left = notTakenBy(type);
      expect(new Set([...taken, ...left]).size, type).toBe(8); // the eight file classes
      expect(taken.length + left.length, type).toBe(8);
      for (const c of taken) for (const f of formatsOf(c)) expect(useIn(type, like(`x.${f}`)), `${type} ${f}`).not.toBeNull();
      for (const c of left) for (const f of formatsOf(c)) expect(useIn(type, like(`x.${f}`)), `${type} ${f}`).toBeNull();
    }
  });
  it('has the words for it in every language', () => {
    const src = readFileSync('src/i18n.tsx', 'utf8');
    const keys = [...TYPES.flatMap((t) => [`start_${t}`, ...takenBy(t).map((r) => `becomes_${r.becomes}`)]), ...takenBy('pdf').concat(takenBy('video')).flatMap((r) => r.classes).map((c) => `cls_${c}`)];
    for (const k of new Set(keys)) expect(src.split(`\n  ${k}: `).length - 1, k).toBe(3); // zh, en, ja
  });
  it('names a format once', () => {
    expect(formatsOf('image')).toContain('jpg');
    expect(formatsOf('image')).not.toContain('jpeg');
    expect(formatsOf('image')).not.toContain('gif');
  });
});

describe('files hanging over a project', () => {
  it('says no only when nothing in the hand fits', () => {
    expect(mayFit('pdf', ['audio/mpeg'])).toBe(false);
    expect(mayFit('pdf', ['audio/mpeg', 'image/png'])).toBe(true);
    expect(mayFit('audio', ['application/pdf'])).toBe(false);
  });
  it('does not guess when the browser does not tell', () => {
    expect(mayFit('pdf', [''])).toBe(true);
    expect(mayFit('pdf', [])).toBe(true);
  });
});

describe('several files together', () => {
  const types = (...names: string[]) => projectTypesFor(names.map((n) => like(n)));
  it('suggests what the files are first', () => {
    expect(types('a.pdf', 'b.pdf')).toEqual(['pdf']);
    expect(types('a.jpg', 'b.jpg')[0]).toBe('image');
    expect(types('a.jpg', 'b.jpg')).toEqual(expect.arrayContaining(['image', 'gif', 'pdf']));
    expect(types('a.mp3', 'b.mp3')).toEqual(['audio']);
    expect(types('film.mp4', 'song.mp3')[0]).toBe('video');
  });
  it('mixes a contract, a scan and a letter into one PDF', () => {
    expect(types('contract.pdf', 'scan.jpg', 'letter.docx')).toEqual(['pdf']);
  });
  it('finds nothing for files with nothing in common, and never two documents in one editor', () => {
    expect(types('song.mp3', 'letter.docx')).toEqual([]);
    expect(types('a.md', 'b.md')).toEqual(['pdf']);
    expect(types('a.md', 'mystery.bin')).toEqual([]);
  });
});

describe('what comes out', () => {
  it('starts with the usual format and offers what the home page can make of it', () => {
    const p = emptyProject('audio', 'Cut');
    const formats = projectFormats('audio');
    expect(downloadFormat(p, formats)).toBe('mp3');
    expect(formats[0]).toBe('wav');
    expect(projectFormats('pdf')).toEqual(expect.arrayContaining(['pdf', 'png', 'docx', 'txt']));
  });
  it('remembers the last pick while it still applies', () => {
    const p = { ...emptyProject('image', 'Poster'), outFormat: 'webp' };
    expect(downloadFormat(p, projectFormats('image'))).toBe('webp');
    expect(downloadFormat({ ...p, outFormat: 'mp3' }, projectFormats('image'))).toBe('png');
  });
  it('gives a sheet back in its own format, and names none before there is a document', () => {
    expect(downloadFormat(emptyProject('sheet', 'T'), projectFormats('sheet', { name: 'costs.xlsx' }))).toBe('xlsx');
    expect(projectFormats('sheet')).toEqual([]);
    expect(projectFormats('text')).toEqual([]);
  });
  it('has nothing to download until something is in it', () => {
    for (const type of ['audio', 'image', 'gif', 'video', 'pdf', 'text', 'sheet'] as const) expect(hasResult(emptyProject(type, 'x'))).toBe(false);
  });
});

it('names a project after its first file', () => {
  expect(projectNameFrom('Episode 12.final.wav')).toBe('Episode 12.final');
  expect(projectNameFrom('x'.repeat(200) + '.md')).toHaveLength(80);
});

it('letters the files of a PDF project past Z', () => {
  expect([0, 1, 25, 26, 27, 52].map(fileLetter)).toEqual(['A', 'B', 'Z', 'AA', 'AB', 'BA']);
});
