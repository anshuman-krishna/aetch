'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { send } from '@/lib/api';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { SendForm } from '@/ui/send-form';
import { useSend } from '@/ui/use-send';

function CodeField({ label, hint }: { label: string; hint?: string }) {
  return (
    <Field label={label} hint={hint} className="max-w-xs">
      {(ids) => (
        <input
          {...ids}
          name="code"
          required
          autoComplete="one-time-code"
          spellCheck={false}
          className="field text-xl tracking-widest"
        />
      )}
    </Field>
  );
}

const codeIn = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  return { code: new FormData(event.currentTarget).get('code') };
};

function Codes({ codes }: { codes: string[] }) {
  return (
    <div className="grid gap-3">
      <h2 className="text-xl font-semibold">Write these down</h2>
      <p>
        Each one replaces a phone code once. They are shown now and never again, so keep them
        somewhere that is not your phone.
      </p>
      <ul className="grid grid-cols-2 gap-x-6 border border-ink bg-plate p-4 font-mono text-black max-sm:text-sm sm:w-fit">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
    </div>
  );
}

export function SetUp() {
  const { busy, error, run } = useSend();
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const router = useRouter();

  if (codes)
    return (
      <>
        <Codes codes={codes} />
        <Button onClick={() => router.refresh()} className="justify-self-start">
          I have them
        </Button>
      </>
    );

  if (!setup)
    return (
      <div className="flex flex-wrap items-center gap-4">
        <Button
          look="solid"
          disabled={busy}
          onClick={async () =>
            setSetup(
              (await run(() => send<{ secret: string; qr: string }>('/api/me/two-factor')))
                ?.answer ?? null,
            )
          }
        >
          Set it up
        </Button>
        <p role="status" className="text-red">
          {error}
        </p>
      </div>
    );

  return (
    <form
      className="grid gap-5"
      onSubmit={async (event) => {
        const body = codeIn(event);
        const result = await run(() =>
          send<{ recovery: string[] }>('/api/me/two-factor', body, 'PUT'),
        );
        if (result) setCodes(result.answer.recovery);
      }}
    >
      <ol className="grid list-decimal gap-5 pl-5">
        <li>
          Scan this with an authenticator app, or type the key into it.
          <div
            className="mt-3 size-48 border border-ink bg-white [&>svg]:size-full"
            // the svg is drawn by our own server from the key next to it
            dangerouslySetInnerHTML={{ __html: setup.qr }}
          />
          <code className="mt-2 block text-sm break-all">{setup.secret}</code>
        </li>
        <li>
          <CodeField label="Then type the six digits it shows" />
        </li>
      </ol>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" look="solid" disabled={busy}>
          Turn it on
        </Button>
        <p role="status" className="text-red">
          {error}
        </p>
      </div>
    </form>
  );
}

export function RecoveryCodes() {
  const { busy, error, run } = useSend();
  const [codes, setCodes] = useState<string[] | null>(null);
  if (codes) return <Codes codes={codes} />;
  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        const body = codeIn(event);
        const result = await run(() =>
          send<{ recovery: string[] }>('/api/me/two-factor/recovery', body),
        );
        if (result) setCodes(result.answer.recovery);
      }}
    >
      <CodeField
        label="New recovery codes"
        hint="Type a code to get ten new ones. The old ones stop working."
      />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={busy}>
          Make new codes
        </Button>
        <p role="status" className="text-red">
          {error}
        </p>
      </div>
    </form>
  );
}

export function TurnOff() {
  return (
    <SendForm
      to="/api/me/two-factor"
      method="DELETE"
      submit="Turn it off"
      look="red"
      done="it is off"
    >
      <CodeField label="Turn it off" hint="This takes a code too." />
    </SendForm>
  );
}
