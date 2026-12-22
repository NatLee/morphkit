/** How long a download link's blob: URL stays alive: the browser reads it after the click returns. */
const REVOKE_MS = 10_000;

/** Characters Windows, macOS or Linux refuse in a file name. */
const FORBIDDEN = /[\\/:*?"<>|]/g;

/** A name typed by the user, made safe to use as a file name. */
export function safeFileName(name: string, fallback: string): string {
  return name.replace(FORBIDDEN, '_').trim() || fallback;
}

/** Hand a file to the browser's download. */
export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), REVOKE_MS);
}
