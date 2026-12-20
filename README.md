# Baku Metro

A first-person game through the stations of the Baku Metro, built to introduce the
metro to visitors: twenty stations modelled after photographs, trains you can ride
between them, a driver's cab you can take over, passengers on the platforms and a
passport that collects the stations you visit.

Live: https://metro.ulamagames.org

This is a fan project. It is not affiliated with Bakı Metropoliteni.

## Controls

Click to start. **WASD** to move, **Shift** to run, **C** to crouch, **V** to switch
first/third person, **E** to sit or transfer, **G** to drive the train, **L** for the
passport, **R** to restart, **M** to mute, **P** for stats, **H** for controls.

## Development

Node.js 22+ and a desktop browser with WebGPU.

```sh
npm ci
npm run dev
```

After changing geometry or lamps, re-bake the light probes (headless Chrome):

```sh
npm run bake
```

URL helpers for screenshots: `?station=id`, `?at=x,z,yaw,pitch` places the camera,
`?rail=seconds` shifts the train timetable, `?crowd=0` hides passengers.

Checks: `node scripts/gaps.mjs <station…>` looks for holes in a station,
`node scripts/pick.mjs`/`ray.mjs` name the mesh at a pixel or along a ray.

## Deploy

`scripts/deploy-server.sh` builds the committed HEAD and publishes it to
metro.ulamagames.org as a new release.

Passenger models (`public/mosaics/Xaliq*.glb`, `npc-*`) are not in the repository;
keep them locally in `public/mosaics/`.

[License](LICENSE) · [Asset credits](CREDITS.md)
