import { viewer } from '@/server/viewer';

export default async function Home() {
  const me = await viewer();
  return <main>{me ? `signed in as ${me.username}` : 'not signed in'}</main>;
}
