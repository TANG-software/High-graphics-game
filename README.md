# High Graphics Game — King of Chuchu Charles

**Level 01: The Great Forest** — a single-file 3D game built with three.js (r160, inlined, no CDN, works offline).

Open **`index.html`** in any modern browser. No build step, no server needed.

## Controls

| PC | Touch | Action |
|---|---|---|
| WASD / Arrows | left stick | move |
| Shift | RUN | run |
| Mouse drag | drag right side | look around |
| Mouse wheel | + / − | zoom |
| Tab | MAP | full forest map |
| Space | — | handbrake (drift) |
| C | — | camera while driving |
| M | — | drive mode (ECO / SPORT / EMERGENCY) |
| Esc | ⚙ | settings |
| I | INV | inventory (40 slots) |
| E | USE | pick up |
| F | MEAS | distance measuring tool |
| F3 | — | stats overlay |

## What is in the level

- 2.4 km square forest: ~39,000 trees, two highways with painted lane markings, side roads, six villages with huts, wells and crates, three ponds, and the Old Sanctum (an ancient hall of stone and thatch).
- Third-person camera with foliage avoidance, a player character 1.5 m tall in a long black coat with articulated hands (palms, four fingers of two joints, thumb) and a walk cycle with dust footfalls.
- Two villagers with the same rig and idle hand animation.

## Systems

**Coordinates** — 1 coordinate = 1 step = 0.5 m. The player is 3 coordinates tall. The HUD shows the live position.

**Impostor LOD** — inside 5 coordinates (2.5 m) an object is real 3D, solid and usable; beyond that it is a single camera-facing picture (a painted billboard), with no shadow, no collision and no interaction. The switch is live and reversible.

**Solidity** — every object is a solid body (trees, huts, wells, stones, lanterns, crates, walls, villagers). Only some are usable (crates, standing stones, lanterns, the hall).

**Inventory** — 40 slots filled by item *size*, not count: size 1 = 1 slot … size 4 = 4 slots in one row. Each item carries an internal ID string (`IT_STONE_01`, `IT_LOG_02`, …) that is never shown in the interface.

**Nothing changes as you walk** — there is no near/far visual swap any more. An object looks identical from every distance; only its solidity changes at 5 coordinates. The grass field is anchored to the world grid, so blades stay exactly where they are.

**HUD** — a single view button (1P / 3P / FAR) plus the joystick and the nine-slot hotbar. Nothing else is on screen; the full driving bar (STEER · ACCEL · BRAKE · REVERSE · STEER · ECO · EXIT) appears only while you are driving.

**HUD** — health and stamina sit flat in the top-left corner with no panel behind them; the map is no longer always on screen and opens only from the MAP button; a nine-slot hotbar at the bottom works like Minecraft's, and the selected slot decides what USE acts on.

**Aim to interact** — a crosshair sits at the centre of the screen. Aim at the **cab end** of the housecar and a **DRIVE** button appears; aim at the **rear** and **GO INSIDE** appears. Press the button to act.

**The player model** — the supplied `human_coat.glb` is loaded with the **official three.js GLTFLoader** (inlined, no CDN), so its skeleton, skin weights and animation play exactly as authored. Scaled to 1.5 m, it replaces the procedural body.

**The housecar** — the supplied glTF model (132 parts, 31 materials, 98,580 vertices) is parsed and merged into 31 draw calls, parked on the shoulder of the road at the spawn, parallel to the highway. It is solid, and **E** at the door takes you inside; **E** again steps out. **L** toggles the lights.

**Driving** — aim at the cab end and press **DRIVE**. The RV is a real vehicle, not a sliding camera:

- **Bicycle-model physics with slip angles.** Front and rear axles each generate lateral force from their own slip angle, clamped by a friction circle that follows the load transfer under braking and acceleration. That is what makes it understeer when you ask too much of the front and oversteer when you provoke the rear.
- **Six-speed auto box and a torque curve.** The engine makes its torque between 1,500 and 2,700 rpm, the box shifts up near the redline and down when the revs fall, and the rev counter on the dash is driven by wheel speed through the current gear — not by a fake number.
- **Handbrake.** **Space** locks the rear axle: rear grip drops to about 40 %, the rear steps out, and the body swings into a drift. Skid marks are laid under the rear wheels while it slides, and dust kicks up.
- **Weight.** The body rolls into the turn and pitches under the throttle and the brakes, and each wheel travels on its own suspension so the RV articulates over the forest floor. Wheels steer, spin and lock with the physics.
- **Collision.** The nose and the tail are both probed against the solid world, so you hit a tree with the front of the car and stop against it, and you cannot drive through a hut.
- **Doors.** The driver's door swings open when you get in and shut when you pull away; the habitation door does the same for the living area.

**Cameras while driving** — **C** cycles three: **Cockpit** (the driver's seat, the real dashboard and steering wheel in front of you), **Chase** (a spring-damped camera that lags behind the car and follows the direction of travel, with speed-driven field of view and a shake at speed), and **Cinematic** (high and wide, for watching it move). In the cockpit the mouse looks around the cabin and springs back to the road; the steering wheel turns with your input, the hands turn with the wheel, and the instrument cluster is lit and live. A rear-view mirror shows the road behind you.

**The interior** — stepping inside puts you in the habitation area: floor, kitchen run, dinette, washroom and the bedroom are real geometry with real collision, so you walk around them instead of sliding through them. Warm ceiling lighting comes on with **L**, and the entry door stays open while you are in there.

**Health and stamina** — bars in the HUD with a day clock. Stamina above 50 slowly restores health. After **8 game hours awake** the player starts to tire: **−10 % stamina and −5 % health per 12 game hours**, continuously, until sleep. One real second is one game minute, so 8 game hours is about 8 real minutes. Sleeping in a crafted bed restores both and resets the timer.

**Stones and throwing** — 500 stones lie on the ground; TAKE puts them in the inventory. USE throws one where the camera looks. Hit a fruit tree and a fruit drops to the ground for you to take.

**Take and use** — separate actions. **E / TAKE** picks things up (ground stones, dropped fruit, wood, plants); **Q / USE** uses what you carry (throw a stone, eat food).

**Food** — pink berries (+12 stamina), and Sour Rot, a false diet that costs 10 health. Click an item in the inventory to eat it.

**Crafting** — Stone Axe, Wooden Sword, Torch and Straw Bed, built from Cut Wood, Plant Fibre and Grey Stone.

**Fallen and dried trees** — about 3.5 % of the forest is fallen (a log lying on the ground) and 9 % is dried and broken. Only those give **Cut Wood**; living trees refuse the skill.

**Tree species** — living broadleaf trees carry a species with its own yield: **fruit trees** (10 %), **vegetable trees** (8 %), **jadi-buti** medicinal trees (8 %) and **neem** (8 %); the rest are plain shade trees that cannot be cut.

**The mountain** — a 62 m peak in the north-east with rocky boulders on its slopes and at its foot. Herbs and shrubs grow thickest in a ring around the base of the mountain.

**Herbs and flowers** — 21,349 herb plants in 2,400 wild patches, each a leafy stalk cluster with two small glossy pink flowers (low roughness plus a faint emissive so they catch the light).

**Entity culling** — only what is in front of you is drawn: instances outside 1.5× the field of view, or further than 170 steps, are collapsed in the vertex shader before rasterising; big meshes are hidden on the CPU.

**Hard cull at 170 steps** — every instanced object (trees, grass, props, pictures) is collapsed in the vertex shader once it is more than 85 m from the player, and the big single meshes (sanctum, wells) are hidden outright. Nothing is drawn out in the haze, which is what makes the horizon clean instead of a wall of pale objects.

**Trees are real 3D** — every tree is geometry, not a picture: a tapered trunk plus whorls of needle branches (fir) or a ring of leaf cards (broadleaf). Nothing is a flat billboard, so nothing looks 2D or changes as you walk.

**Pictures never move** — every object further than 5 coordinates is drawn as a fixed crossed picture card. It does not turn with the camera and does not change as you walk; only fog fades it.

**Atmosphere** — a soft sage distance haze. It starts 4 steps (2 m) from the player, thickens gradually, and only becomes near-opaque at **200 steps (100 m)** — the far world fades out instead of turning into a white wall. Its colour matches the sky horizon so there is no seam.

**Grass cache** — grass lives in 16 m tiles. A tile is built once, never rebuilt, and is discarded only when it falls outside 4 tiles (100 m = 200 steps) of the player. Outer tiles are built sparser, since fog hides them anyway. New tiles are built centre-outwards, 6 per frame, so walking never reshuffles what is already on screen.

**Grass** — visible out to ~60 m as static pictures; only the blades inside 5 coordinates of the player have wind animation. Grass is never solid and never usable.

**Render cone** — nothing is drawn outside **1.5× the horizontal field of view**, equally to the left and right of where the camera looks. Pictures and grass are culled in the vertex shader (collapsed to zero size before rasterising); the real 3D objects near you are hidden on the CPU by the same angle. The ground, road and sky always draw.

**Distance system** — the world is split into 120 m chunks, each with a live distance and tier (near / mid / in-draw / culled), plus a marker-based measuring tool.

**Settings** — graphics preset (Low / Med / High / Ultra), shadows, reflections, animations and on-screen controls. The Animations switch stops the *world* (grass wind, villagers); the player character always keeps his walk cycle. Saved to the device.

## Source layout

```
index.html        the built game (three.js inlined) — this is what you play
src/game3d.js     the game source
src/drive.js      GTA-style vehicle: physics, cameras, cockpit, interior
src/lod.js        impostor LOD + picture textures
src/inv.js        solid world, inventory, distance system, footsteps
src/build.py      concatenates three.js + game3d.js into index.html
```

Rebuild with:

```bash
npm install
npm run build
```

## Performance

~300k triangles and ~160 draw calls at High. Adaptive quality drops resolution, then shadows, then pixel ratio if a device cannot hold the frame rate.

## Licence

three.js is MIT. Game code and art (all generated procedurally at runtime) — free to use.
