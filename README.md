<div align="center">

<a href="https://metro.ulamagames.org"><img src="docs/cover.jpg" alt="Baku Metro — Nizami Gəncəvi station in the game" width="100%"></a>

# Baku Metro

**Walk, ride and drive through 20 stations of the Baku Metro — in your browser, in 3D.**

[**▶ Play now — metro.ulamagames.org**](https://metro.ulamagames.org) · [Watch the video](https://ulamagames.org/media/walk/preview.mp4) · [Ulama Games](https://ulamagames.org)

![WebGPU](https://img.shields.io/badge/WebGPU-Three.js-5b37aa?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square)
![Stations](https://img.shields.io/badge/stations-20-c9a24e?style=flat-square)
![Platform](https://img.shields.io/badge/platform-browser-2b1f4d?style=flat-square)
![Price](https://img.shields.io/badge/price-free-2f9e5a?style=flat-square)
![License](https://img.shields.io/badge/license-non--commercial-b33a3a?style=flat-square)

<img src="docs/walk.gif" alt="Walking through Nizami Gəncəvi station and boarding the 81-765 train" width="640">

</div>

---

## About

**Baku Metro** is a first-person 3D game made in Baku by [Ulama Games](https://ulamagames.org).
You arrive on a platform, walk the station, board a train, ride it to the next stop and get
off somewhere else — or take over the driver's cab and bring the train in yourself.

Every station is rebuilt from photographs of the real one: the golden vaults and Khamsa
mosaics of **Nizami Gəncəvi**, the black wrought scrolls of **Elmlər Akademiyası**, the
lit glass columns of **Qara Qarayev**, the memorial ceiling of **20 Yanvar**, the buta
benches of **Dərnəgül**. The game runs in the browser — nothing to install.

## Why we made it

The Baku Metro is one of the most beautiful metros in the world, and most people outside
Azerbaijan have never seen it. Opened in 1967, it is a museum of Azerbaijani architecture
and art underground: marble, mosaics, ornament and light, different in every station.

We want to:

- **Introduce the Baku Metro to visitors and tourists** before they come — and to people who
  will never come — as something you can walk through, not just look at in photos.
- **Show Azerbaijani architecture and art** — mosaics, *buta*, star patterns, carpets — in
  the places where millions of people see them every day.
- **Keep a record of the stations as they are today**, in a form anyone can open in a browser.
- **Build games about Baku, from Baku**: this is the first game of Ulama Games.

## Features

- **20 stations** on the Red and Green lines, each modelled after photographs of the real station
- **Ride the trains** — board the 81-765 "Moskva", sit down, watch the live line map and get off at the next station
- **Drive the train** — take the cab: controller, doors, horn, wipers, headlights, emergency brake and a CCTV view of the platform
- **Station passport** — a stamp for every station you visit, with its history
- **Passengers** on the platforms and in the cars
- **Walkable exits** — climb the stairs and escalators up to the ticket halls
- **Real announcements and music**: station arrival announcements and Azerbaijani melodies in the halls
- **First and third person**, keyboard, mouse and touch controls
- WebGPU rendering with baked light probes, screen-space reflections and temporal anti-aliasing

## Stations

| Line | Stations |
| --- | --- |
| 🟢 Green | Dərnəgül · Azadlıq prospekti · Nəsimi · Memar Əcəmi · 20 Yanvar · İnşaatçılar · Elmlər Akademiyası · Nizami Gəncəvi |
| 🔴🟢 Red & Green | 28 May · Gənclik · Nəriman Nərimanov · Ulduz · Koroğlu · Qara Qarayev · Neftçilər · Xalqlar dostluğu · Əhmədli · Həzi Aslanov |
| 🔴 Red | Sahil · İçərişəhər |

<table>
  <tr>
    <td><img src="docs/station-nasimi.jpg" alt="Nəsimi station"><br><sub>Nəsimi</sub></td>
    <td><img src="docs/station-20yanvar.jpg" alt="20 Yanvar station"><br><sub>20 Yanvar</sub></td>
    <td><img src="docs/station-qaraqarayev.jpg" alt="Qara Qarayev station"><br><sub>Qara Qarayev</sub></td>
  </tr>
  <tr>
    <td><img src="docs/station-darnagul.jpg" alt="Dərnəgül station"><br><sub>Dərnəgül</sub></td>
    <td><img src="docs/station-elmler.jpg" alt="Elmlər Akademiyası station"><br><sub>Elmlər Akademiyası</sub></td>
    <td><img src="docs/station-narimanov.jpg" alt="Nəriman Nərimanov station"><br><sub>Nəriman Nərimanov</sub></td>
  </tr>
  <tr>
    <td><img src="docs/shot-15.jpg" alt="Platform at Nizami"><br><sub>On the platform</sub></td>
    <td><img src="docs/shot-30.jpg" alt="The 81-765 train with open doors"><br><sub>The 81-765 train</sub></td>
    <td><img src="docs/shot-45.jpg" alt="Inside the 81-765 car"><br><sub>Inside the car</sub></td>
  </tr>
</table>

## Controls

| Key | Action |
| --- | --- |
| Click | Start / capture the mouse |
| **W A S D** | Move · **Shift** run · **C** crouch |
| **V** | First / third person |
| **E** | Sit down, stand up, transfer between lines |
| **G** | Drive the train (in the cab: **W/S** controller, **O** doors, **B** horn, **Q** reverse, **K** wipers, **J** headlights, **C** camera, **Space** emergency brake) |
| **L** | Station passport |
| **R** · **M** · **P** · **H** | Restart · mute · stats & quality · controls |

Works best in a recent **Chrome or Edge** on desktop (WebGPU). Phones and tablets get touch controls.

## Tech

- [Three.js](https://threejs.org) **WebGPURenderer** with TSL node materials
- Every station is procedural TypeScript geometry (`src/station*.ts`), no level editor
- Baked irradiance probes for the lighting (`npm run bake`), SSR, AO and TRAA in a custom post pipeline
- Vite build, deployed as static files to nginx

## Development

Node.js 22+ and a desktop browser with WebGPU.

```sh
npm ci
npm run dev        # http://localhost:5173
npm run bake       # re-bake light probes after changing geometry or lamps
```

URL helpers: `?station=nizami`, `?at=x,z,yaw,pitch` places the camera, `?rail=seconds`
shifts the train timetable, `?crowd=0` hides passengers.

Checks: `node scripts/gaps.mjs <station…>` finds holes in a station; `scripts/pick.mjs`
and `scripts/ray.mjs` name the mesh at a pixel or along a ray.

Passenger models (`public/mosaics/Xaliq*.glb`, `npc-*`) are kept out of the repository —
put them in `public/mosaics/` locally.

## License

**This project may not be used for commercial purposes.**

© 2026 Ulama Games. You may play, study, modify and share Baku Metro for personal,
educational and other non-commercial purposes, with credit to *Baku Metro by Ulama Games*.
Selling it, using it in a paid or ad-supported product or service, in advertising, or
earning money with it in any other way requires written permission from
[Ulama Games](https://ulamagames.org). See [LICENSE](LICENSE) for the full terms;
third-party assets keep their own licenses ([CREDITS.md](CREDITS.md)).

## Deploy

```sh
scripts/deploy-server.sh
```

Builds the committed `HEAD` and publishes it to **metro.ulamagames.org** as a new release
(atomic switch, last five releases kept).

---

---

<sub>Fan project, not affiliated with Bakı Metropoliteni. Station photographs and textures are credited in
[CREDITS.md](CREDITS.md).</sub>

<sub>Keywords: Baku Metro, Bakı metrosu, Bakı metropoliteni, metro game, metro simulator, train simulator,
3D metro, Azerbaijan, Baku, Nizami Gəncəvi, 28 May, İçərişəhər, Sahil, 81-765, WebGPU, browser game.</sub>
