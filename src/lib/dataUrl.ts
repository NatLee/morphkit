/**
 * Blobs as text, for the parts of a project that live inside its record (page drawings, edited
 * pictures, a watermark logo). A blob never changes, so each is encoded once however often the
 * project is saved.
 */
const known = new WeakMap<Blob, string>();

export async function toDataUrl(blob: Blob): Promise<string> {
  const hit = known.get(blob);
  if (hit) return hit;
  const url = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
  known.set(blob, url);
  return url;
}

export async function fromDataUrl(url: string): Promise<Blob> {
  const blob = await (await fetch(url)).blob();
  known.set(blob, url);
  return blob;
}
