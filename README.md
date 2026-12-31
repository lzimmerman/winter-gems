# Winter gems

A relaxed match-3 game with a snowy night scene, made with plain HTML, CSS and JavaScript. The game is in `index.html`, with no build step and no dependencies. The Fredoka font is in `fonts/`, under the SIL Open Font License (`fonts/OFL.txt`), so the page makes no outside requests.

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
| What Fierce Blizzard adds to the storm | `FIERCE` |
| The three strengths of Blizzard in Settings | `GALES`; `S.gale` is the one chosen last |
| Break the ice's difficulty: icy gems and the share of thick ice per level | `ICE` |
| Which move a hint prefers | `worth` |
| What a screen reader calls each piece | `NAMES` |
| Retries in a game, and the price of a reshuffle | `RETRIES`, `RESCUE` |
| Corners, crossroads and double matches | `figure`, `flourish`, `STARS` |
| The sparkles that two snowflakes leave, and the kind of gem that they send away | `GIFTS`, `banish` |
| Special boards and their rules | `BOARDS` |
| Star prices | `PRICES` |
| The card and the glitter when a board can be opened | `afford`, `offer` |
| How stars are earned | `EARN` |
| Constellations and levels needed | `CON` (`need` is the number of levels) |
| Bell sound | `BELL`, `NOTE`, `tone`, `chime`, `fanfare` |
| Background scenery, and what later levels add to it | `drawScene`, `tree` |

The first ten boards take their ids and costs from their order, so add a new board at the end with its own `id` and `cost`; the list is sorted by cost.

Special board rules: `clear`, `collect`, `make` or `ice` sets the goal. `kinds`, `gift`, `big` and `up` add twists.

## Saved games

Progress is kept in the browser's `localStorage` under `winter-gems-1`. Each browser and address has its own save, so this copy starts fresh and doesn't share progress with the claude.ai version. A reset puts the old progress in `winter-gems-1-old`, and the sound setting is in `winter-gems-effects`. Save and restore copies the save as text (`encode`, `decode`); a new field in a game also goes in `blank`, or `decode` leaves it out. In `best`, a mode has its high score and a special board has its fewest moves. When changing the save format, keep old saves loading (see `start`).

## Home screen icon

`tools/make-icons.js` (Node 24) draws the icons in `icons/` from the game's own ice gem; run it again after changing that gem. `manifest.webmanifest` names the app and its icons. On an iPhone, the home screen app has its own save, separate from Safari's; Save and restore in Settings moves progress between them.

## Sound

The page makes its bell sounds itself (`tone`, `chime`). They are off until the player turns them on in Settings, under Sound.

## Test

`node tests/smoke.js` (Node 24) starts the game at desktop and phone sizes, makes a match, and checks that it is saved. It uses
the copy of Playwright in the parent workspace.

## Publishing

The repository is public, and GitHub Pages serves the `main` branch at the address above. Every push to `main` therefore updates the
public game, so run the test first.

The version is in the `version` meta tag at the top of `index.html`. A player gets a new version by reloading the page.
