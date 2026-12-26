import Link from 'next/link';
import { SESSION_DAYS } from '@/server/session';
import type { Note } from './notes';

const seen: [what: string, who: string][] = [
  ['Your mail address', 'You, and the people who keep order here'],
  ['Your name, picture and page, and what you hang up, say, like or review', 'Everybody'],
  [
    'What you pin, and what you tried on and kept',
    'You. A collection too, until you make it public',
  ],
  ['A request for a tattoo', 'The artist, and whoever runs the shop it is for'],
  ['A picture you send along with one', 'The artist, until the day after'],
  ['Messages', 'The two of you'],
  [
    'A drawing you described',
    'You. The words go to an image service, without your name but with a scrambled number that is always the same for you',
  ],
];

function Kept() {
  return (
    <>
      <p>This is what the program does with what it knows about you. It is not a contract.</p>

      <h2>While you only look around</h2>
      <p>
        Nothing is stored that says who you are. The photo you try a drawing on stays on your
        device. We count how often somebody asks for something, next to a scrambled form of their
        network address, so that nobody can knock a thousand times a minute. Those counts are thrown
        out every night.
      </p>
      <p>
        Nothing here is loaded from another site, and nobody follows you around. There is a cookie
        that keeps you signed in, one for day or night if you picked one, and a few that are only
        there for signing in.
      </p>

      <h2>With an account</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">What</th>
            <th scope="col">Who can see it</th>
          </tr>
        </thead>
        <tbody>
          {seen.map(([what, who]) => (
            <tr key={what}>
              <th scope="row">{what}</th>
              <td>{who}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Everybody means everybody, but search engines are asked to leave the wall and people’s pages
        alone.
      </p>
      <p>
        Messages are stored the way you typed them, so whoever runs the server could read them. Do
        not write anything in one that you would not put on a postcard.
      </p>
      <p>
        Every picture is taken apart and written again before it is stored. Where and when it was
        taken is gone after that.
      </p>

      <h2>How it goes away</h2>
      <ul>
        <li>What you take down is gone, the file as well.</li>
        <li>You are signed out {SESSION_DAYS} days after you signed in.</li>
        <li>News goes two months after you have read it, and after a year in any case.</li>
        <li>
          Delete your account in the <Link href="/settings">settings</Link> and all of it goes.
          Artists keep the day and the price of what they did for you, and a review stays on their
          page, both without your name. Whoever was still waiting for you hears by name that it is
          off. If a moderator ever had to step in, their log keeps that.
        </li>
      </ul>
    </>
  );
}

export const kept: Note = {
  slug: 'what-we-keep',
  title: 'What we keep',
  about: 'What is stored about you, who can see it, and how it goes away.',
  body: Kept,
};
