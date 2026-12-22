import type { Layer } from '../components/ImageEditor';
import { decodeImage } from './decodeImage';
import { primaryAsset } from './projectDoc';
import { typeOf } from './projectList';
import type { AssetRec, ProjectRec } from './studioTypes';

/** The small pictures on the project cards. */

export interface Thumb { url: string; video: boolean }

const THUMB_EDGE = 320;
const NOTE_CARD = { w: 320, h: 200 };

/** Text and tables: paint the first lines onto a small card (such a file is not an <img> source). */
async function noteThumb(blob: Blob): Promise<string> {
  const raw = (await blob.text()).replace(/\r/g, '').slice(0, 2000);
  const lines = raw.split('\n').filter((l) => l.trim()).slice(0, 8);
  const c = document.createElement('canvas');
  c.width = NOTE_CARD.w;
  c.height = NOTE_CARD.h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0d1224';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#2a3355';
  ctx.fillRect(0, 0, c.width, 4);
  let y = 34;
  if (!lines.length) {
    ctx.fillStyle = '#5a6482';
    ctx.font = 'italic 13px "IBM Plex Sans", sans-serif';
    ctx.fillText('· · ·', 18, y);
  }
  for (const l of lines) {
    const isHead = /^#{1,6}\s/.test(l);
    const clean = l.replace(/^#{1,6}\s+/, '').replace(/^(-|\d+\.|>)\s+/, (m) => (m.startsWith('>') ? '❝ ' : '• ')).replace(/[*_`~]/g, '');
    ctx.fillStyle = isHead ? '#9fb0ff' : '#c2cbe2';
    ctx.font = isHead ? '600 15px "IBM Plex Sans", "Noto Sans TC", sans-serif' : '12px "IBM Plex Mono", monospace';
    ctx.fillText(clean.slice(0, 40), 18, y, 284);
    y += isHead ? 24 : 19;
    if (y > c.height - 12) break;
  }
  return c.toDataURL('image/png');
}

/** An image project as it looks now: background + base + layers. */
async function flatten(p: ProjectRec, base: AssetRec): Promise<Blob | null> {
  const bmp = await decodeImage(base.blob);
  const s = Math.min(1, THUMB_EDGE / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * s));
  c.height = Math.max(1, Math.round(bmp.height * s));
  const g = c.getContext('2d')!;
  const bg = p.imageDoc?.bg;
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
  }
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  for (const layer of (p.imageDoc?.layers ?? []) as Layer[]) {
    if (!layer?.visible || !layer.src) continue;
    try {
      const pic = await createImageBitmap(await (await fetch(layer.src)).blob());
      g.save();
      g.globalAlpha = layer.opacity ?? 1;
      if (layer.blend && layer.blend !== 'normal') g.globalCompositeOperation = layer.blend as GlobalCompositeOperation;
      g.drawImage(pic, 0, 0, c.width, c.height);
      g.restore();
      pic.close();
    } catch { /* skip bad layer */ }
  }
  return new Promise((r) => c.toBlob(r, 'image/png'));
}

/** PDF: the cover the editor stored, or (a file still waiting to be laid out) page one of the file. */
async function pdfThumb(p: ProjectRec, main: AssetRec | null): Promise<string | undefined> {
  if (p.pdfDoc?.cover) return p.pdfDoc.cover;
  if (main?.kind !== 'pdf') return undefined;
  const { extractMeta } = await import('./metadata');
  return (await extractMeta(new File([main.blob], main.name, { type: main.blob.type }), 'pdf')).preview;
}

/** A picture for a project; null = the card draws the type's icon. The caller owns a blob: URL. */
export async function projectThumb(p: ProjectRec, assets: readonly AssetRec[]): Promise<Thumb | null> {
  const main = primaryAsset(p, assets);
  try {
    if (typeOf(p) === 'pdf') {
      const url = await pdfThumb(p, main);
      if (url) return { url, video: false };
    }
    if (!main) return null;
    if (main.kind === 'doc') return /\.(xlsx?|ods|docx|pptx)$/i.test(main.name) ? null : { url: await noteThumb(main.blob), video: false };
    if (typeOf(p) === 'image' && main.kind === 'image') {
      const flat = await flatten(p, main);
      return flat && { url: URL.createObjectURL(flat), video: false };
    }
    if (main.kind === 'image' || main.kind === 'video') return { url: URL.createObjectURL(main.blob), video: main.kind === 'video' };
  } catch { /* unreadable: the icon will do */ }
  return null;
}
