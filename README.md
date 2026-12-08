<div align="center">

<img src="public/icon.svg" width="76" alt="Naksha logo">

# Naksha

**Bengaluru as one 3D model: 20 lakh buildings, the metro, lakes, drains and trees.**<br>
Walk through it, watch its shadows, see where water collects, and test a plot before you build.

[Run it](#-run-it) &nbsp;·&nbsp; [Features](#-what-you-can-do) &nbsp;·&nbsp; [Data](#-where-the-data-comes-from) &nbsp;·&nbsp; [Limits](#-what-it-does-not-do) &nbsp;·&nbsp; [How it works](#-how-it-works)

![Next.js 15](https://img.shields.io/badge/Next.js-15-10201a?style=flat-square)
![Three.js](https://img.shields.io/badge/Three.js-WebGL-10201a?style=flat-square)
![MapLibre](https://img.shields.io/badge/MapLibre-GL-10201a?style=flat-square)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-187048?style=flat-square)
![Docker](https://img.shields.io/badge/Docker-ready-187048?style=flat-square)
![Open data](https://img.shields.io/badge/map%20data-open-c42a61?style=flat-square)

<br>

![Halasuru in Naksha, pulled apart into its layers](public/shots/explode-light.webp)

</div>

<br>

## ✨ What it is

Pick a circle anywhere in Bengaluru Urban or Bengaluru North (formerly Bangalore Rural). Naksha builds that place
from open data, then every tool works on the same model.

```mermaid
flowchart LR
  A([Find a place]) --> B[Open a circle in 3D]
  B --> C[Walk, shade, explode]
  B --> D[Check water and ground]
  B --> E[Place a plot]
  E --> F{Anything<br>in the way?}
  F -- yes --> E
  F -- no --> G[Shape the building]
  C & D & G --> H([Save or export])
  classDef step fill:#e8efe8,stroke:#187048,color:#12201a
  classDef end1 fill:#c42a61,stroke:#12201a,color:#ffffff
  class B,C,D,E,F,G step
  class A,H end1
```

| City map | Street level | Water |
| :---: | :---: | :---: |
| ![City map around Halasuru Lake](public/shots/city-light.webp) | ![A Jayanagar street at eye level](public/shots/walk-light.webp) | ![Waterlogging map](public/shots/water-light.webp) |

<br>

## 🧰 What you can do

| | |
| --- | --- |
| 🏙️ **See the whole city**<br>Buildings at their heights, real tree positions, raised metro and flyovers with piers, lakes, drains, wards, contours and satellite imagery. Every layer switches on and off. | 🚶 **Walk a street**<br>Drop to eye level and move with W A S D or on-screen arrows. Walls stop you. After sunset the windows light up. |
| 🥞 **Take it apart**<br>One button lifts the model into its 7 layers and deals out 20 more that read the site: use, height, floors, density, walking time, people, heat, greenery, waterlogging, shade, hours of sun, wind and others. Click one for its key, its finding and its source. | ☀️ **Follow the sun**<br>Any date and hour, with the sun's true path over Bengaluru and shadows from buildings and trees. Play a whole day. |
| 💧 **Read the water**<br>A waterlogging map that answers to a rainfall slider or the live forecast, a heatmap of buildings on lakes and drain buffers, 111 lost lakes, and a ranking of all 369 wards. | 🏗️ **Place a building**<br>Plots cannot be dropped on buildings, roads, lakes, drain buffers, parks or flyovers. Open ground gets setbacks, height, floor area and the source of each limit. |
| 🤖 **Ask the copilot**<br>"Open Vidhana Soudha and show its shadows at 5 pm." It works the map through ten checked actions and only quotes figures they return. | 📦 **Take it with you**<br>PNG, to-scale SVG, layered 3D DXF, GLB, OBJ, STL and GeoJSON. |
| 🌦️ **Know the climate**<br>Live weather and air quality, a three-year wind rose and monthly rain for the spot you chose. | 🌗 **Light and dark**<br>Both are designed, including the 3D scene. Works on phones and respects reduced motion. |

<br>

## 🚀 Run it

You need [Docker](https://docs.docker.com/get-docker/), Python 3.11 or newer, about 5 GB of free disk and 16 GB of memory.

```sh
./scripts/pipeline/run.sh   # once: downloads open data and builds the map files, an hour or two
./scripts/docker-up.sh      # builds and starts the app and its database
```

Open **http://localhost:3000** and create an account: the map opens only for signed-in people. The first run writes a random database password to `.env.docker`. Keep that file.

| Optional | How |
| --- | --- |
| Turn on the copilot | Put a free [Groq key](https://console.groq.com/keys) in `.env.local` as `GROQ_API_KEY=...`, then run `docker-up.sh` again |
| Add social sign-in | `./scripts/social-login.sh google`, then `docker-up.sh` again. Also `microsoft`, `github`, `linkedin`, `facebook` and `discord` |
| Put it on the internet | Set `APP_URL=https://your.domain` and `TRUST_PROXY=1` in `.env.docker`, with a TLS proxy such as Caddy in front of port 3000 |
| Stop it | `docker compose --env-file .env.docker down`. Accounts and projects stay in the `naksha_db` volume |

<details>
<summary><b>Social sign-in, step by step</b></summary>

1. Run `./scripts/social-login.sh google`. It shows the page to open and the exact address to paste there.
2. Create the keys on that page and paste them back. They are saved in `.env.local`, which git ignores.
3. Run `./scripts/docker-up.sh`. The button appears on the sign-in page. To remove it, delete the two lines.

If you later move to your own domain, set `APP_URL` first and add the new callback address with each service:
`https://your.domain/api/auth/oauth/<service>/callback`.

A matching email never joins two accounts by itself, because whoever registered it here first may not own it.
People connect a service from their account menu while signed in.

</details>

<details>
<summary><b>Develop without Docker</b></summary>

```sh
npm install
npm run dev        # http://localhost:3000, with an embedded PostgreSQL saved in .data/
npm test           # geometry, sun, rules, exports, passwords
npm run typecheck && npm run lint
LOGIN=you@example.com:password BASE=http://localhost:3000 node scripts/shots.mjs   # recreate the pictures on this page
```

</details>

<br>

## 🗺️ Where the data comes from

| Layer | Source | Good to know |
| --- | --- | --- |
| Building shapes | [Overture Maps](https://overturemaps.org): OpenStreetMap, Google, Microsoft | 20.5 lakh in the two districts |
| Building heights | [Google Open Buildings 2.5D](https://sites.research.google/gr/open-buildings/temporal/), 2023 | Typical error 2.9 m, about 11 m for towers, checked against 13,480 buildings whose height or floor count is mapped |
| Trees | [Meta and WRI canopy height](https://registry.opendata.aws/dataforgood-fb-forests/) | Positions are detected. Species are not known |
| Metro, roads, flyovers | OpenStreetMap | Routes are mapped. Deck heights are modelled from how the bridges connect |
| Drains, lakes, lost lakes, wards | MOD Foundation, via [bengaluru-water-map](https://github.com/soniadas123/bengaluru-water-map) | **No licence is stated.** Ask them before any commercial use |
| Ground | Copernicus GLO-30 | 30 m terrain with buildings smoothed out |
| Ground heat | Landsat 8 and 9 (USGS), clear mornings, March to May 2026 | Surface temperature, not air. True detail is about 100 m |
| Greenery | Sentinel-2 (Copernicus), January to April 2026 | Dry-season greenness at about 20 m |
| People | [GHS-POP R2023A](https://human-settlement.emergency.copernicus.eu/ghs_pop2023.php), European Commission JRC, CC BY 4.0 | Only the region's 2025 total is used, shared over the floor area of homes. A rough estimate that undercounts crowded areas |
| Bus stops | [BMTC GTFS](https://github.com/Vonter/bmtc-gtfs) (unofficial, ODbL) | |
| Weather, air, climate | [Open-Meteo](https://open-meteo.com) | Free for non-commercial use |
| Satellite picture | Esri World Imagery | Check Esri's terms before commercial use |

Planning rules are cited in [`rules.ts`](src/lib/geo/rules.ts) and shown next to each result.

<br>

## ⚠️ What it does not do

- **It does not check ownership or zoning.** We found no published open API for Bhoomi, Kaveri or e-Aasthi, so the app links to them instead of reading them.
- **It does not approve a building.** The placement check compares mapped shapes. Floor area ratio is a number you enter from your zoning certificate.
- **It does not forecast floods.** The waterlogging map ranks places. It scored 12 places widely reported as flooding above a random spot 78% of the time.
- **"On water land" is not a legal finding.** It means a footprint overlaps a mapped lake, lost lake or drain buffer.
- **Shade, sky and roof sun come from the model.** They are as good as its heights, and buildings outside the circle are not counted. Wind is regional: it does not flow around these buildings.
- **There is no live traffic, traffic noise or outdoor comfort layer.** We found no open data for Bengaluru good enough to draw them honestly.
- **Facades are drawn, not photographed.** Shape and height are data. Windows are for scale and can be turned off.
- **Drains, wards and the water maps cover the Greater Bengaluru area**, not the rural taluks.

<br>

## ⚙️ How it works

```mermaid
flowchart TB
  subgraph build [Data build, run once]
    O[(Open data)] --> P[scripts/pipeline] --> T[[PMTiles<br>141 MB]]
  end
  subgraph browser [Browser]
    M[MapLibre city map] --> S[Site model] --> V[Three.js scene]
    S --> K[Placement check] & X[Exports] & A[Analysis worker]
    A --> V
  end
  subgraph server [Docker]
    N[Next.js] --> D[(PostgreSQL<br>private network)]
    N --> W[Open-Meteo, Groq,<br>social sign-in]
  end
  T --> N
  browser <-- session --> N
  classDef a fill:#e8efe8,stroke:#187048,color:#12201a
  class P,T,M,S,V,K,X,A,N,D,W,O a
```

**Fast by design.** The browser only loads the tiles on screen and the map cannot leave the region. The 3D scene merges
each layer into one mesh, draws nothing while still, and lowers its resolution before it drops a frame. A 700 m circle
of Chickpet, 4,349 buildings, holds 60 frames a second on integrated Intel graphics at 1440 × 900.

**The database holds people's things only**: accounts, sessions, projects and a short cache of weather replies. Map data
is read-only, so it stays in plain files, outside the public folder, and is read in small pieces by signed-in people.

**Security.** Passwords are hashed with scrypt. Sessions are random tokens in HTTP-only cookies, and only their hashes are
stored. Social sign-in uses a one-time state, and PKCE where the service supports it. Sign-in is rate limited, writes are same-origin only, and every page has a nonce-based content policy. The
container runs without root on a read-only disk, and the database has no public port.

<details>
<summary><b>Folders</b></summary>

| Path | What is in it |
| --- | --- |
| `scripts/pipeline` | Downloads open data and builds `data/tiles` |
| `src/lib/geo` | Site loading, geometry, sun, shade and density analyses, planning rules, placement check |
| `src/lib/three` | The 3D scene |
| `src/components/studio` | The map application |
| `src/components/landing` | The home page |
| `src/lib/server`, `src/app/api` | Accounts, projects, weather, search, copilot |
| `docs/hackathon` | Material from the first version. Its claims do not describe this app |

</details>

<br>

<div align="center">
<sub>© OpenStreetMap contributors · Overture Maps Foundation · Google · Microsoft · Meta and WRI · MOD Foundation · Contains modified Copernicus data 2026 · USGS · European Commission JRC · Open-Meteo · Esri</sub>
</div>
