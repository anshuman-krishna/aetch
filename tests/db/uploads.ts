import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

/** Pictures of the tests in this file go to a folder of their own, gone when they are done. */
export function ownFolder() {
  let dir: string;
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'aetch-'));
    process.env.STORAGE_DIR = dir;
  });
  afterAll(() => rm(dir, { recursive: true, force: true }));
}

/** What our own forms send when there is a picture in them. */
export function upload(fields: object, file?: Uint8Array) {
  const form = new FormData();
  form.set('fields', JSON.stringify(fields));
  if (file) form.set('file', new Blob([file as BlobPart]));
  return form;
}

export const aPicture = (width = 300, height = 200) =>
  sharp({ create: { width, height, channels: 3, background: '#fff' } })
    .png()
    .toBuffer();
