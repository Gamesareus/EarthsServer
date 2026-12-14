# Subscriber Planet (prototype v4, 14 Dec 2026)

Every subscriber to Earth's Server spawns one animal from the episodes on a voxel planet.
Nothing here is published. Nothing in the episodes or the voxel kit was changed.

## Live site (GitHub Pages)

`site/` is published to https://earthsserver.com by `.github/workflows/deploy.yml` on every push to `main`. Every 15 minutes the same workflow reads the subscriber count with the `YT_API_KEY` repository secret and, when it changed, commits `site/count.json` and republishes. Public settings: `site/config.js` (source `json`, dev panel and FPS box off; `?dev` and `?fps` still show them). After editing `src/planet.js`, run `npm install` then `node build.mjs`, and commit `site/planet.bundle.js` too.

## Open it

Double-click `site/index.html`. It runs straight from disk (no server needed).

Address options, added after `index.html`:

| option | what it does |
|---|---|
| `?subs=250` | use this subscriber number instead of the stand-in |
| `?pick=12` | open player #12's card and fly to it |
| `?shard=2` | show planet 2 |
| `?still` | stop the slow spin and hide the log and prototype panel (for stills) |
| `?dev` | show the purple prototype panel even when it is turned off in config.js |

The purple panel (prototype only) sets the count, adds one or five subscribers, jumps to 1, 9, 37, 153, 400, 5,000 or
100,000, and "simulate subs" adds one every 1.8 s so you can watch the spawns.

## How it works

- **Animals**: `tools/bake-animals.mjs` reads each episode hero (`assets/motion/<episode>/hero.js.part`, Ep 2 from
  `axolotl-skilltree/models.js.part`) with the voxel kit, poses it at rest, and writes `site/animals.js`. The models are
  the episode models, unchanged. Re-run it when a new episode's hero is built (add the episode to `EPISODES` in the
  script and a line to `SPECIES` in `src/planet.js`): `node subscriber-planet/tools/bake-animals.mjs` from the channel folder.
- **Who spawns as what**: subscriber 1 is the honey badger, 2 the axolotl, and so on in episode order; after the first
  nine, every block of nine contains each animal once in a fixed shuffled order, so the roster stays even and
  subscriber #N always gets the same animal. YouTube does not say who subscribed, so animals are numbered, not named.
- **Habitats and roaming**: each animal lives in a zone of its real habitat (savanna, Xochimilco canals, eastern
  woodland, Indo-Pacific reef, papyrus swamp, North Pacific kelp coast, tropical rainforest, eucalypt forest, an eastern
  Australian creek) and wanders it on its own: walk a while, stop, look around, turn back at the edge of its zone.
  Land animals stay on dry ground and walk with four frames of their episode rig's own walk cycle; the axolotl and
  mantis shrimp walk the bottom under the water; the sea otter and platypus float and ride the waves.
- **Water**: seas, lakes, the swamp and the creek have real depth, a see-through surface with moving waves and
  bright crests, kelp, coral and weed on the bottom.
- **Camera**: click an animal and the planet turns so it stands on top; the camera follows it as it roams. The camera
  can never go into the ground (it keeps above the terrain and the trees under it).
- **Speed**: only the side of the planet facing you is drawn (ground, water, trees and animals), shadows are lighter.
  At 37 subscribers about 3 million triangles a frame (the first version drew 12 million); a full planet about 11 million.
- **Scale**: one animal cube is a quarter of a planet cube (the animals are game pieces on the map, as in the episodes'
  map shots). No build plates any more. Sizes between animals follow the episode models, not real life.
- **Big numbers**: a planet ("shard") holds 153 animals and grows in steps as it fills ("SERVER EXPANDED"). Subscriber 154
  spins up shard 2, and the full shards hang in the sky as small planets you can click. However large the count, the
  page only ever draws one planet, so it stays smooth at 100,000 as at 10.
- **Unsubscribes**: the newest animal despawns ("Player #0038 left the game").

## Testing speed (FPS counter)

The green box at the top shows frames per second, the average and worst frame time over the last second, how much of each frame is JavaScript, a count of hitches (frames over 50 ms), draw calls and triangles, and which GPU the browser is using. Press **F** to hide or show it. Its buttons switch shadows off, lower the resolution (1.5x, 1x, 0.75x) and stop the slow spin, so you can see what costs the most. Set `fpsCounter: false` in `site/config.js` for the public site (`?fps` in the address still shows it).

If the GPU line says Intel instead of NVIDIA, Chrome is on the built-in graphics: in Windows Settings > System > Display > Graphics, set Chrome (or Edge) to "High performance". The page also asks the browser for the strong GPU itself.

`?xray` in the address puts a magenta ball inside the planet for testing: any magenta on screen is a hole in the ground.

## How it stays fast (v4)

- **Greedy meshing:** side-by-side cube faces of the same colour are drawn as one rectangle. The cube lines and the per-cube light/dark shading are drawn by the shader from each pixel's position, so it looks the same with far fewer triangles.
- **Half detail far away:** animals and scenery past the distance where a half-detail cube is under `LOD_PX` (4) pixels tall swap to a copy with 2x2x2 cubes merged. Raise `LOD_PX` in `src/planet.js` for sharper distant trees.
- **Close-up shadows:** when zoomed in on an animal, the shadow only covers the area around it, and only nearby things cast shadows.
- **Auto resolution** (`autoResolution` in `site/config.js`): drops the resolution a step when the frame rate is under 50, and tries a step back up after 6 s at 58+.
- Triangles (incl. shadows): 37 subs 3.1M to 1.3M, 153 subs 11.3M to 2.7M, close-up 6.2M to 1.5M, 100,000 subs 7.1M to 1.9M.

## Hooking up the live count (later, with Keaton's OK)

Edit `site/config.js`:

- `source: 'json'` (recommended): the page reads `count.json` (`{ "subscribers": 123 }`) every `refreshSeconds`.
  A scheduled job keeps that file current, so no key sits in the page. `tools/update-count.mjs` is that job: it asks
  the YouTube Data API for the channel's statistics (key in the `YT_API_KEY` environment variable) and writes the file.
- `source: 'youtube'`: the page asks the YouTube Data API itself. Needs `apiKey`, a browser key restricted to the
  site's address in Google Cloud. Simpler, but the key is visible in the page.

Note: YouTube's public subscriber count is rounded to three significant figures once a channel passes 1,000
(1,234 shows as 1,230), so past 1,000 the planet will grow in small jumps. Below 1,000 it is exact.

## Rebuilding the page after editing `src/planet.js`

```
cd subscriber-planet
npm install          (once: three and esbuild)
node build.mjs       (writes site/planet.bundle.js)
```

## Files

```
site/index.html        the page (HUD, roster, card, prototype panel)
site/config.js         the settings to edit (count source, capacity, panel on/off)
site/animals.js        generated: the nine episode animals as cubes
site/planet.bundle.js  generated: the planet code + three.js
site/count.json        example count file for source 'json'
src/planet.js          the planet code
tools/bake-animals.mjs pulls the animals out of the episode files
tools/update-count.mjs writes site/count.json from the YouTube Data API (for a scheduled job)
stills/                stills of the prototype
```
