import { NextResponse, type NextRequest } from 'next/server';
import { contentPolicy } from './server/csp';

/** Gives every page a fresh nonce. Who may see a page is the page's own business. */
export function proxy(req: NextRequest) {
  const policy = contentPolicy(btoa(crypto.randomUUID()), process.env.NODE_ENV === 'development');
  const headers = new Headers(req.headers);
  // next reads the nonce for its own scripts from this header
  headers.set('content-security-policy', policy);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('content-security-policy', policy);
  return res;
}

export const config = {
  matcher: ['/((?!api/|files/|art/|_next/|.*\\.(?:svg|png|ico|txt|xml|webmanifest)$).*)'],
};
