import type { Metadata } from 'next';
import { requireArtist } from '@/server/viewer';
import { Page } from '@/ui/page';
import { PictureInput } from '@/ui/picture-input';
import { SendForm } from '@/ui/send-form';
import { DesignFields } from '../design-fields';

export const metadata: Metadata = { title: 'Hang something up' };

const kinds = {
  FLASH: ['A drawing', 'People can try it on, print the stencil and book it.'],
  WORK: ['A finished tattoo', 'A photo for your portfolio.'],
};

export default async function NewDesign() {
  await requireArtist('/studio/flash/new');
  return (
    <Page narrow title="Hang something up">
      <SendForm to="/api/designs" files submit="Hang it up" className="grid gap-6 p-4 sm:p-6">
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="caps mb-2">What is it?</legend>
          {Object.entries(kinds).map(([value, [label, note]]) => (
            <label
              key={value}
              className="cursor-pointer border border-soft p-3 hover:border-ink has-checked:border-violet has-checked:outline-1 has-checked:outline-violet has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="kind"
                value={value}
                defaultChecked={value === 'FLASH'}
                className="mr-2 accent-violet"
              />
              <span className="font-semibold">{label}</span>
              <span className="block text-sm text-soft">{note}</span>
            </label>
          ))}
        </fieldset>
        <PictureInput
          label="Picture"
          required
          hint="A jpeg, png, webp or avif of up to 15 MB. Where and when it was taken is removed."
        />
        <DesignFields />
      </SendForm>
    </Page>
  );
}
