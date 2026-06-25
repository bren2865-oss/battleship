import { BOARD_SIZE, CELL } from "./constants.js";

/**
 * A single player's board: the grid, the ships placed on it, and the
 * record of shots that have landed on it.
 */
export class Board {
  constructor(size = BOARD_SIZE) {
    this.size = size;
    // grid[r][c] holds a CELL value describing what has been *revealed*.
    this.grid = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => CELL.EMPTY)
    );
    // ships: { name, size, cells: [{r,c}], hits: Set("r,c") }
    this.ships = [];
    // occupancy[r][c] -> reference to the ship occupying that cell (or null).
    this.occupancy = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => null)
    );
  }

  inBounds(r, c) {
    return r >= 0 && r < this.size && c >= 0 && c < this.size;
  }

  /** Cells a ship would occupy. Returns null if out of bounds. */
  shipCells(r, c, size, horizontal) {
    const cells = [];
    for (let i = 0; i < size; i++) {
      const rr = horizontal ? r : r + i;
      const cc = horizontal ? c + i : c;
      if (!this.inBounds(rr, cc)) return null;
      cells.push({ r: rr, c: cc });
    }
    return cells;
  }

  /** Can a ship of `size` be placed at (r,c)? Ships may not touch or overlap. */
  canPlace(r, c, size, horizontal) {
    const cells = this.shipCells(r, c, size, horizontal);
    if (!cells) return false;
    for (const { r: rr, c: cc } of cells) {
      // Check the cell and all 8 neighbours for an existing ship.
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = rr + dr;
          const nc = cc + dc;
          if (this.inBounds(nr, nc) && this.occupancy[nr][nc]) return false;
        }
      }
    }
    return true;
  }

  placeShip(name, r, c, size, horizontal) {
    if (!this.canPlace(r, c, size, horizontal)) return false;
    const cells = this.shipCells(r, c, size, horizontal);
    const ship = { name, size, cells, hits: new Set() };
    this.ships.push(ship);
    for (const { r: rr, c: cc } of cells) {
      this.occupancy[rr][cc] = ship;
    }
    return true;
  }

  /**
   * Fire at (r,c). Returns { result: "hit"|"miss"|"repeat", sunk, ship }.
   */
  receiveAttack(r, c) {
    if (!this.inBounds(r, c)) return { result: "invalid" };
    if (this.grid[r][c] === CELL.HIT || this.grid[r][c] === CELL.MISS) {
      return { result: "repeat" };
    }
    const ship = this.occupancy[r][c];
    if (ship) {
      this.grid[r][c] = CELL.HIT;
      ship.hits.add(`${r},${c}`);
      const sunk = ship.hits.size === ship.size;
      return { result: "hit", sunk, ship };
    }
    this.grid[r][c] = CELL.MISS;
    return { result: "miss", sunk: false, ship: null };
  }

  allSunk() {
    return this.ships.length > 0 && this.ships.every((s) => s.hits.size === s.size);
  }

  reset() {
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        this.grid[r][c] = CELL.EMPTY;
        this.occupancy[r][c] = null;
      }
    }
    this.ships = [];
  }

  /** Randomly place a list of ship definitions. Throws if it cannot. */
  placeFleetRandomly(shipDefs) {
    this.reset();
    for (const def of shipDefs) {
      let placed = false;
      for (let attempt = 0; attempt < 1000 && !placed; attempt++) {
        const horizontal = Math.random() < 0.5;
        const r = Math.floor(Math.random() * this.size);
        const c = Math.floor(Math.random() * this.size);
        placed = this.placeShip(def.name, r, c, def.size, horizontal);
      }
      if (!placed) throw new Error(`Could not place ${def.name}`);
    }
  }
}
