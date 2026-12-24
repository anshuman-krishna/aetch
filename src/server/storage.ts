import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { env } from './env';
import { log } from './log';
import { presign } from './s3';

/**
 * Pictures live under `kind/id/size.webp`, on disk or in a bucket. Everything handed to these
 * functions was built by us, but a key still has to look like one before it touches a path.
 */
const KEY = /^[a-z]+\/[a-z0-9]{10,40}\/[a-z]+\.webp$/;

function assertKey(key: string) {
  if (!KEY.test(key)) throw new Error(`not a storage key: ${key}`);
}

const pathOf = (key: string) => resolve(env().STORAGE_DIR ?? '.data/files', key);

async function bucket(method: 'GET' | 'PUT' | 'DELETE', key: string, body?: Uint8Array) {
  const { S3_ENDPOINT, S3_BUCKET, S3_REGION, S3_ACCESS_KEY, S3_SECRET_KEY } = env();
  const url = presign(method, `${S3_ENDPOINT!.replace(/\/$/, '')}/${S3_BUCKET}/${key}`, {
    accessKey: S3_ACCESS_KEY!,
    secretKey: S3_SECRET_KEY!,
    region: S3_REGION,
  });
  return fetch(url, {
    method,
    body: body as BodyInit | undefined,
    signal: AbortSignal.timeout(20_000),
  });
}

/** One status covers a lot, so the reason a bucket gives in its answer goes along. */
async function refusal(res: Response) {
  const [, code = 'no reason given'] = /<Code>(\w+)<\/Code>/.exec(await res.text()) ?? [];
  return { status: res.status, code };
}

const failed = (doing: string, { status, code }: { status: number; code: string }) =>
  new Error(`${doing}, the bucket said ${status} (${code})`);

export async function store(key: string, bytes: Uint8Array): Promise<void> {
  assertKey(key);
  if (env().S3_BUCKET) {
    const res = await bucket('PUT', key, bytes);
    if (!res.ok) throw failed('storing a picture', await refusal(res));
    return;
  }
  const path = pathOf(key);
  await mkdir(dirname(path), { recursive: true });
  // written next to it and moved in, so nobody ever reads half a picture
  await writeFile(`${path}.part`, bytes);
  await rename(`${path}.part`, path);
}

export async function load(key: string): Promise<Uint8Array<ArrayBuffer> | null> {
  assertKey(key);
  if (env().S3_BUCKET) {
    const res = await bucket('GET', key);
    if (res.ok) return new Uint8Array(await res.arrayBuffer());
    if (res.status === 404) return null;
    const why = await refusal(res);
    // amazon says this instead of "not found" when our keys may not list the bucket
    if (why.status !== 403 || why.code !== 'AccessDenied') throw failed('reading a picture', why);
    log.warn({ key }, 'the bucket denied a picture, taking it for missing');
    return null;
  }
  try {
    // the folder is only known at run time, so the bundler must not go looking for it
    return new Uint8Array(await readFile(/* turbopackIgnore: true */ pathOf(key)));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}

export async function discard(key: string): Promise<void> {
  assertKey(key);
  if (!env().S3_BUCKET) return rm(pathOf(key), { force: true });
  const res = await bucket('DELETE', key);
  if (!res.ok && res.status !== 404) throw failed('deleting a picture', await refusal(res));
}
