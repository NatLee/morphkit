import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '../src/i18n';
import { DropZone } from '../src/components/DropZone';
import { ACCEPT, acceptOf, detectKind, EXTENSIONS } from '../src/lib/formats';

afterEach(cleanup);

describe('drop area', () => {
  it('takes a drop, and leaves choosing files to the app’s one file picker', async () => {
    localStorage.setItem('morphkit-lang', 'en');
    const onFiles = vi.fn();
    const onBrowse = vi.fn();
    const { container } = render(<I18nProvider><DropZone onFiles={onFiles} onBrowse={onBrowse} /></I18nProvider>);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Choose files' }));
    // the whole area is clickable too: the button must not ask twice
    expect(onBrowse).toHaveBeenCalledTimes(1);
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    fireEvent.drop(container.querySelector('.dropzone')!, { dataTransfer: { files: [file] } });
    expect(onFiles).toHaveBeenCalledWith([file]);
  });
});

describe('file picker accept list', () => {
  // The accept list used to be typed out by hand in DropZone and again in Studio, and both
  // missed extensions detectKind understands (.apng, .mkv, .flac, …).
  it('lists every extension detectKind recognises, and only those', () => {
    const exts = ACCEPT.split(',').filter((a) => a.startsWith('.'));
    for (const e of exts) expect(detectKind(new File([''], `x${e}`)), e).not.toBeNull();
    for (const e of ['.apng', '.mkv', '.flac', '.pdf', '.docx', '.pptx', '.tsv', '.json']) expect(exts).toContain(e);
  });

  it('narrows to one kind when a format was picked first', () => {
    const video = acceptOf('video').split(',');
    for (const e of EXTENSIONS.video) expect(video).toContain(`.${e}`);
    expect(video).not.toContain('.pdf');
  });
});
