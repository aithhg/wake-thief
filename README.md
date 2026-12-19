# WAKE THIEF

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/aithhg/wake-thief/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/aithhg/wake-thief/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

**Every ring you thread steals a gust from the storm chasing you — spend
gusts to dash, hoard them and the storm eats your tail.**

**48 courses · 12 sky-islands · 96 rings a run · 36 relics · 6 storm bosses**

A complete original flight game in plain Canvas/JavaScript. Chase view over a
dawn archipelago: bank through 96 target rings a run, steal gusts, spend them
to dash away from the storm wall behind you, detour for 36 named relics,
survive six storm bosses, then land on the runway strip — low, centred, and
under 104 knots.

## Play

Serve the `game/` folder with any static HTTP server, or from this directory:

```
node serve.ts
```

then open the local address it prints. No network requests, no build step,
no dependencies; all art is Canvas vector drawing and all sound is
synthesised Web Audio.

## Controls

- **A / D** or arrow keys or mouse — bank
- **W / S** or up / down — climb and dive
- **Shift / Ctrl** — throttle up / down (watch the fuel)
- **Space** or click — dash, spending 2 stolen gusts
- **C** course map · **X** relic codex · **H** help · **P** pause · **M** mute · **R** restart

Threading a ring steals +1 gust, grows your chain and pushes the storm back.
Missing one kills the chain and lets the storm bite 38 m off your tail.
Holding more than 4 gusts feeds the storm — spend them. Rocks cost hull,
full throttle costs fuel, and every eighth course (8, 16, 24, 32, 40, 48)
hides a named storm boss over the final 32 rings.

## Structure

- `game/src/world.js` — 12 islands, 48 courses, 96-ring seeded runs, 36 relics, 6 bosses
- `game/src/flight.js` — pure flight model: bank, pitch, throttle, gusts, storm, landing grades
- `game/src/render.js` — chase view, terrain, aircraft, lit instruments, ALT/SPD/HDG HUD, screens
- `game/src/audio.js` — synthesised engine, wind, ring chimes, thunder and dawn pad
- `game/src/particles.js`, `game/src/feel.js` — contrails, bursts, banners, shake, hit-stop
- `game/src/codex.js` — medals and relic collection saved locally
- `game/src/main.js` — screens, input, judgement, screenshot presets (`?shot=start|play|boss|end`)
- `main.ts` — hand-in program: copies `game/` and `screenshots/` out and writes `dossier.json`

MIT licensed. An original game: its own idea, art, sounds and names.
