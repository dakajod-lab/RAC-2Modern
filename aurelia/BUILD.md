# Building Aurelia in OpenRAC's level editor

Aurelia is built on a copy of a level from your own *Ratchet & Clank* disc. The template supplies
the game's code, the ship and the object classes. Aurelia replaces everything you see and walk on.
Everything below happens on your computer. Nothing from the disc goes into this repository
([CONTENT_POLICY.md](../CONTENT_POLICY.md)).

The editor's own guides cover each step in more detail:
[MAP_MODDING.md](https://github.com/OpenRAC/OpenRAC-Editor/blob/main/docs/MAP_MODDING.md) (an added
ship destination),
[LEVEL_EDITOR.md](https://github.com/OpenRAC/OpenRAC-Editor/blob/main/docs/LEVEL_EDITOR.md#collision)
(collision) and [MCP.md](https://github.com/OpenRAC/OpenRAC-Editor/blob/main/docs/MCP.md) (driving
the editor from an AI assistant).

## Before you start

- OpenRAC's launcher, with your *Ratchet & Clank* disc set up and played once.
- **Mods → Level editor**: read the levels, then make a separate copy of **level 2, Aridia**, and
  open the copy in OpenRAC Editor. Aridia is the template OpenRAC has verified for the trip there
  and back by ship.
- This repository's `aurelia/` folder on the same computer.

## 1. Place the city on the ship

Aurelia's coordinates start at the middle of its landing pad. Read the position `S` of
`Game/LevelSettings/Ship` (the editor's `project_info`, or the node's Properties). The ship, its
landing space, its flight path and its camera volumes stay as they are. The city moves to them.

The game takes collision only at positive coordinates. Aurelia's collision reaches from
(-12.2, -96, -16) to (352.2, 150.2, 62) around the pad, so the city fits as it is when
`S.x >= 13`, `S.y >= 96` and `S.z >= 16`. If it does not, turn the whole city about the pad, by 90,
180 or 270 degrees about z, until it fits. Turn every placement in `placements.json` the same way.
If none fits, stop: the ship stands too close to the edge, and the layout needs a change first.

## 2. Clear the template

- **Collision:** delete every `Game/Collision/Tile_XX_YY` and every `Game/HeroWalls/HeroWall_NNN`.
  Their triangles leave the level.
- **Scenery:** delete Aridia's ties and shrubs.
- **Ground:** take away Aridia's terrain. Aurelia's ground is in its own models.
- **Objects:** for each kind Aurelia needs (`placements.json`: gold bolt, bolt crate, ammo crate,
  enemies by role), **keep one** of Aridia's and move it. The packer copies a new object's starting
  values from one that is already there, so a class with none left cannot be added. Delete the
  rest, and Aridia's story triggers, but keep Ratchet's start and the ship.
- **Enemies:** pick Aridia classes for the roles `ground`, `ranged` and `flying`. A class from
  another level of the same disc can come along with its own logic (**Add with its own logic**
  in the Assets dock), if the level's class slots allow it.

## 3. Import the models

Copy `aurelia/models/` into the project as `res://aurelia/`. Then, placed at `S`:

| Model | How | Collision |
|---|---|---|
| `aurelia_city.glb` | Collision dock: **Add a static glTF model to the level** (under `Game/StaticAssets`) | on (`rc1_static_collision`: mesh) |
| `aurelia_decor.glb` | the same | off |
| `aurelia_skyline.glb` | the same | off |
| `hover_car.glb`, five times | Collision dock: **Add a spinning glTF prop to the level** (under `Game/AnimatedAssets`) | none |

The same from a shell, in your OpenRAC checkout (`<editor>` is the editor's folder):

```sh
python3 <editor>/openrac/tools/static_assets.py --source aurelia/models/aurelia_city.glb \
    --project YOUR_PROJECT --level 2 --name AureliaCity --at Sx Sy Sz --collision mesh
python3 <editor>/openrac/tools/static_assets.py --source aurelia/models/aurelia_decor.glb \
    --project YOUR_PROJECT --level 2 --name AureliaDecor --at Sx Sy Sz
python3 <editor>/openrac/tools/static_assets.py --source aurelia/models/aurelia_skyline.glb \
    --project YOUR_PROJECT --level 2 --name AureliaSkyline --at Sx Sy Sz
```

For each hover car, set the prop's metadata from `placements.json`: `rc1_spin_speed` 0, and
`rc1_move_x/y/z`, `rc1_move_distance`, `rc1_move_speed` and `rc1_move_phase` from its `move`.

## 4. Place the objects

Add `S` to every position in `placements.json`. Headings (`yaw`) are degrees about z, 0 looking
along +x.

- **Ratchet's start:** at `ratchet_start`. Keep exactly one.
- **The platinum bolt:** a gold bolt at `platinum_bolt`, with the metadata `rc1_skin` =
  `res://aurelia/platinum_bolt.glb`. Its logic stays the gold bolt's, and the game draws the platinum
  model (`skins.json`, written by Pack).
- **Crates and enemies:** at their positions, on the ground.

Then set the placed objects down on their whole underside (`level_place`, or by hand) and save.

## 5. Check, name and add the planet

1. **Check** the level, then run the **map check** with **Fix**: cracks, collision that does not
   follow the drawing, and things floating or inside each other. Fix what is left by hand.
2. Click the level node and set **Planet Name** to `Aurelia`. Copy
   `aurelia/textures/flight_picture.png` into the level's `textures` folder for the flight there.
3. In the launcher, **Mods → Level editor → Add as a new planet**.

## 6. Play, and the modern look

1. Turn **Mods** on under Play and start a new game. Board the ship with Triangle, pick Aurelia,
   confirm with X.
2. Play both routes to the bolt, and the way back to the ship.
3. For the modern look, turn on **Enhanced graphics**, add this repository with **Mods → Add from a
   link**, and turn on **Aurelia: modern look**. Its materials match Aurelia's textures by their
   pixels, so they do nothing on the game's own planets.

## 7. Share

**Share Map** in the editor writes one `.openrac-map` file. It holds only Aurelia's own bytes and
rebuilds the rest from each player's disc, so it can be shared and committed here. A map works with
the disc version it was made from.

## With an AI assistant

OpenRAC Editor has an MCP server (its [MCP.md](https://github.com/OpenRAC/OpenRAC-Editor/blob/main/docs/MCP.md)).
An assistant connected to it can do steps 1 to 5 with the editor's tools:

| Step | Tools |
|---|---|
| 1 | `project_info`, `node_get` on `Game/LevelSettings/Ship` |
| 2 | `tree`, `level_find`, `node_delete`, `moby_list`, `moby_set`, `moby_remove`, `class_search` |
| 3 | `run_gdscript` or the `static_assets.py` commands above, then `node_set` for the props' metadata |
| 4 | `moby_add` with `on_ground`, `moby_set`, `node_set` for `rc1_skin`, `level_place`, `scene_save` |
| 5 | `level_check`, `level_check_map`, `job_wait`, `planet_set`, `planet_add` |

OpenRAC's game server ([GAME_MCP.md](https://github.com/OpenRAC/OpenRAC/blob/develop/docs/port/GAME_MCP.md))
lets it play the result: `game_start`, `game_hero_place`, `game_step`, `game_shot`.
