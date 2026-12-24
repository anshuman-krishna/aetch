/** Uploads exist in two sizes, made when they came in, so nothing is resized on request. */
export default function imageLoader({ src, width }: { src: string; width: number }): string {
  return src.startsWith('/files/') && width <= 480 ? src.replace(/\/full$/, '/thumb') : src;
}
