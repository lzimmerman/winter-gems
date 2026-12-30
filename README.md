# Winter gems

A relaxed match-3 game with a snowy night scene, made with plain HTML, CSS and JavaScript. The game is in `index.html`, the music is in `music.js`, and its recordings are in `samples.js`: no build step and no dependencies. The Fredoka font is in `fonts/`, under the SIL Open Font License (`fonts/OFL.txt`), so the page makes no outside requests.

**Play it:** https://lzimmerman.github.io/winter-gems/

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
| Blizzard's clock, embers, storm and prices | `BLIZZARD`, `POWERS` |
| How much slower Gentle Blizzard is | `ease` in `MODES` |
| Break the ice's difficulty: icy gems and the share of thick ice per level | `ICE` |
| Which move a hint prefers | `worth` |
| What a screen reader calls each piece | `NAMES` |
| Retries in a game, and the price of a reshuffle | `RETRIES`, `RESCUE` |
| Special boards and their rules | `BOARDS` |
| Star prices | `PRICES` |
| How stars are earned | `EARN` |
| Constellations and levels needed | `CON` (`need` is the number of levels) |
| Bell sound | `BELL`, `NOTE`, `tone`, `chime`, `fanfare` |
| Music: scales, instruments, rhythms and melodies | `MODES`, `PLAYERS`, `BARS` and `compose` in `music.js` |
| Background scenery, and what later levels add to it | `drawScene`, `tree` |

Special board rules: `clear`, `collect`, `make` or `ice` sets the goal. `kinds`, `gift`, `big` and `up` add twists.

## Saved games

Progress is kept in the browser's `localStorage` under `winter-gems-1`. Each browser and address has its own save, so this copy starts fresh and doesn't share progress with the claude.ai version. A reset puts the old progress in `winter-gems-1-old`, and the sound settings are in `winter-gems-music` and `winter-gems-effects`. Save and restore copies the save as text (`encode`, `decode`); a new field in a game also goes in `blank`, or `decode` leaves it out. In `best`, a mode has its high score and a special board has its fewest moves. When changing the save format, keep old saves loading (see `start`).

## Home screen icon

`tools/make-icons.js` (Node 24) draws the icons in `icons/` from the game's own ice gem; run it again after changing that gem. `manifest.webmanifest` names the app and its icons. On an iPhone, the home screen app has its own save, separate from Safari's; Save and restore in Settings moves progress between them.

## Music

The page composes the music itself. Music and sound effects are off until the player turns them on in Settings, under Sound.

The melodies take their form from French and English hymns of the 12th to 15th centuries, and none of them is a real hymn. `compose` writes a new one each time: a phrase with an open ending, the same phrase with a closed one, and usually an answer that starts higher. Each melody is in a medieval mode over a drone, for psaltery, cello or both, and the next one changes both the mode and the players.

The psaltery is from the [Versilian Community Sample Library](https://github.com/sgossner/VCSL) and the cello section is from [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), both released under CC0 1.0 (public domain). `tools/prep-samples.js` makes `samples.js` from them. The page loads that file only when music is on, and plays strings modelled in the page if it cannot load.

## Test

`node tests/smoke.js` (Node 24) starts the game at desktop and phone sizes, makes a match, and checks that it is saved. It uses
the copy of Playwright in the parent workspace.

## Publishing

The repository is public, and GitHub Pages serves the `main` branch at the address above. Every push to `main` therefore updates the
public game, so run the test first.

There is also a private copy, which has its own saved games.
`./publish.sh` runs the test and copies the game to a private Cloudflare Worker, behind Cloudflare Access. It refuses to
publish if the site does not ask for the Access login, or if the version has not gone up. The version is in the `version` meta tag
at the top of `index.html`. The site's address is in `.site`, which is not in git. A player gets a new version by reloading the page.
