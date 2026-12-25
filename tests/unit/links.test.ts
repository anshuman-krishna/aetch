import { splitLinks } from '@/lib/links';

test('addresses stand apart from the sentence around them', () => {
  expect(splitLinks('all of it is on https://example.com/a?b=1. come by!')).toEqual([
    'all of it is on ',
    'https://example.com/a?b=1',
    '. come by!',
  ]);
  expect(splitLinks('(http://example.com/moth) and HTTPS://example.com')).toEqual([
    '(',
    'http://example.com/moth',
    ') and ',
    'HTTPS://example.com',
    '',
  ]);
});

test('nothing is lost, whatever the text', () => {
  for (const text of [
    '',
    'no link',
    'https://',
    'a https://[ b',
    'ftp://example.com',
    '\nhttps://x\n',
  ])
    expect(splitLinks(text).join('')).toBe(text);
});

test('only the web counts as an address', () => {
  for (const text of ['ftp://example.com', 'mailto:a@example.com', 'https://', 'https://[ oh'])
    expect(splitLinks(text)).toEqual([text]);
});
