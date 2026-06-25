import { BOARD_SIZE } from "./constants.js";

/**
 * Hunt / target AI.
 *
 * In "hunt" mode it fires on a checkerboard (parity) pattern, which is the
 * most efficient way to find ships since the smallest ship is length 2 and
 * therefore always touches a parity cell. Once it scores a hit it switches to
 * "target" mode, probing neighbours and then firing along the discovered line
 * until the ship is sunk.
 */
export class AI {
  constructor(size = BOARD_SIZE) {
    this.size = size;
    this.tried = new Set();
    this.targetStack = [];
    this.hitsOnCurrentShip = [];
  }

  key(r, c) {
    return `${r},${c}`;
  }

  inBounds(r, c) {
    return r >= 0 && r < this.size && c >= 0 && c < this.size;
  }

  /** Pick the next cell to fire at. */
  nextMove() {
    // Drain the target stack of any already-tried cells.
    while (this.targetStack.length > 0) {
      const cell = this.targetStack.pop();
      if (!this.tried.has(this.key(cell.r, cell.c))) return cell;
    }
    return this.huntMove();
  }

  huntMove() {
    const parity = [];
    const fallback = [];
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        if (this.tried.has(this.key(r, c))) continue;
        if ((r + c) % 2 === 0) parity.push({ r, c });
        else fallback.push({ r, c });
      }
    }
    const pool = parity.length > 0 ? parity : fallback;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /** Feed the outcome of a shot back to the AI so it can plan its next move. */
  registerResult(r, c, result, sunk) {
    this.tried.add(this.key(r, c));
    if (result !== "hit") return;

    this.hitsOnCurrentShip.push({ r, c });

    if (sunk) {
      // Ship is gone; abandon any leftover targets around it.
      this.hitsOnCurrentShip = [];
      this.targetStack = [];
      return;
    }

    if (this.hitsOnCurrentShip.length >= 2) {
      this.queueLineEnds();
    } else {
      this.queueNeighbours(r, c);
    }
  }

  queueNeighbours(r, c) {
    const neighbours = [
      { r: r - 1, c },
      { r: r + 1, c },
      { r, c: c - 1 },
      { r, c: c + 1 },
    ];
    for (const n of neighbours) {
      if (this.inBounds(n.r, n.c) && !this.tried.has(this.key(n.r, n.c))) {
        this.targetStack.push(n);
      }
    }
  }

  /** Once two hits line up, only fire at the two ends of that line. */
  queueLineEnds() {
    const hits = this.hitsOnCurrentShip;
    const sameRow = hits.every((h) => h.r === hits[0].r);
    const sameCol = hits.every((h) => h.c === hits[0].c);

    this.targetStack = [];

    if (sameRow) {
      const r = hits[0].r;
      const cols = hits.map((h) => h.c);
      const min = Math.min(...cols);
      const max = Math.max(...cols);
      this.pushIfValid(r, min - 1);
      this.pushIfValid(r, max + 1);
    } else if (sameCol) {
      const c = hits[0].c;
      const rows = hits.map((h) => h.r);
      const min = Math.min(...rows);
      const max = Math.max(...rows);
      this.pushIfValid(min - 1, c);
      this.pushIfValid(max + 1, c);
    } else {
      // Hits are not collinear (two separate ships touching diagonally is
      // impossible here, but a stray hit can happen) — fall back to probing
      // the most recent hit's neighbours.
      const last = hits[hits.length - 1];
      this.queueNeighbours(last.r, last.c);
    }
  }

  pushIfValid(r, c) {
    if (this.inBounds(r, c) && !this.tried.has(this.key(r, c))) {
      this.targetStack.push({ r, c });
    }
  }

  reset() {
    this.tried = new Set();
    this.targetStack = [];
    this.hitsOnCurrentShip = [];
  }
}
