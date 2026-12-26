import type { ReportTarget } from '@prisma/client';
import { Field } from './field';
import { Icon } from './icons';
import { Popover } from './popover';
import { SendForm } from './send-form';

/** Tells whoever runs the place about something. */
export function Report({
  target,
  id,
  what,
  className = 'top-full right-0 mt-2',
}: {
  target: ReportTarget;
  id: string;
  what: string;
  /** where the form opens */
  className?: string;
}) {
  return (
    <Popover
      buttonClass="cursor-pointer p-2 text-soft hover:text-red"
      panelClass={`w-72 max-w-[calc(100vw-2rem)] ${className}`}
      button={
        <>
          <Icon name="flag" />
          <span className="sr-only">Report {what}</span>
        </>
      }
    >
      <SendForm
        to="/api/reports"
        submit="Report it"
        look="red"
        done="Thank you, somebody will look at it."
        clear
        className="grid gap-3 p-4"
      >
        <input type="hidden" name="target" value={target} />
        <input type="hidden" name="id" value={id} />
        <Field label="What is wrong with it">
          {(ids) => (
            <textarea {...ids} name="reason" rows={3} maxLength={1000} required className="field" />
          )}
        </Field>
      </SendForm>
    </Popover>
  );
}
