# Emberfall Vale — a survival game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Petrussilvesterlaia/survival-game-20261201/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Petrussilvesterlaia/survival-game-20261201/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A lone warden, a misty vale, five days to survive. Gather wood, stone, berries and fiber by daylight; build a campfire, a shelter and a torch; eat to stay fed; and keep the fire lit when the shade wolves prowl after dark. Survive all five days to win.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network — the whole game is static files under `game/`.

## Play

- **WASD / arrows** — walk · **Shift** — run (hunger drains faster)
- **Mouse** — aim the axe, **click** to swing (chop trees, break rocks, pick berries, fight wolves)
- **E** — eat a berry · **1–5** — craft campfire, shelter, torch, cooked meal, stone axe (or click the craft bar)
- **P** — pause · **M** — mute · **R** — play again after the end

## The loop

Daylight is for gathering and building; night is for staying by the fire. Hunger drains all day and faster while sprinting; health drains while starving or freezing outside firelight at night, and comes back near a lit campfire while fed. Wolves spawn at dusk, hunt by scent, and will not cross a campfire's light — but a stone axe answers them too. Berry bushes fruit again each morning. Survive five days and the vale is yours.

---

<sub>Entered on [make.fun](https://make.fun/?ref=dr95t7s8&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
