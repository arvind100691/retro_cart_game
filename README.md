# Retro Kart Racer

A browser-based, original retro-inspired kart racing game prototype.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite.

## Validate a production build

```sh
npm run build
```

## Project structure

```text
src/
  game/
    createGame.ts      Scene, camera, HUD, and race lifecycle
    createKart.ts      Placeholder kart geometry
    createTrack.ts     Loop geometry, boundaries, and lap progress
    createOpponents.ts Track-following AI racers and recovery
    kartCollision.ts   Player-to-opponent collision and knockback
    drivingModel.ts    Arcade acceleration, steering, drift, and boost
  main.ts           Browser entry point
  styles.css        Page and game viewport styling
index.html          App shell
```

The race includes three AI opponents with different cruising speeds, lane
changes when approaching traffic, a live position ranking, and player-to-AI
kart collisions with knockback. The minimap tracks each opponent with a color
that matches its kart. The course is surrounded by textured grass and gravel
shoulders, with a small shoreline and pond inside the loop.
The drivable surface also alternates between asphalt, gravel, grass, and water,
with smaller optional patches; each surface changes top speed and grip.
