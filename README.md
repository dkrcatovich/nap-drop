# Hazel's Nap Drop

A physics puzzle starring Hazel. Get her into her nap bed: the big pink pillow on top of the gray storage tote.
Fewer taps earns more stars. Tap the grid button (top right) to pick a level; the URL hash (`#3`) also jumps to one.
On a keyboard, Space (or R) restarts the level instantly and N skips to the next one.

## The levels

Levels 1-6 are **Training**: each one introduces a mechanic. Levels 7-11 are **Challenge** levels that combine
them with timing, chain reactions, a moving bed and decoys.

| # | Level | What you do | The catch |
|---|---|---|---|
| 1 | Tennis Ball Towers | Tap tennis balls out of two pyramids so the beam tilts | Too steep and she crashes into the tote; tilt left and she slides the wrong way |
| 2 | Hippo Catapult | Cut (tap or swipe) one string so a toy drops on the seesaw's high end | Clam is too light, books are too heavy; only the hippo flings her just right |
| 3 | Drawbridge | Pull the brass peg and the red pin to lower the board, then knock the book away | Do it in the wrong order and the board slams or she slides off early |
| 4 | Laundry Lift | Take tennis balls out of the bag under the basket so the bungee lifts it, then pull the gate pin | Two balls out is too low, all four is too high: the gate jams either way |
| 5 | Balancing Act | Lighten the left side of a seesaw so the hanging bucket (with the hippo) tips it | Clam first and she slides to the low end and pins it; remove the post and it's too steep |
| 6 | Rube Goldberg Nap | Move the blue book, cut the rope: the ball rolls down two ramps and knocks the purple domino out from under Hazel's board | Knock out the book stack under the board and it drops too far |
| 7 | Swing Time | Cut the tie-back so Hazel's swing goes, then cut the swing's right rope to tip her off | Only a ~0.4 s window on the first swing lands her in bed |
| 8 | Double Bounce | Pull the pin freeing seesaw B, then drop the hippo: seesaw A throws the ball, the ball knocks a paint can off its shelf, the can lands on B and launches Hazel | Clam and books throw the ball wrong; forget the pin and B can't move |
| 9 | Bed on Wheels | Clear the doorstop, release the bowling ball to send the bed rolling, then open Hazel's trapdoor as it passes under her | The doorstop stops the bed short; the drop has a ~0.7 s window |
| 10 | Ramp Builder | Drag boards into place (drag the pink dot or use the scroll wheel to turn them), then press Go | A bookcase is in the way; one well-placed board is enough for 3 stars. Space retries with your boards kept |
| 11 | Magnet Crane | Tap ceiling magnets on and off to hand the trolley from one to the next, then pull the gate pin over the bed | A magnet only reaches so far; two on at once parks the trolley halfway |
| 12 | Magnet Relay | Lift the dog-food can with the hanging magnet, switch on the wall magnet to swing it over the seesaw tray, then switch both off | Magnets pull each other three times harder than plain metal; swing first and the can is out of reach. Decoy: the hippo on a rope slides down a ramp into the tray but is too light |
| 13 | Uphill Pull | Place a board from the can's shelf up to the ledge, press Go, switch the magnet on to drag the can up, then off so it rolls into the seesaw tray | The magnet can drag the can up a slope but can't lift it; the short board is a decoy (too short, the can falls from too low) |
| 14 | Catch and Drop | Cut the hippo: seesaw A throws the can into the weak magnet's reach, then switch the magnet off so the can drops into seesaw B's tray | The clam is too light; the books throw the can over the magnet onto the little hanging shelf |
| 15 | Pulley Lift | Drop the clam and the books into the basket, wait for the lift to settle, knock out the gate | Books alone: too low (hits the tote); books plus hippo: too high (lands on the shelf) |
| 16 | Ratchet Ramp | Tap the ratchet 3 to 6 times (5 degrees a notch; its gear pushes up a toothed post under the ramp), then Go | Fewer: too slow; more: clips the far side |
| 17 | Runaway Cart | Put one brake mat on the table, then Go | No mat: too fast; a mat on the slope stops the cart |
| 18 | Conveyor Belt | Run the belt left until the books fall off, then drop the can (magnet off) and run it right | The light books land in the tray first and barely launch her |
| 19 | Paddle Wheel | Cut the bowling ball and one tennis ball over the chute | Bowling ball alone: not steep enough; everything: too steep; the left ball pushes against the ratchet |
| 20 | Gear Train | Gears 40, 25, 30 on the first, second and fourth pegs, then Go | The two big gears reach but turn the winch the wrong way |

## Run it

```bash
python3 serve.py          # then open http://localhost:8766
```

`python3 -m http.server` works too, but `serve.py` turns off caching so edits always show up.

## How the code is laid out

| File | What it does | Python analogy |
|---|---|---|
| `index.html` | Loads the scripts in order and holds the `<canvas>` | like a `main` that does the imports |
| `vendor/matter.min.js` | [Matter.js](https://brm.io/matter-js/) 0.19.0, the 2D physics engine (MIT license) | like `pymunk` |
| `kit.js` | Building blocks (`ball`, `plank`, `box`, `basket`, `string`, `pin`, `weld`...), the tap actions, and the rules (`grip`, `judge`) | a small library module |
| `levels.js` | One dict-like object per level: `name`, `par`, a `layout` of numbers, `build(kit, layout)` and `tests` | a list of config dicts plus factory functions |
| `game.js` | Game loop, drawing, taps and swipes, level picker, win/miss screens | your pygame `main.py` |
| `dog-sprite.js` | Paints Hazel, including the curled-up "donut" nap pose (`paintCurl`) | a shared helper module |
| `prizes.js` | Draws the hippo and clam toys (from Hazel Dash) | a shared helper module |
| `tools/check.js` | Headless tester: replays tap sequences with the real physics | a pytest file |
| `tools/icon.html` | Draws the app icon | a one-off script |

The physics runs in fixed 1/60-second steps, so the same taps at the same moments always give the same result.
That is what makes `tools/check.js` trustworthy.

## Testing and tweaking

Each level's numbers live in its `layout` block in `levels.js`. After changing them:

```bash
node tools/check.js                 # every level's tests
node tools/check.js 5               # just level 5
node tools/check.js 5 books,clam    # try your own taps, prints Hazel's path
O='{"bedX":620}' node tools/check.js 5 books,clam   # same, with a layout value overridden
```

Ids in a sequence are one second apart, `a+b` means the same instant, `wait` skips a second, and `id@2.35`
happens at exactly 2.35 seconds (for the timing levels). In build levels, `long=100/250/16` places the board
`long` at x 100, y 250, turned 16 degrees, and `go` lets Hazel go.
A test that expects `miss` passes on any way of missing. It needs Node.js (`brew install node`) but nothing from npm.

A few physics notes, in case something feels odd:

- Matter.js friction is "sticky" at low speeds, so Hazel has zero friction and `grip()` holds her in place
  while she's on a surface flatter than the level's `gripDeg`. It also stops her slowly creeping downhill.
- Things glued onto a moving board (level 5) use `weld`, and the board has no friction, otherwise the
  board sticks to whatever it rests on.
- A hanging basket that always stays level must hang from one rope, not two: two ropes would lock the
  seesaw in place.
- Magnets (`k.magnet`) pull bodies marked `plugin.metal`; a body with `plugin.rail` is only pulled sideways.
  Magnetism isn't built into Matter.js, so `magnetForces()` in kit.js applies the pull every step.
- The bed can ride on a cart (`k.bed(x, y, { cart: true })`); the win check and the soft-pillow damping
  measure Hazel's speed relative to the bed, so landing on a rolling bed works.
- The bottom row of each tennis-ball pyramid is pinned in place so the stacks don't slowly splay apart.

## Sign-in (optional)

The level picker has a "Sign in" box (Google or an emailed link). If DK has approved your email, your best stars are copied to the shared Firebase project (`players/{uid}.apps.napDrop`) and merged across devices, keeping the higher star count per level. Everyone else keeps their stars on the device. `cloud.js` is the Firebase part (the library in `vendor/firebase` only loads once you sign in); `account.js` is the sign-in box and how stars are packed up. Sign-in only works on authorized domains (localhost and dkrcatovich.github.io). No rules change was needed: the shared rules already let each player save any game's slot.
