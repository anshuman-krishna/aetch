/** Where to go after signing in, as long as that is a path on this site. */
export function safeNext(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/')) return '/';
  const base = 'http://here';
  const url = URL.canParse(value, base) ? new URL(value, base) : null;
  // "//evil.example" and "/\evil.example" parse as another host
  return url?.origin === base ? url.pathname + url.search : '/';
}

export const withNext = (path: string, next: string) =>
  next === '/' ? path : `${path}?next=${encodeURIComponent(next)}`;
