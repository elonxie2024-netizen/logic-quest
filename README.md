# Logic Quest

A top-down pixel adventure where exploring the world is how you learn math. You wash up on a tutorial island, then travel to a continent of regions (grasslands, desert, forest, mountains and more), each built around a school math topic from Math 6 up to early pre-calc. Wrong answers aren't the end: you can always try again.

**Status: early prototype.** The title screen and a walkable tutorial island exist. There are no puzzles, encounters or story yet.

## Play

https://elonxie2024-netizen.github.io/logic-quest/

Or download the repo and open `index.html` in a browser. There is nothing to install or build.

## Controls

| Action | Keys |
| --- | --- |
| Move | Arrow keys or WASD |
| Look closer at things | E, Enter or Space when the prompt shows |
| Options (pause, controls, settings, main menu) | Esc or Tab, or click the button in the top-left corner |
| Menus | Up/Down, Enter to select, Esc to go back |

## What's in the prototype

- Title screen with a main menu, settings and credits placeholder
- A walkable island with a natural coastline, groves of trees, rocks, bushes and a beach
- Animated water, foam, swaying trees and grass, footsteps, dust and footprints
- The first puzzle: a rock by the shore with shells on it (look closer, count, type the total)
- Solving it earns the scroll (item-get animation), then X walks you through the options menu: hover for a description, click to be asked "Do you want to do this?"
- In-game options with a controls guide
- New Game starts an opening cutscene with X (dialogue, portraits, choices, equations in proper notation). Skip it from the options menu (Esc).

## Feedback

If you're testing: what felt good or bad when walking around, what looked odd, and whether anything broke. Mention your browser and screen size if something looks wrong.

## For developers

Plain HTML canvas and JavaScript at a 320x180 internal resolution, scaled by whole numbers so pixels stay square. All art and sound are generated in code, so there are no asset files.

```
index.html        page and script order
js/main.js        app loop and switching between menu and game
js/menu.js        title screen and main menu
js/game.js        walking, collision, camera, animation
js/world.js       island shape, terrain, objects, collision data
js/sprites.js     player and tree/rock/bush sprites
js/options.js     in-game options panel
js/art.js         menu backdrop and title logo
js/ui.js          shared panel and list drawing
js/font.js        5x7 pixel font
js/audio.js       music, effects, footsteps, waves
js/settings.js    saved settings
```

Test links: add `#menu`, `#settings`, `#credits`, `#game`, `#options`, `#controls`, `#inventory`, `#map` or `#cutscene` to the address to jump straight to a screen. Add `?lines` to show dialogue line numbers.
