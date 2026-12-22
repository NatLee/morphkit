import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../src/i18n';
import { FormatExplorer } from '../src/components/FormatExplorer';
import { branchesOf, DOC_TYPES, formatRows, outputsOf } from '../src/lib/formatMap';
import { KINDS, lineOf } from '../src/lib/formats';
import { formatTask, TASKS } from '../src/lib/tasks';

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('morphkit-lang', 'en');
});
afterEach(cleanup);

const open = (chosen: string | null = null, onPick = vi.fn()) => {
  render(<I18nProvider><FormatExplorer chosen={chosen} onPick={onPick} /></I18nProvider>);
  return onPick;
};
const kinds = () => within(screen.getByRole('group', { name: 'Kind of file' }));

describe('"I have a ___ file and want to…"', () => {
  it('shows a kind: what opens as it, its jobs, what it becomes and what that lets you adjust', async () => {
    const user = userEvent.setup();
    const onPick = open();
    await user.click(kinds().getByRole('button', { name: 'Video' }));
    expect(document.querySelector('.fx-ins')!.textContent).toContain('WMV');
    expect(screen.getByRole('button', { name: /Video to GIF/ })).toBeTruthy();
    const outs = within(screen.getByRole('group', { name: 'Converts to' }));
    await user.click(outs.getByRole('button', { name: /^GIF/ }));
    const detail = document.querySelector('.fx-detail') as HTMLElement;
    expect(detail.textContent).toContain('Video → GIF');
    expect(detail.textContent).toContain('GIF frame rate');
    // one click: the format is set and the app asks for the files
    await user.click(within(detail).getByRole('button', { name: 'Choose files to convert' }));
    expect(onPick).toHaveBeenCalledWith(formatTask('video', 'gif'));
  });

  it('brings the kind of a chosen format into view', () => {
    localStorage.setItem('mk-fx-kind', 'video');
    open(formatTask('audio', 'mp3').id);
    expect(kinds().getByRole('button', { name: 'Audio' }).getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('.fx-detail h3')!.textContent).toBe('Audio → MP3');
  });

  it('puts every output on the map once, the kind’s own line first', () => {
    for (const { kind } of KINDS) {
      for (const doc of kind === 'doc' ? DOC_TYPES : [undefined]) {
        const branches = branchesOf(kind, doc);
        expect(branches.flatMap((b) => b.outputs).sort()).toEqual([...outputsOf(kind, doc)].sort());
        for (const b of branches) for (const o of b.outputs) expect(lineOf(o)).toBe(b.line);
      }
    }
    expect(branchesOf('video').map((b) => b.line)).toEqual(['video', 'gif', 'audio']);
  });

  it('splits documents by what they are', async () => {
    const user = userEvent.setup();
    open();
    await user.click(kinds().getByRole('button', { name: 'Document' }));
    await user.click(screen.getByRole('button', { name: 'Spreadsheet' }));
    expect(document.querySelector('.fx-ins')!.textContent).toContain('ODS');
    expect(screen.getByRole('button', { name: /Excel to CSV/ })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Markdown' }));
    expect(screen.queryByRole('button', { name: /Excel to CSV/ })).toBeNull();
  });

  it('finds an extension and shows where it opens', async () => {
    const user = userEvent.setup();
    open();
    await user.type(screen.getByRole('searchbox'), 'wmv');
    await user.click(screen.getByRole('button', { name: /WMV · Video/ }));
    expect(kinds().getByRole('button', { name: 'Video' }).getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('.fx-ins .hit')!.textContent!.trim()).toBe('WMV');
    await user.type(screen.getByRole('searchbox'), 'zebra');
    expect(screen.getByText(/^Nothing for “zebra”/)).toBeTruthy();
  });

  it('draws every conversion in the overview, and a cell opens its details', async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole('button', { name: 'All formats' }));
    const cells = screen.getByRole('table').querySelectorAll('td button');
    expect(cells).toHaveLength(formatRows().reduce((n, r) => n + r.outputs.length, 0));
    await user.click(screen.getByRole('button', { name: 'PDF → TXT' }));
    expect(document.querySelector('.fx-detail h3')!.textContent).toBe('PDF → TXT');
  });

  it('names every job and every conversion in each language (no raw keys)', async () => {
    for (const lang of ['zh', 'en', 'ja']) {
      localStorage.setItem('morphkit-lang', lang);
      const user = userEvent.setup();
      open();
      const seen = new Set<string>();
      for (const k of [...document.querySelectorAll('.fx-kinds button')] as HTMLElement[]) {
        await user.click(k);
        const subs = document.querySelectorAll('.fx-subs button');
        for (const s of subs.length ? [...subs] : [null]) {
          if (s) await user.click(s as HTMLElement);
          document.querySelectorAll('.fx-task').forEach((b) => seen.add((b as HTMLElement).textContent!));
          const text = document.querySelector('.fx')!.textContent!;
          expect(text, lang).not.toMatch(/\b(task_|fmt_|fmt[A-Z]|needs_|docSub_|fx[A-Z]|rt(Stay|To)_|rt[A-Z])\w*/);
        }
      }
      // every job of a file kind is reachable from its kind (QR sits in the top bar)
      expect(seen.size, lang).toBe(TASKS.filter((t) => t.kind !== 'other').length);
      cleanup();
    }
  });
});
