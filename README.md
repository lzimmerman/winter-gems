# Winter gems

A relaxed match-3 game with a snowy night scene, made with plain HTML, CSS and JavaScript. Everything is in `index.html`: no build step and no dependencies. The only outside request is the Fredoka font from Google Fonts, which falls back to a system font offline.

## Run it

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

Then go to http://localhost:8000.

## Where things are

The script in `index.html` is divided by `/* ---------- Section ---------- */` comments.

| To change | Look for |
| --- | --- |
| Gem colors and shapes | `HUES`, `SHAPES` |
| Ornaments, sweets, birds and other pieces | `sp(...)` entries, grouped in `SETS` |
| Game modes | `MODES` |
| Climb's difficulty: kinds of gem and frozen gems per level | `CLIMB` |
| Special boards and their rules | `BOARDS` |
| Star prices | `PRICES` |
| How stars are earned | `EARN` |
| Constellations and levels needed | `CON` (`need` is the number of levels) |
| Bell sound | `BELL`, `NOTE`, `tone`, `chime`, `fanfare` |
| Background scenery | `drawScene`, `tree` |

Special board rules: `clear`, `collect`, `make` or `ice` sets the goal. `kinds`, `gift`, `big` and `up` add twists.

## Saved games

Progress is kept in the browser's `localStorage` under `winter-gems-1`. Each browser and address has its own save, so this copy starts fresh and doesn't share progress with the claude.ai version. When changing the save format, keep old saves loading (see `start`).

## Test

`node tests/smoke.js` (Node 24) starts the game at desktop and phone sizes, makes a match, and checks that it is saved. It uses
the copy of Playwright in the parent workspace.

## Publishing

`./publish.sh` runs the test and copies `index.html` to a private Cloudflare Worker, behind Cloudflare Access. It refuses to
publish if the site does not ask for the Access login, or if the version has not gone up. The version is in the `version` meta tag
at the top of `index.html`. The site's address is in `.site`, which is not in git. A player gets a new version by reloading the page.
