# Lagori Astra

[Play in your browser](https://jeevanmr.com/lagori-astra/)

Bengaluru and Pune play seven stones on a school ground. Knock the stack down, then rebuild it before a fielder can hit a runner below the knee. Play against the computer or share one screen with a friend.

[![Arjun aims at seven stones in a Bengaluru vs Pune match](docs/gameplay.jpg)](https://jeevanmr.com/lagori-astra/)

For your first throw, keep the crosshair on the stack. Hold **Space** and release near 65%. Hold **E** to run for the loose stones. Tap **Space** when the dodge warning appears.

## Controls

| Action | Bengaluru | Pune in two-player mode |
| --- | --- | --- |
| Aim, move, change target left or right | WASD | Arrows |
| Hold to wind up, release to throw | Space | Enter |
| Follow the next stone and return to the square | Hold E | Hold right Shift |
| Dodge, dive or throw a tag | Space | Enter |
| Pass | Q | / |

In solo play, the arrows also work for Bengaluru. C centres the aim. Tap the action key during a warning to time a jump, or hold a direction as you tap to dodge that way. Pickup and placement happen on contact. The next available teammate can fetch a stone while you run.

Move the catcher left or right for the opening throw. When the stack breaks, your fielders go after the loose ball. You can steer the marked player. Control follows possession. Your feet stay planted until you pass or throw. A and D cycle through runners in order across the screen.

With a mouse or touch, hold on the court, drag to adjust aim and release. Tap a stone or the square to run there, or drag to steer. Tap a runner to tag or a teammate to pass. Right-click to dodge, dive or pass. Touchscreens have separate Run and Dodge buttons so you can use both thumbs.

On a standard gamepad, use the left stick, A for actions, X to run, B to pass, LB and RB to change target, Start to pause and Y for help or a replay. Use the D-pad and A in menus. The first controller plays Bengaluru and a second plays Pune.

## Match and replay

Esc pauses. Under Players, choose Two players and select New match to share a keyboard or use two controllers. The match settings apply to a new game. Volume and graphics change immediately. H opens the guide, M mutes and F toggles full screen when supported.

After a throw press Enter to continue, or R to replay the last 18 seconds. C changes cameras, S cycles 0.5×, 1× and 0.25×, Space pauses and the left and right arrows step through 120 Hz samples. Hold Shift to jump a tenth of a second. Drag the timeline to scrub. Esc returns to the result. Replays are silent.

## Rules in this version

Two teams of seven take turns at a line about 20 feet from the stack. A thrower gets three tries. A one-bounce catch on a miss retires that thrower. A clean catch, including a deflection off the stones, changes sides immediately. Once all seven throwers retire, the other team takes over. None of these changes scores a point.

After a hit, replace every loose stone in size order. The last placement calls Lagori automatically, wins one point and keeps the throw. If the fielding side lands a direct hit on any runner below the knee first, they get the point and take the next throw. A bounced tag does not count.

The default is first to five. There’s also a short game to three and a longer one to ten. This uses the [seven-a-side rules with diagrams](https://www.pakkapatriot.com/lagori-seven-stones-game-rules-explained-with-diagrams/), with automatic pickup, passing assistance, dodge timing and a short slow-motion view of the break for browser play. The teams and ground are fictional. See [CREDITS.md](CREDITS.md) for the references and asset licences.

## Run locally

Open `index.html` in a WebGL browser with the game folders beside it. The game works offline. No server or package installation is required.

With Node.js 20 or later, run `npm test` to check scoring, collisions, replays and the throwing animation. Run `npm run build` to create a self-contained copy at `build/Lagori.html`. All the assets and their licences are bundled locally.

For the optional browser tests, install Playwright Core with `npm ci` and set `CHROME_PATH` to your Chrome executable if you use a nonstandard path or a platform other than macOS. Run `npm run test:browser` for a smoke test or `npm run test:release` for the complete offline suite.

Run `npm run test:web` to check a slow download, missing textures and retrying a failed startup. The web game loads smaller court and player textures first, then applies the original full-resolution maps between plays. The offline build includes the full textures from the start.

GitHub Pages serves the root of the main branch. All game paths are relative, so the same files work at a project URL or directly from disk.
