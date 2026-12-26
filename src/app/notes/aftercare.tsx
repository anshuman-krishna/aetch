import type { Note } from './notes';

function Aftercare() {
  return (
    <>
      <p>
        A fresh tattoo is a wound. Do what your artist tells you, because they know what they put on
        it. There is no one right way to look after it; this is the part dermatologists agree on.
      </p>

      <h2>Keep it clean</h2>
      <ul>
        <li>Wash your hands before you touch it, every time.</li>
        <li>Showers are fine. Plenty of water, a little soap without perfume, and rinse well.</li>
        <li>Dab it dry with a clean towel or kitchen paper, or let the air do it. Do not rub.</li>
        <li>Clothes and sheets that lie on it have to be clean too.</li>
      </ul>

      <h2>With a film on it</h2>
      <p>
        A film can stay on for a day or for several, as long as it sits comfortably and nothing
        leaks. If something does, take it off, wash and dry the skin, and put on a new one. Once the
        skin has closed it needs no other.
      </p>

      <h2>Without one</h2>
      <p>
        A thin layer of the ointment your artist gave you, two or three times a day for the first
        two or three days, under a dressing that does not stick. When it stops weeping, leave the
        dressing off. Keep the skin soft with a plain cream until the last scab is gone.
      </p>

      <h2>Leave alone</h2>
      <ul>
        <li>Scabs and loose skin. They come off by themselves.</li>
        <li>Baths, pools, the sea and the sauna, until it has closed.</li>
        <li>Sport and tight clothes that rub on it.</li>
        <li>Disinfectant and antibiotic cream, unless a doctor says so.</li>
        <li>The sun, for several months. Clothes are the best cover.</li>
        <li>A long flight right after a big piece, because it swells.</li>
      </ul>

      <h2>What is normal</h2>
      <ul>
        <li>It is warm and tender for hours, or for days.</li>
        <li>Clear or pink fluid with ink in it comes out for the first few days.</li>
        <li>It is red and a little swollen, and less so every day.</li>
        <li>
          You feel feverish in the first twelve hours after a big one. The next day that is gone,
          and if it is not, see below.
        </li>
        <li>The skin peels in the first weeks.</li>
      </ul>

      <h2>When to see a doctor</h2>
      <ul>
        <li>It weeps more instead of less, or what comes out is yellow, green or smells.</li>
        <li>The redness spreads, or it hurts, throbs and burns more than the day before.</li>
        <li>
          <strong>
            Red lines run away from it, or you have a high fever, or any fever that is still there
            the next day or comes back like a flu: go now, not tomorrow. That can be blood
            poisoning.
          </strong>
        </li>
      </ul>
      <p>
        A rash that itches, with small blisters, can come from what you put on it. Stop using all of
        it and ask a doctor. Tell your artist as well, whatever it was: they know which ink they
        used.
      </p>

      <h2>After that</h2>
      <p>
        Sunscreen keeps a tattoo dark: SPF 30 or more, and again every two hours. On dry skin use a
        lotion made with water, because petroleum jelly can make ink fade. If the skin in it or
        around it changes, even years later, show it to a dermatologist.
      </p>
    </>
  );
}

export const aftercare: Note = {
  slug: 'aftercare',
  title: 'The first weeks',
  about: 'How to look after a fresh tattoo, what is normal, and when to see a doctor.',
  body: Aftercare,
  sources: [
    [
      'Tattoo aftercare, European Academy of Dermatology and Venereology, 2021',
      'https://eadv.org/wp-content/uploads/2023/04/EADV-TATTOO-Tattoo-Aftercare.pdf',
    ],
    [
      'Caring for tattooed skin, American Academy of Dermatology',
      'https://www.aad.org/public/everyday-care/skin-care-basics/tattoos/caring-for-tattooed-skin',
    ],
  ],
};
