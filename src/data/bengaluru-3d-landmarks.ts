export interface Building3DFeature {
  name: string;
  type: string;
  height: number;
  extrudedHeight: number;
  color: [number, number, number, number]; // RGBA 0-1
  coordinates: [number, number][]; // [lon, lat]
  description?: string;
}

export const BENGALURU_3D_LANDMARKS: Building3DFeature[] = [
  // 1. Vidhana Soudha (Neo-Dravidian masterpiece)
  {
    name: "Vidhana Soudha",
    type: "Legislative Capitol",
    height: 0,
    extrudedHeight: 46,
    color: [0.85, 0.82, 0.78, 0.95],
    coordinates: [
      [77.5900, 12.9790],
      [77.5922, 12.9790],
      [77.5922, 12.9804],
      [77.5900, 12.9804],
      [77.5900, 12.9790]
    ],
    description: "Seat of Karnataka State Legislature, built in granite in 1956."
  },
  // 2. High Court of Karnataka (Attara Kacheri - Red brick heritage)
  {
    name: "Karnataka High Court (Attara Kacheri)",
    type: "Judiciary",
    height: 0,
    extrudedHeight: 28,
    color: [0.72, 0.28, 0.25, 0.95],
    coordinates: [
      [77.5902, 12.9778],
      [77.5920, 12.9778],
      [77.5920, 12.9786],
      [77.5902, 12.9786],
      [77.5902, 12.9778]
    ],
    description: "Historic two-storey red stone building built in 1868 facing Vidhana Soudha."
  },
  // 3. Vikas Soudha
  {
    name: "Vikas Soudha",
    type: "State Secretariat",
    height: 0,
    extrudedHeight: 38,
    color: [0.82, 0.80, 0.76, 0.95],
    coordinates: [
      [77.5926, 12.9792],
      [77.5938, 12.9792],
      [77.5938, 12.9806],
      [77.5926, 12.9806],
      [77.5926, 12.9792]
    ],
    description: "Sister building annexed south of Vidhana Soudha."
  },
  // 4. UB Tower (UB City flagship skyscraper)
  {
    name: "UB Tower (UB City)",
    type: "Commercial Skyscraper",
    height: 0,
    extrudedHeight: 128,
    color: [0.35, 0.40, 0.48, 0.95],
    coordinates: [
      [77.5954, 12.9712],
      [77.5964, 12.9712],
      [77.5964, 12.9720],
      [77.5954, 12.9720],
      [77.5954, 12.9712]
    ],
    description: "Flagship commercial skyscraper rising 128m in Bengaluru CBD."
  },
  // 5. Kingfisher Towers (Luxury residential landmark)
  {
    name: "Kingfisher Towers",
    type: "Residential Skyscraper",
    height: 0,
    extrudedHeight: 122,
    color: [0.42, 0.45, 0.52, 0.95],
    coordinates: [
      [77.5966, 12.9710],
      [77.5976, 12.9710],
      [77.5976, 12.9718],
      [77.5966, 12.9718],
      [77.5966, 12.9710]
    ],
    description: "34-storey luxury residential tower adjoining UB City."
  },
  // 6. Canberra & Concorde Blocks (UB City)
  {
    name: "Canberra & Concorde Blocks (UB City)",
    type: "Office & Retail",
    height: 0,
    extrudedHeight: 85,
    color: [0.38, 0.42, 0.46, 0.95],
    coordinates: [
      [77.5950, 12.9702],
      [77.5962, 12.9702],
      [77.5962, 12.9709],
      [77.5950, 12.9709],
      [77.5950, 12.9702]
    ],
    description: "Premier retail and office towers in UB City complex."
  },
  // 7. Public Utility Building (MG Road tower)
  {
    name: "Public Utility Building (Subhash Chandra Bose Bhavan)",
    type: "High-Rise Office Tower",
    height: 0,
    extrudedHeight: 106,
    color: [0.55, 0.55, 0.58, 0.95],
    coordinates: [
      [77.6074, 12.9738],
      [77.6084, 12.9738],
      [77.6084, 12.9746],
      [77.6074, 12.9746],
      [77.6074, 12.9738]
    ],
    description: "Historic 25-floor skyscraper constructed in 1973 on MG Road."
  },
  // 8. M. Chinnaswamy Cricket Stadium
  {
    name: "M. Chinnaswamy Stadium",
    type: "Sports Arena",
    height: 0,
    extrudedHeight: 34,
    color: [0.48, 0.52, 0.56, 0.92],
    coordinates: [
      [77.5985, 12.9780],
      [77.6015, 12.9780],
      [77.6015, 12.9805],
      [77.5985, 12.9805],
      [77.5985, 12.9780]
    ],
    description: "Premier international cricket venue and home of Royal Challengers Bangalore."
  },
  // 9. World Trade Center Bangalore (Malleswaram)
  {
    name: "World Trade Center Bangalore (Brigade Gateway)",
    type: "Business Tower",
    height: 0,
    extrudedHeight: 128,
    color: [0.32, 0.38, 0.46, 0.95],
    coordinates: [
      [77.5540, 13.0118],
      [77.5552, 13.0118],
      [77.5552, 13.0128],
      [77.5540, 13.0128],
      [77.5540, 13.0118]
    ],
    description: "Major northern commercial tower in Rajajinagar/Malleswaram."
  },
  // 10. Bengaluru Palace
  {
    name: "Bengaluru Palace",
    type: "Heritage Palace",
    height: 0,
    extrudedHeight: 25,
    color: [0.65, 0.58, 0.48, 0.95],
    coordinates: [
      [77.5910, 12.9975],
      [77.5935, 12.9975],
      [77.5935, 12.9995],
      [77.5910, 12.9995],
      [77.5910, 12.9975]
    ],
    description: "19th century royal palace built in Tudor Revival architectural style."
  }
];
