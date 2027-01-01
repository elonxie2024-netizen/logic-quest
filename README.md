# Logic Quest

A top-down pixel adventure where exploring the world is how you learn math, from Math 6 up to early pre-calc. You wake up on a beach with no idea how you got there. Wrong answers aren't the end: you can always try again.

**Status: early prototype.** The beginning of the game is playable, and more is on the way.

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

## What to expect

- An open world to walk around in, with math as part of the place instead of a worksheet
- Characters to talk to, and plenty of things that react if you try them
- A story you can skip, but probably shouldn't
- An inventory, a map, and pages that keep track of what you've learned
- Automatic saving, and separate volume sliders for music and sounds

This page leaves out the rest on purpose, so play first if you don't want spoilers: the code gives everything away.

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
js/talk.js        what X says outside of scenes
js/reactions.js   how ordinary things react when you press E
js/harbor.js      scenery for one of the scenes
js/port.js        a second place to walk around: layout, scenery and collision
js/crowd.js       groups of people: conversations and passers-by
js/folk.js        drawing people from a short description
js/portlines.js   dialogue for those people, in one list to edit
js/voyage.js      travelling between places
js/encounter.js   encounters: questions, rules and rewards
js/bag.js         what you can do with the items you carry
js/monster.js     encounter art
js/content.js     scroll entries, items and their pictures
js/notes.js       filling in the gaps on a scroll page, the check mark and the badge
js/topics.js      the scroll's contents, by topic
js/tools.js       things to look up in the scroll
js/save.js        automatic saving and loading
js/guide.js       the walk through the options menu
js/mapart.js      the map picture and compass rose
js/art.js         menu backdrop and title logo
js/ui.js          shared panel and list drawing
js/font.js        5x7 pixel font
js/audio.js       music, effects, footsteps, waves
js/settings.js    saved settings
```

Test links: add `#menu`, `#settings`, `#credits`, `#game`, `#options`, `#controls`, `#inventory`, `#map` or `#cutscene` to the address to jump straight to a screen. Add `?lines` to show dialogue line numbers.
