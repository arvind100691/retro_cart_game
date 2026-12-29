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
    createGame.ts      Three.js scene setup and lifecycle
    createKart.ts      Placeholder kart geometry
    createTrack.ts     Loop geometry, boundaries, and checkpoints
    drivingModel.ts    Arcade acceleration, steering, drift, and boost
  main.ts           Browser entry point
  styles.css        Page and game viewport styling
index.html          App shell
```
