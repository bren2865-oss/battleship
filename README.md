# ⚓ Battleship vs AI

A simple, dependency-free Battleship game you play in the browser against an AI
opponent. Pure HTML, CSS and vanilla JavaScript (ES modules) — no build step, no
backend.

## Play it

**Live:** https://bren2865-oss.github.io/battleship/

Or run it locally:

```bash
git clone https://github.com/bren2865-oss/battleship.git
cd battleship
python3 -m http.server 8000   # or any static file server
# open http://localhost:8000
```

> The game uses ES modules, so it must be served over `http://` — opening
> `index.html` directly with a `file://` URL will be blocked by the browser.

## How to play

1. **Place your fleet.** Hover the left grid to preview a ship, click to drop it.
   Use **Rotate** to switch between horizontal/vertical, or **Place randomly** to
   auto-place the whole fleet. Ships may not overlap or touch (not even
   diagonally).
2. **Fire.** Once both fleets are placed, click cells on the right grid (enemy
   waters) to fire. Red = hit, grey = miss.
3. The AI fires back after each of your shots. First side to sink the other's
   entire fleet wins.

The fleet is the standard five ships: Carrier (5), Battleship (4), Cruiser (3),
Submarine (3), Destroyer (2).

## The AI

The opponent uses a **hunt / target** strategy:

- **Hunt mode:** fires on a checkerboard (parity) pattern. Because the smallest
  ship is length 2, every ship must touch a parity cell, so this finds ships
  about twice as fast as random firing.
- **Target mode:** after a hit it probes the four neighbours, and once two hits
  line up it fires along that line until the ship is sunk.

Averaged over a few hundred simulated games it sinks the full fleet in well under
80 shots (random firing averages ~96).

## Project layout

```
index.html          markup + board containers
css/styles.css      styling
js/constants.js     board size, fleet definition, cell states
js/board.js         Board model: placement, attacks, win detection
js/ai.js            hunt/target AI opponent
js/game.js          turn state machine tying the boards + AI together
js/main.js          DOM rendering and event handling
tests/logic.test.mjs  Node test runner suite for the game logic
```

The game logic (`board.js`, `ai.js`, `game.js`) never touches the DOM, which is
what makes it testable headlessly.

## Tests

```bash
node --test
```

Covers placement/bounds/no-touch rules, attack resolution (hit/miss/repeat/sink),
random-fleet validity over 200 games, AI correctness and efficiency over hundreds
of simulated games, and the turn-order state machine.

See [BUGS.md](BUGS.md) for the bugs found while building this and how they were
fixed.
