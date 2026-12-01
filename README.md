# Hazel's Nap Drop

A physics puzzle starring Hazel. Get her into her nap bed: the big pink pillow on top of the gray storage tote.

**Level 1, Tennis Ball Towers.** Hazel stands on a wooden beam resting on two pyramids of tennis balls.
Tap a ball to knock it out, and the beam settles onto whatever is left.

- Too little slant (one row off the right pyramid) and Hazel stays put.
- Just right (two rows lower on the right) and she slides down, hops off the end and lands on her pillow.
- Too steep (three rows dropping at once, for example by tapping fast) and she crashes into the side of the tote.
- Tilt it left and she slides off the wrong end.

Fewer taps earns more stars. Two taps is the best possible (hint: think about the bottom row).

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
| `levels.js` | Builds each level's bodies, plus the rules (`grip`, `judge`) | a module of factory functions |
| `game.js` | Game loop, drawing, taps, win/miss screens | your pygame `main.py` |
| `dog-sprite.js` | Paints Hazel. Copied from Hazel Dash's `engine/`, plus a new curled-up "donut" nap pose (`paintCurl`) | a shared helper module |
| `tools/check.js` | Headless tester: replays tap sequences with the real physics | a pytest file |
| `tools/icon.html` | Draws the app icon | a one-off script |

The physics runs in fixed 1/60-second steps, so the same taps at the same moments always give the same result.
That is what makes `tools/check.js` trustworthy.

## Tweaking the level

Positions and sizes live in the `layout` block at the top of level 1 in `levels.js`.
After changing them, re-test:

```bash
node tools/check.js
```

It needs Node.js (`brew install node`) but nothing from npm. It prints `ok` or `FAIL` for the key cases:
too gentle, just right, the 2-tap solution, too steep, and wrong way.

Two physics notes, in case something feels odd:

- Matter.js friction is "sticky" at low speeds, so Hazel has zero friction and `grip()` holds her in place
  while the beam is flatter than `gripDeg` (8 degrees).
- The bottom row of each pyramid is pinned in place so the stacks don't slowly splay apart.
  Knocking a bottom ball out still drops everything above it.
