import { NextRequest, NextResponse } from "next/server";
import { BENGALURU_METRO_LINES, MetroStation3D } from "@/data/bengaluru-metro-3d";

export interface MapAction {
  type: "fly_to" | "toggle_view_mode" | "switch_basemap" | "set_floors" | "analyze_plot" | "toggle_layer";
  label: string;
  lat?: number;
  lon?: number;
  height?: number;
  pitch?: number;
  heading?: number;
  mode?: "2D" | "3D";
  basemap?: "osm" | "google-hybrid";
  floors?: number;
  layer?: string;
  distanceKm?: number;
}

interface ParcelContext {
  corners?: [number, number][];
  areaSqFt?: number;
  areaSqM?: number;
  edgeLengthsFt?: number[];
  roadWidthM?: number;
  floors?: number;
  wardName?: string;
  wardNo?: string;
  ownershipTitle?: string;
  isGovernmentLand?: boolean;
  purchaseEligibility?: string;
  lakeDistanceM?: number;
  lakeBufferStatus?: "pass" | "warning" | "violation";
  nearestLakeName?: string;
  drainDistanceM?: number;
  drainBufferStatus?: "pass" | "warning" | "violation";
  nearestDrainName?: string;
  permissibleFar?: number;
  isBuildingPermitted?: boolean;
  prohibitionReason?: string;
  maxFloorsAllowed?: string;
  setbacks?: {
    frontM: number;
    rearM: number;
    leftM: number;
    rightM: number;
  };
}

interface ViewportContext {
  lat?: number;
  lon?: number;
  elevation?: number;
  heading?: number;
  pitch?: number;
}

type IntentType = "general_chat" | "knowledge_question" | "map_action" | "site_analysis" | "mixed_request";

interface LandmarkDetail {
  key: string;
  label: string;
  lat: number;
  lon: number;
  height: number;
  pitch: number;
  heading: number;
  category: "it_hub" | "aerotropolis" | "residential" | "heritage_civic" | "lake_buffer" | "commercial";
  avgPriceSqFt: string;
  permissibleFar: string;
  growthPotential: string;
  metroStatus: string;
  description: string;
}

// Comprehensive Bengaluru Landmarks, Micro-markets & Precise 3D Coordinates
const BANGALORE_LANDMARKS: Record<string, LandmarkDetail> = {
  whitefield: {
    key: "whitefield",
    label: "Whitefield IT Corridor & ITPL",
    lat: 12.9854,
    lon: 77.7289,
    height: 1100,
    pitch: 55,
    heading: 45,
    category: "it_hub",
    avgPriceSqFt: "₹8,500 – ₹13,000",
    permissibleFar: "2.25 – 3.25",
    growthPotential: "High (Established Tech Cluster)",
    metroStatus: "Purple Line Operational (Kadugodi / Whitefield)",
    description: "East Bengaluru IT nucleus, home to ITPL, large SEZs, international schools, and premium high-rise gated communities."
  },
  devanahalli: {
    key: "devanahalli",
    label: "Devanahalli Airport Aerotropolis & Aerospace SEZ",
    lat: 13.1986,
    lon: 77.7066,
    height: 1800,
    pitch: 55,
    heading: 0,
    category: "aerotropolis",
    avgPriceSqFt: "₹4,200 – ₹7,500",
    permissibleFar: "2.0 – 2.5",
    growthPotential: "Very High (Next Mega Growth Node)",
    metroStatus: "Blue Line Airport Metro (Under Construction)",
    description: "North Bengaluru investment epicentre surrounding Kempegowda International Airport (KIA), KIADB Aerospace & Hardware Park."
  },
  sarjapur: {
    key: "sarjapur",
    label: "Sarjapur Road Tech Corridor",
    lat: 12.9105,
    lon: 77.6766,
    height: 1300,
    pitch: 50,
    heading: 45,
    category: "residential",
    avgPriceSqFt: "₹7,800 – ₹11,500",
    permissibleFar: "2.0 – 2.75",
    growthPotential: "High (Strong Tech Workforce Demand)",
    metroStatus: "Carmelaram / Upcoming Phase 3 Connectivity",
    description: "Rapidly expanding residential and tech corridor linking Outer Ring Road, Wipro SEZ, and Electronic City."
  },
  indiranagar: {
    key: "indiranagar",
    label: "Indiranagar 100ft Road & Defence Colony",
    lat: 12.9719,
    lon: 77.6412,
    height: 1000,
    pitch: 50,
    heading: 0,
    category: "commercial",
    avgPriceSqFt: "₹18,000 – ₹32,000",
    permissibleFar: "1.75 – 2.25",
    growthPotential: "Stable Premium / High Rental",
    metroStatus: "Purple Line Operational (Indiranagar / CMH)",
    description: "East Central prime destination known for luxury bungalows, boutique shopping on 100ft & 12th Main, and elite F&B."
  },
  koramangala: {
    key: "koramangala",
    label: "Koramangala Startup & Commercial Hub",
    lat: 12.9352,
    lon: 77.6245,
    height: 1100,
    pitch: 55,
    heading: 30,
    category: "commercial",
    avgPriceSqFt: "₹16,000 – ₹28,000",
    permissibleFar: "1.75 – 2.50",
    growthPotential: "Stable Tier-1 Capital Value",
    metroStatus: "Near Silk Board / Upcoming Yellow Line",
    description: "India's premier startup nexus with high-density commercial spaces, premium residential blocks, and vibrant social infrastructure."
  },
  "hsr layout": {
    key: "hsr layout",
    label: "HSR Layout (Sectors 1-7)",
    lat: 12.9121,
    lon: 77.6446,
    height: 1200,
    pitch: 50,
    heading: 0,
    category: "residential",
    avgPriceSqFt: "₹12,000 – ₹18,000",
    permissibleFar: "2.0 – 2.5",
    growthPotential: "High (Unicorn Alley & Tech Founders)",
    metroStatus: "Adjacent to Central Silk Board Interchange",
    description: "BDA-planned model township bridging Koramangala and Electronic City, preferred by startup founders and tech leaders."
  },
  hebbal: {
    key: "hebbal",
    label: "Hebbal Flyover & Manyata Embassy Business Park",
    lat: 13.0350,
    lon: 77.5920,
    height: 1300,
    pitch: 60,
    heading: 0,
    category: "it_hub",
    avgPriceSqFt: "₹9,500 – ₹15,000",
    permissibleFar: "2.5 – 3.25",
    growthPotential: "Very High (Gateway to North Bengaluru)",
    metroStatus: "Blue Line Interchange & Green Line link",
    description: "Strategic gateway connecting Central Bengaluru to the Airport, anchoring Manyata Tech Park and luxury lakeside towers."
  },
  "electronic city": {
    key: "electronic city",
    label: "Electronic City (Phase 1 & 2)",
    lat: 12.8452,
    lon: 77.6602,
    height: 1400,
    pitch: 55,
    heading: 15,
    category: "it_hub",
    avgPriceSqFt: "₹5,500 – ₹8,500",
    permissibleFar: "2.25 – 3.0",
    growthPotential: "Moderate-High (Affordable Tech Belt)",
    metroStatus: "Yellow Line Metro (Elevated Express)",
    description: "Iconic electronics and IT enclave spanning Infosys, Wipro, and TCS campuses, offering attractive entry prices."
  },
  yelahanka: {
    key: "yelahanka",
    label: "Yelahanka Old & New Town",
    lat: 13.1007,
    lon: 77.5963,
    height: 1500,
    pitch: 50,
    heading: 0,
    category: "residential",
    avgPriceSqFt: "₹6,500 – ₹10,000",
    permissibleFar: "2.0 – 2.5",
    growthPotential: "High (Wide Roads & Greenery)",
    metroStatus: "Blue Line Metro Corridor Station",
    description: "Historic cantonment and BDA township with broad avenues, lake clusters, rail connectivity, and tranquil residential layouts."
  },
  bellandur: {
    key: "bellandur",
    label: "Bellandur ORR Tech Corridor",
    lat: 12.9360,
    lon: 77.6680,
    height: 1200,
    pitch: 55,
    heading: 40,
    category: "it_hub",
    avgPriceSqFt: "₹9,000 – ₹14,000",
    permissibleFar: "2.5 – 3.25",
    growthPotential: "Very High Rental Yield",
    metroStatus: "Blue Line ORR Metro (Under Construction)",
    description: "High-density Outer Ring Road IT stretch housing RMZ Ecoworld, Ecospace, and global fortune 500 GCCs."
  },
  "vidhana soudha": {
    key: "vidhana soudha",
    label: "Vidhana Soudha & High Court Precinct",
    lat: 12.9791,
    lon: 77.5856,
    height: 800,
    pitch: 50,
    heading: 45,
    category: "heritage_civic",
    avgPriceSqFt: "Institutional / Heritage Zone",
    permissibleFar: "Statutory Restricted",
    growthPotential: "Heritage Conservation",
    metroStatus: "Vidhana Soudha Metro (Purple Line)",
    description: "Neo-Dravidian state secretariat, Karnataka High Court, and civic monumental administrative core of Karnataka."
  },
  "mg road": {
    key: "mg road",
    label: "MG Road & Brigade Road Promenade",
    lat: 12.9754,
    lon: 77.6066,
    height: 900,
    pitch: 50,
    heading: 90,
    category: "commercial",
    avgPriceSqFt: "₹22,000 – ₹38,000",
    permissibleFar: "2.0 – 2.5",
    growthPotential: "Premium Core Asset",
    metroStatus: "MG Road Interchange (Purple & Pink Line)",
    description: "Central Business District (CBD) landmark for multinational banking, luxury retail, and iconic tree-lined boulevards."
  },
  malleshwaram: {
    key: "malleshwaram",
    label: "Malleshwaram Heritage Quarter",
    lat: 13.0031,
    lon: 77.5643,
    height: 1000,
    pitch: 50,
    heading: 0,
    category: "residential",
    avgPriceSqFt: "₹14,000 – ₹22,000",
    permissibleFar: "1.75 – 2.25",
    growthPotential: "High Cultural Prestige",
    metroStatus: "Green Line Sampige Road Metro",
    description: "Classic northwest Bengaluru neighbourhood celebrated for traditional temples, educational institutes, and heritage charm."
  },
  jayanagar: {
    key: "jayanagar",
    label: "Jayanagar 4th Block",
    lat: 12.9299,
    lon: 77.5824,
    height: 1100,
    pitch: 50,
    heading: 0,
    category: "residential",
    avgPriceSqFt: "₹15,000 – ₹24,000",
    permissibleFar: "1.75 – 2.25",
    growthPotential: "Stable Prime South Bengaluru",
    metroStatus: "Green Line Jayanagar Metro",
    description: "One of Asia's largest historically planned residential layouts, renowned for orderly blocks, canopy trees, and shopping complexes."
  },
  marathahalli: {
    key: "marathahalli",
    label: "Marathahalli Multiplex Junction",
    lat: 12.9591,
    lon: 77.6974,
    height: 1100,
    pitch: 50,
    heading: 0,
    category: "it_hub",
    avgPriceSqFt: "₹7,500 – ₹11,000",
    permissibleFar: "2.25 – 2.75",
    growthPotential: "High Rental Demand",
    metroStatus: "Adjacent to ORR Metro corridor",
    description: "Crucial eastern transit node linking HAL Old Airport Road, Outer Ring Road, and Whitefield."
  },
  "cubbon park": {
    key: "cubbon park",
    label: "Cubbon Park Green Reserve",
    lat: 12.9763,
    lon: 77.5929,
    height: 950,
    pitch: 50,
    heading: 45,
    category: "heritage_civic",
    avgPriceSqFt: "Protected Eco-Zone",
    permissibleFar: "Zero Construction Allowed",
    growthPotential: "Green Lung Preservation",
    metroStatus: "Cubbon Park Metro Station",
    description: "Historic 300-acre botanical lung of Bengaluru, home to rare flora, state library, and museum pavilions."
  }
};

// Aliases mapping colloquial names to canonical keys
const LANDMARK_ALIASES: Record<string, string> = {
  itpl: "whitefield",
  "white field": "whitefield",
  kadugodi: "whitefield",
  hoodi: "whitefield",
  airport: "devanahalli",
  kia: "devanahalli",
  aerospace: "devanahalli",
  kempegowda: "devanahalli",
  "sarjapur road": "sarjapur",
  carmelaram: "sarjapur",
  "indira nagar": "indiranagar",
  "100ft": "indiranagar",
  "kora mangala": "koramangala",
  hsr: "hsr layout",
  "manyata tech park": "hebbal",
  manyata: "hebbal",
  "outer ring road": "bellandur",
  orr: "bellandur",
  ecity: "electronic city",
  "e-city": "electronic city",
  "e city": "electronic city",
  "electronics city": "electronic city",
  soudha: "vidhana soudha",
  "mg road": "mg road",
  "brigade road": "mg road",
  cubbon: "cubbon park"
};

// Calculate Haversine Great-Circle Distance in Kilometers
function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth radius km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Find Nearest Landmarks from Current Camera Position
function findNearestLandmarks(currentLat: number, currentLon: number, count = 4): (LandmarkDetail & { distanceKm: number })[] {
  const list = Object.values(BANGALORE_LANDMARKS).map((item) => ({
    ...item,
    distanceKm: calculateDistanceKm(currentLat, currentLon, item.lat, item.lon)
  }));
  list.sort((a, b) => a.distanceKm - b.distanceKm);
  return list.slice(0, count);
}

interface NearestMetroResult extends MetroStation3D {
  distanceM: number;
  walkingMinutes: number;
}

// Find Nearest Namma Metro Stations from Current Camera Position
function findNearestMetroStations(currentLat: number, currentLon: number, count = 3): NearestMetroResult[] {
  const allStations: NearestMetroResult[] = [];
  for (const line of BENGALURU_METRO_LINES) {
    for (const station of line.stations) {
      const distKm = calculateDistanceKm(currentLat, currentLon, station.lat, station.lon);
      const distanceM = Math.round(distKm * 1000);
      const walkingMinutes = Math.round(distanceM / 80);
      allStations.push({
        ...station,
        distanceM,
        walkingMinutes
      });
    }
  }
  const uniqueMap = new Map<string, NearestMetroResult>();
  for (const st of allStations) {
    if (!uniqueMap.has(st.name) || uniqueMap.get(st.name)!.distanceM > st.distanceM) {
      uniqueMap.set(st.name, st);
    }
  }
  const sorted = Array.from(uniqueMap.values()).sort((a, b) => a.distanceM - b.distanceM);
  return sorted.slice(0, count);
}

// Intent Classification Engine
function classifyIntent(query: string, parcel?: ParcelContext): IntentType {
  const q = query.trim().toLowerCase();

  // Pure Greetings & Casual Talk
  const isGreeting = /^(hi|hello|hey|good morning|good afternoon|good evening|sup|howdy|yo|namaste|vanakkam|namaskara)[!.,? ]*$/i.test(q);
  const isCasual = /^(how are you|who are you|what can you do|what is your name|tell me a joke|thank you|thanks|great|cool|awesome|bye|goodbye)[!.,? ]*$/i.test(q);
  const isGeneralTech =
    /\b(python|javascript|typescript|react|next\.js|c\+\+|algorithm|sorting|fibonacci|css|html|sql|physics|quantum|biology|astronomy|movie|song|poem|recipe|translate)\b/i.test(
      q
    ) &&
    !q.includes("bangalore") &&
    !q.includes("bengaluru") &&
    !q.includes("plot") &&
    !q.includes("far");

  if (isGreeting || isCasual || isGeneralTech) {
    return "general_chat";
  }

  // Exploratory & Real Estate Recommendation Queries
  const isExplorationOrBuy = /\b(where can i go|where to go|where and all it can go|buy area|buy land|buy plot|buy property|buy site|where should i buy|where to invest|invest in bangalore|best area|best place to buy|recommended area|top areas|good places to live|recommend area|near any area|near me|nearest area)\b/i.test(
    q
  );

  // Map Navigation & Action Signals
  const hasMapNav = /\b(go to|fly to|take me to|navigate to|look at|zoom in|zoom out|switch to 3d|switch to 2d|switch to satellite|show satellite|show street|recenter|head north|show metro|show lake|show lakes)\b/i.test(
    q
  );

  // Specific Marked Plot Signals
  const hasPlotAnalysis =
    /\b(this plot|my plot|marked plot|selected plot|marked parcel|my site|this land|this site|calculate far for this|check my buffer|can i build here|adjust boundary|my setback)\b/i.test(
      q
    ) ||
    (Boolean(parcel?.areaSqFt) && /\b(far|setback|buffer|lake|drain|khata|floors)\b/i.test(q));

  // Knowledge & Regulatory Concepts
  const hasKnowledge = /\b(what is far|explain far|what is setback|setbacks|what is a-khata|what is b-khata|bhoomi rtc|kaveri 2\.0|ngt rule|bye-law|bye laws|zoning code|master plan|digital twin|gis|floor area ratio|safe bearing capacity)\b/i.test(
    q
  );

  if (isExplorationOrBuy) {
    return "mixed_request";
  }

  if (hasPlotAnalysis && (hasKnowledge || hasMapNav)) {
    return "mixed_request";
  }

  if (hasMapNav && hasKnowledge) {
    return "mixed_request";
  }

  if (hasMapNav) {
    return "map_action";
  }

  if (hasPlotAnalysis) {
    return "site_analysis";
  }

  if (hasKnowledge) {
    return "knowledge_question";
  }

  // Check if query is just a landmark name
  for (const place of Object.keys(BANGALORE_LANDMARKS)) {
    if (q.includes(place)) {
      if (q.includes("tell me about") || q.includes("history") || q.includes("explain") || q.includes("buy")) {
        return "mixed_request";
      }
      return "map_action";
    }
  }

  // Check alias landmarks
  for (const [alias] of Object.entries(LANDMARK_ALIASES)) {
    if (q.includes(alias)) {
      return "map_action";
    }
  }

  return "general_chat";
}

// Extract Deterministic Map Actions from Query & Current Location
function extractMapActions(query: string, viewport?: ViewportContext): MapAction[] {
  const q = query.toLowerCase();
  const actions: MapAction[] = [];
  const currentLat = viewport?.lat ?? 12.9791;
  const currentLon = viewport?.lon ?? 77.5856;

  // 1. Direct Landmark Matching (canonical keys)
  let matchedCanonical: string | null = null;
  for (const [key] of Object.entries(BANGALORE_LANDMARKS)) {
    if (q.includes(key)) {
      matchedCanonical = key;
      break;
    }
  }

  // Check aliases if canonical not found
  if (!matchedCanonical) {
    for (const [alias, canonical] of Object.entries(LANDMARK_ALIASES)) {
      if (q.includes(alias)) {
        matchedCanonical = canonical;
        break;
      }
    }
  }

  if (matchedCanonical && BANGALORE_LANDMARKS[matchedCanonical]) {
    const landmark = BANGALORE_LANDMARKS[matchedCanonical];
    actions.push({
      type: "fly_to",
      label: `Fly to ${landmark.label}`,
      lat: landmark.lat,
      lon: landmark.lon,
      height: landmark.height,
      pitch: landmark.pitch,
      heading: landmark.heading
    });
  }

  // 2. Proximity & Buy/Exploration Requests: Attach Top Recommended Corridors
  const isExplorationOrBuy = /\b(where can i go|where to go|where and all it can go|buy area|buy land|buy plot|buy property|buy site|where should i buy|where to invest|invest in bangalore|best area|best place to buy|recommended area|top areas|good places to live|recommend area|near any area|near me|nearest area)\b/i.test(
    q
  );

  if (isExplorationOrBuy) {
    // If the user asks where they can go from their current area, get closest areas
    const nearest = findNearestLandmarks(currentLat, currentLon, 3);
    for (const item of nearest) {
      if (!actions.some((a) => a.lat === item.lat && a.lon === item.lon)) {
        actions.push({
          type: "fly_to",
          label: `Fly to Nearby: ${item.label} (${item.distanceKm.toFixed(1)} km)`,
          lat: item.lat,
          lon: item.lon,
          height: item.height,
          pitch: item.pitch,
          heading: item.heading,
          distanceKm: item.distanceKm
        });
      }
    }

    // Also attach key investment destinations if buying/investing
    const investmentDestinations = ["devanahalli", "whitefield", "sarjapur", "hsr layout", "hebbal"];
    for (const key of investmentDestinations) {
      const item = BANGALORE_LANDMARKS[key];
      if (item && !actions.some((a) => a.lat === item.lat && a.lon === item.lon)) {
        actions.push({
          type: "fly_to",
          label: `Investigate: ${item.label}`,
          lat: item.lat,
          lon: item.lon,
          height: item.height,
          pitch: item.pitch,
          heading: item.heading
        });
      }
    }
  }

  // 3. View Mode (2D / 3D)
  if (q.includes("switch to 2d") || q.includes("top down") || q.includes("2d mode")) {
    actions.push({
      type: "toggle_view_mode",
      label: "Switch View to 2D Top-Down",
      mode: "2D"
    });
  } else if (q.includes("switch to 3d") || q.includes("isometric") || q.includes("3d mode")) {
    actions.push({
      type: "toggle_view_mode",
      label: "Switch View to 3D Isometric",
      mode: "3D"
    });
  }

  // 4. Basemap style (Satellite vs Street)
  if (q.includes("satellite") || q.includes("aerial")) {
    actions.push({
      type: "switch_basemap",
      label: "Switch Basemap to Satellite Imagery",
      basemap: "google-hybrid"
    });
  } else if (q.includes("street map") || q.includes("openfreemap") || q.includes("vector map")) {
    actions.push({
      type: "switch_basemap",
      label: "Switch Basemap to Street Vector",
      basemap: "osm"
    });
  }

  // 5. Floor Massing Comparison
  const floorMatch = q.match(/\b(g\+\d+|\d+\s*floors?)\b/i);
  if (floorMatch) {
    const num = parseInt(floorMatch[0].replace(/\D/g, ""), 10);
    if (!isNaN(num) && num > 0 && num <= 30) {
      actions.push({
        type: "set_floors",
        label: `Simulate ${num} Floors 3D Massing`,
        floors: num
      });
    }
  }

  // 6. Plot analysis trigger
  if (q.includes("analyze this plot") || q.includes("evaluate plot") || q.includes("check my plot")) {
    actions.push({
      type: "analyze_plot",
      label: "Run Full Site Due Diligence"
    });
  }

  // 7. Layer highlights & Transit
  if (q.includes("metro") || q.includes("station") || q.includes("transit")) {
    actions.push({
      type: "toggle_layer",
      label: "Highlight Namma Metro Corridors",
      layer: "metro"
    });
    const nearestStations = findNearestMetroStations(currentLat, currentLon, 2);
    for (const st of nearestStations) {
      actions.push({
        type: "fly_to",
        label: `Fly to ${st.name} Metro (${st.distanceM < 1000 ? `${st.distanceM}m` : `${(st.distanceM / 1000).toFixed(1)}km`})`,
        lat: st.lat,
        lon: st.lon,
        height: 800,
        pitch: 55,
        heading: 0
      });
    }
  } else if (q.includes("lake") || q.includes("drain") || q.includes("rajakaluve")) {
    actions.push({
      type: "toggle_layer",
      label: "Highlight Environmental Buffers",
      layer: "lakes"
    });
  }

  return actions;
}

// Generate Geotechnical Soil Recommendation
function getGeotechnicalSoilData(lat: number, lon: number) {
  const distBellandur = Math.hypot(lat - 12.936, lon - 77.668);
  const distHebbal = Math.hypot(lat - 13.045, lon - 77.589);
  const distCentral = Math.hypot(lat - 12.9716, lon - 77.5946);

  if (distBellandur < 0.04 || distHebbal < 0.04) {
    return {
      soilType: "Alluvial Silty Clay over Decomposed Gneiss (Valley Sediment)",
      sbcKnM2: 140,
      bedrockDepthM: "14m - 22m (Deep Bedrock)",
      claySwellingRisk: "HIGH",
      recommendedFoundation: "Bored Cast-in-Situ Concrete Piles with Grade Beams"
    };
  } else if (distCentral < 0.03) {
    return {
      soilType: "Hard Red Loamy Soil & Lateritic Gravel (Deccan Charnockite)",
      sbcKnM2: 280,
      bedrockDepthM: "4m - 7m (Shallow Bedrock)",
      claySwellingRisk: "LOW",
      recommendedFoundation: "Standard Reinforced Isolated Column Footings or Raft Slab"
    };
  } else {
    return {
      soilType: "Red Sandy Loam with Granitic Gneiss Substratum",
      sbcKnM2: 210,
      bedrockDepthM: "8m - 12m (Moderate Bedrock)",
      claySwellingRisk: "MODERATE",
      recommendedFoundation: "Isolated Column Footings with Tie Beams"
    };
  }
}

// Generate Concrete Spatial Optimization Suggestions
function generateSpatialOptimizationSuggestions(parcel?: ParcelContext, viewport?: ViewportContext): string[] {
  const suggestions: string[] = [];

  if (parcel) {
    if (parcel.lakeBufferStatus === "violation") {
      suggestions.push(
        `🌊 **Lake Buffer Offset Required:** Your boundary is within the 75m Supreme Court buffer. Shift the buildable envelope back by **${Math.max(
          1,
          75 - (parcel.lakeDistanceM || 0)
        )}m** away from ${parcel.nearestLakeName || "the lake"} to achieve statutory approval.`
      );
    }
    if (parcel.drainBufferStatus === "violation") {
      suggestions.push(
        `💧 **Rajakaluve Setback Adjustment:** Shift the rear boundary by **${Math.max(
          1,
          50 - (parcel.drainDistanceM || 0)
        )}m** away from ${parcel.nearestDrainName || "the drain"} to comply with the 50m secondary drain buffer.`
      );
    }
    if (parcel.roadWidthM && parcel.roadWidthM < 12.0) {
      suggestions.push(
        `🛣️ **Road Widening Setback:** Frontage road is currently ${parcel.roadWidthM}m. Voluntary surrender of **1.5m front setback** qualifies the site for 12m road classification, elevating base FAR from 1.75 to 2.25.`
      );
    }
    if (parcel.edgeLengthsFt && parcel.edgeLengthsFt.length >= 2) {
      const [s1, s2] = parcel.edgeLengthsFt;
      const ratio = Math.max(s1, s2) / Math.min(s1, s2);
      if (ratio > 2.5) {
        suggestions.push(
          `📐 **Narrow Plot Geometry (${ratio.toFixed(1)}:1):** Place the vertical circulation (stairs and lift core) centrally to preserve natural ventilation shafts and maintain required 1.0m side setbacks.`
        );
      }
    }
  }

  const lat = viewport?.lat ?? 12.9791;
  const lon = viewport?.lon ?? 77.5856;
  const soil = getGeotechnicalSoilData(lat, lon);
  suggestions.push(
    `🧱 **Foundation Recommendation:** ${soil.soilType} (Safe Bearing Capacity: ${soil.sbcKnM2} kN/m²). Recommended foundation: **${soil.recommendedFoundation}**.`
  );

  return suggestions;
}

// Synthesize Comprehensive Autonomous Response when LLM is unavailable or for instant fallback
function synthesizeLocalAIResponse(
  query: string,
  intent: IntentType,
  parcel?: ParcelContext,
  viewport?: ViewportContext,
  actions: MapAction[] = []
): string {
  const q = query.toLowerCase();
  const currentLat = viewport?.lat ?? 12.9791;
  const currentLon = viewport?.lon ?? 77.5856;

  // Handle Where to go / Where to buy / Area recommendation queries
  const isExplorationOrBuy = /\b(where can i go|where to go|where and all it can go|buy area|buy land|buy plot|buy property|buy site|where should i buy|where to invest|invest in bangalore|best area|best place to buy|recommended area|top areas|good places to live|recommend area|near any area|near me|nearest area)\b/i.test(
    q
  );

  if (isExplorationOrBuy) {
    const nearest = findNearestLandmarks(currentLat, currentLon, 3);
    const nearestList = nearest
      .map((item) => `- **${item.label}** (${item.distanceKm.toFixed(1)} km away): ${item.description}`)
      .join("\n");

    return `### 📍 Bengaluru Spatial Navigation & Investment Guide

Here is a breakdown of where you can go from your **current location (${currentLat.toFixed(4)}°N, ${currentLon.toFixed(4)}°E)**, alongside the premier zones to buy land or property in Bengaluru:

#### 1. Areas Near Your Current Camera Position:
${nearestList}

---

#### 2. Top Corridors to Buy Land / Property in Bengaluru:

| Corridor & Precinct | Average Price (sq.ft) | Permissible FAR | Key Investment Advantage | Metro Connectivity |
| :--- | :--- | :--- | :--- | :--- |
| **Devanahalli & Airport City** | ₹4,200 – ₹7,500 | 2.0 – 2.5 | Highest capital appreciation; KIADB Aerospace Park; upcoming Aerotropolis. | Blue Line Airport Metro (under construction) |
| **Whitefield & Kadugodi** | ₹8,500 – ₹13,000 | 2.25 – 3.25 | Massive IT tenant pool (ITPL); highest rental yields (5–6%); ready social infra. | Purple Line Metro (Active) |
| **Sarjapur Road / Bellandur** | ₹7,800 – ₹11,500 | 2.0 – 2.75 | Prime tech worker residential belt linking ORR, Wipro SEZ, and Electronic City. | Carmelaram Rail / Phase 3 Metro |
| **HSR Layout (Sectors 1–7)** | ₹12,000 – ₹18,000 | 2.0 – 2.5 | Unicorn startup belt; planned BDA layout with high prestige and civic amenities. | Central Silk Board Interchange |
| **Hebbal & North Gateway** | ₹9,500 – ₹15,000 | 2.5 – 3.25 | Premium lakefront towers; Manyata Tech Park; central access corridor. | Blue Line / Green Line links |

---

#### 3. Statutory Due Diligence Checklist Before Buying:
1. **Title & RTC (Bhoomi):** Check 30-year non-encumbrance certificate (EC) via Kaveri 2.0.
2. **Khata Verification:** Ensure unconditional **BBMP A-Khata** or BDA layout approval (avoid unregularized B-Khata / revenue plots).
3. **Environmental Buffer Compliance:** Verify the site is at least **75m away from lakes** and **50m away from primary Rajakaluves** (Supreme Court / NGT norms).
4. **Road Width vs FAR:** Verify physical road width (roads ≥ 12m unlock higher FAR of 2.25+).

*Click any of the map action buttons below to fly directly and explore each area in 3D!*`;
  }

  if (intent === "general_chat") {
    if (/^(hi|hello|hey|sup|namaste|vanakkam|namaskara)/i.test(q)) {
      return `Hello! 👋 I am the **Naksha AI Copilot**. How can I help you today?

Feel free to ask me general questions, explore urban planning concepts, or tell me where you'd like to navigate on the 3D map (e.g., *"Go to Whitefield"*, *"Where can I buy land in Bangalore?"*, or *"Check my plot"*).`;
    }
    if (q.includes("how are you")) {
      return `I'm functioning smoothly and ready to assist you! What would you like to explore or discuss today?`;
    }
    if (q.includes("who are you") || q.includes("what can you do")) {
      return `I am **Naksha AI Copilot**, a unified conversational and geospatial planning assistant. 

**What I can do for you:**
1. **Chat Naturally:** Answer general questions, programming problems, and technical topics.
2. **Urban Planning Assistant:** Explain FAR, setbacks, zoning, BDA Bye-Laws, and land titles.
3. **Intelligent Map Pilot:** Fly to any Bangalore location, switch between 2D and 3D, and simulate building massing.
4. **Site & Due Diligence:** Calculate live FAR and verify Supreme Court NGT lake/drain buffers for any marked plot.`;
    }
    return `That's an interesting question! I am ready to explore this with you. If you have any follow-up thoughts or would also like to examine spatial data or urban infrastructure on the 3D map, let me know!`;
  }

  if (intent === "map_action") {
    if (actions.length > 0) {
      const act = actions[0];
      if (act.type === "fly_to") {
        return `Navigating to **${act.label.replace("Fly to ", "")}** at coordinates ${act.lat?.toFixed(4)}°N, ${act.lon?.toFixed(4)}°E.

The 3D camera is now positioned over this precinct. You can inspect local building typologies, road networks, or ask me about zoning and transit access here.`;
      }
      if (act.type === "toggle_view_mode") {
        return `Switched the map camera to **${act.mode} mode**. You can orbit, zoom, or tilt to inspect building heights and terrain levels.`;
      }
      if (act.type === "switch_basemap") {
        return `Updated the basemap layer to **${act.basemap === "google-hybrid" ? "Satellite Hybrid Imagery" : "Vector Street Map"}**.`;
      }
    }
    return `Executing map adjustment directives for coordinates ${currentLat.toFixed(4)}°N, ${currentLon.toFixed(4)}°E.`;
  }

  if (intent === "knowledge_question" || q.includes("metro") || q.includes("station")) {
    if (q.includes("metro") || q.includes("station") || q.includes("transit")) {
      const nearbyStations = findNearestMetroStations(currentLat, currentLon, 3);
      const stationRows = nearbyStations
        .map(
          (s) =>
            `| **${s.name}** | **${s.line} Line** | ${s.distanceM < 1000 ? `${s.distanceM} m` : `${(s.distanceM / 1000).toFixed(2)} km`} | ~${s.walkingMinutes} mins | ${s.isInterchange ? "Interchange" : "Standard"} |`
        )
        .join("\n");

      return `### 🚇 Namma Metro Transit Connectivity

**Active Precinct Coordinates:** ${currentLat.toFixed(4)}°N, ${currentLon.toFixed(4)}°E

Here are the closest Namma Metro stations to your current map view:

| Metro Station | Line | Distance | Est. Walk | Station Type |
| :--- | :--- | :--- | :--- | :--- |
${stationRows}

> **Transit-Oriented Development (TOD) Benefit:** Under Karnataka Urban Development norms, properties located within **500 meters of a metro station** qualify for **Premium FAR incentives** (up to +0.50 FAR) to promote sustainable urban transit access.`;
    }

    if (q.includes("far") || q.includes("floor area ratio")) {
      return `### Floor Area Ratio (FAR) — BBMP Building Bye-Laws

**Floor Area Ratio (FAR)** is the quotient of the gross floor area of all floors of a building divided by the total area of the plot.

$$\\text{FAR} = \\frac{\\text{Total Built-Up Area Across All Floors}}{\\text{Total Plot Area}}$$

#### Bengaluru Permissible FAR Matrix (BDA RMP 2015 & BBMP Norms):

| Road Width (m) | Road Width (ft) | Base Residential FAR | Base Commercial FAR | Premium FAR Eligibility |
| :--- | :--- | :--- | :--- | :--- |
| **< 9.0 m** | < 30 ft | **1.50** | Not Permitted | No |
| **9.0 m – 12.0 m** | 30 – 40 ft | **1.75** | 1.50 | Up to +0.50 (Metro Zone) |
| **12.0 m – 18.0 m** | 40 – 60 ft | **2.25** | 2.00 | Up to +0.60 |
| **18.0 m – 24.0 m** | 60 – 80 ft | **2.75** | 2.50 | Up to +0.80 |
| **> 24.0 m** | > 80 ft | **3.25** | 3.00 | Maximum Permissible |

> **Key Rule:** Under BBMP rules, FAR is strictly governed by the narrower of either your **plot width** or the **frontage road width**. Voluntary road surrender can elevate your applicable road tier.`;
    }
    return `### Urban Planning & Bye-Law Guidance

In Bengaluru, development is governed by the **Karnataka Town and Country Planning (KTCP) Act (1961)**, **BDA Revised Master Plan (RMP)**, and the **BBMP Building Bye-Laws**.

- **Setbacks:** Front, rear, and side clearances ensure natural ventilation, daylighting, and emergency vehicle access.
- **Lake Buffer:** 75 meters non-buildable buffer from the full tank level (FTL) of all lakes (Supreme Court / NGT order).
- **Rajakaluve Buffer:** 50m for primary storm-water drains, 25m for secondary drains, and 15m for tertiary drains.`;
  }

  // site_analysis or mixed_request
  return `### Site Spatial Analysis & Bye-Law Feasibility

**Active Location:** ${currentLat.toFixed(4)}°N, ${currentLon.toFixed(4)}°E (${viewport?.elevation || 920}m MSL)

${
  parcel?.areaSqFt
    ? `#### Marked Plot Specifications:
- **Plot Area:** **${parcel.areaSqFt.toLocaleString()} sq.ft** (${parcel.areaSqM} m²)
- **Permissible FAR:** **${parcel.permissibleFar || 1.75}** (Max Built-up Area: ~${Math.round(
        (parcel.areaSqFt || 0) * (parcel.permissibleFar || 1.75)
      ).toLocaleString()} sq.ft)
- **Frontage Road Width:** ${parcel.roadWidthM || 12.0}m
- **Ownership Title:** ${parcel.ownershipTitle || "Private Freehold"}
- **Lake Buffer Clearance:** ${parcel.lakeBufferStatus === "violation" ? "⚠️ Violation (<75m)" : "✅ Clear"}
- **Drain Buffer Clearance:** ${parcel.drainBufferStatus === "violation" ? "⚠️ Violation (<50m)" : "✅ Clear"}`
    : `*No specific plot polygon marked on the map yet. You can click "Draw Plot" or select any area to run site-specific FAR calculations.*`
}

#### Geotechnical Soil Profile:
${(() => {
  const s = getGeotechnicalSoilData(currentLat, currentLon);
  return `- **Substratum:** ${s.soilType}\n- **Safe Bearing Capacity (SBC):** ${s.sbcKnM2} kN/m²\n- **Recommended Foundation:** ${s.recommendedFoundation}`;
})()}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { messages = [], parcel, viewport } = body as {
      messages: { role: "user" | "assistant"; content: string }[];
      parcel?: ParcelContext;
      viewport?: ViewportContext;
    };

    const lastMessage = messages[messages.length - 1]?.content || "";
    const currentLat = viewport?.lat ?? 12.9791;
    const currentLon = viewport?.lon ?? 77.5856;

    // 1. Classify intent
    const intent = classifyIntent(lastMessage, parcel);

    // 2. Extract map actions (incorporating current camera location and landmarks)
    const actions = extractMapActions(lastMessage, viewport);

    // 3. API Keys from environment
    const groqKey = process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY || process.env.AI_API_KEY;
    const userPreferredModel = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

    // Build tailored system prompt based on intent
    let systemPrompt = "";

    if (intent === "general_chat") {
      systemPrompt = `You are Naksha AI Copilot, a brilliant, thoughtful, and articulate AI conversational assistant.
Answer the user's questions naturally, intelligently, and conversationally.
Maintain context from earlier messages in the conversation.
Do NOT force references to Bangalore, urban planning, or map coordinates unless the user asks about them.
Be warm, professional, concise, and helpful.`;
    } else if (intent === "knowledge_question") {
      systemPrompt = `You are the Urban Planning & GIS Knowledge Assistant for Naksha 3D.
Provide clear, authoritative, and educational explanations about urban planning, Floor Area Ratio (FAR), setbacks, GIS digital twins, infrastructure, or construction.
Distinguish between general conceptual definitions and location-specific rules.
Never fabricate official regulations or legal records. Format answers with markdown headers, tables, and bullet points.`;
    } else if (intent === "map_action") {
      systemPrompt = `You are the Intelligent 3D Map Pilot for Naksha 3D (Bengaluru Digital Twin).
The user wants to navigate or control the 3D map.
Confirm the flight/action clearly and concisely.
Highlight what precinct or infrastructure the user is now viewing.
Keep your response short, lively, and focused on the spatial action.`;
    } else {
      // site_analysis or mixed_request (including "where can I go" / "where to buy in Bangalore")
      systemPrompt = `You are the Chief AI Spatial Planning & Statutory Copilot for Naksha 3D (Bengaluru Digital Twin - MoHUA / BBMP Problem CS/26-0014).
Your duties:
1. Handle both the conversational and operational aspects of the user's question seamlessly.
2. If asked about areas to visit, where to go, or where to buy property/land in Bengaluru:
   - Provide an expert breakdown across North Bengaluru (Devanahalli Airport Aerotropolis), East Bengaluru (Whitefield ITPL), South-East (Sarjapur Road / Bellandur), and Central Prime (Indiranagar / HSR Layout).
   - Detail price ranges per sq.ft, permissible FAR, metro lines, and statutory checks (A-Khata, Bhoomi RTC, Kaveri 2.0 EC, 75m lake buffer).
   - Inform the user that clickable 3D map fly-to buttons are available below your response.
3. If analyzing a marked plot, provide legally grounded bye-law guidance citing BBMP Bye-Laws (2020), BDA Revised Master Plan, and Supreme Court / NGT Buffer Orders (75m lake, 50m Rajakaluve).
4. Provide CONCRETE BOUNDARY ADJUSTMENT SUGGESTIONS (e.g. how many meters to offset to clear a buffer or gain higher FAR).

LIVE MAP CONTEXT:
- Active Camera Location: ${currentLat.toFixed(4)}° N, ${currentLon.toFixed(4)}° E (Elevation: ${viewport?.elevation || 920}m MSL)
- Marked Plot Footprint: ${parcel?.areaSqFt ? parcel.areaSqFt + " sq.ft (" + parcel.areaSqM + " m²)" : "No plot marked yet"}
- Permissible FAR: ${parcel?.permissibleFar || 1.75}
- Title / Ownership: ${parcel?.ownershipTitle || "Private Freehold"}
- Lake Buffer Status: ${parcel?.lakeBufferStatus || "Safe"}
- Drain Buffer Status: ${parcel?.drainBufferStatus || "Safe"}`;
    }

    // Call Groq API if key is present
    if (groqKey) {
      const modelsToTry = [
        userPreferredModel,
        "openai/gpt-oss-120b",
        "openai/gpt-oss-20b",
        "llama-3.3-70b-versatile",
        "llama-3.1-8b-instant"
      ].filter((v, i, a) => a.indexOf(v) === i);

      for (const model of modelsToTry) {
        try {
          const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${groqKey}`
            },
            body: JSON.stringify({
              model,
              messages: [
                { role: "system", content: systemPrompt },
                ...messages.map((m) => ({ role: m.role, content: m.content }))
              ],
              temperature: intent === "general_chat" ? 0.7 : 0.35,
              max_tokens: 1200
            })
          });

          if (groqRes.ok) {
            const json = await groqRes.json();
            const aiText = json.choices[0]?.message?.content;
            if (aiText) {
              return NextResponse.json({
                reply: aiText,
                engine: intent === "general_chat" ? "Naksha Conversational AI" : "Naksha Spatial Planning AI",
                intent,
                actions,
                suggestions:
                  intent === "site_analysis" || intent === "mixed_request"
                    ? generateSpatialOptimizationSuggestions(parcel, viewport)
                    : undefined
              });
            }
          }
        } catch {
          // Cascade to next model in list
        }
      }
    }

    // Local deterministic fallback
    const reply = synthesizeLocalAIResponse(lastMessage, intent, parcel, viewport, actions);
    return NextResponse.json({
      reply,
      engine: "Naksha Heuristics Engine (Local AI)",
      intent,
      actions,
      suggestions:
        intent === "site_analysis" || intent === "mixed_request"
          ? generateSpatialOptimizationSuggestions(parcel, viewport)
          : undefined
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Internal AI processing error: " + (err.message || String(err)) },
      { status: 500 }
    );
  }
}
