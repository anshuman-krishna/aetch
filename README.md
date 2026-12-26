## aetch

alright, so a freelance client recently asked me, "what if someone could see a tattoo on their body before actually getting it done?"
that one question turned into this. you find a drawing, wear it on a photo of your own arm at its real size, print the stencil, and book the person who drew it. it started as a quick idea and kept growing because the problem space kept growing.

![a stag beetle on a forearm, 9 cm wide, next to sliders for its size, its angle and the years](docs/try-on.webp)

### running it

node 22.12 or newer, and docker for postgres.

```
npm install
npm run setup
npm run dev
```

setup writes a `.env`, starts postgres on port 5433 so it stays out of the way of one you already have, makes the tables and fills them with a small made-up world: 15 people, 4 shops, their flash, bookings in every state, a few conversations. no docker? put any postgres (15 or newer, on a role that may create extensions) into `.env` and run setup again.

then open http://localhost:3000/sign-in/dev and pick somebody. noor has bookings and messages, tomas is an artist with a shop, ida is the admin. that page only exists in the development server, a production build does not contain it. signing in the normal way works too: without a mail server the link is printed in the terminal. if port 3000 is taken: `npm run dev -- -p 3001`, and the same number in `APP_URL`.

all the artwork is drawn in code (`src/flash-art`), and so are the arms. nobody's skin, nobody's flash.

### the try-on

this is the part i care about most. all of it runs in the browser, and the photo never leaves the device unless you press "keep it".

- you measure once (round the arm, or with a coin or a card next to it) and from then on every centimetre in the picture is one on you.
- the drawing is bent round the arm, takes the light and the folds of the photo, and loses its white paper. the years slider shows what fifteen summers do to a fine line.
- the stencil comes out as a pdf at true size with a ruler on it, in transfer violet, mirrored if you want it.

the maths for this is in `src/tryon` and `src/stencil`, plain functions with tests, no canvas in sight.

![the flash wall, most pinned first](docs/flash.webp)

### the rest

flash hangs on a wall with plate numbers, and one-offs are gone once somebody has them. artists have a page with their hours, finished work, reviews and an hourly rate. shops have a page, a team that has to say yes, and a spot on a map that is drawn here and not loaded from anywhere. there is a wall for posts, messages that arrive without a reload, notes about aftercare, a list of conventions, and a page where you describe a tattoo and get a first drawing of it. artists see which of their drawings people stop at. anybody can close the door on somebody, report something, or delete their account with everything in it.

![asking an artist for a time: what, how wide, where, and when they are free](docs/book.webp)

booking works in the artist's time zone. asking for a time holds it for three days, and nobody else can have it. that is not a promise in the code but an exclusion constraint in postgres, and there is a test where twenty people press the button at once.

### a few things worth knowing before you read the code

- every handler under `src/app/api` goes through `route()` in `src/server/route.ts`, which wants to know who may call it before it does anything. a test walks the folder and fails when one does not.
- there is no redis, no queue and no socket server. rate limits, locks and "something is new for you" all live in postgres (`LISTEN`/`NOTIFY` and one server-sent stream per page).
- uploads are decoded and written again, so where and when a picture was taken is gone, and so is anything hidden behind it.
- sessions are stored hashed and can be ended from the settings, two-factor is asked for at every sign-in once it is on, and every page only runs scripts of its own. not claiming it's bulletproof, but it's not an afterthought either.
- prices on the site are estimates. no money goes through it.

### putting it online

`.env.example` says what each value is for. in production it wants a database, `AUTH_SECRET`, somewhere for pictures (any s3-compatible bucket, or `STORAGE_DIR` on a disk that stays), and a way to sign in (`SMTP_URL`, google, or both). it refuses to start when one is missing.

- run `npm run db:deploy` before starting a new version.
- behind a pooler, set `DATABASE_URL_DIRECT` as well. migrations and `LISTEN` need a real connection.
- call `/api/cron/tidy` once a day with `CRON_SECRET` as a bearer token. `vercel.json` does that on vercel. it closes requests nobody answered and throws out what has run out.
- the drawings from a description need `OPENAI_API_KEY`. without it that page says so and everything else works.
- the first admin is made by hand: `UPDATE "User" SET "isAdmin" = true WHERE email = '…';`. they are asked to set up two-factor before they see anything.

### tests

```
npm test             # uses the postgres from setup, with databases of its own
npm run test:e2e     # after npm run build, and npx playwright install chromium once
npm run pictures     # takes the ones up there again, also after a build
```

on a postgres of your own, say where they may go: `TEST_DATABASE_URL` and `E2E_DATABASE_URL`, with `test` and `e2e` in the names. both are thrown away and made again every time.

### not in here

payments, deposits, and anything legal: terms, a privacy policy, consent forms, how old somebody has to be. if you run this for real people you need those, and they depend on where you are. `/notes/what-we-keep` says in plain words what is stored about somebody and when it goes, which is a start for the privacy part and not more than that.

### why

people hesitate before getting tattoos because they can't visualize the result. artists struggle to get discovered outside of instagram. shops don't have great digital tooling.

aetch tries to close those gaps. it's a personal project, but i tried to build it like it isn't.

the coastline on the map is from [natural earth](https://www.naturalearthdata.com), which is in the public domain. type is archivo and grenze gotisch.
