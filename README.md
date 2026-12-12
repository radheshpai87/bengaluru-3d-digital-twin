<div align="center">

<img src="public/og.jpg" width="100%" alt="Naksha 3D: Bengaluru, layer by layer. Walk it, pull it apart, plan on it.">

<br><br>

**The whole city as one 3D model: 20 lakh buildings, the metro, lakes, drains and trees.**<br>
Walk a street, watch its shadows, see where water collects, and test a plot before you build.

[![MIT licence](https://img.shields.io/badge/licence-MIT-c42a61?style=flat-square)](LICENSE)
![Next.js 15](https://img.shields.io/badge/Next.js-15-10201a?style=flat-square&logo=nextdotjs)
![Three.js](https://img.shields.io/badge/Three.js-3D-10201a?style=flat-square&logo=threedotjs)
![MapLibre](https://img.shields.io/badge/MapLibre-map-10201a?style=flat-square&logo=maplibre)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-187048?style=flat-square&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-187048?style=flat-square&logo=docker&logoColor=white)

[**Run it**](#-run-it) &nbsp;·&nbsp; [**Features**](#-everything-else) &nbsp;·&nbsp; [**Data**](#-where-the-data-comes-from) &nbsp;·&nbsp; [**Limits**](#-what-it-does-not-do) &nbsp;·&nbsp; [**How it works**](#-how-it-works) &nbsp;·&nbsp; [**Licence**](#-licence)

</div>

<br>

## 🥞 Pull any place apart

Pick a circle anywhere in Bengaluru Urban or Bengaluru North (formerly Bangalore Rural). One button lifts it into a tower
of 29 plates: what lies underground, the model's own 7 layers, and 21 more that read the site. See them as a tower, side by side or one by one.

<picture><source media="(prefers-color-scheme: dark)" srcset="public/shots/explode-dark.webp"><img src="public/shots/explode-light.webp" alt="Halasuru lifted into a tower of 29 plates" width="100%"></picture>

<picture><source media="(prefers-color-scheme: dark)" srcset="public/shots/plates-dark.webp"><img src="public/shots/plates-light.webp" alt="The same 29 plates side by side" width="100%"></picture>

<details>
<summary><b>All 29 plates</b></summary>

| Group | Plates |
| --- | --- |
| **Underground** | Stormwater drains, metro tunnels, and BWSSB sewers once you add their files |
| **Model** | Ground, parks and land use, lakes and drains, roads, metro and flyovers, buildings, trees |
| **Buildings** | City blocks, building use, building height, floors, floor area |
| **Places** | Business, facilities, walking time, traffic, people |
| **Ground** | Contours, slope, waterlogging, ground heat, vegetation |
| **Sun and wind** | Shadow now, hours of sun, open sky, roof sun, wind, sun path |

Each one has its colour key, what it found at this site, and where the figures come from.

</details>

<br>

## 🕰️ Watch the city grow up

Eight models, from the walled town of 1791 to today, on one timeline. The first four are rebuilt from old maps that were fitted to today's streets: switch one on and the old sheet lies on the ground under the model.

<table>
<tr>
<td width="33%"><picture><source media="(prefers-color-scheme: dark)" srcset="public/shots/history-1791-dark.webp"><img src="public/shots/history-1791-light.webp" alt="The walled town and the fort in 1791"></picture><br><b>1791</b><br>The Pete inside its wall and thorn hedge, and the fort.</td>
<td width="33%"><picture><source media="(prefers-color-scheme: dark)" srcset="public/shots/history-1924-dark.webp"><img src="public/shots/history-1924-light.webp" alt="Bengaluru in 1924"></picture><br><b>1924</b><br>Railways, Malleswaram and Basavanagudi, and tanks that are gone.</td>
<td width="33%"><picture><source media="(prefers-color-scheme: dark)" srcset="public/shots/history-2023-dark.webp"><img src="public/shots/history-2023-light.webp" alt="The city today, with its real buildings and metro lines"></picture><br><b>Today</b><br>Over 12 lakh real buildings, each shown from the year its ground was first built on.</td>
</tr>
</table>

<br>

## 🚶 Walk it, then plan on it

<table>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="public/shots/walk-dark.webp"><img src="public/shots/walk-light.webp" alt="A Jayanagar street at eye level"></picture><br><b>Street level</b><br>Drop to eye height and walk. Walls stop you, and after sunset the windows light up.</td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="public/shots/gate-dark.webp"><img src="public/shots/gate-light.webp" alt="A proposed building seen from its gate"></picture><br><b>Stand at your gate</b><br>See the proposal from the street, with its wall, gate, driveway and trees, then walk in.</td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="public/shots/build-dark.webp"><img src="public/shots/build-light.webp" alt="An L-shaped building placed on open ground in Yelahanka"></picture><br><b>Shape a building</b><br>Nine shapes, four finishes and parking underneath. It finds the best spot for the gate and the way to the main road.</td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="public/shots/water-dark.webp"><img src="public/shots/water-light.webp" alt="The waterlogging map"></picture><br><b>Where water collects</b><br>A waterlogging map that answers to a rainfall slider or the live forecast.</td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="public/shots/fly-hebbal-dark.webp"><img src="public/shots/fly-hebbal-light.webp" alt="Hebbal flyover with its loops beside the lake"></picture><br><b>Flyovers with lanes, ramps and pillars</b><br>Hebbal here. Ramps join, barriers open, and traffic uses them.</td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="public/shots/fly-silk-dark.webp"><img src="public/shots/fly-silk-light.webp" alt="Roads on several levels at Silk Board, with the Yellow Line above"></picture><br><b>Metro lines above the street</b><br>Silk Board here, with the Yellow Line on top.</td>
</tr>
<tr>
<td colspan="2"><picture><source media="(prefers-color-scheme: dark)" srcset="public/shots/city-dark.webp"><img src="public/shots/city-light.webp" alt="The city map around Halasuru Lake"></picture><br><b>The whole city</b><br>Every mapped building at its height, with the metro and flyovers raised on piers.</td>
</tr>
</table>

<br>

## 🛵 Fill it with traffic, day or night

Start the traffic and the circle fills with two-wheelers, cars, autos and buses. They keep left, follow mapped one-way rules,
queue at mapped signals and use the flyovers. The streets colour by speed, and you can stand at the busiest junction.

Traffic follows the clock. It jams at 6:30 pm, thins out by 11 pm and is nearly gone at 3 am, with headlights and tail lamps after dark.

<table>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="public/shots/traffic-dark.webp"><img src="public/shots/traffic-light.webp" alt="Rush hour simulated around MG Road"></picture></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="public/shots/signal-dark.webp"><img src="public/shots/signal-light.webp" alt="Traffic seen from the kerb"></picture></td>
</tr>
</table>

It is a simulation, not live traffic. It is tuned towards the speed [TomTom measured across Bengaluru for each hour of 2025](https://www.tomtom.com/traffic-index/city/bengaluru/),
from 13 km/h on a working evening to 31 km/h before dawn. How many vehicles are out at each hour follows [24-hour counts on nine Bengaluru roads](https://openjicareport.jica.go.jp/pdf/12235198_01.pdf), published in 2015.

<br>

## 🧰 Everything else

| | |
| --- | --- |
| ☀️ **Sun and shadows**<br>Any date and hour, with the sun's true path over Bengaluru. Play a whole day. | 🏗️ **Fifteen kinds of building**<br>House to tech park, colonies and complexes included. Setbacks, height, floor area and parking, with the source of each limit, and basements you can look into. A plot cannot land on a building, road, lake, drain buffer, park or flyover. |
| 🌊 **Lakes and drains**<br>A heatmap of buildings on lakes and drain buffers, 111 lost lakes, and all 369 wards ranked. | 🌦️ **Climate**<br>Live weather and air quality, a three-year wind rose and monthly rain for the spot you chose. |
| 🤖 **Copilot**<br>"Open Vidhana Soudha and show its shadows at 5 pm." An agent that works the whole app: it opens places, reads the data, designs buildings and saves your projects. It only talks about Bengaluru. | 📦 **Exports**<br>PNG, to-scale SVG, layered 3D DXF, GLB, OBJ, STL and GeoJSON. |
| 🚇 **Open pages**<br>Station areas for 87 Namma Metro stops and a setback calculator, free to read without an account. | 📱 **On your phone**<br>The map, the tower and the walk all work on a small screen. |
| 🔐 **Accounts**<br>Email, or Google, Microsoft, GitHub, LinkedIn, Facebook and Discord once you add their keys. | 🌗 **Light and dark**<br>Both are designed, including the 3D scene. Works on phones and respects reduced motion. |
| 🗣️ **ಕನ್ನಡ and മലയാളം**<br>Every screen in Kannada or Malayalam, from the language menu. Place and street names stay as they are on the map, and the copilot answers in the language you chose. | ✍️ **Better translations welcome**<br>All of it lives in [`i18n/strings.tsv`](i18n/strings.tsv) and [`i18n/patterns.tsv`](i18n/patterns.tsv), English beside each language. Fix a line, run `npm run i18n`, and open a pull request. |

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
| Turn on the copilot | `./scripts/ai-keys.sh groq`, then `docker-up.sh` again. Add `nvidia`, `gemini`, `mistral` or `openrouter` the same way: when one is busy the next one answers |
| Add social sign-in | `./scripts/social-login.sh google`, then `docker-up.sh` again. Also `microsoft`, `github`, `linkedin`, `facebook` and `discord` |
| Add the sewers and other data | [docs/DATA.md](docs/DATA.md) says what to download, where to click and where to put it |
| Open the admin panel | Run `./scripts/admin.sh owner` where it runs. It prints a temporary password for an account nobody can delete. Sign in, choose your own, and open `/admin` for accounts, usage, AI models, speed and errors |
| Put it on the internet | Point a tunnel or TLS proxy (Cloudflare Tunnel, Caddy) at the local address, then run `./scripts/domain.sh naksha.example.com` there |
| Send it to your server | `./scripts/deploy.sh my-server 3012` copies the code and map files over SSH and starts it on that port |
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
| Road directions, junctions, signals | OpenStreetMap, via Overture Maps | 35,696 one-way roads and 1,443 signals. Timings are assumed |
| Metro, roads, flyovers | OpenStreetMap | Routes are mapped. Bridge heights are modelled: each one clears what it crosses, and the roads leading up to it climb. Road widths are typical for the kind of road unless mapped |
| Bengaluru in 1791, 1843, 1924 and 1955 | Old maps on Wikimedia Commons, public domain | Streets, blocks, walls, lakes and large buildings are traced. Single houses, trees and heights are filled in |
| Growth since 1985 | World Settlement Footprint Evolution, DLR, CC BY 4.0 | When land was first built on, not when a building went up |
| Drains, lakes, lost lakes, wards | MOD Foundation, via [bengaluru-water-map](https://github.com/soniadas123/bengaluru-water-map) | **No licence is stated.** Ask them before any commercial use |
| Sewers (optional) | [BWSSB, via OpenCity](https://data.opencity.in/dataset/bwssb-sewerage-line-maps-for-bengaluru), listed as public domain | Routes and pipe size. Depth is not published, so it is drawn at a typical one |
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
- **Walls, gates and parking are a layout, not a sanction.** The driveway rule is checked. We could not find the current rules for wall height, gate width or the number of parking spaces, so those are yours to set.
- **It does not forecast floods.** The waterlogging map ranks places. It scored 12 places widely reported as flooding above a random spot 78% of the time.
- **"On water land" is not a legal finding.** It means a footprint overlaps a mapped lake, lost lake or drain buffer.
- **Shade, sky and roof sun come from the model.** They are as good as its heights, and buildings outside the circle are not counted. Wind is regional: it does not flow around these buildings.
- **Traffic is simulated.** Nobody publishes vehicle counts for these streets. Vehicles follow the registered mix, the city-wide speed for that hour and an hourly pattern counted on nine roads for a 2015 study, so read it for where queues form, not for numbers. Signal timings, parked cars and turning bans are not in it.
- **There is no traffic noise or outdoor comfort layer.** We found no open data for Bengaluru good enough to draw them honestly.
- **The old cities are reconstructions.** The card beside each one says what its map shows and what is filled in. The plan of 1843 was a sketch, so places in it can be off by 50 m or more.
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
    S --> Q[Traffic worker] --> V
  end
  subgraph server [Docker]
    N[Next.js] --> D[(PostgreSQL<br>private network)]
    N --> W[Open-Meteo, AI models,<br>social sign-in]
  end
  T --> N
  browser <-- session --> N
  classDef a fill:#e8efe8,stroke:#187048,color:#12201a
  class P,T,M,S,V,K,X,A,Q,N,D,W,O a
```

**Fast by design.** The browser only loads the tiles on screen and the map cannot leave the region. The 3D scene merges
each layer into one mesh, draws nothing while still, and lowers its resolution before it drops a frame. A 700 m circle
of Chickpet, 4,349 buildings, holds 60 frames a second on integrated Intel graphics at 1440 × 900, and so does Silk Board with 1,800 moving vehicles.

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

## 📄 Licence

The code is [MIT](LICENSE): use it, change it and ship it, and keep the copyright notice.

**The map data is not covered by that.** It belongs to the sources above and keeps their terms. It is not in this
repository: `scripts/pipeline` downloads it. Keep "© OpenStreetMap contributors, Overture Maps" with anything you publish.

<br>

<div align="center">
<sub>© OpenStreetMap contributors · Overture Maps Foundation · Google · Microsoft · Meta and WRI · MOD Foundation · Contains modified Copernicus data 2026 · USGS · European Commission JRC · Open-Meteo · Esri</sub>
</div>
