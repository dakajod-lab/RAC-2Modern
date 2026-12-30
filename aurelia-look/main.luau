--!strict
-- Aurelia: modern look (https://github.com/dakajod-lab/RAC-2Modern/tree/main/aurelia).
--
-- The look is data in assets/: each level folder holds the same material catalog, whose rules match
-- only the textures of Aurelia's own models (by their pixels' SHA-256), so it changes nothing on the
-- game's planets. The port reads it while this mod is loaded (OpenRAC's docs/port/MODS.md, section
-- 3, "Assets"). This script takes no hooks. It writes one line in the game's log.

openrac.log(`Aurelia look is on: {openrac.game} {openrac.version}, mod interface {openrac.api}`)
