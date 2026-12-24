import { base32, codeAt, matchingStep, newSecret, otpauthUri, stepAt } from '@/server/totp';

// appendix b of rfc 6238, last six digits: the secret is the ascii text 12345678901234567890
const secret = base32(Buffer.from('12345678901234567890'));

test.each([
  [59, '287082'],
  [1111111109, '081804'],
  [1111111111, '050471'],
  [1234567890, '005924'],
  [2000000000, '279037'],
  [20000000000, '353130'],
])('matches the published code at second %i', (second, code) => {
  expect(codeAt(secret, stepAt(second * 1000))).toBe(code);
});

test('a fresh secret holds 160 bits', () => {
  expect(newSecret()).toMatch(/^[A-Z2-7]{32}$/);
});

describe('matchingStep', () => {
  const now = 1_700_000_000_000;
  const step = stepAt(now);

  test('takes the current code and one step either side', () => {
    for (const drift of [-1, 0, 1])
      expect(matchingStep(secret, codeAt(secret, step + drift), now)).toBe(step + drift);
  });

  test('refuses codes from two steps away', () => {
    expect(matchingStep(secret, codeAt(secret, step - 2), now)).toBeNull();
    expect(matchingStep(secret, codeAt(secret, step + 2), now)).toBeNull();
  });

  test.each(['abcdef', '123', '1234567', '12 456', ''])('refuses %p', (code) => {
    expect(matchingStep(secret, code, now)).toBeNull();
  });
});

test('the qr code names the site and the account', () => {
  expect(otpauthUri('ABC', 'a@b.test')).toBe(
    'otpauth://totp/aetch%3Aa%40b.test?secret=ABC&issuer=aetch',
  );
});
