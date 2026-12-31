# Winter gems handoff

A match-3 game with a snowy night scene, in plain HTML, CSS and JavaScript. `README.md` says where things are and how to
test and publish.

## Pick up here

- **Done:** 1.9.0 adds a pause button to Blizzard, remembered swipes, fewest moves on special boards, hints that show with
  Reduce Motion on, a longer and smaller Blaze, and fewer embers. 1.10.0 adds Gentle Blizzard, better hints, clearer frost
  and snow marks, screen reader text, scenery for levels 10 to 16, more thick ice, the font in `fonts/`, and snow at 30
  frames a second. 1.10.0 was pushed on 2026-12-30.
- **Public since 2026-12-30:** the repository is public, and GitHub Pages serves `main` at
  https://lzimmerman.github.io/winter-gems/. A push to `main` updates it. This is the only copy:
  the private Cloudflare site and its `publish.sh` were removed on 2026-12-31, at the user's request.
- **1.11.0 is pushed and public (2026-12-30):** Blizzard is one mode with three strengths (Gentle, Classic and
  Fierce), and the music and its recordings are gone, at the user's request. The sound effects remain.
- **1.12.0 (2026-12-31), from a tester's two notes; committed, not pushed:**
  - Each snowflake or sparkle combination has its own effect. In a Sparkle storm, the gems turn into sparkles one after another.
    Two snowflakes send out rings, and leave three sparkles on the new board. One kind
    of gem (`turn.gone`) flies off first and is missing until the next move, but never one that the board still has to collect.
  - `figure` recognizes one swap that does more than finish a line. A corner, T or cross also clears the three-by-three square
    around it. Crossroads (a cross with a different gem in the middle) clears the whole cross, where only three gems went
    before. Twin lines (ABA over BAB, at the user's request) take two more gems each. Any other double match sends three falling
    stars, which choose ice, frozen gems and snow first.
  - In 500 simulated moves of each kind, a random player cleared 8% more gems a move than in 1.11.0, and one who followed every
    hint cleared 12% more. A tenth of the second player's moves were double matches. Blizzard was not simulated.
  - When the player has enough stars for one more special board, a small card appears the first time (`S.told`), and the star
    glitters for five seconds after that.
  - A new special board, Woodpile (20 stars, id `wood`): woodchucks, log slices, birch logs, firs and turnips.
- **Half done:** nothing.
- **Tests:** `node tests/smoke.js` passed at desktop and phone sizes on 1.12.0.
- **Not tested:** the sound (Claude cannot hear it), a real screen reader, the home screen app, and Save and restore on a
  real iPhone.
- **Waiting for the user:** a playtest of 1.11.0, Fierce above all. The questions are under "Open questions".
- **Next step:** adjust Blizzard (`BLIZZARD` and `POWERS` in `index.html`) from the user's playtest notes on 1.11.0.

## Decisions

- **A muted board means that play is paused**, and a full-color board can be played. Messages that do not pause go in the
  small line above the powers. Ordinary matches do not mute the board, because it would flicker.
- **Every storm warning pauses play** for about 1.6 seconds, and a tap skips it. Version 1.6.2 paused only for the first
  gust and frost, and the user found the later warnings too subtle.
- **Marks on the threatened gems replaced the icy frame**, which looked like a pause and did not say what would freeze.
- **Timed mode was removed** in 1.5.0 at the user's request. Blizzard is the timed mode, and an old Timed game opens in
  Relaxed.
- **Power prices went up in 1.7.0**, because the user had plenty of embers. Powers earn no embers from what they clear,
  except 1 for each snowdrift, so that they cannot pay for themselves.
- **Each Blaze in a game needs more heat than the last.** Without that, fast players had almost endless games in the
  simulations.
- **Sound effects are off by default, and there is no music**, both at the user's request. The last version with music is 1.10.0.
- **Fierce adds to the storm and removes nothing.** More ice also gives more embers, which made the first version easier than
  Classic in simulations. Ice therefore speeds up the clock (`cold`), and the string of lights is longer (`string`). A
  simulated player at 5.5 seconds a move then reached level 8, against 9 to 11 in Classic.
- **Special boards still reshuffle** when no moves are left, because the player buys them with stars.

- **Embers and Blaze changed in 1.9.0** because the user had too many embers and found Blaze too fast. Chains pay embers only
  from their third step, the Eye pays the normal amount, and a Blaze is 15 seconds at 1.5 times instead of 10 at double.
- **A remembered swipe takes 1 second from Blizzard's clock** (`SWIPE`), because the clock stops while gems move and a fast
  player would otherwise use no time. A message that pauses play forgets the swipe, so that a warning is seen first.
- **After a pause or a dialog, the clock waits for the next move.** This allows free thinking time, which is accepted.
- **Gentle Blizzard is a separate mode**, so that its high scores do not mix with Blizzard's.

## Open questions

- Are embers now scarce enough to be a choice, and is Blaze long enough? See `linkFrom`, `burn` and `boost`.
- Is the Eye the right length without a clock, now that it pays normal embers?
- Is Break the ice too slow when all its ice is thick, from level 15 (`ICE`)?

## Notes for the next session

- **Simulations of 1.9.0:** embers fell from 1.1 to 0.66 a move, and typical games ended one or two levels sooner than in
  1.8.0 with the same bot.
- **Difficulty in simulations of 1.8.0:** a player who takes 4 seconds a move typically reaches level 9 to 11, one who
  takes 5.5 seconds reaches level 8, and one who takes 2.5 seconds reaches 23 to 30. The user reached about level 8 in
  1.6.0. The simulators were scratch files and are not in this repo.
- **The smoke test takes several minutes.** It runs with Reduce Motion on, which shortens most waits but not `pause()`.
- **Blizzard's board is in a different place** from the other modes' boards, so a test that clicks must measure it again
  (`setup` in `tests/smoke.js` does).
- **Noobbot** has an adapter for this game, `adapters/winter.js`, with `blizzard`, `power` and `storm` goals. It is
  pushed on noobbot's `hollowmere-2.10` branch, not on main.
