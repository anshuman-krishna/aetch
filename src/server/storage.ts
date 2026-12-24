import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { env } from './env';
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
  const res = await fetch(url, {
    method,
    body: body as BodyInit | undefined,
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok && res.status !== 404) throw new Error(`storage said ${res.status} to ${method}`);
  return res;
}

export async function store(key: string, bytes: Uint8Array): Promise<void> {
  assertKey(key);
  if (env().S3_BUCKET) {
    const res = await bucket('PUT', key, bytes);
    if (!res.ok) throw new Error(`storage said ${res.status}, does the bucket exist?`);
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
    return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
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
  if (env().S3_BUCKET) await bucket('DELETE', key);
  else await rm(pathOf(key), { force: true });
}
