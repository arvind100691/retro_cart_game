# Retro Kart Racer

A browser-based, original retro-inspired kart racing game prototype.

## Play online

[Play Retro Kart Racer on GitHub Pages](https://arvind100691.github.io/retro_cart_game/)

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

## Publish with GitHub Pages

1. Push this repository to GitHub on its `main` or `master` branch.
2. In the repository, open **Settings → Pages** and set the build and
   deployment source to **GitHub Actions**.
3. Push a commit or run the **Deploy to GitHub Pages** workflow from the
   **Actions** tab.
4. Open the public URL shown in the completed deployment.

The workflow builds the site and publishes `dist`. Vite automatically uses
the repository subpath for project Pages sites and the root path for
`<owner>.github.io` user or organization sites.

## Project structure

```text
src/
  game/
    createGame.ts      Scene, camera, HUD, and race lifecycle
    createKart.ts      Original low-poly kart and driver geometry
    createTrack.ts     Loop geometry, scenery, boundaries, and lap progress
    createOpponents.ts Track-following AI racers and recovery
    kartCollision.ts   Collision separation and kart-to-kart impact response
    drivingModel.ts    Arcade acceleration, steering, drift, and boost
    raceAudio.ts       Synthesized engine and race-event sounds
  main.ts           Browser entry point
  styles.css        Page and game viewport styling
index.html          App shell
```

The race includes three AI opponents with different cruising speeds, lane
changes when approaching traffic, and a live position ranking. All karts can
collide: front-to-rear impacts transfer momentum so a faster rear kart pushes
the kart ahead while both share a post-impact speed. Side impacts deflect both
karts' steering. The minimap tracks each opponent with a color that matches its
kart. The course is surrounded by textured grass and gravel shoulders, with a
small shoreline and pond inside the loop.
The drivable surface also alternates between asphalt, gravel, grass, and water,
with smaller optional patches; each surface changes top speed and grip.

Two complete tracks are available from the track selector above the race:
- **Lakeside Loop** — a circular green course with a central pond and pine scenery.
- **Sunset Canyon** — an asymmetric desert course with mesa formations and warm canyon lighting.

The karts now have original driver, wheel, bumper, light, and spoiler details.
The player's front wheels turn with steering input, and the visible steering
wheel and driver lean animate with the same input.
Synthesized engine, drift, boost, countdown, and finish sounds are enabled after
the first user input; sound requires a browser that supports Web Audio.
Touchscreen layouts place steering on the left and acceleration, braking, and
drift controls on the right. The race menu moves to the upper-right on mobile
and tablet layouts. Keyboard players can use WASD or the arrow keys and Space.

Opening the race menu pauses the countdown or race; closing it resumes where it
left off. The menu provides quick restart and track selection, which starts a
fresh countdown on the selected course. The speedometer uses an analog needle,
with a translucent face and borderless minimap. The finish overlay shows the
player's final ordinal place with distinct gold, silver, bronze, or other-place
styling alongside the race and lap times. Live lap progress is displayed next
to the current race position.
