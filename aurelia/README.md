# Aurelia

A new planet for *Ratchet & Clank* (the first game), built in OpenRAC's level editor and added as a
destination in the ship. It is a city of the future at golden hour, with two routes to a platinum
bolt.

> **På svenska.** Aurelia är en ny stad i framtiden på planeten Solvane. Där finns vita torn i
> porslin, mässing, turkost glas, hängande trädgårdar och kanaler, i kvällsljus. Från fontänplatsen
> går två vägar till Kronträdgården. **Den höga vägen** går två och ett halvt varv uppför Soltornet
> och sedan hopp mellan sjutton hustak, över gator på balkar och svävande plattor, fem solsegel och
> en bro. **Den låga vägen** går genom kanalmarknaden och hamnen, med hopp mellan tretton lagertak.
> Båda slutar vid samma platinaskruv. Det här är en blockout, alltså enkla former med rätt mått, så
> att banan kan provspelas innan den görs snygg. Så testar du:
> [docs/TESTA-AURELIA.md](../docs/TESTA-AURELIA.md).

![Aurelia from above, in the evening light](../docs/images/aurelia-overview.png)

## Why the first game

OpenRAC adds new planets to *Ratchet & Clank* only. Its level editor can export a level as an
added ship destination with its own terrain, collision, objects and cutscenes. For *Going
Commando* it can only move objects that are already there. When that changes, Aurelia can move to
the second game, and its platinum bolt can become a real one. Until then, the prize is the first
game's gold bolt with Aurelia's own platinum model drawn on it (a *skin*).

## Style

| | Aurelia | Metropolis (Kerwan), for contrast |
|---|---|---|
| Light | low, warm sun from the west-south-west; golden hour | grey-blue day |
| Buildings | white porcelain towers with setbacks, garden terraces and thin glass bands | steel towers and traffic |
| Detail | brushed brass, teal glass, solar sails, lanterns | metal plating, neon |
| Ground | warm sandstone paving, canals of blue-grey stone | metal walkways |
| Life | hanging gardens, a fountain, a canal market, hover cars | traffic lanes |

## Layout

All numbers are game units (about a metre), in the game's axes (x east, y north, z up), from the
middle of the landing pad. The map below is drawn from the models: gold is the high route, green
is the low route, white dots are the start and the bolt. Amber squares are bolt crates, blue
squares ammo crates, red dots enemies (a red ring flies).

![Map of Aurelia with both routes](../docs/images/aurelia-map.png)

| Place | Where | Height |
|---|---|---|
| Landing pad, with solar panels | around (0, 0), 9 across | 0 |
| Promenade, lanterns and benches | x 8 to 44 | 0 |
| Fountain plaza: the fork | around (56, 0) | 0 |
| Central block (a wall between the routes) and five towers | x 74 to 321 | 45, towers to 100 |
| North courtyard: under the roofs, and the way back | x 58 to 352, y 14 to 150 | 0 |
| Sun Tower, with the ramp around it | around (128, 40) | to 71 |
| Roof district: seventeen roofs | x 150 to 273, y 34 to 138 | 23.5 to 26.5 |
| Harbour: thirteen warehouses | x 192 to 345, y -90 to -34 | floor -14, roofs -7.5 to -2.2 |
| Lookout, at the end of the sky bridge | around (330, 52) | 24.7 |
| Crown Garden, with the bolt on a platinum pedestal | around (330, 0), 36 across | 6 |

### The high route (skyway), about 700 units

1. Up two ramps to the garden **terraces** (height 3, then 6).
2. Up the ramp around the **Sun Tower**: two and a half turns from 9 to 24, with three **gaps** to
   jump (2.35 units across).
3. Across the **roof district**: seventeen roofs, north, east and back south. Two brass **beams**
   cross streets between roofs and two **hover pads** float over others. Gaps are 2 to 2.5 units,
   steps up at most 0.7, and one drop of 2.4.
4. Across five **solar sails**, over the **sky bridge** to the lookout, down a ramp to the
   **balcony** above the garden.
5. **Drop** 9 units into the Crown Garden.

A fall anywhere lands in the north courtyard, from where the terraces are a walk back west.

### The low route (undercity), about 500 units

1. Down a wide ramp to the **canal market**: a street of stalls under awnings, with lanterns.
2. Across four **hover platforms** over the dock basin (gaps of 2 to 2.5 units) to the quay.
3. Across the roofs of thirteen harbour **warehouses**, south, east, north and south again, with a
   brass **plank** and two **hover pads**. Gaps are 2 to 2.5 units, steps up at most 0.7.
4. Drop to the pump quay, up the two ramps of the **pump station** to its top deck.
5. Over the bridge into the **Crown Garden**.

A fall into the canal or the basin has a ramp back up to the street, and a fall into the harbour
one back up to the quay.

### The way back

A gap in the garden's railing on its north-west side looks over the courtyard: drop 6 units, walk
west to the plaza and back to the ship.

### Gameplay objects

[placements.json](placements.json) lists them by **role**, not class number, because the classes
come from the template level the editor builds on. Those on the roofs are placed by the roof's
name, so they move with the layout.

| What | How many |
|---|---|
| Ratchet's start, by the ship | 1 |
| The platinum bolt (the template's gold bolt with `platinum_bolt.glb` as its skin) | 1 |
| Bolt crates: twelve on the high route, eleven on the low route | 23 |
| Ammo crates: at the fork, and three on each route | 7 |
| Enemies on the high route: five on the ground, two that shoot, three flying | 10 |
| Enemies on the low route: nine on the ground, four that shoot from above | 13 |
| Hover cars (moving props): two over the canal, one over the harbour, two over the roofs | 5 |

## Rules the layout keeps

`tools/aurelia/test_aurelia.py` checks these, and CI runs it:

- Every jump is at most **2.5 units across** and **0.8 up**. Every ramp is at most **25 degrees**.
- Nothing stands in the way of a jump, or of the walk from the garden back to the ship.
- Every floor on both routes faces up. The game's collision is one-sided, so a floor wound the wrong
  way would let Ratchet fall through.
- Every crate, enemy and the start stand on a floor. The bolt hovers 0.8 above its pedestal.
- The committed models are what the generator makes.

## Files

| File | What it is |
|---|---|
| `models/aurelia_city.glb` | what the player walks on and bumps into: import **with** collision |
| `models/aurelia_decor.glb` | water, lanterns, windows, shopfronts, plants, cranes, boats, the towers on the central block: import **without** collision |
| `models/aurelia_skyline.glb` | the far sea and the towers around the city: **without** collision, and the first thing to leave out if the level runs out of room |
| `models/platinum_bolt.glb` | the prize, skinned to one joint with an idle bob, for the gold bolt's skin |
| `models/hover_car.glb` | a hover car, for moving props |
| `placements.json` | the start, the bolt, crates, enemies and cars |
| `textures/flight_picture.png` | the planet the ship flies to (128 x 128) |
| `textures/source/` | the twelve material textures the models use |
| [`BUILD.md`](BUILD.md) | how to build it in OpenRAC's level editor |
| [`../aurelia-look/`](../aurelia-look/README.md) | the mod with the modern look: materials for OpenRAC's Enhanced graphics |

Everything here is made by the scripts in [`tools/aurelia/`](../tools/aurelia/) from numbers.
Nothing comes from a disc. To change the level, edit `tools/aurelia/layout.py`, then run:

```sh
python3 tools/aurelia/build_aurelia.py      # models, placements, the look's catalogs
python3 tools/aurelia/preview.py            # the pictures in docs/images
python3 -m unittest discover -s tools/aurelia -p 'test_*.py'
```

`python3 tools/aurelia/textures.py` writes the textures again. It is needed only when a texture
changes.

## What comes after the blockout

Once both routes play well, the art pass replaces the simple shapes: modelled towers and bridges,
real foliage, textures at a higher resolution, and lights placed for Enhanced graphics.
