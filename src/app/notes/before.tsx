import Link from 'next/link';
import { estimate, inHours, sitting } from '@/lib/estimate';
import type { Note } from './notes';

const sizes = [
  [5, 'a matchbox'],
  [11, 'the back of a hand'],
  [17, 'half a forearm'],
  [27, 'most of a thigh'],
] as const;

function Before() {
  return (
    <>
      <h2>Look at old work</h2>
      <p>
        Every tattoo looks good on the photo that is taken right after. Ask to see some that are a
        few years old, or start with the ones people here have tagged{' '}
        <Link href="/wall/tagged/healed">healed</Link>. They show what somebody’s lines do later.
      </p>
      <p>
        Then ask the dull questions: how long it will take, what it costs when it takes longer, and
        what happens when a bit of it heals badly. Many artists touch up their own work for free,
        but not all of them do.
      </p>

      <h2>Where on the body</h2>
      <p>
        Not over a mole. A tattoo hides the changes a doctor looks for, and dermatologists advise
        against the scar of a mole that was taken out as well. If you have a lot of moles, or skin
        that flares up, show the place to one of them before you book.
      </p>
      <p>
        Fingers, hands and feet lose ink sooner than a back or a thigh. Put the drawing on{' '}
        <Link href="/try-on">a photo of yourself</Link> and look at it from as far away as other
        people stand.
      </p>

      <h2>How long it takes</h2>
      <table>
        <caption>Black ink and some detail, on skin that is easy to work on</caption>
        <thead>
          <tr>
            <th scope="col">Size</th>
            <th scope="col">About as big as</th>
            <th scope="col">Time in the chair</th>
          </tr>
        </thead>
        <tbody>
          {sizes.map(([cm, like]) => {
            const guess = estimate({ widthCm: cm, heightCm: cm });
            const { sittings } = sitting(guess.hours);
            return (
              <tr key={cm}>
                <th scope="row">
                  {cm} × {cm} cm
                </th>
                <td>{like}</td>
                <td>
                  {inHours(guess)}
                  {sittings > 1 && ', more than one day'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        Colour, fine detail and places like ribs or fingers take longer. When you ask for a time we
        work it out for your drawing, and what the artist says always wins.
      </p>

      <h2>On the day</h2>
      <ul>
        <li>Eat properly an hour or so before, and bring something sweet for the long ones.</li>
        <li>No alcohol the evening before, and none on the day.</li>
        <li>Wear something loose that leaves the place free and may get ink on it.</li>
        <li>
          Tell them what you take and what you react to: blood thinners, plasters, latex, metals. If
          you are pregnant or being treated for something, ask your doctor before you book.
        </li>
        <li>Bring something that says how old you are. They have to ask.</li>
      </ul>

      <h2>In the chair</h2>
      <p>
        Needles come out of a sealed packet while you watch. The ink goes into small cups that are
        only for you, and gloves are changed when they have touched something else. You may ask
        about any of this, and you may leave.
      </p>
      <p>
        Look at the stencil in a mirror, standing up, the way you normally stand. Wiping it off and
        putting it on again takes a few minutes. Say so when you need a break, too: it is easier to
        draw on somebody who breathes.
      </p>
    </>
  );
}

export const before: Note = {
  slug: 'before-your-first-tattoo',
  title: 'Before the first one',
  about: 'Whom to ask, where to put it, how long it takes and what to do on the day.',
  body: Before,
  sources: [
    [
      'Tattoos and moles, European Academy of Dermatology and Venereology, 2024',
      'https://eadv.org/wp-content/uploads/2024/05/EADV-TATTOO-Tatoos-and-moles.pdf',
    ],
    [
      'Think before you ink, U.S. Food and Drug Administration',
      'https://www.fda.gov/consumers/consumer-updates/think-you-ink-are-tattoos-safe',
    ],
  ],
};
