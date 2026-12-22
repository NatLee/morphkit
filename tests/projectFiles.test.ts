import { describe, expect, it } from 'vitest';
import { detectKind } from '../src/lib/formats';
import { acceptFor, downloadFormat, hasResult, projectFormats, projectNameFrom, projectTypeFor, projectTypesFor, useIn, type FileLike } from '../src/lib/projectFiles';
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
