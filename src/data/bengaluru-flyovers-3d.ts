export interface FlyoverPillar3D {
  lon: number;
  lat: number;
  height: number;
}

export interface Flyover3D {
  id: string;
  name: string;
  type: "Elevated Expressway" | "Urban Flyover" | "Grade Separator" | "Interchange";
  deckHeight: number; // meters above ground
  deckWidth: number;  // meters
  color: string;
  coordinates: [number, number][]; // [lon, lat]
  description: string;
}

export const BENGALURU_FLYOVERS_3D: Flyover3D[] = [
  // 1. Electronic City Elevated Expressway (BETL) - 10 km 4-lane elevated tollway
  {
    id: "electronic-city-expressway",
    name: "Electronic City Elevated Expressway (BETL)",
    type: "Elevated Expressway",
    deckHeight: 12,
    deckWidth: 18.0,
    color: "#f97316", // Bright orange infrastructure
    description: "9.98 km elevated expressway running down Hosur Road connecting Central Silk Board to Electronic City.",
    coordinates: [
      [77.6228, 12.9175], // Silk Board Start Ramp
      [77.6248, 12.9100], // Bommanahalli elevated
      [77.6290, 12.9020], // Garvebhavipalya
      [77.6350, 12.8940], // Kudlu Gate elevated
      [77.6440, 12.8850], // Singasandra elevated
      [77.6530, 12.8750], // Hosa Road elevated
      [77.6600, 12.8620], // Beratena Agrahara
      [77.6635, 12.8450], // Electronic City Phase 1 Toll Plaza
      [77.6650, 12.8350]  // Electronic City Phase 2 descent
    ]
  },

  // 2. Hebbal Flyover System - Multi-directional northern gateway
  {
    id: "hebbal-flyover-interchange",
    name: "Hebbal Flyover Interchange",
    type: "Interchange",
    deckHeight: 14,
    deckWidth: 16.0,
    color: "#fb923c",
    description: "Iconic multi-tier trumpet flyover system bridging Bellary Road, Outer Ring Road, and Airport Expressway.",
    coordinates: [
      [77.5870, 13.0280], // Bellary Road south approach
      [77.5900, 13.0330], // Central loop
      [77.5920, 13.0350], // Elevated crest
      [77.5940, 13.0390], // North towards Yelahanka
      [77.5960, 13.0450]  // Airport Expressway elevated start
    ]
  },

  // 3. Hebbal East-West ORR Viaduct Ramp
  {
    id: "hebbal-orr-cross-ramp",
    name: "Hebbal ORR Elevated Loop",
    type: "Urban Flyover",
    deckHeight: 11,
    deckWidth: 12.0,
    color: "#fb923c",
    description: "Cross-corridor flyover linking Nagavara ORR to Yeshwantpur ORR.",
    coordinates: [
      [77.6040, 13.0360], // Nagavara side
      [77.5950, 13.0360], // Overpass central
      [77.5880, 13.0350], // Overpass crest
      [77.5800, 13.0320]  // Towards BEL & Yeshwantpur
    ]
  },

  // 4. Sirsi Circle (Mysore Road) Flyover - 2.6 km elevated deck
  {
    id: "sirsi-circle-flyover",
    name: "Sirsi Circle (Mysore Road) Elevated Flyover",
    type: "Elevated Expressway",
    deckHeight: 10,
    deckWidth: 14.0,
    color: "#f97316",
    description: "2.65 km elevated flyover connecting Victoria Hospital (City Market) to Sirsi Circle along Mysore Road.",
    coordinates: [
      [77.5750, 12.9640], // City Market Ramp
      [77.5680, 12.9620], // KR Market elevated
      [77.5600, 12.9590], // Chamarajpet overpass
      [77.5520, 12.9560], // Sirsi Circle Junction
      [77.5450, 12.9530]  // Mysore Road descent
    ]
  },

  // 5. Richmond Circle Flyover - 2-tier elevated CBD junction
  {
    id: "richmond-circle-flyover",
    name: "Richmond Circle Multi-level Flyover",
    type: "Urban Flyover",
    deckHeight: 9,
    deckWidth: 11.0,
    color: "#fb923c",
    description: "Grade-separated flyover connecting Residency Road, Double Road, and Richmond Town.",
    coordinates: [
      [77.5960, 12.9630], // Shanthi Nagar approach
      [77.5990, 12.9660], // Richmond Circle crest
      [77.6020, 12.9680]  // Residency Road ramp
    ]
  },

  // 6. Domlur Flyover (Old Airport Road / IRR Junction)
  {
    id: "domlur-flyover",
    name: "Domlur Grade Separator Flyover",
    type: "Grade Separator",
    deckHeight: 9,
    deckWidth: 13.0,
    color: "#fb923c",
    description: "Key flyover crossing the Inner Ring Road (Embassy GolfLinks) and Old Airport Road corridor.",
    coordinates: [
      [77.6320, 12.9605], // Command Hospital approach
      [77.6380, 12.9600], // Domlur Junction crest
      [77.6440, 12.9595]  // Old Airport Road descent
    ]
  },

  // 7. Dairy Circle Flyover
  {
    id: "dairy-circle-flyover",
    name: "Dairy Circle Elevated Flyover",
    type: "Urban Flyover",
    deckHeight: 8,
    deckWidth: 12.0,
    color: "#fb923c",
    description: "Elevated connector facilitating uninterrupted movement between Bannerghatta Road and Hosur Road.",
    coordinates: [
      [77.5980, 12.9420], // Nimhans side
      [77.5995, 12.9380], // Dairy Circle central
      [77.6010, 12.9340]  // St. John's side
    ]
  },

  // 8. Anand Rao Circle Flyover
  {
    id: "anand-rao-circle-flyover",
    name: "Anand Rao Circle Flyover",
    type: "Urban Flyover",
    deckHeight: 9,
    deckWidth: 13.0,
    color: "#fb923c",
    description: "Elevated arterial viaduct connecting Seshadri Road, Race Course Road, and Majestic.",
    coordinates: [
      [77.5730, 12.9780], // Majestic approach
      [77.5750, 12.9810], // Anand Rao Circle crest
      [77.5780, 12.9850]  // Race Course Road
    ]
  },

  // 9. Central Silk Board Double-Decker Interchange
  {
    id: "silk-board-interchange",
    name: "Central Silk Board Multi-Level Flyover",
    type: "Interchange",
    deckHeight: 12,
    deckWidth: 16.0,
    color: "#ea580c",
    description: "Multi-level elevated road and metro interchange connecting BTM Layout, HSR Layout, and Hosur Road.",
    coordinates: [
      [77.6160, 12.9165], // BTM approach
      [77.6228, 12.9175], // Silk Board Hub
      [77.6320, 12.9160]  // HSR Layout ramp
    ]
  }
];
