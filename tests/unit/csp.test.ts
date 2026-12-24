import { contentPolicy } from '@/server/csp';

const rule = (policy: string, name: string) =>
  policy.split('; ').find((part) => part.startsWith(`${name} `));

test('a live page only runs scripts that carry the nonce', () => {
  const policy = contentPolicy('abc');
  expect(rule(policy, 'script-src')).toBe("script-src 'self' 'nonce-abc' 'strict-dynamic'");
  expect(rule(policy, 'style-src')).not.toContain('unsafe');
  expect(policy).not.toMatch(/https?:|unsafe-eval|\*/);
});

test.each(['connect-src', 'img-src', 'font-src', 'form-action'])(
  '%s stays on this site',
  (name) => {
    expect(rule(contentPolicy('abc'), name)).toMatch(new RegExp(`^${name} 'self'( blob: data:)?$`));
  },
);

test.each(['frame-ancestors', 'base-uri', 'object-src'])('%s is closed', (name) => {
  expect(rule(contentPolicy('abc'), name)).toBe(`${name} 'none'`);
});
