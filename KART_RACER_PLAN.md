# Browser-Based Retro Kart Racer: Step-by-Step Plan

## Starting scope

Build a single-player, 3D arcade racer with one original kart and one original track. Aim for a colorful, low-poly look inspired by the PS1 era, while using original characters, names, tracks, and other assets.

## 1. Set up the project — complete

- Create a web app using Vite, TypeScript, and Three.js.
- Add a basic scene, camera, lighting, and render loop.
- **Done when:** the game opens in a browser and displays a 3D scene.

## 2. Build a driving test area — complete

- Create a flat surface and a simple placeholder kart.
- Add keyboard controls for acceleration, braking, reverse, and steering.
- **Done when:** the kart moves around predictably and stays responsive.

## 3. Tune arcade handling — complete

- Add speed-dependent steering, traction, and skidding.
- Implement drifting and a short boost after a successful drift.
- **Done when:** driving feels playful and controllable rather than like a simulator.

## 4. Create the first track — complete

- Build an original loop with turns, boundaries, and a distinct visual theme.
- Add checkpoints so the game can track the kart's progress around the course.
- **Done when:** the player can complete a lap without cutting across the track.

## 5. Add the race camera and HUD — complete

- Add a smooth camera that follows behind the kart.
- Display a countdown, lap count, race timer, and current position.
- **Done when:** a complete race can be started and understood without developer tools.

## 6. Add race flow — complete

- Implement start, countdown, racing, finish, and restart states.
- Track lap times and show a results screen.
- **Done when:** the player can finish a race and immediately start another.

## 7. Add opponents — complete

- Start with simple computer-controlled karts that follow the track.
- Add basic passing and recovery if an opponent gets stuck.
- **Done when:** a race has multiple racers and a functioning position ranking.
  Three AI karts follow the course, change lanes around nearby traffic, recover
  if they stop moving, and count toward the live position ranking.

## 8. Add original visuals and sound — complete

- Replace placeholders with original low-poly kart, track, scenery, and UI assets.
- Add engine, drift, boost, and interface sounds.
- Added custom low-poly driver and kart details, plus synthesized engine, drift,
  boost, countdown, and finish sounds. Textured road surfaces, a low-poly pine
  perimeter, and shoreline stones complete the original track scenery.
- **Done when:** the game has a consistent, recognizable style and feedback for key actions.

## 9. Test and polish — complete

- Test keyboard and touch controls, different screen sizes, and major browsers.
- Fix handling issues, performance problems, and confusing UI.
- Added hold-to-use touch controls with pointer-cancel and blur recovery, plus
  portrait and short-landscape layouts. Keyboard and touch driving, plus layouts
  from 320×480 through 1280×1080, were verified in Chromium. The production
  build also rendered in Microsoft Edge. Firefox is not installed in the
  current environment and was not tested.
- **Done when:** the game is reliably playable on the intended devices.

## 10. Publish — complete

- Build the production version and host it on a static web host.
- The production build and local preview have been verified in Chromium and
  Microsoft Edge. Added a GitHub Actions workflow for GitHub Pages, including
  automatic project-site base paths and deployment instructions. The public
  site is live at
  [arvind100691.github.io/retro_cart_game](https://arvind100691.github.io/retro_cart_game/).
  Verified the published game loads and accepts keyboard input without browser
  errors.
- **Done when:** players can open a public link and play.

## 11. Expand the game — second track complete

- Add a selectable second course with its own shape, colors, scenery, and surface zones.
- Added **Sunset Canyon**, alongside **Lakeside Loop**, with canyon mesas, desert
  ground, orange lighting, a separate minimap path, and track-reset behavior.
- Track selection is available before or between races, and from the paused
  race menu; choosing a track starts a fresh countdown on that course.
- Opening the race menu pauses countdowns and active races, and closing it
  resumes the prior state.

## First playable milestone

Keep the first playable version small: one kart, one track, keyboard controls, drifting, checkpoints, and lap timing. Add opponents and extras only after that core loop feels fun.
