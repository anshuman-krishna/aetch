import { Field } from '@/ui/field';
import { SendForm } from '@/ui/send-form';

const words = ['Never again', 'Not great', 'Fine', 'Good', 'Exactly right'];

export function ReviewForm({ id }: { id: string }) {
  return (
    <SendForm to={`/api/bookings/${id}/review`} submit="Say it" done="thank you">
      <fieldset>
        <legend className="sr-only">From one to five</legend>
        <div className="grid grid-cols-5 border border-ink">
          {words.map((word, i) => (
            <label
              key={word}
              title={word}
              className="grid min-h-12 cursor-pointer place-items-center border-r border-ink text-xl font-semibold last:border-0 hover:text-violet has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-violet"
            >
              <input
                type="radio"
                name="rating"
                value={i + 1}
                required
                aria-label={`${i + 1}, ${word.toLowerCase()}`}
                className="sr-only"
              />
              {i + 1}
            </label>
          ))}
        </div>
        <p className="mt-1 flex justify-between text-sm text-soft" aria-hidden="true">
          <span>{words[0].toLowerCase()}</span>
          <span>{words[4].toLowerCase()}</span>
        </p>
      </fieldset>
      <Field label="A few words for the next person">
        {(ids) => <textarea {...ids} name="body" rows={4} maxLength={2000} className="field" />}
      </Field>
    </SendForm>
  );
}
