# Nizami Gəncəvi — Baku Metro

A first-person walk through **Nizami Gəncəvi** station of the Baku Metro, adapted from
[norio/tokyo-platform](https://github.com/norio/tokyo-platform) (Kōenji Station, Tokyo).
The rendering engine — WebGPU, TSL materials, baked probe lighting, TRAA and the walk
controls — is the original project's. The station, its lighting and the train are new.

Nizami (1976, architect Mikayil Useynov, mosaics by Mikayil Abdullayev) is a deep
three-vault pylon station with one island platform: a central hall under muqarnas
chandelier bands, nine mosaic pylons a side, ribbed side vaults lit by a fluorescent
strip and marble track walls. The model follows published descriptions and freely
licensed photos; numbers that are not published are estimates. The Khamsa mosaics and
Nizami's portrait are stylised stand-ins, not copies of the artworks.

This is a fan project. It is not affiliated with Bakı Metropoliteni.

## Controls

Click to start in first person. **WASD** to move, **Shift** to run, **C** to crouch,
**V** to cycle FPS → TPS → Stream, **R** to restart, **M** to mute, **P** for stats,
**H** for controls. A five-car train arrives, stops at the platform and leaves.

## Development

Run locally with Node.js 22+ and a desktop browser with WebGPU.

```sh
npm ci
npm run dev
```

After changing geometry or lamps, re-bake the light probes (headless Chrome):

```sh
npm run bake
```

Screenshot helpers: `?at=x,z,yaw,pitch` places the camera, `?rail=seconds` shifts the
train timetable.

[MIT License](LICENSE) · [Asset credits](CREDITS.md)
