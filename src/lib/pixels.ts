import type { Pixels } from '@/stencil/lines';

const canvas = (width: number, height: number) => {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  return el;
};

async function open(source: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (!source.type.startsWith('image/svg')) return createImageBitmap(source);
  // a bitmap of a vector drawing comes out empty, but an image element knows how to draw itself
  const image = new Image();
  image.src = URL.createObjectURL(source);
  await image.decode().finally(() => URL.revokeObjectURL(image.src));
  return image;
}

/** Reads a picture in the browser. Nothing is sent anywhere. */
export async function readPicture(source: Blob, longest: number): Promise<Pixels> {
  const picture = await open(source).catch(() => null);
  const vector = picture instanceof HTMLImageElement;
  const [w, h] = vector
    ? [picture.naturalWidth, picture.naturalHeight]
    : [picture?.width, picture?.height];
  if (!picture || !w || !h)
    throw new Error('this browser cannot read that picture. a jpeg or png always works');

  const scale = longest / Math.max(w, h);
  const fit = vector ? scale : Math.min(1, scale);
  const [width, height] = [Math.max(1, Math.round(w * fit)), Math.max(1, Math.round(h * fit))];
  const ctx = canvas(width, height).getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(picture, 0, 0, width, height);
  if (!vector) picture.close();
  return { width, height, data: ctx.getImageData(0, 0, width, height).data };
}

export async function toBlob({ width, height, data }: Pixels, type = 'image/jpeg'): Promise<Blob> {
  const el = canvas(width, height);
  el.getContext('2d')!.putImageData(
    new ImageData(new Uint8ClampedArray(data), width, height),
    0,
    0,
  );
  return new Promise((done, fail) =>
    el.toBlob(
      (blob) => (blob ? done(blob) : fail(new Error('the picture did not fit in memory'))),
      type,
      0.92,
    ),
  );
}

export function download(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
}
