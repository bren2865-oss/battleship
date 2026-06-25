import test from "node:test";
import assert from "node:assert/strict";

import { Board } from "../js/board.js";
import { AI } from "../js/ai.js";
import { Game, PHASE } from "../js/game.js";
import { SHIPS, BOARD_SIZE } from "../js/constants.js";

test("ship placement respects bounds", () => {
  const b = new Board();
  assert.equal(b.placeShip("Destroyer", 0, 9, 2, true), false, "horizontal off right edge");
  assert.equal(b.placeShip("Destroyer", 9, 0, 2, false), false, "vertical off bottom edge");
  assert.equal(b.placeShip("Destroyer", 0, 0, 2, true), true);
});

test("ships may not overlap or touch", () => {
  const b = new Board();
  assert.equal(b.placeShip("Carrier", 0, 0, 5, true), true);
  // Overlap.
  assert.equal(b.placeShip("Destroyer", 0, 0, 2, true), false);
  // Directly adjacent (touching) below.
  assert.equal(b.placeShip("Destroyer", 1, 0, 2, true), false);
  // Diagonal touch is also forbidden ((1,5) touches the carrier's (0,4)).
  assert.equal(b.placeShip("Destroyer", 1, 5, 2, true), false);
  // Far enough away to be legal.
  assert.equal(b.placeShip("Destroyer", 2, 0, 2, true), true);
});

test("attacks register hits, misses, repeats and sinks", () => {
  const b = new Board();
  b.placeShip("Destroyer", 0, 0, 2, true);
  assert.equal(b.receiveAttack(5, 5).result, "miss");
  assert.equal(b.receiveAttack(5, 5).result, "repeat");
  const h1 = b.receiveAttack(0, 0);
  assert.equal(h1.result, "hit");
  assert.equal(h1.sunk, false);
  const h2 = b.receiveAttack(0, 1);
  assert.equal(h2.result, "hit");
  assert.equal(h2.sunk, true);
  assert.equal(b.allSunk(), true);
});

test("random fleet placement is always valid and complete", () => {
  for (let i = 0; i < 200; i++) {
    const b = new Board();
    b.placeFleetRandomly(SHIPS);
    assert.equal(b.ships.length, SHIPS.length);
    // Every ship cell must be non-touching: re-validate by counting neighbours.
    for (const ship of b.ships) {
      for (const { r, c } of ship.cells) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (b.inBounds(nr, nc) && b.occupancy[nr][nc] && b.occupancy[nr][nc] !== ship) {
              assert.fail("two ships are touching");
            }
          }
        }
      }
    }
  }
});

test("AI never repeats a shot and eventually sinks everything", () => {
  for (let game = 0; game < 100; game++) {
    const board = new Board();
    board.placeFleetRandomly(SHIPS);
    const ai = new AI();
    const seen = new Set();
    let shots = 0;
    while (!board.allSunk()) {
      const { r, c } = ai.nextMove();
      const key = `${r},${c}`;
      assert.equal(seen.has(key), false, "AI repeated a shot");
      seen.add(key);
      const outcome = board.receiveAttack(r, c);
      ai.registerResult(r, c, outcome.result, outcome.sunk);
      shots++;
      assert.ok(shots <= BOARD_SIZE * BOARD_SIZE, "AI took too many shots");
    }
  }
});

test("AI is reasonably efficient (hunt/target beats random)", () => {
  let total = 0;
  const runs = 300;
  for (let g = 0; g < runs; g++) {
    const board = new Board();
    board.placeFleetRandomly(SHIPS);
    const ai = new AI();
    let shots = 0;
    while (!board.allSunk()) {
      const { r, c } = ai.nextMove();
      const outcome = board.receiveAttack(r, c);
      ai.registerResult(r, c, outcome.result, outcome.sunk);
      shots++;
    }
    total += shots;
  }
  const avg = total / runs;
  // A purely random player averages ~96 shots; hunt/target should be well under.
  assert.ok(avg < 80, `AI averaged ${avg.toFixed(1)} shots, expected < 80`);
});

test("game enforces turn order and detects a winner", () => {
  const g = new Game();
  g.startNewGame();
  // Cannot start without a full fleet.
  assert.equal(g.begin(), false);
  g.playerBoard.placeFleetRandomly(SHIPS);
  assert.equal(g.begin(), true);
  assert.equal(g.phase, PHASE.PLAYER_TURN);
  // AI cannot fire on the player's turn.
  assert.equal(g.aiFire().result, "ignored");

  // Player sinks the entire enemy fleet by firing on every ship cell.
  for (const ship of g.enemyBoard.ships) {
    for (const { r, c } of ship.cells) {
      if (g.phase !== PHASE.PLAYER_TURN) {
        // Give the turn back by letting the AI shoot once.
        g.aiFire();
      }
      if (g.phase === PHASE.PLAYER_TURN) g.playerFire(r, c);
    }
  }
  assert.equal(g.winner, "player");
  assert.equal(g.phase, PHASE.GAME_OVER);
});
