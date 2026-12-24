const base = () =>
  new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://aetch:aetch@localhost:5433/aetch_test');

/** The url of the template, which every worker's own database is copied from. */
export function templateDatabase(): URL {
  const url = base();
  // these databases are dropped and rebuilt, so refuse a name that looks like real data
  if (!/^\/\w*test\w*$/.test(url.pathname))
    throw new Error(`TEST_DATABASE_URL has to name a test database, not ${url.pathname.slice(1)}`);
  return url;
}

export function workerDatabase(worker: string): string {
  const url = templateDatabase();
  url.pathname += `_${worker}`;
  return url.href;
}
