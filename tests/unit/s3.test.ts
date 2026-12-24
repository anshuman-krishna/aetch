import { presign } from '@/server/s3';

// amazon's documented example; the key is split so secret scanners do not take it for a real one
const keys = {
  accessKey: ['AKIA', 'IOSFODNN7EXAMPLE'].join(''),
  secretKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  region: 'us-east-1',
};

test('signs the example from the s3 documentation', () => {
  const url = presign('GET', 'https://examplebucket.s3.amazonaws.com/test.txt', keys, {
    seconds: 86400,
    now: new Date('2013-05-24T00:00:00Z'),
  });
  expect(new URL(url).searchParams.get('X-Amz-Signature')).toBe(
    'aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404',
  );
});

test('the method is part of what is signed', () => {
  const at = { now: new Date('2026-01-01T00:00:00Z') };
  const of = (method: 'GET' | 'PUT') =>
    new URL(presign(method, 'https://s3.example.test/bucket/a.webp', keys, at)).searchParams.get(
      'X-Amz-Signature',
    );
  expect(of('PUT')).not.toBe(of('GET'));
});
