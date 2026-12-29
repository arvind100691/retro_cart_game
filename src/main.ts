import { createGame } from "./game/createGame";
import "./styles.css";

const gameRoot = document.querySelector<HTMLDivElement>("#game-root");
const speedDisplay = document.querySelector<HTMLElement>("[data-speed-value]");

if (!gameRoot) {
  throw new Error('Game root element "#game-root" was not found.');
}
if (!speedDisplay) {
  throw new Error("The speed display element was not found.");
}

const game = createGame(gameRoot, speedDisplay);

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.dispose());
}
