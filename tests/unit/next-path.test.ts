import { safeNext, withNext } from '@/lib/next-path';

test.each(['/', '/flash', '/flash?style=JAPANESE&page=2', '/a//b'])('%s is fine', (path) => {
  expect(safeNext(path)).toBe(path);
});

test.each([
  'https://evil.example',
  '//evil.example',
  '/\\evil.example',
  '/\t/evil.example',
  'javascript:alert(1)',
  'flash',
  '',
  undefined,
  ['/flash'],
])('%p leads home', (path) => {
  expect(safeNext(path)).toBe('/');
});

test('a path is only carried along when it says something', () => {
  expect(withNext('/sign-in', '/')).toBe('/sign-in');
  expect(withNext('/sign-in', '/a?b=c')).toBe('/sign-in?next=%2Fa%3Fb%3Dc');
});
