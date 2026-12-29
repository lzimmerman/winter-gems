# Winter gems handoff

A match-3 game with a snowy night scene, in plain HTML, CSS and JavaScript. `README.md` says where things are and how to
test and publish.

## Pick up here

- **Done:** 1.8.0 adds snowdrifts and the Eye of the storm, which completes the original plan for Blizzard mode. It is
  committed, pushed and published to the private site (2026-12-29).
- **Half done:** nothing.
- **Tests:** `node tests/smoke.js` passed at desktop and phone sizes during the 1.8.0 publish. A bot that follows the
  game's hints played five 8-minute Blizzard games without errors and was still playing at levels 14 to 18.
- **Not tested:** the sound (Claude cannot hear it), the home screen app, and Save and restore on a real iPhone.
- **Waiting for the user:** a playtest of 1.8.0. The questions are under "Open questions".
- **Next step:** adjust Blizzard (`BLIZZARD` and `POWERS` in `index.html`) from the user's playtest notes on 1.8.0.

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
- **Sound effects and music are off by default**, and the music has no hurdy-gurdy, both at the user's request.
- **Special boards still reshuffle** when no moves are left, because the player buys them with stars.

## Open questions

- Does the player still have too many embers? If so, make them normal in the Eye (`eyeEmbers`).
- Are snowdrifts easy to tell from frozen gems at phone size, and is the Eye the right length without a clock?
- Is the Blaze meter easy to notice, and is ten seconds long enough?
- Should Break the ice continue to get harder after about level 5? Thicker ice was suggested; the user has not decided.

## Notes for the next session

- **Difficulty in simulations of 1.8.0:** a player who takes 4 seconds a move typically reaches level 9 to 11, one who
  takes 5.5 seconds reaches level 8, and one who takes 2.5 seconds reaches 23 to 30. The user reached about level 8 in
  1.6.0. The simulators were scratch files and are not in this repo.
- **The smoke test takes several minutes.** It runs with Reduce Motion on, which shortens most waits but not `pause()`.
- **Blizzard's board is in a different place** from the other modes' boards, so a test that clicks must measure it again
  (`setup` in `tests/smoke.js` does).
- **Noobbot** has an adapter for this game, `adapters/winter.js`, with `blizzard`, `power` and `storm` goals. It is
  pushed on noobbot's `hollowmere-2.10` branch, not on main.
