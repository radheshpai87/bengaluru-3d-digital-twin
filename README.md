# 🌆 Bengaluru 3D Digital Twin

For the conversational AI, validated map tools, configuration, and current
limitations, see [Naksha AI architecture and verification](docs/naksha-ai.md).

[![Next.js 14](https://img.shields.io/badge/Next.js-14-black?style=flat&logo=next.js)](https://nextjs.org/)
[![CesiumJS](https://img.shields.io/badge/CesiumJS-1.121-blue?style=flat&logo=cesium)](https://cesium.com/platform/cesiumjs/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=flat&logo=typescript)](https://www.typescriptlang.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.4-38B2AC?style=flat&logo=tailwind-css)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](https://opensource.org/licenses/MIT)

An enterprise-grade, high-performance **3D Digital Twin of Bengaluru** built with **Next.js, React, TypeScript, and CesiumJS**. 

Engineered for city planners, builders, architects, and everyday citizens, the platform blends photorealistic satellite imagery, terrain elevation, 3D architectural extrusions, full Namma Metro network infrastructure, and an automated land due diligence engine integrated with Karnataka e-Governance platforms (**Bhoomi RTC, Kaveri 2.0 EC, BBMP e-Aasthi, and Bangalore One**).

---

## 🌟 Key Highlights & Capabilities

### 1. 🏗️ Interactive 4-Point Custom Plot Selection & Area Calculation
- **Zero Fixed Plot Size Constraints**: Builders and landowners select any real parcel on the satellite map by dropping 4 pins (`Corner A, B, C, D`).
- **Real-Time Geodesic Computations**:
  - Automatically calculates exact parcel boundary surface area in both **Square Feet** (`sq.ft`) and **Square Meters** (`m²`).
  - Computes edge lengths (frontage, rear, left, right depths) in feet and meters.
  - Generates interactive glowing perimeter boundary lines and corner control anchors.

### 2. 🏛️ Automated Land Due Diligence & Bangalore One Integration
- **Plain-English Verdicts for Non-Technical Users**:
  - Instant classification: `✅ Safe to Buy & Build` vs `🚫 Cannot Build Here: College / Institutional Land`.
  - Automatically flags protected zones: Government/Institutional Campuses (e.g., Central College, UVCE, IISc), BDA greenbelts, lake buffer zones (30m buffer per NGT guidelines), and Rajakaluve stormwater drain offsets (50m primary / 25m secondary).
- **Official Karnataka Citizen Portals Integrated**:
  - **Bhoomi RTC**: Record of Rights, Tenancy, and Crops survey numbers, owner name, Kharab classification (A/B Kharab), and mutation status.
  - **Kaveri 2.0**: Encumbrance Certificate (EC), 15-year non-encumbrance verification, registered mortgages, and gift deeds.
  - **BBMP e-Aasthi**: Digital property tax ID (PID), Khata certificate verification (A-Khata vs B-Khata).
  - **Bangalore One Citizen Portal**: Direct integration for certified khata extracts, revenue sketches, water supply (BWSSB) NOC, and electricity (BESCOM) clearances.

### 3. 📐 BBMP Building Bye-Laws & Feasibility Calculator
- **Automated Zonal Master Plan (ZMP-2015 / Revised 2031) Compliance**:
  - Computes **Base Floor Area Ratio (FAR)** and **Permissible Premium FAR** based on road width (9m, 12m, 18m, 24m+).
  - Enforces **BBMP Table 5 Minimum Setbacks** (Front, Rear, Left, Right) dynamically adjusted for building height and plot dimensions.
  - Calculates **Maximum Ground Coverage** and **Total Built-Up Area (BUA)**.
  - Real-time warnings for High-Rise Fire NOC thresholds (>15m height) and airport height clearance zones.

### 4. 🏢 3D Architectural Hologram & Building Visualizer
- Instant 3D extrusion of proposed construction inside the legal setbacks of the selected plot.
- Dynamic storey and height controls (G+1 residential bungalow to multi-storey commercial towers).
- Clean, non-technical click-to-inspect card displaying building usage, total storeys, height, and built-up area without 3D billboard clutter.

### 5. 🚇 Realistic 3D Namma Metro Network & Underground Stations
- **Continuous 3D Viaduct Corridors**:
  - High-precision curved 3D corridor geometry (`width: 8.4m`) with realistic rounded corners (`Cesium.CornerType.ROUNDED`), replacing disjointed line segments.
  - Dual elevated rail guideways with glowing track lights along Purple, Green, Yellow, Pink, and Blue Lines.
- **Stacked Cantilevered Concrete Piers**:
  - Realistic structural pier spacing (30m intervals along elevated road medians).
  - Exact elevation stacking: concrete piers terminate at 11m, cantilevered pier caps sit flush at 11.0m–12.2m, and the continuous deck sits cleanly above at 12.2m–14.0m without pillars piercing the roadbed.
- **Elevated & Subterranean Stations**:
  - Underground metro stations (Majestic Intermodal, Vidhana Soudha, Central College) modeled subterranean with realistic negative depths (`-8m to -14m`).
  - Elevated stations rendered with platform levels and track access without visual clutter.

### 6. 🏛️ Urban:EXPORT & GeoLibre 3D Model Generation & CAD Exporter
- **Architectural Clay & Typology Shading**:
  - **UrbanExport Clay**: Crisp matte white plaster finish, dark graphite roof terraces, contact shadows, and 3.2m floor grooves.
  - **GeoLibre Typology**: Functional land-use zoning colors (Residential Sky Blue, Commercial Amber, Institutional Violet, Civic Rose).
  - **Height Heatmap & Cyber Twin**: Elevation thermal ramps and midnight tech twins with illuminated floor plates.
- **3D Procedural Trees & Urban Greenery**:
  - Automatically populates lush 3D foliage across signature green spaces (Cubbon Park, Lalbagh, lake perimeters) and avenue corridors.
- **Live OpenStreetMap Overpass Extractor**:
  - Fetches real-time building footprints and levels within the active viewport or around the custom plot.
- **Universal 1-Click 3D Model Exports**:
  - 📦 **Wavefront .OBJ + .MTL**: Direct import into Rhino, AutoCAD, Blender, SketchUp, and Revit.
  - 🖨️ **3D Printable .STL**: Watertight triangulated solid mesh formatted for 3D slicing software (Bambu Studio, Cura, Prusa).
  - 🗺️ **3D Cadastral .GeoJSON**: Vector GIS layers with exact building heights, floor levels, and typology attributes.

### 7. 🗺️ Multi-Layer Civic Infrastructure & 243 BBMP Wards
- **243 BBMP Administrative Wards**: Complete Karnataka K-GIS dataset rendered with terrain-clamped borders, distinct civic fills, and centroid labels.
- **3D Buildings & Landmarks**: Photorealistic and OSM 3D buildings including Vidhana Soudha, High Court (Attara Kacheri), UB City, Chinnaswamy Stadium, Bangalore Palace, and World Trade Center.
- **Lakes & Water Bodies**: Ulsoor Lake, Sankey Tank, Bellandur Lake, Varthur Lake, Hebbal Lake, and Agara Lake.
- **Stormwater Drains (Rajakaluves)**: Primary and secondary flood-mitigation drainage corridors across Koramangala-Challaghatta, Hebbal, and Vrishabhavathi valleys.
- **Road Network & Expressways**: Outer Ring Road (ORR), Electronic City Elevated Expressway, Airport Expressway (NH 44), and MG Road.

### 8. 🎯 Non-Technical User Experience (Zero Clutter)
- Default high-resolution Satellite basemap (Google Hybrid / Esri World Imagery).
- Removed all floating 3D text billboards (Corner letters, edge dimensions, parcel badge, building telemetry badge, station signboards).
- **1-Click Digital Twin Inspector**: Simply click any building, parcel, or metro line on the globe to open a crisp, plain-English details panel.
- **4-Step Wizard**: 1) Select Area ➔ 2) Choose Your Plot ➔ 3) What to Build ➔ 4) Instant Plain-English Verdict.

---

## 🏗️ System Architecture

```
                                  USER INTERFACE (Next.js 14 + Tailwind)
                  ┌─────────────────────────────────────────────────────────────┐
                  │ • Google Earth-style Minimal Dark UI                        │
                  │ • 4-Step Builder Due-Diligence Wizard                       │
                  │ • Interactive Click-to-Inspect Asset Cards                  │
                  │ • 2-Tab Navigation: [City Layers & GIS] [Plot Due Diligence]│
                  └──────────────────────────────┬──────────────────────────────┘
                                                 │
                                                 ▼
                                     CESIUM 3D GRAPHICS ENGINE
                  ┌─────────────────────────────────────────────────────────────┐
                  │ • Google Hybrid & Esri High-Res Satellite Basemap           │
                  │ • Cesium World Terrain Elevation (Ellipsoid fallback)       │
                  │ • Cesium OSM 3D Buildings & Landmark Extrusions             │
                  │ • Continuous 3D Metro Viaducts & Underground Stations       │
                  │ • Interactive 4-Point Polygon Plot Drawing System           │
                  └──────────────────────────────┬──────────────────────────────┘
                                                 │
                                                 ▼
                                  ANALYTICS & REGULATORY ENGINES
                  ┌─────────────────────────────────────────────────────────────┐
                  │ 1. Geodesic Geometry Engine (Area m²/sq.ft, Edge Lengths)   │
                  │ 2. BBMP Bye-Laws Calculator (ZMP-2015 FAR, Setbacks Table 5)│
                  │ 3. Land Due Diligence & Bangalore One Portal Integration   │
                  │ 4. Institutional / Government Campus Verification Engine    │
                  └─────────────────────────────────────────────────────────────┘
```

---

## 🚀 Quick Start

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher

### 2. Installation
```bash
# Clone the repository
git clone https://github.com/radheshpai87/bengaluru-3d-digital-twin.git
cd bengaluru-3d-digital-twin

# Install dependencies (automatically runs postinstall to set up Cesium static assets)
npm install
```

### 3. Build & Run
To run the production build:
```bash
npm run build
npm start
```

Or run the local development server with hot module replacement:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your web browser.

---

## 🔑 Cesium Ion Access Token (Optional)

The application works **completely out of the box** without any token using satellite tile imagery and bundled 3D Bengaluru landmark models.

To unlock global **Cesium World Terrain** and worldwide **Cesium OSM Buildings**:
1. Get a free token at [ion.cesium.com](https://ion.cesium.com/tokens).
2. Create or update `.env.local`:
   ```env
   NEXT_PUBLIC_CESIUM_ION_TOKEN=your_token_here
   ```
3. Or click the **Cesium Ion: Configure Token** badge in the sidebar to paste your token directly into the browser with instant local storage persistence.

---

## 📂 Project Structure

```
├── public/
│   ├── cesium/                           # Static Cesium runtime assets (Assets, Widgets, Workers)
│   ├── data/                             # Curated Bengaluru GIS geojson datasets
│   │   ├── bengaluru_lakes.geojson
│   │   ├── bengaluru_roads.geojson
│   │   └── bengaluru_stormwater_drains.geojson
│   └── sample-data/                      # KML & GeoJSON sample datasets for testing
├── src/
│   ├── app/                              # Next.js 14 App Router
│   │   ├── globals.css                   # Tailwind styles and Cesium overrides
│   │   ├── layout.tsx                    # Root layout
│   │   └── page.tsx                      # Primary page container
│   ├── components/
│   │   ├── MapViewer.tsx                 # Core Cesium 3D engine, plot drawing, and click inspector
│   │   ├── DueDiligencePanel.tsx         # 4-Step Builder Due Diligence & Bangalore One panel
│   │   ├── UrbanExportPanel.tsx          # UrbanExport & GeoLibre 3D generator and CAD exporter
│   │   ├── Sidebar.tsx                   # Google Earth-style layer toggles and KML/GeoJSON importer
│   │   ├── SearchBar.tsx                 # Bengaluru location autocomplete and Nominatim geocoder
│   │   ├── NavigationControls.tsx        # Floating tilt, zoom, compass, and reset controls
│   │   ├── StatusBar.tsx                 # Real-time coordinate, altitude, and heading telemetry
│   │   └── TokenModal.tsx                # Cesium Ion token configuration dialog
│   ├── data/
│   │   ├── bengaluru-3d-landmarks.ts     # Curated 3D building coordinates & heights
│   │   ├── bengaluru-metro-3d.ts         # BMRCL metro network alignments and stations
│   │   ├── bengaluru-wards-kgis.ts       # 243 BBMP wards administrative boundaries
│   │   └── bengaluru-locations.ts        # Bengaluru navigation landmarks & coordinates
│   ├── types/
│   │   ├── due-diligence.ts              # Due diligence, RTC, EC, e-Aasthi TypeScript types
│   │   └── map.ts                        # Map layer, GIS, and camera TypeScript types
│   └── utils/
│       ├── land-due-diligence.ts         # Regulatory calculator, RTC checks, BBMP Table 5 setbacks
│       ├── metro-3d-builder.ts           # 3D continuous viaduct corridors, piers, and stations
│       ├── urban-3d-generator.ts         # Overpass OSM 3D extraction and procedural 3D trees
│       └── urban-3d-exporter.ts          # Watertight OBJ, STL, and GeoJSON 3D model exporter
```

---

## 🛡️ License

Distributed under the MIT License. See `LICENSE` for more information.
