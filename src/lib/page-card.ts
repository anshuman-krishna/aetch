const names: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

const MOST_TAGS = 200;

/** Text the way a reader sees it: entities resolved, one space where there were many. */
const plain = (html: string) =>
  html
    .replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|(\w{2,8}));/gi, (all, hex, decimal, name) => {
      if (name) return names[name.toLowerCase()] ?? all;
      const code = hex ? parseInt(hex, 16) : Number(decimal);
      return code >= 32 && code < 0x110000 ? String.fromCodePoint(code) : '';
    })
    .replace(/[\s\p{Cc}]+/gu, ' ')
    .trim();

const attribute = (tag: string, name: string) => {
  const found = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
  return found?.[1] ?? found?.[2] ?? found?.[3];
};

/** What a web page calls itself, for the card under a post. Null when it does not say. */
export function readCard(html: string): { title: string; description: string | null } | null {
  const said = new Map<string, string>();
  let left = MOST_TAGS;
  // stops at the next "<" as well: on a page of unclosed tags every one of them would otherwise be
  // read to the end
  for (const [tag] of html.matchAll(/<meta\s[^<>]*>/gi)) {
    if (!left--) break;
    const name = (attribute(tag, 'property') ?? attribute(tag, 'name'))?.toLowerCase();
    const content = attribute(tag, 'content');
    // the first one counts, what comes further down may be quoted from somewhere
    if (name && content && !said.has(name)) said.set(name, plain(content));
  }
  const title =
    said.get('og:title') || plain(/<title[^<>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? '');
  if (!title) return null;
  const description = said.get('og:description') || said.get('description');
  return { title: title.slice(0, 160), description: description?.slice(0, 280) || null };
}
