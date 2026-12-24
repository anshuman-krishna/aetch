import { createHash, createHmac } from 'node:crypto';

export interface S3Keys {
  accessKey: string;
  secretKey: string;
  region: string;
}

const hmac = (key: string | Buffer, text: string) =>
  createHmac('sha256', key).update(text).digest();

/**
 * A url that allows one request on one object for a while (aws signature version 4). Working from
 * the full url keeps it the same for amazon, r2 and minio.
 */
export function presign(
  method: 'GET' | 'PUT' | 'DELETE',
  url: string,
  { accessKey, secretKey, region }: S3Keys,
  { seconds = 60, now = new Date() } = {},
): string {
  const target = new URL(url);
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const day = stamp.slice(0, 8);
  const scope = `${day}/${region}/s3/aws4_request`;

  const query = Object.entries({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKey}/${scope}`,
    'X-Amz-Date': stamp,
    'X-Amz-Expires': String(seconds),
    'X-Amz-SignedHeaders': 'host',
  })
    .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
    .join('&');
  const asked = [
    method,
    target.pathname,
    query,
    `host:${target.host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ];
  const digest = createHash('sha256').update(asked.join('\n')).digest('hex');

  const signingKey = [day, region, 's3', 'aws4_request'].reduce<string | Buffer>(
    hmac,
    `AWS4${secretKey}`,
  );
  const signature = hmac(
    signingKey,
    ['AWS4-HMAC-SHA256', stamp, scope, digest].join('\n'),
  ).toString('hex');
  return `${target.origin}${target.pathname}?${query}&X-Amz-Signature=${signature}`;
}
