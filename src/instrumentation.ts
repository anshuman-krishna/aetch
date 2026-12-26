/** Runs when the server starts, so a missing setting shows there and not on somebody's page. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { env } = await import('@/server/env');
  env();
}
