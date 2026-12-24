# ember-atlas-open-world

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/naufalumer/ember-atlas-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/naufalumer/ember-atlas-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Ember Atlas** is a complete open-world game in the browser: a sunlit archipelago of six islands, five dark beacons, and one courier. Cross the world on foot and by sailing the Ember Skiff, follow the dotted ink route on a parchment atlas map that matches the world, gather glowing embers, fight ash-wolves with a sword, talk to islanders, buy upgrades at the Harbor Outfitter, and relight every beacon from Lantern Harbor to the lava road of Cinder Peak. Landmarks pull you forward — First Light Tower, Gale Windmill, Meadow Village, the Ruins of Vey, Crystal Hollow, Palmwatch Camp — with a day cycle, synthesized music and sound, particles, screen shake, a minimap, a full atlas map (M), pause, win screen, free-roam after victory, and a localStorage save. No network, no build step, no dependencies: plain canvas and ES modules split by job (config, world, render, audio, main).

Controls: WASD/arrows move or sail · SHIFT sprint / catch the wind · mouse aim, CLICK or SPACE sword · E interact, board, dock, shop, talk, relight · M atlas map · P pause · ENTER start.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand-in (writes game, screenshots and dossier.json to the output directory):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=bye4mn13&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
