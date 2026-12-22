import type { Lang } from '../i18n';
import type { MediaEdit } from '../types';
import { convertAnimImage } from './animImage';
import { convertDoc } from './docs';
import { convertMedia, isEngineReady } from './ffmpegClient';
import { PDF_TEXT_OUTPUTS, type Kind } from './formats';
import { convertImage, convertToIco } from './imageConvert';
import { imageToText, ocrLangs, withOcr, type OcrConsent } from './ocr';
import { imageToPdf, mergeToPdf, PdfPasswordError, pdfToImages, pdfToText, rasterizePdf } from './pdf';
import type { Settings } from './settings';

/** Where the video/audio engine (ffmpeg.wasm, downloaded once) stands. */
export type EngineState = 'idle' | 'loading' | 'ready' | 'error';

/** Everything a conversion needs besides the file and the format. */
export interface ConvertContext {
  /** the settings in effect for THIS file (defaults with its own overrides on top) */
  settings: Settings;
  /** image quality, 0–1 */
  quality: number;
  /** UI language: the "auto" text-recognition language follows it */
  lang: Lang;
  /** asks before text recognition downloads anything */
  askOcr: OcrConsent;
  onProgress: (p: number) => void;
  onEngine?: (state: EngineState) => void;
  onEngineDownload?: (received: number, total: number) => void;
  /** audio/video: trim, volume, rotation … and the source length in seconds */
  edit?: MediaEdit;
  duration?: number;
  /** PDF: the password the user typed, and whether the file is encrypted at all */
  password?: string;
  encrypted?: boolean;
}

export interface Converted {
  blob: Blob;
  /** several files in one ZIP (one picture per PDF page, one CSV per sheet) */
  multi: boolean;
}

const one = (blob: Blob): Converted => ({ blob, multi: false });

/**
 * Turn one file into `target`. The only place that knows which pipeline makes which format: the
 * file list on the home page and the download button of a project both call it, so both offer the
 * same formats. Throws `PdfPasswordError` (ask, then try again) and `ConvertError` (a failure with
 * its own message).
 */
export async function convertFile(file: File, kind: Kind, target: string, ctx: ConvertContext): Promise<Converted> {
  if (kind === 'doc') {
    // html intermediate → md/txt/html/docx/pdf/png, sheets → csv/xlsx/json
    const s = ctx.settings;
    return convertDoc(file, target, ctx.onProgress, { pdfText: s.docPdfText, pageSize: s.docPageSize, fontSize: s.docFontSize });
  }
  if (kind === 'pdf') return convertPdf(file, target, ctx);
  if (kind === 'image') return convertPicture(file, target, ctx);
  return one(await convertAv(file, target, ctx));
}

/** pdf.js render / text extraction / pdf-lib re-save — no ffmpeg involved. */
async function convertPdf(file: File, target: string, { settings: s, quality, lang, askOcr, onProgress, password, encrypted }: ConvertContext): Promise<Converted> {
  // text layer per page; scanned pages are read by OCR (asks before its first download)
  const readText = (onP: (p: number) => void) =>
    withOcr(ocrLangs(s.ocrLang, lang), askOcr, (read) => pdfToText(file, onP, password, read));
  if (target === 'txt') return one(await readText(onProgress));
  if (PDF_TEXT_OUTPUTS.has(target)) {
    // paragraphs from the page text, re-flowed through the document pipeline
    const text = await (await readText((p) => onProgress(p * 0.6))).text();
    const txt = new File([text], file.name.replace(/\.pdf$/i, '.txt'), { type: 'text/plain' });
    return one((await convertDoc(txt, target, (p) => onProgress(0.6 + p * 0.4))).blob);
  }
  if (target === 'pdf') {
    try {
      return one(await mergeToPdf([{ file, password, encrypted: !!encrypted }], onProgress));
    } catch (e) {
      if (e instanceof PdfPasswordError) throw e;
      return one(await rasterizePdf(file, password, onProgress)); // plan B: qpdf couldn't decrypt
    }
  }
  return pdfToImages(file, target as 'png' | 'jpeg' | 'webp', quality, s.imageMaxDim, onProgress, password, s.pdfImageScale);
}

async function convertPicture(file: File, target: string, { settings: s, quality, lang, askOcr, onProgress }: ConvertContext): Promise<Converted> {
  if (target === 'pdf') return one(await imageToPdf(file));
  // animated pipeline — keeps every frame; APNG preserves alpha
  if (target === 'apng' || target === 'gif') return one(await convertAnimImage(file, target));
  if (target === 'ico') return one(await convertToIco(file));
  if (target === 'txt') return one(await imageToText(file, ocrLangs(s.ocrLang, lang), askOcr, onProgress));
  return one(await convertImage(file, target as 'png' | 'jpeg' | 'webp', quality, s.imageMaxDim, s.imageTargetSize));
}

async function convertAv(file: File, target: string, ctx: ConvertContext): Promise<Blob> {
  if (!isEngineReady()) ctx.onEngine?.('loading');
  try {
    const blob = await convertMedia(
      file, target, ctx.settings, ctx.edit, ctx.onProgress,
      (received, total) => ctx.onEngineDownload?.(received, total),
      { maxBytes: ctx.settings.videoTargetSize, duration: ctx.duration },
    );
    ctx.onEngine?.('ready');
    return blob;
  } catch (e) {
    if (!isEngineReady()) ctx.onEngine?.('error');
    throw e;
  }
}
