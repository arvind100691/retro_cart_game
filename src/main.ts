import { createGame } from "./game/createGame";
import "./styles.css";

const gameRoot = document.querySelector<HTMLDivElement>("#game-root");
const speedDisplay = document.querySelector<HTMLElement>("[data-speed-value]");
const driftMeter = document.querySelector<HTMLElement>(".drift-meter-track");
const driftStatus = document.querySelector<HTMLElement>("[data-drift-status]");
const progressDisplay =
  document.querySelector<HTMLElement>("[data-progress-value]");

if (!gameRoot) {
  throw new Error('Game root element "#game-root" was not found.');
}
if (!speedDisplay) {
  throw new Error("The speed display element was not found.");
}
if (!driftMeter || !driftStatus) {
  throw new Error("The drift HUD elements were not found.");
}
if (!progressDisplay) {
  throw new Error("The track progress display element was not found.");
}

const game = createGame(
  gameRoot,
  speedDisplay,
  driftMeter,
  driftStatus,
  progressDisplay,
);

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.dispose());
}
