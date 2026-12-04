# Mayhem Miner

A browser-based variant of the classic Manic Miner: grab every crystal before the air runs out, then reach the portal.

The game is a homage to the early-1980s single-screen platformers, chiefly Matthew Smith's _Manic Miner_ (ZX Spectrum, 1983) and its later Commodore Amiga releases. Their richer colour and music suggested the copper-bar backdrops and chiptune soundtrack here. The caverns, characters, art, sound and code are all original.

A single-screen cavern platformer for the browser, built with Three.js, TypeScript and Vite. Pip, a night-shift miner, is sealed in a played-out hill with a leaking air tank. Every cavern holds a handful of glowing crystals. Collect them all and the portal lights up, taking you one cavern deeper. The deeper you go, the stranger the locals: slimes, beetles and bats at first, then moles, spiders, worms and moths. Run out of air, touch a creature, land on spikes or fall too far and you lose a life.

## Highlights

- **Twenty hand-built caverns**, each one screen in size, each with its own name, layout and look: its own colours, rock, back wall (stone, rubble, marble, mud and more), cave features and drifting dust, spores, embers or drips. Generated caverns get their own seeded looks too.
- **A gentle start, a long climb**: difficulty rises in bands of ten caverns, from "Very easy" to "Mayhem" at cavern 100. Guardians speed up, air gets tighter, and generated caverns gain more crumbling ledges, belts, spikes and guardians. Fliers join at cavern 31 and sprinting guardians at 41.
- **New creatures as you go down**: slimes, beetles, bats and drones at first, then moles from cavern 11, mine robots and silk-hanging spiders from 21, worms from 31 and moths from 41. Each cavern paints its creatures in its own palette. How to play has animated guides to all of them ("Who's down here") and to every obstacle ("Obstacles & dangers").
- **Endless generated caverns** after the twentieth. A procedural generator builds each one and a built-in solver proves every crystal and the portal can be reached before you see it.
- **Air is the clock**: the tank drains steadily, and whatever is left when you reach the portal is paid out as bonus points.
- **Classic platforming rules**: a fixed-arc jump you commit to, one-way ledges you jump up through, and falls that kill if they're too long.
- **Cavern hazards**: crumbling ledges (broken and gritty, so you can spot them), conveyor belts, spikes, and levers that open sealed doors.
- **Guardians** on fixed patrols: walkers that pace their ledges, fliers that sweep the cavern, and lifts that rise and fall in shafts. Every character is built from voxel cubes and fully rigged: walking, idling, jumping and falling all animate.
- **Voxel look with an Amiga accent**: chunky 3D blocks, glowing crystals with bloom and a blocky halo when you grab one, copper-bar gradients on the cave walls, and a helmet torch that lights the way ahead.
- **Synthesised sound and music**: every effect and a chiptune soundtrack, which speeds up as your air runs low, are generated live with WebAudio. There are no audio files.
- **Extra life every 10,000 points**, a saved best score, best times and air for every cavern you clear, and Continue from the deepest cavern you've reached.
- **High scores and a Hall of Fame**: your own top ten on this device, and an online top ten across every player (Classic runs). One prompt at game over signs whichever your score makes.
- **Relaxed mode** for a gentler run (half as much air again, slower creatures), and a little grace on jumps pressed just after you walk off an edge.
- **On phones held upright** the camera follows the miner, so the cavern stays big enough to read.
- **Desktop, tablet and phone alike**: keyboard, touch or gamepad, in either orientation. On touch screens the controls get their own strip or side gutters, so your thumbs never cover the cavern. Rendering quality adapts to the device (override with `?tier=high|mobile-high|mid|low`).

## Controls

| Action         | Keyboard                       | Touch        | Gamepad                |
| -------------- | ------------------------------ | ------------ | ---------------------- |
| Walk           | ← → · A D · O P                | Joystick ◀ ▶ | Left stick · d-pad ← → |
| Jump           | Space · ↑ · W (hold to repeat) | ▲            | A · B · d-pad ↑        |
| Pause / resume | Esc                            | ❚❚           | Start                  |
| Sound on / off | M                              | Pause menu   | Pause menu             |
| Restart cavern | R (while paused)               | Pause menu   | Pause menu             |
| Menus          | Arrows · Enter · Esc           | Tap          | D-pad or stick · A · B |

Choose the jump direction before you take off: once you're in the air the arc is fixed.

Setup, architecture and all technical detail are in [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Released under the [MIT License](LICENSE). _Manic Miner_ is a trademark of its owners; this is an independent, non-commercial homage.  All levels, names, characters, art, sound and music are original and generated in code.
