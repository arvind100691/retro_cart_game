import { createGame } from "./game/createGame";
import "./styles.css";

const gameRoot = document.querySelector<HTMLDivElement>("#game-root");
const speedDisplay = document.querySelector<HTMLElement>("[data-speed-value]");
const roadSurfaceDisplay =
  document.querySelector<HTMLElement>("[data-road-surface]");
const driftMeter = document.querySelector<HTMLElement>(".drift-meter-track");
const driftStatus = document.querySelector<HTMLElement>("[data-drift-status]");
const progressDisplay =
  document.querySelector<HTMLElement>("[data-progress-value]");
const raceTimeDisplay =
  document.querySelector<HTMLElement>("[data-race-time]");
const positionDisplay =
  document.querySelector<HTMLElement>("[data-race-position]");
const countdownDisplay =
  document.querySelector<HTMLElement>("[data-countdown]");
const gameStatusDisplay =
  document.querySelector<HTMLElement>(".game-status");
const resultsOverlay =
  document.querySelector<HTMLElement>("[data-results-overlay]");
const resultTimeDisplay =
  document.querySelector<HTMLElement>("[data-result-time]");
const bestLapDisplay =
  document.querySelector<HTMLElement>("[data-best-lap]");
const lapTimesDisplay =
  document.querySelector<HTMLOListElement>("[data-lap-times]");
const resultPlaceDisplay =
  document.querySelector<HTMLElement>("[data-result-place]");
const restartButton =
  document.querySelector<HTMLButtonElement>("[data-restart-race]");
const minimapTrack = document.querySelector<SVGPathElement>(
  "[data-minimap-track]",
);
const minimapStartFinish = document.querySelector<SVGGElement>(
  "[data-minimap-start-finish]",
);
const minimapOpponents = document.querySelector<SVGGElement>(
  "[data-minimap-opponents]",
);
const minimapPlayer = document.querySelector<SVGCircleElement>(
  "[data-minimap-player]",
);
const trackSelector = document.querySelector<HTMLElement>("[data-track-selector]");
const raceMenuButton =
  document.querySelector<HTMLButtonElement>("[data-race-menu-button]");
const raceMenuPanel =
  document.querySelector<HTMLElement>("[data-race-menu-panel]");
const menuRestart =
  document.querySelector<HTMLButtonElement>("[data-menu-restart]");
const menuSelectTrack =
  document.querySelector<HTMLButtonElement>("[data-menu-select-track]");
const menuTracks =
  document.querySelector<HTMLElement>("[data-menu-tracks]");

if (!gameRoot) {
  throw new Error('Game root element "#game-root" was not found.');
}
if (!speedDisplay || !roadSurfaceDisplay) {
  throw new Error("The speed or road surface display element was not found.");
}
if (!driftMeter || !driftStatus) {
  throw new Error("The drift HUD elements were not found.");
}
if (!progressDisplay) {
  throw new Error("The track progress display element was not found.");
}
if (!raceTimeDisplay || !positionDisplay) {
  throw new Error("The race metrics display elements were not found.");
}
if (!countdownDisplay || !gameStatusDisplay) {
  throw new Error("The countdown or game status element was not found.");
}
if (
  !resultsOverlay ||
  !resultTimeDisplay ||
  !bestLapDisplay ||
  !lapTimesDisplay ||
  !restartButton
) {
  throw new Error("The race results elements were not found.");
}
if (!trackSelector) {
  throw new Error("The track selector element was not found.");
}
if (!resultPlaceDisplay) {
  throw new Error("The result place element was not found.");
}
if (!raceMenuButton || !raceMenuPanel || !menuRestart || !menuSelectTrack || !menuTracks) {
  throw new Error("The race menu elements were not found.");
}
if (
  !minimapTrack ||
  !minimapStartFinish ||
  !minimapOpponents ||
  !minimapPlayer
) {
  throw new Error("The minimap elements were not found.");
}

const game = createGame(
  gameRoot,
  speedDisplay,
  roadSurfaceDisplay,
  driftMeter,
  driftStatus,
  progressDisplay,
  raceTimeDisplay,
  positionDisplay,
  countdownDisplay,
  gameStatusDisplay,
  resultsOverlay,
  resultTimeDisplay,
  bestLapDisplay,
  lapTimesDisplay,
  restartButton,
  resultPlaceDisplay,
  minimapTrack,
  minimapStartFinish,
  minimapOpponents,
  minimapPlayer,
  trackSelector,
  raceMenuButton,
  raceMenuPanel,
  menuRestart,
  menuSelectTrack,
  menuTracks,
);

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.dispose());
}
