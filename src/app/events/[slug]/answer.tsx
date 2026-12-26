'use client';

import type { Attendance } from '@prisma/client';
import { useRouter } from 'next/navigation';
import { send } from '@/lib/api';
import { Button } from '@/ui/button';
import { useSend } from '@/ui/use-send';

const answers: [Attendance, string][] = [
  ['GOING', 'I am going'],
  ['INTERESTED', 'Perhaps'],
];

/** Pressing what is pressed already takes it back. */
export function Answer({ slug, mine }: { slug: string; mine: Attendance | null }) {
  const router = useRouter();
  const { busy, error, run } = useSend();

  async function say(answer: Attendance) {
    const body = { answer: answer === mine ? null : answer };
    if (await run(() => send(`/api/events/${slug}/answer`, body, 'PUT'))) router.refresh();
  }

  return (
    <div role="group" aria-label="Are you going?" aria-busy={busy} className="flex flex-wrap gap-2">
      {answers.map(([answer, label]) => (
        <Button
          key={answer}
          look={answer === mine ? 'solid' : 'line'}
          aria-pressed={answer === mine}
          onClick={() => say(answer)}
        >
          {label}
        </Button>
      ))}
      <p role="alert" className="basis-full text-red empty:hidden">
        {error}
      </p>
    </div>
  );
}
