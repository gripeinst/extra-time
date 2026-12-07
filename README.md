# Extra Time

A complete, compact five-a-side match under floodlights, played in the browser with
keyboard and mouse. **HARBOUR** (amber) against **FOUNDRY** (navy): one 90-second
match, a scoreboard, a running clock and a full-time whistle.

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/gripeinst/extra-time/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/gripeinst/extra-time/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

## Play

Open `game/index.html` from any static server and click to kick off. No build step,
no network request: the pitch, the crowd and the kits are all painted by the game's
own modules.

- **WASD / arrows** move the Harbour player nearest the ball (the ring shows who you have)
- **Left click** kicks toward the cursor; a short click is a pass, a long one is a shot
- **Space** tackles when you are close to the carrier
- **Shift** sprints, and drains the stamina bar in the controls strip
- **R** restarts, including after full time

The clock runs 0 to 90 in ninety real seconds. First to three does not end it; the
whistle does.

## Layout

```
game/index.html      canvas, status line, module script
game/src/main.js     boot, fixed-step loop, input, resize, layer order
game/src/match.js    teams, ball physics, goals, kick-ins, clock, full time
game/src/teams.js    formations, pressing, keeper behaviour
game/src/pitch.js    stands, crowd, mowing stripes, markings, goals, floodlights
game/src/ui.js       scoreboard, clock, commentary, banners, controls
game/src/actors.js   players, shadows, dive poses, ball and its trail
game/src/shots.js    ?shot=cover|goal|fulltime staging for the screenshots
game/src/field.js    the cage's geometry
game/src/rng.js      seeded noise for the crowd and the turf
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with `vendor/makefun-game.ts`.

## Screenshots

`1-cover.jpg` is the kick-off, `2-goal.jpg` a shot from distance, `3-fulltime.jpg`
the whistle. Each one is a real render of the game's own code, staged with `?shot=`.

## License

MIT. See `LICENSE`.
