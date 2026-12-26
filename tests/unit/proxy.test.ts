import { NextRequest } from 'next/server';
import { proxy } from '@/proxy';

const ask = (path: string) => proxy(new NextRequest(`http://localhost:3000${path}`));

test('every page gets a policy with a nonce of its own', () => {
  const [one, two] = [ask('/flash'), ask('/flash')].map(
    (res) => /'nonce-([^']+)'/.exec(res.headers.get('content-security-policy')!)?.[1],
  );
  expect(one).toBeTruthy();
  expect(one).not.toBe(two);
});

test('an address with a zero character in it goes no further', () => {
  expect(ask('/flash?q=%00').status).toBe(400);
  expect(ask('/flash?q=100%25').status).toBe(200);
});
