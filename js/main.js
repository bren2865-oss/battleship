import { Game, PHASE } from "./game.js";
import { SHIPS, BOARD_SIZE, CELL } from "./constants.js";

const game = new Game();

// Placement state for the setup phase.
let currentShipIndex = 0;
let horizontal = true;

// DOM references.
const playerBoardEl = document.getElementById("player-board");
const enemyBoardEl = document.getElementById("enemy-board");
const statusEl = document.getElementById("status");
const shipTrayEl = document.getElementById("ship-tray");
const rotateBtn = document.getElementById("rotate-btn");
const randomBtn = document.getElementById("random-btn");
const resetBtn = document.getElementById("reset-btn");
const startBtn = document.getElementById("start-btn");
const newGameBtn = document.getElementById("new-game-btn");
const setupControls = document.getElementById("setup-controls");
const playControls = document.getElementById("play-controls");

let aiThinking = false;

function buildBoard(el) {
  el.innerHTML = "";
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.r = r;
      cell.dataset.c = c;
      el.appendChild(cell);
    }
  }
}

function cellAt(el, r, c) {
  return el.children[r * BOARD_SIZE + c];
}

function renderPlayerBoard() {
  const board = game.playerBoard;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const cell = cellAt(playerBoardEl, r, c);
      cell.className = "cell";
      const ship = board.occupancy[r][c];
      if (ship) cell.classList.add("ship");
      if (board.grid[r][c] === CELL.HIT) {
        cell.classList.add("hit");
        if (ship && ship.hits.size === ship.size) cell.classList.add("sunk");
      } else if (board.grid[r][c] === CELL.MISS) {
        cell.classList.add("miss");
      }
    }
  }
}

function renderEnemyBoard() {
  const board = game.enemyBoard;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const cell = cellAt(enemyBoardEl, r, c);
      cell.className = "cell";
      const ship = board.occupancy[r][c];
      if (board.grid[r][c] === CELL.HIT) {
        cell.classList.add("hit");
        if (ship && ship.hits.size === ship.size) cell.classList.add("sunk");
      } else if (board.grid[r][c] === CELL.MISS) {
        cell.classList.add("miss");
      }
    }
  }
}

function renderShipTray() {
  shipTrayEl.innerHTML = "";
  SHIPS.forEach((ship, i) => {
    const li = document.createElement("li");
    const placed = i < currentShipIndex;
    if (placed) li.classList.add("placed");
    if (i === currentShipIndex && game.phase === PHASE.SETUP) li.classList.add("active");

    const label = document.createElement("span");
    label.textContent = ship.name;
    const pips = document.createElement("span");
    pips.className = "pips";
    for (let p = 0; p < ship.size; p++) {
      const pip = document.createElement("span");
      pip.className = "pip";
      pips.appendChild(pip);
    }
    li.appendChild(label);
    li.appendChild(pips);
    shipTrayEl.appendChild(li);
  });
}

function setStatus(text) {
  statusEl.textContent = text;
}

function showBanner(won) {
  statusEl.className = `status banner ${won ? "win" : "lose"}`;
  statusEl.textContent = won
    ? "🎉 You win! Enemy fleet destroyed."
    : "💥 You lose. Your fleet is sunk.";
}

// ---- Setup phase: ship placement ----

function clearPreview() {
  for (const cell of playerBoardEl.children) {
    cell.classList.remove("preview", "invalid");
  }
}

function previewPlacement(r, c) {
  if (game.phase !== PHASE.SETUP || currentShipIndex >= SHIPS.length) return;
  clearPreview();
  const ship = SHIPS[currentShipIndex];
  const cells = game.playerBoard.shipCells(r, c, ship.size, horizontal);
  const valid = game.playerBoard.canPlace(r, c, ship.size, horizontal);
  if (!cells) {
    // Show invalid hint on the origin cell only.
    cellAt(playerBoardEl, r, c).classList.add("invalid");
    return;
  }
  for (const { r: rr, c: cc } of cells) {
    cellAt(playerBoardEl, rr, cc).classList.add(valid ? "preview" : "invalid");
  }
}

function handlePlacementClick(r, c) {
  if (game.phase !== PHASE.SETUP || currentShipIndex >= SHIPS.length) return;
  const ship = SHIPS[currentShipIndex];
  if (game.playerBoard.placeShip(ship.name, r, c, ship.size, horizontal)) {
    currentShipIndex++;
    clearPreview();
    renderPlayerBoard();
    renderShipTray();
    updateSetupStatus();
  }
}

function updateSetupStatus() {
  if (currentShipIndex >= SHIPS.length) {
    setStatus("Fleet ready. Press Start game!");
    startBtn.disabled = false;
  } else {
    const ship = SHIPS[currentShipIndex];
    setStatus(`Place your ${ship.name} (size ${ship.size}).`);
    startBtn.disabled = true;
  }
}

// ---- Play phase ----

function handleEnemyClick(r, c) {
  if (game.phase !== PHASE.PLAYER_TURN || aiThinking) return;
  const outcome = game.playerFire(r, c);
  if (outcome.result === "repeat" || outcome.result === "ignored") return;

  renderEnemyBoard();

  if (game.phase === PHASE.GAME_OVER) {
    endGame(true);
    return;
  }

  if (outcome.result === "hit") {
    setStatus(outcome.sunk ? `You sank the enemy ${outcome.ship.name}!` : "Hit! Now the enemy fires.");
  } else {
    setStatus("Miss. Enemy is taking aim...");
  }

  enemyBoardEl.classList.add("locked");
  aiThinking = true;
  setTimeout(aiTurn, 650);
}

function aiTurn() {
  const outcome = game.aiFire();
  renderPlayerBoard();
  aiThinking = false;
  enemyBoardEl.classList.remove("locked");

  if (game.phase === PHASE.GAME_OVER) {
    endGame(false);
    return;
  }

  if (outcome.result === "hit") {
    setStatus(outcome.sunk ? `The enemy sank your ${outcome.ship.name}! Your move.` : "Enemy hit your ship! Your move.");
  } else {
    setStatus("Enemy missed. Your move — fire at enemy waters.");
  }
}

function endGame(playerWon) {
  game.phase = PHASE.GAME_OVER;
  renderPlayerBoard();
  renderEnemyBoard();
  enemyBoardEl.classList.add("locked");
  showBanner(playerWon);
  setupControls.classList.add("hidden");
  playControls.classList.remove("hidden");
}

// ---- Controls ----

function startGame() {
  if (!game.begin()) return;
  setupControls.classList.add("hidden");
  playControls.classList.remove("hidden");
  renderShipTray();
  setStatus("Battle stations! Fire at enemy waters.");
}

function placeRandomly() {
  if (game.phase !== PHASE.SETUP) return;
  game.playerBoard.placeFleetRandomly(SHIPS);
  currentShipIndex = SHIPS.length;
  clearPreview();
  renderPlayerBoard();
  renderShipTray();
  updateSetupStatus();
}

function resetSetup() {
  if (game.phase !== PHASE.SETUP) return;
  game.playerBoard.reset();
  currentShipIndex = 0;
  clearPreview();
  renderPlayerBoard();
  renderShipTray();
  updateSetupStatus();
}

function newGame() {
  statusEl.className = "status";
  game.startNewGame();
  currentShipIndex = 0;
  horizontal = true;
  rotateBtn.textContent = "Rotate ship (now: Horizontal)";
  aiThinking = false;
  enemyBoardEl.classList.remove("locked");
  setupControls.classList.remove("hidden");
  playControls.classList.add("hidden");
  buildBoard(playerBoardEl);
  buildBoard(enemyBoardEl);
  attachBoardHandlers();
  renderPlayerBoard();
  renderEnemyBoard();
  renderShipTray();
  updateSetupStatus();
}

function toggleRotate() {
  horizontal = !horizontal;
  rotateBtn.textContent = `Rotate ship (now: ${horizontal ? "Horizontal" : "Vertical"})`;
}

// ---- Event wiring ----

function attachBoardHandlers() {
  playerBoardEl.onmouseover = (e) => {
    const cell = e.target.closest(".cell");
    if (!cell) return;
    previewPlacement(+cell.dataset.r, +cell.dataset.c);
  };
  playerBoardEl.onmouseleave = clearPreview;
  playerBoardEl.onclick = (e) => {
    const cell = e.target.closest(".cell");
    if (!cell) return;
    handlePlacementClick(+cell.dataset.r, +cell.dataset.c);
  };
  enemyBoardEl.onclick = (e) => {
    const cell = e.target.closest(".cell");
    if (!cell) return;
    handleEnemyClick(+cell.dataset.r, +cell.dataset.c);
  };
}

rotateBtn.addEventListener("click", toggleRotate);
randomBtn.addEventListener("click", placeRandomly);
resetBtn.addEventListener("click", resetSetup);
startBtn.addEventListener("click", startGame);
newGameBtn.addEventListener("click", newGame);

// ---- Boot ----

function init() {
  buildBoard(playerBoardEl);
  buildBoard(enemyBoardEl);
  attachBoardHandlers();
  game.startNewGame();
  renderPlayerBoard();
  renderEnemyBoard();
  renderShipTray();
  updateSetupStatus();
}

init();
