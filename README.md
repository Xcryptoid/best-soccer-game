[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Xcryptoid/best-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Xcryptoid/best-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Sunday League Showdown

A complete, original five-a-side soccer game that plays offline in a desktop browser.
Azure Athletic (you, in sky blue) take on Crimson Rovers (in red) in a two-minute
match — ninety minutes on the clock — with passing, shooting, tackling, sprinting with
stamina, goalkeepers who dive, and a crowd that erupts when the ball crosses the line.

## How to play

- **WASD / arrow keys** — move (you always control the outfielder nearest the ball)
- **SPACE** — shoot when you have the ball, tackle when you don't
- **CLICK** — pass to the teammate nearest where you clicked
- **SHIFT** — sprint (drains stamina; tired players run slower)
- **P / ESC** — pause

Score more than Crimson before full time. After a goal the conceding team kicks off.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Or hand it in:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library. The game is plain static files under
`game/` — no build step, no library, no network request — split into one file per job:
`config.js` (tuning), `world.js` (match rules and AI), `render.js` (drawing),
`input.js` (keyboard and mouse), `sound.js` (synthesised whistles and cheers),
`shots.js` (the deterministic screenshot scenes) and `main.js` (boot and the loop).
Screenshots are real renders of the game's own code, staged with `?shot=start|play|goal|end&seed=1`.
