# Sweet Day-O

A 2D pixel-art orchard game, built one milestone at a time.

**Current milestone — Phase 5: Online rooms.** One to four foxes work together to gather fruit (30
per fox) before three minutes run out, while computer-controlled wolf guards hunt them through a
village of woods, ponds, hedges and homes. Play on one screen, or online in a private room with a 4-letter
code. There are no pressure plates yet.

## Running

```bash
npm install
npm run dev        # http://localhost:5173
```

### Controls

| Fox | Move | Shake a tree / pick up / drop fruit |
| --- | ---- | ---------------------------- |
| P1 | W A S D | Space |
| P2 | ↑ ← ↓ → | Enter |
| P3 | I J K L | O |
| P4 | Numpad 8 4 5 6 (or 2), Num Lock on | Numpad 0 |
| Any fox nobody is using | Gamepad stick or d-pad | A (bottom button) |

- **Phones and tablets:** a control stick (bottom left) moves your fox and a button (bottom
  right) shakes trees. It shows a **Shake**, **Pick up** or **Drop**
  picture when there is something to do, and is empty otherwise. Held sideways, they sit at the left and right edges. They appear only on
  touch devices, during a round. If several foxes share the phone, you choose which is yours first.
- **Menus:** use the mouse or touch, or any control set: move to choose, shake to confirm.
- **Starting:** choose **Start game**, then how many foxes are playing. All four fit on the
  keyboard, and gamepads work too. Someone playing alone can use any control set.
- **Goal:** 30 fruit per fox, all together, within 3 minutes. If time runs out, the guards win.
- **Guards:** always two, controlled by the computer. They start beside the foxes and stand still for
  the first 5 seconds.
  A caught fox drops all its fruit on the ground, where any fox can pick it up again, and can't be
  caught again for 3.85 seconds. The guard stands still for 2.2 seconds after a catch. Guards can't see through hedges or buildings.
- **Settings:** guards can be switched off, and the difficulty can be Easy, Normal (the default) or
  Hard. It changes how fast guards are, how far they see and how long they keep chasing. Online, the
  host's choice counts. Choices are remembered in the browser.
- **Sound:** the speaker button or the M key switches the sound effects off and on. This is remembered too.
- **Menu during a round:** the button next to the speaker, or Esc, offers **Keep playing** and **Main menu**.
  On one screen the game pauses meanwhile; an online round goes on. If the host leaves, the room closes.
- **Winning:** confetti, a fanfare and foxes jumping for joy, then the result. Anyone who has asked their device for
  less motion gets just the fanfare and the result.
- **After a round:** play again with the same foxes, or go back to the menu.
- **Shaking:** stand next to a fruit tree's trunk and press your shake button. The fox grabs the nearer
  side of the trunk and all its fruit falls, spread evenly around the front and sides of the tree. Trees without fruit can't be shaken.
- **Great trees:** with two or more foxes, four huge trees bear 8 to 10 fruit each, but need two foxes, one on each side. The
  first to press struggles and calls for help until the second presses on the other side; then all the
  fruit falls at once. Walking away lets go. If the struggling fox is out of your view, its **HELP!** label
  waits at the edge of your screen with an arrow pointing the way. One is always on the island in the north-east pond. They only appear with
  two or more foxes; in solo games the island has an ordinary tree instead.
- **Hints:** with a keyboard or gamepad, a label over the fox shows the key and what it does right now.
- **Collecting:** stand on or close to fruit on the ground and press the same button. Each press picks up one
  fruit, so tap quickly to clear a pile. The panels in the top-right show each player's count.
- **Speed:** foxes have four speeds: fastest with 0–9 fruit, then slower at 10, 25 and 40. The basket
  on the fox's back looks fuller and heavier at each step, and the bars in each player's panel show the speed.
  The fox tires at the same steps: it pants, then its cheeks redden, then at its slowest its whole face is red and it huffs quickly. Being caught empties the basket, so the fox is fast again.
- **Dropping:** with nothing to shake or pick up, the same button drops fruit behind the fox, one per
  press, so a fox being chased can tap quickly to lose weight and speed up. Dropped fruit doesn't count towards the goal until someone picks it up again. Right after picking up or shaking,
  the button won't drop anything for a moment, so quick taps are safe. With a keyboard or gamepad, the
  **Drop** label only appears when a guard is near and dropping would make the fox faster.
- **Regrowth:** picked spots regrow fruit after 30 s. Solo games have 13 fruit trees and two foxes have 12 plus the great trees;
  a third fox adds 6 more trees and a fourth another 6, so there is enough for the bigger goal. The kinds are apple, cherry,
  orange, peach and pear, with 3 fruit (60% of trees), 4 (30%) or 5 (10%),
  rolled again every round.
- **Shared screen:** everyone stays on one screen. The camera zooms out in whole-number steps (down
  to half the normal zoom) to keep the group in view. Players can't spread further apart than that
  view allows. Players pass through each other.

### Playing online

1. One person chooses **Play online → Create a room** and presses **Share link** (or reads out the 4-letter code).
   On a phone this opens the share menu; on a computer it copies the link.
2. Up to three friends open the link and land straight in the room. Or they choose **Play online**, enter the code and press **Join**.
3. Everyone can tap a free number (P1–P4) in the room to choose which fox they are.
4. The host starts the game, and **Play again** starts another round with everyone in the room.

Each person controls one fox with any of the controls above and has their own camera, so foxes can
split up. Friends can join between rounds, not during one. The host picks the difficulty in the waiting
room, where everyone can see it, and the host's Settings decide whether there are guards.

The host's browser runs the guards, fruit and clock, so the host should keep the game's tab visible:
browsers pause hidden tabs. The room closes when the host leaves.

### Hosting it

Online play needs the small server in `server/`, so a static host such as GitHub Pages isn't enough
on its own.

- **On your computer:** `npm run dev` includes the room server. Add `-- --host` to let others on
  your network join through the address it prints.
- **On the internet:** run `npm ci && npm run build && npm start` on any Node host (22.18 or newer)
  that supports WebSockets. It serves the game and the rooms together on `PORT` (default 8080). Run
  a single instance, since rooms are kept in memory.
- **Game and server apart:** build the game with `VITE_ONLINE_URL=wss://your-server/online`.

Other scripts:

```bash
npm run build      # type-check + production build into dist/
npm start          # serve dist/ and online rooms (production)
npm run preview    # serve the production build locally
npm test           # unit tests (movement, collision, map, leash, camera zoom, fruit, trees, speed, round, guards, menu tour, online rooms)
npm run typecheck
npm run assets     # regenerate all pixel art into public/assets/
```

Add `?debug` to the URL to see every collider, the water collision field and every player's hitbox.

## Tech

- **Phaser 4** + **TypeScript** (strict), bundled with **Vite**. The room server uses **ws**.
- 16×16 tiles. Pixel-art mode with nearest-neighbour sampling. The camera always uses a
  **whole-number zoom** picked from the window size, so pixels stay square and crisp at any resolution.
- All artwork is **original** and generated by a dependency-free Node script
  (`tools/generate-assets.mjs`): the tileset, object atlas, character spritesheet and logo.

## Project layout

```
src/
  main.ts                    Phaser game bootstrap
  config/gameConfig.ts       tile size, map size, zoom targets, depth layers
  assets/assetManifest.ts    asset loading
  scenes/                    BootScene (load) → WorldScene (composition only)
  world/
    maps.ts                  every map, and which one is used (ACTIVE_MAP)
    VillageLayout.ts         the current map, made from a hand-drawn sketch
    OrchardLayout.ts         the first map, kept as a backup
    MapBuilder.ts            validated object placement, fences, terrain painting
    MapData.ts               engine-agnostic map format (regions, spawn points…)
    TerrainField.ts          dual-grid terrain + shoreline-accurate point test
    objectCatalog.ts         every object: atlas frame, anchor, hitboxes, layer
    hedges.ts                hedge lanes that never seal anything off
    MapRenderer.ts           tilemap layers (animated water) + y-sorted sprites
    worldCollision.ts        MapData → CollisionWorld
    AmbientLife.ts           butterflies (cosmetic)
    DebugOverlay.ts          ?debug visualisation
  collision/                 CollisionWorld (spatial hash, water field, sliding)
  online/
    OnlineRoom.ts            connection to a room (create, join, leave)
    OnlineGame.ts            host sends snapshots; guests report their fox
    gameProtocol.ts          game messages and their validation
    relayProtocol.ts         messages to and from the room server
    RemoteMover.ts           smooth movement for characters controlled elsewhere
  players/
    PlayerManager.ts         control sets, colours, tags, baskets, being caught
    groupLeash.ts            keeps the group close enough to share the screen
    playerColors.ts          the four player colours
  game/                      engine-free round rules (goal, clock, outcome), speed by load + saved settings
  audio/Sounds.ts            every sound effect, generated with the Web Audio API
  guards/
    GuardBrain.ts            engine-free AI: patrol, chase, search
    NavGrid.ts               A* pathfinding
    GuardSquad.ts            guard sprites, movement and catching foxes
    guardTuning.ts           speeds, sight range, timings
  fruit/
    FruitSystem.ts           hanging/falling/ground fruit sprites, shaking, pickup
    TreeWork.ts              foxes shaking trees, alone or two at a great tree
    treeSides.ts             where a fox stands at a trunk
    FruitTreeState.ts        engine-free tree state (spots, cooldown, regrowth)
    fruitCatalog.ts          fruit kinds, spots on each tree, tuning values
    scatter.ts               where a caught fox's fruit lands
    landing.ts               picks landing spots a fox can actually reach
  characters/
    characterDefs.ts         Pip's data + one variant per player colour
    CharacterMotor.ts        engine-free simulation (velocity, facing, collision)
    Character.ts             motor + MovementSource + animated sprite
    CharacterAnimations.ts   idle/walk × 4 directions, shaking and struggling × 2 sides
    movement.ts              pure maths: normalisation, acceleration, facing
  input/                     PlayerControls interface, keyboard control sets, gamepads, touch stick
  camera/                    group-framing follow camera + engine-free zoom maths
  ui/HudScene.ts             clock, team goal bar + per-player fruit counters
  ui/FoxHints.ts             key and help labels over the foxes
  ui/SoundButton.ts          mute button and M key
  ui/Menus.ts                title, settings, fox count and result screens
server/                      room server (relay.ts) + production web server (main.ts)
tools/                       pixel-art generator (PNG encoder, palette, sprites)
tests/                       node:test unit tests (run directly by Node's type stripping)
public/assets/               generated art (committed)
```

### Built to extend

- **Gameplay objects:** `MapData.regions` names every area, so fruit spawns and hunter patrols can
  hook onto them. New object kinds are one entry in `objectCatalog.ts`.
- **Switching maps:** set `ACTIVE_MAP` in `src/world/maps.ts` to `'orchard'` for the first map or
  `'village'` for the current one. With `npm run dev`, `?map=orchard` previews it without a change.
- **More maps:** anything that produces `MapData` works, whether it's another authored layout or a
  Tiled/JSON loader.
