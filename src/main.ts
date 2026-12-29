import { createGame } from "./game/createGame";
import "./styles.css";

const gameRoot = document.querySelector<HTMLDivElement>("#game-root");

if (!gameRoot) {
  throw new Error('Game root element "#game-root" was not found.');
}

const game = createGame(gameRoot);

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.dispose());
}
