const ADDRESS = /https?:\/\/[^\s<>"']+/gi;

/**
 * Cuts a text into plain parts and web addresses, in turn: every second one is an address. A full
 * stop or bracket behind one belongs to the sentence.
 */
export function splitLinks(text: string): string[] {
  const parts: string[] = [];
  let at = 0;
  for (const { 0: raw, index } of text.matchAll(ADDRESS)) {
    const url = raw.replace(/[.,;:!?)\]]+$/, '');
    if (!URL.canParse(url)) continue;
    parts.push(text.slice(at, index), url);
    at = index + url.length;
  }
  return [...parts, text.slice(at)];
}
