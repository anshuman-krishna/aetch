import Link from 'next/link';
import type { ReactNode } from 'react';
import { db } from '@/server/db';
import { onTheWall, pinnedBy, plateFields } from '@/server/flash';
import { viewer } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { PlateWall } from '@/ui/plate';
import { Arm } from './arm';
import { Journey } from './journey';
import { fromWall, houseDrawing, wanted } from './try-on/drawing';

const answers: [string, ReactNode][] = [
  [
    'Do I need an account?',
    'Not to look around, to try things on or to print a stencil. You do to pin a drawing, keep a picture, write to somebody or ask for a time. A mail address is enough, there is no password.',
  ],
  [
    'Where does the photo of me go?',
    'Nowhere. The try-on runs in your browser, and the photo stays on your device. If you press “Keep it”, the finished picture goes to your account, and only you can see it. Send it along with a booking and the artist can too, until the day after.',
  ],
  [
    'Is the size right?',
    'It is as right as the measuring. Put a tape round your arm, or lay a coin or a card next to it, and every centimetre in the picture is one on you. The stencil prints at that size, with a ruler next to it to check.',
  ],
  [
    'What does it cost?',
    'Aetch takes nothing, and no money goes through it. Artists say what an hour with them costs, you see an estimate before you ask, and you pay in the shop.',
  ],
  [
    'I tattoo. What is in it for me?',
    <>
      A wall for your flash, a page with your hours, and a book nobody can double-book. Requests
      come with the drawing, the place, the size and a picture of it on the skin.{' '}
      <Link href="/welcome/artist" className="link">
        Open an artist page
      </Link>
      .
    </>,
  ],
  [
    'And our shop?',
    <>
      A page with everybody who works there and what they draw, on the map, with the bookings of the
      whole house in one list. Nobody is added without saying yes.{' '}
      <Link href="/welcome/shop" className="link">
        Put it on the map
      </Link>
      .
    </>,
  ],
];

export default async function Home() {
  const flash = { ...onTheWall, kind: 'FLASH' } as const;
  const [me, newest, liked] = await Promise.all([
    viewer(),
    db.design.findMany({
      where: flash,
      select: plateFields,
      orderBy: { number: 'desc' },
      take: 12,
    }),
    db.design.findMany({
      where: flash,
      select: wanted,
      orderBy: [{ pinCount: 'desc' }, { number: 'desc' }],
      take: 6,
    }),
  ]);
  const pins = await pinnedBy(me, newest);
  const example = liked.find(({ oneOff }) => !oneOff);

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[86rem] border-ink bg-paper max-sm:border-y sm:mb-10 sm:border"
    >
      <Arm drawings={liked.length ? liked.map(fromWall) : [houseDrawing]}>
        <h1 className="gothic text-6xl sm:text-8xl">Try it on before it is for good</h1>
        <p className="mt-4 max-w-xl text-lg">
          Drawings by people who tattoo, on your own arm at their real size, bent round it and in
          its light. Then print the stencil, or ask the one who drew it for a time.
        </p>
      </Arm>
      {example && <Journey design={example} widthCm={Math.max(9, example.minWidthCm ?? 0)} />}
      {newest.length > 0 && (
        <section aria-labelledby="new" className="border-b border-ink">
          <h2
            id="new"
            className="flex items-baseline justify-between gap-4 border-b border-hair px-4 py-3 sm:px-6"
          >
            <span className="text-xl font-semibold">New on the wall</span>
            <Link href="/flash" className="link text-sm">
              All of it
            </Link>
          </h2>
          <PlateWall designs={newest} pins={pins} signedIn={!!me} />
        </section>
      )}
      <section aria-labelledby="questions" className="p-4 sm:p-6">
        <h2 id="questions" className="mb-4 text-xl font-semibold">
          Questions
        </h2>
        <dl className="grid gap-x-12 gap-y-6 md:grid-cols-2">
          {answers.map(([question, answer]) => (
            <div key={question}>
              <dt className="font-semibold">{question}</dt>
              <dd className="max-w-prose text-soft">{answer}</dd>
            </div>
          ))}
        </dl>
        {!me && (
          <ButtonLink href="/sign-in" className="mt-6">
            Sign in
          </ButtonLink>
        )}
      </section>
    </main>
  );
}
