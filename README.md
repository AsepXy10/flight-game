[![competition](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/AsepXy10/flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/AsepXy10/flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

# Merapi Ridge Run — a ridge-running flight game

A complete, original flight game for [best-flight-game-20261126-0057](https://make.fun/bounty/best-flight-game-20261126-0057): fly a red high-wing prop plane along a seeded volcanic ridge, thread the gold target rings, mind the fuel, and bring her home on runway 27. It plays offline in a desktop browser from static files — no dependencies, no network requests at run time.

## How to fly

- **↑ / W** climb · **↓ / S** dive · **→ / D** throttle up · **← / A** throttle down
- **Space** boost (drinks fuel) · **mouse** steers toward the pointer · **P** pause · **R** restart · **M** mute

## What the game has

- **Flight model**: throttle, pitch, lift, stall, drag and gravity — the engine answers at every speed, and below stall speed the nose drops.
- **Missions**: gold rings strung along each leg (+100 points, combo bonus, +fuel); a runway waits at the end of every leg, with a perfect-landing bonus for a gentle touchdown.
- **Decisions**: fuel burns with the throttle and the boost gulps it; run dry and you glide. Hit the ridge and the sortie ends.
- **Cockpit**: lit instruments — artificial horizon, airspeed and altitude dials, a moving compass tape, fuel and throttle bars — plus score, combo and rings-left.
- **World**: one seeded leg per sortie — volcanic cone, river valley, terraced fields, villages, drifting clouds, day sky with sun.
- **Sound**: fully synthesized WebAudio — engine hum follows the throttle, wind follows the speed, ring chime, landing jingle, crash thud. No audio files.
- **Structure**: one file per job — `config.js` (tuning), `random.js` (seeded RNG), `world.js` (terrain), `plane.js` (physics), `input.js` (controls), `audio.js` (sound), `render.js` (drawing), `main.js` (loop), `shots.js` (staged screenshots).

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

The hand-in program copies `game/` and `screenshots/` to the output directory and writes `dossier.json` last with the kit's vendored library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Staged screenshots: open the game with `?shot=chase`, `?shot=ring`, `?shot=hud` or `?shot=land` (each poses the aircraft for a repeatable frame).

## Layout

- `game/index.html` — the page shell
- `game/style.css` — page chrome around the canvas
- `game/src/config.js` — tuning constants and palette
- `game/src/random.js` — seeded RNG and value noise
- `game/src/world.js` — seeded leg: ridge, rings, terraces, villages, clouds, runway
- `game/src/plane.js` — flight model, scoring helpers
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized WebAudio
- `game/src/render.js` — sky, terrain, aircraft, cockpit instruments, screens
- `game/src/main.js` — game loop and state machine
- `game/src/shots.js` — staged screenshot poses
- `screenshots/` — renders of the game running
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
