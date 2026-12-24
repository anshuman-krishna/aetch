/** Time zones and currencies come from the platform, so there is no list of ours to go stale. */

export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const timeZones = () => ['UTC', ...Intl.supportedValuesOf('timeZone')];

export function currencies(): Record<string, string> {
  const names = new Intl.DisplayNames('en', { type: 'currency' });
  return Object.fromEntries(
    Intl.supportedValuesOf('currency').map((code) => [code, `${code}, ${names.of(code)}`]),
  );
}

export const money = (amount: number, currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(
    amount,
  );
