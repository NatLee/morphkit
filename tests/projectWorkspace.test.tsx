import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../src/i18n';
import { Studio } from '../src/components/Studio';
import { emptyMixer, emptyProject, type AssetRec, type ProjectRec, type ProjectType } from '../src/lib/studioTypes';
import * as idb from './helpers/memoryDb';
import { db } from './helpers/memoryDb';

// What people reported about projects: PDFs could not be joined, work was gone after leaving, and
// saving did not seem to do anything. The page runs over an in-memory store; pdf.js, which needs a
// real canvas, is replaced by documents of as many pages as the file name says ("a-3.pdf").
vi.mock('../src/lib/idb', () => import('./helpers/memoryDb'));
// jsdom cannot decode sound: every file is a clip of three seconds
vi.mock('../src/lib/audioEngine', async (orig) => ({
  ...(await orig<typeof import('../src/lib/audioEngine')>()),
  decodeAssetBuffer: vi.fn(async () => ({ duration: 3 })),
}));
vi.mock('../src/lib/pdf', async (orig) => {
  const canvas = () => ({
    width: 60, height: 80, toDataURL: () => 'data:image/jpeg;base64,AA==',
    getContext: () => ({ drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }) }),
  });
  return {
    ...(await orig<typeof import('../src/lib/pdf')>()),
    openPdf: vi.fn(async (bytes: ArrayBuffer) => ({ numPages: Number(new TextDecoder().decode(bytes)) })),
    closePdf: vi.fn(async () => {}),
    pageInfo: vi.fn(async () => ({ width: 595, height: 842, rotate: 0 })),
    readNotes: vi.fn(async () => []),
    sniffEncrypted: vi.fn(async () => false),
    renderPage: vi.fn(async () => canvas()),
  };
});

const pdf = (name: string) => new File([/-(\d+)\./.exec(name)![1]], name, { type: 'application/pdf' });
const md = (name: string, text: string) => new File([text], name, { type: 'text/markdown' });

beforeEach(() => {
  db.projects = [];
  db.assets = [];
  localStorage.clear();
  localStorage.setItem('morphkit-lang', 'en');
  window.matchMedia = vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as never;
  Element.prototype.scrollIntoView = vi.fn();
  // nor draw waveforms: every canvas call does nothing
  HTMLCanvasElement.prototype.getContext = vi.fn(() => new Proxy({}, { get: () => () => {}, set: () => true })) as never;
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const openStudio = () => render(<I18nProvider><Studio askOcr={async () => false} /></I18nProvider>);
const project = (type: ProjectType, p: Partial<ProjectRec> = {}): ProjectRec => ({ ...emptyProject(type, 'Mine', 1), id: 'p1', ...p });
const add = (...files: File[]) => fireEvent.change(document.querySelector('.st-assets input[type=file]')!, { target: { files } });
const leave = () => screen.getByRole('button', { name: 'Projects' });
const pages = () => document.querySelectorAll('.pdf-page').length;

describe('PDF projects', () => {
  it('join every PDF put into them, in order, and are still joined after leaving', async () => {
    const user = userEvent.setup();
    openStudio();
    await user.click(await screen.findByRole('button', { name: /Tidy and merge PDFs/ }));
    add(pdf('contract-3.pdf'), pdf('appendix-2.pdf'));
    await waitFor(() => expect(pages()).toBe(5));
    // the first file names an unnamed project
    expect(screen.getByLabelText('Project name')).toHaveProperty('value', 'contract-3');

    // one more, dropped on the pages
    const dataTransfer = { files: [pdf('extra-1.pdf')], types: ['Files'], getData: () => '' };
    fireEvent.drop(document.querySelector('.st-main')!, { dataTransfer });
    await waitFor(() => expect(pages()).toBe(6));

    // straight out, without waiting for the save delay
    await user.click(leave());
    await user.click(await screen.findByText('contract-3'));
    await waitFor(() => expect(pages()).toBe(6));
    const names = Object.fromEntries(db.assets.map((a) => [a.id, a.name]));
    const src = db.projects[0].pdfDoc!.pages.map((p) => ('asset' in p.src ? names[p.src.asset] : p.src.kind));
    expect(src).toEqual([...Array(3).fill('contract-3.pdf'), ...Array(2).fill('appendix-2.pdf'), 'extra-1.pdf']);
    expect(db.projects[0].inbox).toEqual([]);
  });

  it('open projects made before they held a page list', async () => {
    const user = userEvent.setup();
    const file: AssetRec = { id: 'a1', projectId: 'p1', name: 'old-4.pdf', kind: 'pdf', blob: pdf('old-4.pdf'), addedAt: 1 };
    db.projects = [{ id: 'p1', name: 'From last year', type: 'pdf', createdAt: 1, updatedAt: 1, mixer: emptyMixer(), pdfAssetId: 'a1' } as ProjectRec];
    db.assets = [file];
    openStudio();
    await user.click(await screen.findByText('From last year'));
    await waitFor(() => expect(pages()).toBe(4));
  });
});

describe('files a project has no use for', () => {
  const song = () => new File(['x'], 'song.mp3', { type: 'audio/mpeg' });
  /** the sound is on a track of the new project, and saved */
  const onATrack = () => waitFor(() => expect(db.projects.find((p) => p.type === 'audio')?.mixer.tracks).toHaveLength(1), { timeout: 3000 });
  const drop = (el: Element, ...files: File[]) => fireEvent.drop(el, { dataTransfer: { files, types: ['Files'], getData: () => '' } });

  // Regression: a sound put into a PDF project was kept as a dead row in the file list
  it('are not kept: the page says why, and starts the project they belong in', async () => {
    const user = userEvent.setup();
    openStudio();
    await user.click(await screen.findByRole('button', { name: /Tidy and merge PDFs/ }));
    drop(document.querySelector('.st-bar')!, song(), pdf('contract-3.pdf')); // anywhere on the project
    await waitFor(() => expect(pages()).toBe(3)); // the one that fits went in
    const notice = screen.getByRole('alert');
    expect(notice.textContent).toContain('Not added to this PDF project: song.mp3');
    expect(notice.textContent).toContain('takes PDFs, pictures');
    expect(db.assets.map((a) => a.name)).toEqual(['contract-3.pdf']);

    await user.click(within(notice).getByRole('button', { name: 'Start: Audio project' }));
    await waitFor(() => expect(db.projects.map((p) => p.type).sort()).toEqual(['audio', 'pdf']));
    expect(await screen.findByLabelText('Project name')).toHaveProperty('value', 'song');
    await onATrack();
  });

  it('can be waved away', async () => {
    const user = userEvent.setup();
    openStudio();
    await user.click(await screen.findByRole('button', { name: /Tidy and merge PDFs/ }));
    drop(document.querySelector('.st-main')!, song());
    await user.click(within(await screen.findByRole('alert')).getByRole('button', { name: 'No thanks' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(db.assets).toEqual([]);
  });

  it('kept by an older version are marked, with a way to use them', async () => {
    const user = userEvent.setup();
    db.projects = [project('pdf')];
    db.assets = [{ id: 'a1', projectId: 'p1', name: 'song.mp3', kind: 'audio', blob: song(), addedAt: 1 }];
    openStudio();
    await user.click(await screen.findByText('Mine'));
    expect(await screen.findByText('not used here')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'New project' }));
    await onATrack();
  });
});

describe('an empty project', () => {
  it('says what goes in, what it becomes, what does not fit and what comes out', async () => {
    const user = userEvent.setup();
    openStudio();
    await user.click(await screen.findByRole('button', { name: /Tidy and merge PDFs/ }));
    const takes = within(screen.getByRole('list', { name: 'Files that go in' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(takes[0]).toContain('every page, in order');
    expect(takes.join()).toContain('spreadsheets');
    expect(screen.getByText(/^videos, sounds\. Drop one anyway/)).toBeTruthy();
    expect(screen.getByText(/^PDF, PNG, JPG/)).toBeTruthy();
  });
});

describe('text projects', () => {
  const type = async (user: ReturnType<typeof userEvent.setup>, text: string) =>
    user.type(document.querySelector('.doc-source') as HTMLTextAreaElement, text);

  it('keep what was typed when the user leaves at once', async () => {
    const user = userEvent.setup();
    openStudio();
    await user.click(await screen.findByRole('button', { name: /Write notes or a document/ }));
    await user.click(screen.getByRole('button', { name: 'Blank Markdown note' }));
    await waitFor(() => expect(document.querySelector('.doc-source')).toBeTruthy());
    await type(user, 'Dear all');
    expect(document.querySelector('.st-saved')!.textContent).toBe('Saving…');
    await user.click(leave());
    await waitFor(() => expect(document.querySelector('.st-launcher')).toBeTruthy());
    expect(await db.assets[0].blob.text()).toContain('Dear all');
  });

  it('put a second document beside the first and switch on "Open"', async () => {
    const user = userEvent.setup();
    db.projects = [project('text')];
    openStudio();
    await user.click(await screen.findByText('Mine'));
    await waitFor(() => expect(document.querySelector('.start-panel')).toBeTruthy());
    add(md('one.md', 'first'), md('two.md', 'second'));
    await waitFor(() => expect((document.querySelector('.doc-source') as HTMLTextAreaElement)?.value).toContain('first'));
    expect((await screen.findByText(/“two\.md” is in the file list/))).toBeTruthy();
    await user.click(within(document.querySelector('.asset-list') as HTMLElement).getByRole('button', { name: 'Open' }));
    await waitFor(() => expect((document.querySelector('.doc-source') as HTMLTextAreaElement).value).toContain('second'));
  });
});

describe('saving', () => {
  it('says so when the browser refuses, and tries again on a click', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    db.projects = [project('text')];
    openStudio();
    await user.click(await screen.findByText('Mine'));
    idb.putProject.mockRejectedValueOnce(new Error('QuotaExceededError'));
    await user.type(screen.getByLabelText('Project name'), '!');
    await user.click(await screen.findByRole('button', { name: 'Not saved — try again' }, { timeout: 2000 }));
    await waitFor(() => expect(document.querySelector('.st-saved')!.textContent).toBe('Saved'));
    expect(db.projects[0].name).toBe('Mine!');
  });
});

describe('several files at once', () => {
  const pick = async (...files: File[]) => {
    await screen.findByText(/^Start from files/);
    fireEvent.change(document.querySelector('.st-launcher input[type=file]')!, { target: { files } });
  };

  it('asks whether they belong together, and joins them', async () => {
    const user = userEvent.setup();
    openStudio();
    await pick(pdf('a-2.pdf'), pdf('b-1.pdf'));
    const dialog = await screen.findByRole('dialog', { name: 'How should these 2 files open?' });
    await user.click(within(dialog).getByRole('button', { name: /Tidy and merge PDFs/ }));
    await waitFor(() => expect(pages()).toBe(3));
    expect(db.projects).toHaveLength(1);
  });

  it('or opens one project for each', async () => {
    const user = userEvent.setup();
    openStudio();
    await pick(pdf('a-2.pdf'), pdf('b-1.pdf'));
    await user.click(await screen.findByRole('button', { name: /One project each/ }));
    await waitFor(() => expect(document.querySelectorAll('.pj-card')).toHaveLength(2));
  });
});
