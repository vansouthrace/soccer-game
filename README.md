# Kampung Derby — 2D Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/vansouthrace/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/vansouthrace/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 2D village soccer derby, built for the [best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600) on make.fun.

**Kampung United** (red) vs **Pantai FC** (blue) — 6-a-side with goalkeepers, on a
marked village pitch with two goals, a live scoreboard and a two-minute match
clock. First to 3 goals wins; otherwise the whistle at 00:00 decides it.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No build step, no network, no libraries — vanilla canvas + WebAudio.

- **Move** — WASD or arrow keys. You control the home player nearest the ball
  (yellow marker); control switches automatically as play moves.
- **Sprint** — hold Shift. Sprinting drains stamina (the bar at bottom-left);
  it comes back when you ease off.
- **Shoot** — Space. The shot aims at the far corner from the keeper and rises
  a little off the boot.
- **Pass / shoot toward the cursor** — click. A click finds the teammate best
  aligned with your cursor and passes to them; with nobody in that direction
  it shoots toward the cursor instead.
- **Pause** — P. **Restart** — R. **Mute** — M.

## What is in the game

- A marked pitch: touchlines, halfway line, centre circle, penalty boxes,
  six-yard boxes, penalty spots and arcs, corner arcs, and two goals with nets.
- Two teams of six (goalkeeper, two defenders, two midfielders, one forward)
  with original names, readable kits and shirt numbers.
- Ball physics: rolling friction, bounces off the woodwork and touchlines,
  lifted shots with gravity, and a motion streak at speed.
- Passing, shooting, tackling (win it back, the carrier is stunned briefly),
  interceptions, and goalkeeper AI that tracks the ball and rushes close shots.
- Teammate AI that presses, supports and cuts passing lanes; stamina that
  rewards shaping a move instead of chasing the ball.
- Scoreboard with team names, score, clock (red in the last 15 seconds) and
  shots/passes stats; live commentary line; goal celebration with a roaring
  crowd; title screen, pause, and a full-time screen with the result.
- Sound, all synthesized with WebAudio: whistle, kick thumps, tackle thuds,
  a crowd bed that swells into a roar on goals. No audio files.
- Demo modes for screenshots: `?demo=kickoff`, `?demo=play`, `?demo=goal`,
  `?demo=fulltime` jump straight to that moment of the match.

## Files

- `game/index.html` — the page.
- `game/src/main.js` — boot, game loop, control switching, demo modes.
- `game/src/pitch.js` — pitch geometry and drawing.
- `game/src/players.js` — squads, formations, stamina, player AI.
- `game/src/ball.js` — ball physics and drawing.
- `game/src/match.js` — clock, score, kickoffs, goals, tackles, passes, shots.
- `game/src/render.js` — scoreboard, crowd, overlays (title / goal / full-time).
- `game/src/input.js` — keyboard + mouse state.
- `game/src/audio.js` — synthesized sounds (WebAudio, no files).
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with `buildDossier`.
- `screenshots/` — 3–4 real renders of the game in a browser.

## Screenshots

The cover (`1-play.jpg`) shows open play with the scoreboard and clock; the
others show kickoff, a goal celebration and full time. They were taken from
the game's own code in headless Chromium with `?demo=kickoff|play|goal|fulltime`.

## License

MIT — see [LICENSE](LICENSE).
