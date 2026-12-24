/** Calls our own api. Whatever goes wrong comes out as an Error whose message can be shown. */
export async function send<T = undefined>(
  path: string,
  body?: unknown,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'POST',
): Promise<T> {
  const form = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      ...(body !== undefined && { body: form ? body : JSON.stringify(body) }),
      ...(body !== undefined && !form && { headers: { 'content-type': 'application/json' } }),
    });
  } catch {
    throw new Error('no connection right now, nothing was changed');
  }
  const json = res.headers.get('content-type')?.startsWith('application/json');
  const answer = json ? await res.json() : undefined;
  if (!res.ok) throw new Error(answer?.error ?? `that did not work (${res.status})`);
  return answer as T;
}
