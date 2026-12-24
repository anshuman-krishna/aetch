/**
 * Uploads exist in two sizes, made when they came in, so nothing is resized on request. Pages ask
 * for `/files/kind/id` and get the size that fits.
 */
export default function imageLoader({ src, width }: { src: string; width: number }): string {
  return src.startsWith('/files/') ? `${src}/${width <= 480 ? 'thumb' : 'full'}` : src;
}
