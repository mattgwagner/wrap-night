# Wrap Night

It's Christmas Eve week, the toy shop is closed, and the toys are waking up. Every toy wears a gift tag with a word on it. Type the word and the toy gets wrapped and goes back on the shelf. If one reaches you, it gift-wraps you instead.

Brief: mattgwagner/wrap-night#1.

## Run it

- `bun server.ts` (or `npm start`) serves it on http://127.0.0.1:4862
- `npm run check` runs both gates. If Chromium closes itself on launch, run `TMPDIR=$HOME/.cache/pw-tmp npm run check`.
- Deploy: `npx -y wrangler@4 deploy`, then compare `sha256sum public/index.html` with `curl -s https://wrap-night.mattgwagner.workers.dev | sha256sum`.

## How it's built

Everything is `public/index.html`: Canvas 2D and Web Audio, no image or audio files, no requests off the page. Music is off until the Music button is pressed.

- **Typing.** The first letter picks the closest toy whose word starts with it, and the tag lights up. Wrong letters buzz and count as a miss. Backspace takes a letter back, and at zero it lets go of the toy. The on-screen letter pad does the same thing as the keyboard. Toys on screen at the same time get different first letters where the list allows.
- **Nights.** Five nights, 20 to 24 December, one new toy each: Major Crunch the nutcracker (marches, step and stop), Boing the jack-in-the-box (pops up somewhere new every few seconds), the Crumblings (a gingerbread kid nobody has started typing crumbles into two small ones past halfway), Flurry the snow globe (shakes and fogs part of the room; the tag being typed stays on top), and on night 5 Rockabye, a giant rocking horse with three long tags in a row. Each finished tag knocks it back.
- **Words.** Three tiers: everyday spelling words plus short Christmas words, then longer ones, then the long tier for night 5. The lists are `WORDS_T1`–`WORDS_T3`; each night's `pool` picks from them by tier and length.
- **Getting caught.** A toy that reaches the table wraps you. Each catch makes that night about 15% slower next time, up to 75%. Clearing it takes a little of that back. Nothing on screen says so.
- **Bow Shop.** Candy canes (1 a toy, 5 a night, 5 more for no wrong letters, 10 for Rockabye) buy wrapping paper and bows. The boxes on the shelf, the wrap animation and the "you got wrapped" scene use them.
- **Badges.** Ten, from First Night to Wrapping Machine (100 toys).
- **Who am I?** The first Play asks for a name. Each player has their own nights, candy canes and shop. Saved in `localStorage` (`wrapnight.players`, `wrapnight.v1.<id>`), every read and write in try/catch. `?test` uses `wrapnight.test.*` instead.
- **Hooks.** `?debug` or `?test` sets `window.__wrap` (screen, night, toys, `type(str)`, `solveOne()`, `pump(ms)`, `startNight(n)`). `?test=title|who|intro|play|jack|ginger|fog|boss|caught|cleared|morning|shop|badges` opens that screen.

## Tests

- `e2e/fuzz.mjs`: checks the word lists, types a word on the letter pad (with a wrong letter and a backspace) and one on the keyboard, plays all five nights with a bot, then the shop, badges, a catch, quitting, and adding, switching and deleting players. No console errors.
- `e2e/play.mjs`: screenshots every screen at 1920×1080 and 1366×768 with every button inside the window, checks a reload keeps progress, and has a slow typist (one letter every 0.9 s) clear all five nights. Screenshots land in `shots/`.
