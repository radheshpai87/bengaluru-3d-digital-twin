# Bengaluru 3D Digital Twin Map

An interactive, high-performance 3D map of Bengaluru built for the Bengaluru Digital Twin hackathon project using Next.js, React, TypeScript, and CesiumJS.

The application features a minimalist, professional Google Earth / GIS-inspired dark interface with zero clutter.

---

## 🌟 Key Features

1. **3D Globe Centered on Bengaluru**:
   - Initial camera coordinates centered on Bengaluru (Lat `12.9716° N`, Lon `77.5946° E`).
   - Smooth camera controls: zoom, pan, tilt (2D/3D perspective), rotate, and reset North orientation.

2. **Terrain & 3D Buildings**:
   - **3D Buildings Layer**: Includes extruded 3D architectural models of Bengaluru's central landmarks (Vidhana Soudha, High Court / Attara Kacheri, Vikas Soudha, UB City skyscraper towers, Chinnaswamy Stadium, Public Utility Building, Bangalore Palace, and World Trade Center Bengaluru).
   - Seamless integration with **Cesium OSM 3D Buildings** (Ion Asset 96188) when an Ion access token is supplied.
   - **Terrain Elevation**: Configured with Cesium World Terrain and Ellipsoid with 1-click toggle.

3. **Curated Bengaluru Infrastructure Layers**:
   - **3D Buildings**: Central business district & city structures.
   - **Roads & Arterials**: Outer Ring Road (ORR), Electronic City Elevated Expressway / Hosur Road, Airport Road (NH 44), MG Road, and Old Airport Road.
   - **Lakes & Water Bodies**: Bengaluru's major lakes including Ulsoor Lake, Sankey Tank, Bellandur Lake, Varthur Lake, Hebbal Lake, Agara Lake, and Madiwala Lake.
   - **Stormwater Drains (Rajakaluves)**: Primary stormwater drainage networks covering Koramangala-Challaghatta (K&C) Valley, Hebbal Valley, and Vrishabhavathi Valley trunk drains.

4. **KML & GeoJSON File Import**:
   - Upload any `.geojson`, `.json`, `.kml`, or `.kmz` dataset via file picker or drag & drop.
   - 1-click test sample loaders included:
     - **Bengaluru Tech Parks** (`.geojson`)
     - **Namma Metro Purple Line Alignment & Stations** (`.kml`)
   - Interactive imported layer list with visibility toggles, auto bounding-sphere fly-to, and removal.

5. **Location Search & Geocoding**:
   - Quick autocomplete for major Bengaluru hubs and tech corridors (Vidhana Soudha, UB City, MG Road, Electronic City, Whitefield, Indiranagar, Koramangala, Kempegowda Airport, Lalbagh, Manyata, etc.).
   - Live OpenStreetMap Nominatim search bounded directly to the Bengaluru metropolitan area with automated camera navigation and target marker pins.

6. **Google Earth-Style Minimal UI**:
   - Clean dark palette (`#18181b`, `#222226`) with no distracting glows or neon gradients.
   - Discreet floating camera controls (tilt, compass, zoom, reset to home).
   - Live telemetry status bar displaying latitude, longitude, eye altitude, heading, and pitch.
   - Smooth loading screen while Cesium assets initialize.

---

## 🚀 Quick Start

### 1. Prerequisites
- Node.js 18+ (tested on Node v20/v26)
- npm 9+

### 2. Installation
```bash
npm install
```
*(The `postinstall` script automatically sets up Cesium static assets under `public/cesium/`)*

### 3. Running Locally
To run the production build:
```bash
npm run build
npm start
```

Or for active development with hot-reloading:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your web browser.

---

## 🔑 Cesium Ion Access Token (Optional)

The application works **completely out of the box** without any token using OpenStreetMap tile imagery and bundled 3D Bengaluru landmark models.

To unlock global **Cesium World Terrain** and worldwide **Cesium OSM Buildings**:
1. Get a free token at [ion.cesium.com](https://ion.cesium.com/tokens).
2. Either add it to your `.env.local` file:
   ```env
   NEXT_PUBLIC_CESIUM_ION_TOKEN=your_token_here
   ```
3. Or click the **Cesium Ion: Not configured** button at the bottom of the sidebar to paste your token directly into the browser with live local storage persistence!

---

## 📁 Project Structure

```
├── public/
│   ├── cesium/                 # Cesium static runtime assets (Assets, Widgets, Workers)
│   ├── data/                   # Bundled Bengaluru GIS datasets
│   │   ├── bengaluru_lakes.geojson
│   │   ├── bengaluru_roads.geojson
│   │   └── bengaluru_stormwater_drains.geojson
│   └── sample-data/            # Sample files for KML/GeoJSON import testing
│       ├── bengaluru_tech_parks.geojson
│       └── bengaluru_metro_purple_line.kml
├── src/
│   ├── app/                    # Next.js App Router (layout, page, globals.css)
│   ├── components/
│   │   ├── MapViewer.tsx       # Core Cesium 3D engine & layer manager
│   │   ├── Sidebar.tsx         # Google Earth-style layer toggles & file importer
│   │   ├── SearchBar.tsx       # Bengaluru geocoding & autocomplete search
│   │   ├── NavigationControls.tsx # Floating tilt, zoom, compass, and home widgets
│   │   ├── StatusBar.tsx       # Coordinate, elevation, and heading telemetry
│   │   └── TokenModal.tsx      # Cesium Ion token configuration dialog
│   ├── data/
│   │   ├── bengaluru-3d-landmarks.ts # Extruded 3D building geometry footprints
│   │   └── bengaluru-locations.ts    # Curated Bengaluru navigation presets
│   └── types/
│       └── map.ts              # Layer, location, and import TypeScript interfaces
```

---

## 🧪 Testing Checklist
- [x] Next.js starts and compiles without errors.
- [x] Initial camera flies to Bengaluru (Lat: 12.9716, Lon: 77.5946).
- [x] Zoom, pan, tilt (2D/3D), and rotate controls respond smoothly.
- [x] 3D buildings layer displays architectural models and landmarks.
- [x] Layer toggles dynamically show/hide Roads, Lakes, Stormwater Drains, and Buildings.
- [x] Uploading external GeoJSON and KML files works and auto-centers the view.
- [x] Sample datasets load with 1-click.
- [x] Search bar finds Bengaluru locations and centers camera.
- [x] Clean dark theme matching Google Earth aesthetic.
