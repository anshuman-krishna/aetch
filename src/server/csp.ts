/** What a page may load. Nothing here comes from another host, so nothing else is allowed. */
export function contentPolicy(nonce: string, dev = false): string {
  const rules: Record<string, string> = {
    'default-src': "'self'",
    // react's dev build evaluates code to rebuild stack traces
    'script-src': `'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    'style-src': dev ? "'self' 'unsafe-inline'" : `'self' 'nonce-${nonce}'`,
    // style="" attributes only: positions and sizes that react works out
    'style-src-attr': "'unsafe-inline'",
    'img-src': "'self' blob: data:",
    'font-src': "'self'",
    'connect-src': dev ? "'self' ws:" : "'self'",
    'frame-ancestors': "'none'",
    'base-uri': "'none'",
    'object-src': "'none'",
    'form-action': "'self'",
  };
  return Object.entries(rules)
    .map(([name, value]) => `${name} ${value}`)
    .join('; ');
}
