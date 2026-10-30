import { NextRequest, NextResponse } from "next/server";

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

// Comprehensive Bengaluru Landmarks & Coordinates
const BANGALORE_LANDMARKS: Record<
  string,
  { lat: number; lon: number; height: number; pitch: number; heading: number; label: string }
> = {
  whitefield: { lat: 12.9854, lon: 77.7289, height: 1100, pitch: 55, heading: 45, label: "Whitefield IT Corridor & ITPL" },
  itpl: { lat: 12.9854, lon: 77.7289, height: 900, pitch: 55, heading: 45, label: "International Tech Park Bangalore (ITPL)" },
  indiranagar: { lat: 12.9719, lon: 77.6412, height: 1000, pitch: 50, heading: 0, label: "Indiranagar 100ft Road" },
  koramangala: { lat: 12.9352, lon: 77.6245, height: 1100, pitch: 55, heading: 30, label: "Koramangala Sony World Junction" },
  hebbal: { lat: 13.0350, lon: 77.5920, height: 1300, pitch: 60, heading: 0, label: "Hebbal Flyover & ORR Junction" },
  "vidhana soudha": { lat: 12.9791, lon: 77.5856, height: 800, pitch: 50, heading: 45, label: "Vidhana Soudha & High Court Precinct" },
  "central college": { lat: 12.9791, lon: 77.5856, height: 750, pitch: 50, heading: 45, label: "Central College & Palace Road" },
  "mg road": { lat: 12.9754, lon: 77.6066, height: 900, pitch: 50, heading: 90, label: "MG Road Metro Interchange" },
  "brigade road": { lat: 12.9738, lon: 77.6074, height: 850, pitch: 50, heading: 0, label: "Brigade Road Commercial Promenade" },
  bellandur: { lat: 12.9360, lon: 77.6680, height: 1200, pitch: 55, heading: 40, label: "Bellandur Lake Catchment & ORR" },
  "electronic city": { lat: 12.8452, lon: 77.6602, height: 1400, pitch: 55, heading: 15, label: "Electronic City Phase 1" },
  majestic: { lat: 12.9784, lon: 77.5726, height: 1100, pitch: 50, heading: 0, label: "Majestic KSR City Railway & Metro" },
  jayanagar: { lat: 12.9299, lon: 77.5824, height: 1100, pitch: 50, heading: 0, label: "Jayanagar 4th Block" },
  "hsr layout": { lat: 12.9121, lon: 77.6446, height: 1200, pitch: 50, heading: 0, label: "HSR Layout Sectors 1-7" },
  yelahanka: { lat: 13.1007, lon: 77.5963, height: 1500, pitch: 50, heading: 0, label: "Yelahanka Old & New Town" },
  malleshwaram: { lat: 13.0031, lon: 77.5643, height: 1000, pitch: 50, heading: 0, label: "Malleshwaram 8th Cross" },
  rajajinagar: { lat: 12.9982, lon: 77.5530, height: 1100, pitch: 50, heading: 0, label: "Rajajinagar Industrial Area" },
  "kr puram": { lat: 13.0075, lon: 77.6959, height: 1200, pitch: 55, heading: 45, label: "KR Puram Hanging Bridge" },
  marathahalli: { lat: 12.9591, lon: 77.6974, height: 1100, pitch: 50, heading: 0, label: "Marathahalli Multiplex Junction" },
  "btm layout": { lat: 12.9166, lon: 77.6101, height: 1100, pitch: 50, heading: 0, label: "BTM Layout" },
  sarjapur: { lat: 12.9105, lon: 77.6766, height: 1300, pitch: 50, heading: 45, label: "Sarjapur Road Corridor" },
  lalbagh: { lat: 12.9507, lon: 77.5848, height: 1000, pitch: 50, heading: 0, label: "Lalbagh Botanical Gardens" },
  "cubbon park": { lat: 12.9763, lon: 77.5929, height: 950, pitch: 50, heading: 45, label: "Cubbon Park Green Reserve" },
  ulsoor: { lat: 12.9825, lon: 77.6200, height: 1000, pitch: 50, heading: 0, label: "Ulsoor Lake Precinct" },
  devanahalli: { lat: 13.1986, lon: 77.7066, height: 1800, pitch: 55, heading: 0, label: "Devanahalli Kempegowda Airport Area" },
  "sankey tank": { lat: 13.0105, lon: 77.5736, height: 900, pitch: 50, heading: 0, label: "Sankey Tank Catchment" },
  "agara lake": { lat: 12.9220, lon: 77.6450, height: 1000, pitch: 50, heading: 0, label: "Agara Lake Catchment" }
};

// Intent Classification Engine
function classifyIntent(query: string, parcel?: ParcelContext): IntentType {
  const q = query.trim().toLowerCase();

  // Pure Greetings & Casual Talk
  const isGreeting = /^(hi|hello|hey|good morning|good afternoon|good evening|sup|howdy|yo|namaste|vanakkam|namaskara)[!.,? ]*$/i.test(q);
  const isCasual = /^(how are you|who are you|what can you do|what is your name|tell me a joke|thank you|thanks|great|cool|awesome|bye|goodbye)[!.,? ]*$/i.test(q);
  const isGeneralTech = /\b(python|javascript|typescript|react|next\.js|c\+\+|algorithm|sorting|fibonacci|css|html|sql|physics|quantum|biology|astronomy|movie|song|poem|recipe|translate)\b/i.test(q) &&
    !q.includes("bangalore") && !q.includes("bengaluru") && !q.includes("plot") && !q.includes("far");

  if (isGreeting || isCasual || isGeneralTech) {
    return "general_chat";
  }

  // Map Navigation & Action Signals
  const hasMapNav = /\b(go to|fly to|take me to|navigate to|look at|zoom in|zoom out|switch to 3d|switch to 2d|switch to satellite|show satellite|show street|recenter|head north|show metro|show lake|show lakes)\b/i.test(q);
  
  // Specific Marked Plot Signals
  const hasPlotAnalysis = /\b(this plot|my plot|marked plot|selected plot|marked parcel|my site|this land|this site|calculate far for this|check my buffer|can i build here|adjust boundary|my setback)\b/i.test(q) ||
    (Boolean(parcel?.areaSqFt) && /\b(far|setback|buffer|lake|drain|khata|floors)\b/i.test(q));

  // Knowledge & Regulatory Concepts
  const hasKnowledge = /\b(what is far|explain far|what is setback|setbacks|what is a-khata|what is b-khata|bhoomi rtc|kaveri 2\.0|ngt rule|bye-law|bye laws|zoning code|master plan|digital twin|gis|floor area ratio|safe bearing capacity)\b/i.test(q);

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

  // Check if query is just a landmark name (e.g. "Whitefield", "Lalbagh")
  for (const place of Object.keys(BANGALORE_LANDMARKS)) {
    if (q.includes(place)) {
      if (q.includes("tell me about") || q.includes("history") || q.includes("explain")) {
        return "mixed_request";
      }
      return "map_action";
    }
  }

  return "general_chat";
}

// Extract Deterministic Map Actions from Query
function extractMapActions(query: string): MapAction[] {
  const q = query.toLowerCase();
  const actions: MapAction[] = [];

  // 1. Navigation / Fly-To
  for (const [key, landmark] of Object.entries(BANGALORE_LANDMARKS)) {
    if (q.includes(key)) {
      actions.push({
        type: "fly_to",
        label: `Fly to ${landmark.label}`,
        lat: landmark.lat,
        lon: landmark.lon,
        height: landmark.height,
        pitch: landmark.pitch,
        heading: landmark.heading
      });
      break;
    }
  }

  // 2. View Mode (2D / 3D)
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

  // 3. Basemap style (Satellite vs Street)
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

  // 4. Floor Massing Comparison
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

  // 5. Plot analysis trigger
  if (q.includes("analyze this plot") || q.includes("evaluate plot") || q.includes("check my plot")) {
    actions.push({
      type: "analyze_plot",
      label: "Run Full Site Due Diligence"
    });
  }

  // 6. Layer highlights
  if (q.includes("metro")) {
    actions.push({
      type: "toggle_layer",
      label: "Highlight Namma Metro Corridors",
      layer: "metro"
    });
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
        `🌊 **Lake Buffer Offset Required:** Your boundary is within the 75m Supreme Court buffer. Shift the buildable envelope back by **${Math.max(1, 75 - (parcel.lakeDistanceM || 0))}m** away from ${parcel.nearestLakeName || "the lake"} to achieve statutory approval.`
      );
    }
    if (parcel.drainBufferStatus === "violation") {
      suggestions.push(
        `💧 **Rajakaluve Setback Adjustment:** Shift the rear boundary by **${Math.max(1, 50 - (parcel.drainDistanceM || 0))}m** away from ${parcel.nearestDrainName || "the drain"} to comply with the 50m secondary drain buffer.`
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

// Fallback Autonomous Rule Synthesizer when no API key is available
function synthesizeLocalAIResponse(
  query: string,
  intent: IntentType,
  parcel?: ParcelContext,
  viewport?: ViewportContext,
  actions: MapAction[] = []
): string {
  const q = query.toLowerCase();

  if (intent === "general_chat") {
    if (/^(hi|hello|hey|sup|namaste|vanakkam|namaskara)/i.test(q)) {
      return `Hello! 👋 I am the **Naksha AI Copilot**. How can I help you today?

Feel free to ask me general questions, explore urban planning concepts, or tell me where you'd like to navigate on the 3D map (e.g., *"Go to Whitefield"*, *"What is FAR?"*, or *"Check my plot"*).`;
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
        return `Switching the digital twin camera view to **${act.mode} mode**.`;
      }
      if (act.type === "switch_basemap") {
        return `Switching the basemap style to **${act.basemap === "google-hybrid" ? "Satellite Imagery" : "OpenFreeMap Street Vector"}**.`;
      }
    }
    return `Map operation acknowledged. Positioning camera and updating visualization layers.`;
  }

  if (intent === "knowledge_question") {
    if (q.includes("far") || q.includes("floor area ratio")) {
      return `### 📐 Understanding Floor Area Ratio (FAR)
**Floor Area Ratio (FAR)** is the ratio of a building's total gross floor area to the total area of the plot on which it is built:

$$\\text{FAR} = \\frac{\\text{Total Gross Built-up Area}}{\\text{Total Plot Area}}$$

**Under BBMP Building Bye-Laws & BDA Master Plan 2031:**
- **Road Width < 9.0m:** Base FAR is typically **1.50** (Ground + 2 Floors).
- **Road Width 9.0m – 12.0m:** Base FAR is **1.75 to 2.00** (Stilt + 3/4 Floors).
- **Road Width > 12.0m:** Base FAR increases to **2.25 to 2.50**.
- **Metro TOD Zone (within 500m of station):** Eligible for premium bonus FAR up to **4.0** with payment of betterment levy.

*Would you like me to calculate the exact permissible FAR for your marked plot or fly to a specific corridor?*`;
    }
    if (q.includes("setback")) {
      return `### 📏 BBMP Building Setbacks (Table 5 Guidelines)
Setbacks are the mandatory open spaces left around a building boundary:
- **Front Setback:** Dictated by road width (minimum 2.0m on 9m roads; 3.0m on 12m roads).
- **Rear Setback:** Minimum 1.0m to 1.5m for light and ventilation.
- **Side Setbacks:** Minimum 1.0m on each flank for maintenance access and fire safety.

*Setbacks cannot be enclosed or converted into permanent habitable rooms.*`;
    }
  }

  // Mixed or Site Analysis
  let out = `### 📌 Spatial & Planning Assessment\n\n`;
  if (parcel?.areaSqFt) {
    out += `- **Plot Footprint:** ${parcel.areaSqFt.toLocaleString()} sq.ft (${parcel.areaSqM} m²)\n`;
    out += `- **Permissible FAR:** ${parcel.permissibleFar || 1.75} (${parcel.maxFloorsAllowed || "G+3 Floors"})\n`;
    out += `- **Title Clearance:** ${parcel.ownershipTitle || "Private Freehold"}\n`;
    out += `- **NGT Buffer Status:** ${parcel.lakeBufferStatus === "violation" ? "🚨 Violates 75m Lake Buffer" : "✅ Clear of Protected Buffers"}\n\n`;
  } else {
    out += `No plot is currently marked on the map. You can click **"Mark 4 Corners"** to outline any site for real-time due diligence.\n\n`;
  }
  const suggestions = generateSpatialOptimizationSuggestions(parcel, viewport);
  out += `#### 💡 Recommendations:\n`;
  suggestions.slice(0, 2).forEach((s) => {
    out += `- ${s}\n`;
  });
  return out;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { messages, parcel, viewport } = body as {
      messages: { role: string; content: string }[];
      parcel?: ParcelContext;
      viewport?: ViewportContext;
    };

    const lastMessage = messages[messages.length - 1]?.content || "";
    const currentLat = viewport?.lat ?? 12.9791;
    const currentLon = viewport?.lon ?? 77.5856;

    // 1. Classify intent
    const intent = classifyIntent(lastMessage, parcel);

    // 2. Extract map actions
    const actions = extractMapActions(lastMessage);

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
Never fabricate official regulations or legal records. Be structured with markdown headers and bullet points.`;
    } else if (intent === "map_action") {
      systemPrompt = `You are the Intelligent 3D Map Pilot for Naksha 3D (Bengaluru Digital Twin).
The user wants to navigate or control the 3D map.
Confirm the flight/action clearly and concisely.
Highlight what precinct or infrastructure the user is now viewing.
Keep your response short and focused on the spatial action.`;
    } else {
      // site_analysis or mixed_request
      systemPrompt = `You are the Chief AI Spatial Planning & Statutory Copilot for Naksha 3D (Bengaluru Digital Twin - MoHUA / BBMP Problem CS/26-0014).
Your duties:
1. Handle both the conversational and operational aspects of the user's question seamlessly.
2. Provide legally grounded bye-law guidance citing BBMP Bye-Laws (2020), BDA Revised Master Plan (RMP 2015/2031), and Supreme Court / NGT Buffer Orders (75m lake, 50m Rajakaluve).
3. If analyzing a marked plot, always provide CONCRETE BOUNDARY ADJUSTMENT SUGGESTIONS (e.g. how many meters to offset to clear a buffer or gain higher FAR).
4. If a map action is requested (e.g. fly to a location or simulate floors), confirm the action naturally.

LIVE CONTEXT:
- Active Coordinates: ${currentLat.toFixed(4)}° N, ${currentLon.toFixed(4)}° E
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
        "llama-3.3-70b-versatile"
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
              temperature: intent === "general_chat" ? 0.7 : 0.4,
              max_tokens: 1024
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
