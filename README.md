# Logic Quest

A top-down pixel adventure where exploring the world is how you learn math. You wash up on a tutorial island, then travel to a continent of regions (grasslands, desert, forest, mountains and more), each built around a school math topic from Math 6 up to early pre-calc. Wrong answers aren't the end: you can always try again.

**Status: early prototype.** A walkable tutorial island with an opening cutscene, three puzzles, one encounter, a scroll, an inventory, a map and automatic saving, and a first small piece of the mainland: a busy dock you can sail to and walk around. No puzzles on the mainland and no Y yet.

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
- Ordinary things react when you walk up and press E: trees, palms, rocks, bushes and the water's edge
- After the third puzzle X pulls in his boat, and Puff jumps out of it and stands in the way: a fight where the sign and the wording push you toward the wrong operation. Puff starts with 3 clouds; a right answer pops one off, a wrong one adds one. None left and you win; at 6 it blocks the boat and dances, and you can try again. Winning earns its sign and 10 coins, winning without a mistake 10 more, once each; losing costs nothing.
- Sailing away: the fog closes, everything goes black, and the mainland comes out of the fog, a busy port at the edge of a red desert. The boat touches the dock and you are standing on it. After the first time the crossing takes a few seconds, and you can go back and forth whenever you like
- The dock: one street with a pier, a ferry that has seen better days, market stalls and a gate that is closed. People talk to each other, and you overhear them when you walk past; press E next to someone and they turn to you, answer briefly and turn back. Others carry things around, look at the stalls and go in and out of the houses. Crates, barrels, laundry, a bell and the gulls react to E. It has its own music
- Three puzzles, one after another: a shell rock (addition), a tide pool (subtraction) and coconut palms (multiplication, multiple choice). Each unlocks a page in the scroll. X comments if you look too early or come back later.
- Solving the first one earns the scroll (item-get animation), then X walks you through the options menu: hover for a description, click to be asked "Do you want to do this?"
- Scroll pages from subtraction on have gaps to fill in: drag words into them (or click, or arrow keys and Enter). A wrong word falls back out and X says why; a finished page gets a check mark and a white badge
- Things you can do with what you carry: click an item in the inventory to throw it away, use it or eat it. A thrown starfish goes back to the tide pool, a thrown coconut can be picked up again, and coconuts are also good for lifting weights
- In-game options: scroll (one page per thing you have learned, turn pages with the arrows), inventory (X reports on what you carry), map (the place you are in, grey fog beyond), controls and settings (separate volume sliders for music and sounds, 0 is silent)
- Saving: the game saves itself every few seconds, when a scene ends and when you leave. CONTINUE on the title screen picks it up, on the island or at the dock; NEW GAME asks before erasing it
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
js/world.js       island shape, terrain, objects, collision data, and switching between places
js/sprites.js     player and tree/rock/bush sprites
js/options.js     in-game options: scroll, inventory, map, controls, settings
js/puzzle.js      every look-closer problem as data, and the engine that plays them
js/talk.js        what X says when you talk to him, revisit a solved spot, or look at one too early
js/reactions.js   what trees, rocks, bushes and the water do when you press E next to them
js/harbor.js      the first sight of the mainland, at the end of that ride: the port, its people and the fog clearing
js/port.js        the dock on the mainland: the street, houses, stalls, ferry, boats, gulls and what blocks your way
js/crowd.js       the people at the dock: pairs who talk to each other in bubbles, and everyone who walks past
js/folk.js        drawing those people from a short description
js/portlines.js   everything the people at the dock say, in one list to edit
js/voyage.js      the boat between the island and the mainland: the scene at the water, the first ride and the short trips
js/encounter.js   the fight with Puff: questions, rules, rewards and rematches
js/bag.js         what you can do with the items you carry: menus, throwing, the weightlifting
js/monster.js     everything Puff looks like, plus the coins
js/content.js     scroll entries, items and their pictures
js/notes.js       filling in the gaps on a scroll page, the check mark and the badge
js/save.js        automatic saving and loading
js/guide.js       X walking you through the options menu
js/mapart.js      the map picture and compass rose
js/art.js         menu backdrop and title logo
js/ui.js          shared panel and list drawing
js/font.js        5x7 pixel font
js/audio.js       music, effects, footsteps, waves
js/settings.js    saved settings
```

Test links: add `#menu`, `#settings`, `#credits`, `#game`, `#options`, `#controls`, `#inventory`, `#map` or `#cutscene` to the address to jump straight to a screen. Add `?lines` to show dialogue line numbers.
