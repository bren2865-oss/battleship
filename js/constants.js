export const BOARD_SIZE = 10;

// Standard Battleship fleet.
export const SHIPS = [
  { name: "Carrier", size: 5 },
  { name: "Battleship", size: 4 },
  { name: "Cruiser", size: 3 },
  { name: "Submarine", size: 3 },
  { name: "Destroyer", size: 2 },
];

export const CELL = {
  EMPTY: 0,
  SHIP: 1,
  MISS: 2,
  HIT: 3,
};
