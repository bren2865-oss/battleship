import { Board } from "./board.js";
import { AI } from "./ai.js";
import { SHIPS } from "./constants.js";

export const PHASE = {
  SETUP: "setup",
  PLAYER_TURN: "player_turn",
  AI_TURN: "ai_turn",
  GAME_OVER: "game_over",
};

/**
 * Owns the two boards, the AI, and the turn state machine. The UI layer calls
 * into this class and reads its state; the game logic never touches the DOM.
 */
export class Game {
  constructor() {
    this.playerBoard = new Board();
    this.enemyBoard = new Board();
    this.ai = new AI();
    this.phase = PHASE.SETUP;
    this.winner = null;
  }

  startNewGame() {
    this.playerBoard.reset();
    this.enemyBoard.reset();
    this.ai.reset();
    this.enemyBoard.placeFleetRandomly(SHIPS);
    this.phase = PHASE.SETUP;
    this.winner = null;
  }

  /** Begin play. Requires the player to have placed the full fleet. */
  begin() {
    if (this.playerBoard.ships.length !== SHIPS.length) return false;
    this.phase = PHASE.PLAYER_TURN;
    return true;
  }

  /** Player fires at the enemy board. */
  playerFire(r, c) {
    if (this.phase !== PHASE.PLAYER_TURN) return { result: "ignored" };
    const outcome = this.enemyBoard.receiveAttack(r, c);
    if (outcome.result === "repeat" || outcome.result === "invalid") {
      return outcome;
    }
    if (this.enemyBoard.allSunk()) {
      this.phase = PHASE.GAME_OVER;
      this.winner = "player";
      return outcome;
    }
    // A hit grants another turn only in some rule sets; here every shot ends
    // the turn, which keeps the AI and player on equal footing.
    this.phase = PHASE.AI_TURN;
    return outcome;
  }

  /** The AI takes one shot at the player's board. */
  aiFire() {
    if (this.phase !== PHASE.AI_TURN) return { result: "ignored" };
    const { r, c } = this.ai.nextMove();
    const outcome = this.playerBoard.receiveAttack(r, c);
    this.ai.registerResult(r, c, outcome.result, outcome.sunk);
    outcome.r = r;
    outcome.c = c;
    if (this.playerBoard.allSunk()) {
      this.phase = PHASE.GAME_OVER;
      this.winner = "ai";
      return outcome;
    }
    this.phase = PHASE.PLAYER_TURN;
    return outcome;
  }
}
