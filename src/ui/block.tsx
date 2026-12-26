import { Popover } from './popover';
import { SendForm } from './send-form';

/** The way out of hearing from somebody. */
export function Block({
  username,
  name,
  className = 'top-full right-0 mt-2',
}: {
  username: string;
  name: string;
  /** where the question opens */
  className?: string;
}) {
  return (
    <Popover
      button="No more from them"
      buttonClass="cursor-pointer text-sm text-soft underline underline-offset-4 hover:text-red"
      panelClass={`w-80 max-w-[calc(100vw-2rem)] text-left ${className}`}
    >
      <SendForm
        to={`/api/people/${username}/block`}
        method="PUT"
        submit="No more"
        look="red"
        done=""
        className="grid gap-3 p-4"
      >
        <p>
          Nothing new goes back and forth between you and {name}: no messages, no requests for a
          time, no follows, likes or comments. All they are told is that you are not taking any.
        </p>
        <p className="text-soft">
          Requests between you that nobody has answered fall away. Bookings that stand stay, and
          both of you can still cancel them.
        </p>
      </SendForm>
    </Popover>
  );
}

export const LetIn = ({ username }: { username: string }) => (
  <SendForm
    to={`/api/people/${username}/block`}
    method="DELETE"
    submit="Let them in again"
    look="line"
    done=""
    className=""
  />
);
