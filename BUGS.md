# Bugs found & how they were fixed

This is a short log of the real bugs I hit while building and testing the game,
the root cause of each, and the fix. The game logic is covered by a headless test
suite (`tests/logic.test.mjs`, run with `node --test`); several of these were
caught or pinned down by those tests, the rest by playing the game in the
browser.

---

### 1. Status bar froze after starting a second game

**Symptom:** The first game played fine, but after the end-of-game banner
appeared and I clicked **New game**, the status line ("Place your Carrier", "Your
move", etc.) stopped updating for the rest of the session.

**Root cause:** When a game ended, the code *replaced* the `<p id="status">`
element with a freshly-created `<div class="banner">` (via `replaceWith`), and on
**New game** built another fresh status node. But `main.js` had captured a single
`statusEl` reference at load time. After the node was swapped out, every later
`setStatus()` call wrote text into the original, now-detached element that was no
longer in the page — so updates silently went nowhere.

**Fix:** Stop swapping DOM nodes. The status `<p>` is now permanent; showing the
win/lose banner just toggles CSS classes and text on it, and **New game** clears
those classes. One stable element, no stale references.

```diff
- const banner = document.createElement("div");
- banner.className = `banner ${won ? "win" : "lose"}`;
- statusEl.replaceWith(banner);          // statusEl is now detached
+ statusEl.className = `status banner ${won ? "win" : "lose"}`;
+ statusEl.textContent = won ? "🎉 You win!" : "💥 You lose.";
```

---

### 2. Player could fire multiple shots during the AI's turn

**Symptom:** Rapidly clicking enemy cells fired several shots before the AI
responded, letting the player take extra turns and skip the AI entirely.

**Root cause:** The AI moves on a short delay (`setTimeout`, ~650 ms) so the hit/
miss is readable. During that window the board was still accepting clicks. Each
click that landed before the turn flipped back resolved as another player shot.

**Fix:** Two guards. The game's turn state machine rejects `playerFire` unless it
is actually `PLAYER_TURN`, and the UI sets an `aiThinking` flag plus a `.locked`
class on the enemy board for the duration of the AI's delay, ignoring clicks
until the AI has moved. Firing on an already-targeted cell now returns `repeat`
and costs no turn.

---

### 3. Re-firing an already-hit cell wasted the player's turn

**Symptom:** Clicking a cell that was already a hit or a miss handed the turn to
the AI anyway, effectively wasting a shot.

**Root cause:** `receiveAttack` happily re-marked already-resolved cells and the
caller treated every click as a completed shot.

**Fix:** `receiveAttack` now returns `{ result: "repeat" }` for any cell that was
already fired on, and the UI ignores `repeat` results — no shot is spent and the
turn does not pass. Covered by the "attacks register hits, misses, repeats and
sinks" test.

---

### 4. AI could re-target cells it had already tried (risk of stalling)

**Symptom:** While building the targeting logic, the AI's "to-try" stack could
hold cells it had since fired on (e.g. a neighbour queued from two different
hits), so it could pop and "fire" at an already-tried cell — a wasted move, and
in the worst case a stall.

**Root cause:** Cells were pushed onto the target stack when a hit was found, but
nothing rechecked them against the set of already-fired cells at pop time.

**Fix:** `nextMove` drains the target stack of any already-tried cell before
returning, and `registerResult` only ever queues untried, in-bounds neighbours.
A 100-game simulation test asserts the AI **never repeats a shot** and always
finishes within the 100-cell budget.

```js
while (this.targetStack.length > 0) {
  const cell = this.targetStack.pop();
  if (!this.tried.has(this.key(cell.r, cell.c))) return cell;
}
return this.huntMove();
```

---

### 5. Placement rule for touching ships (caught by a test)

**Symptom:** A unit test I wrote asserted that a ship placed diagonally adjacent
to another should be allowed — and it failed.

**Root cause:** This one was a wrong assumption on my part rather than a code
bug: I expected diagonal contact to be legal. Standard Battleship (and clean
line-detection for the AI) requires that ships never touch, including
diagonally. `canPlace` correctly checks all 8 neighbours of every cell.

**Fix:** Corrected the test to encode the real rule (no touching, including
diagonals) and added a 200-game property test that verifies the random fleet
placer never produces two touching ships. This pinned down the intended rule and
guards it going forward.

---

## Testing summary

- `node --test` runs the full logic suite headlessly (placement, bounds, no-touch,
  attack resolution, random-fleet validity ×200, AI correctness + efficiency
  ×hundreds, turn-order state machine).
- Manual browser testing covered ship preview, rotation, invalid/out-of-bounds
  placement feedback, random placement, the fire → AI-response loop, repeat-click
  handling, and the new-game reset.
