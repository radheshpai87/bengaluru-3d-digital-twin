export interface MetroStation3D {
  name: string;
  code: string;
  line: "Purple" | "Green" | "Yellow" | "Blue";
  lon: number;
  lat: number;
  height: number; // elevation of station deck above ground
  isInterchange?: boolean;
}

export interface MetroLine3D {
  id: string;
  name: string;
  color: string; // hex
  deckHeight: number; // meters above ground
  deckWidth: number; // meters
  stations: MetroStation3D[];
  coordinates: [number, number][]; // [lon, lat]
}

export const BENGALURU_METRO_LINES: MetroLine3D[] = [
  // 1. Purple Line (Challaghatta - Kengeri - Majestic - MG Road - Indiranagar - Whitefield)
  {
    id: "purple-line",
    name: "Namma Metro Purple Line",
    color: "#a855f7", // Vibrant purple
    deckHeight: 14,
    deckWidth: 8.5,
    coordinates: [
      [77.4720, 12.9020], // Challaghatta
      [77.4820, 12.9100], // Kengeri
      [77.5020, 12.9280], // Jnanabharathi
      [77.5140, 12.9370], // Rajarajeshwari Nagar
      [77.5250, 12.9460], // Nayandahalli
      [77.5380, 12.9550], // Deepanjali Nagar
      [77.5450, 12.9640], // Attiguppe
      [77.5550, 12.9730], // Magadi Road
      [77.5726, 12.9773], // Majestic (KSR) Interchange
      [77.5840, 12.9755], // Central College
      [77.5925, 12.9790], // Vidhana Soudha
      [77.5980, 12.9780], // Cubbon Park
      [77.6078, 12.9753], // MG Road
      [77.6170, 12.9730], // Trinity
      [77.6260, 12.9750], // Halasuru
      [77.6385, 12.9780], // Indiranagar
      [77.6460, 12.9810], // SV Road
      [77.6530, 12.9910], // Baiyappanahalli
      [77.6650, 12.9960], // Benniganahalli
      [77.6780, 13.0010], // KR Puram Interchange
      [77.6920, 12.9970], // Saraswati Nagar
      [77.7020, 12.9920], // Garudacharpalya
      [77.7150, 12.9910], // Hoodi
      [77.7280, 12.9790], // Kundalahalli
      [77.7380, 12.9750], // Nallurhalli
      [77.7450, 12.9720], // Pattandur Agrahara
      [77.7510, 12.9690]  // Kadugodi / Whitefield
    ],
    stations: [
      { name: "Kengeri", code: "KGRI", line: "Purple", lon: 77.4820, lat: 12.9100, height: 14 },
      { name: "Nayandahalli", code: "NYDH", line: "Purple", lon: 77.5250, lat: 12.9460, height: 14 },
      { name: "Magadi Road", code: "MGRD", line: "Purple", lon: 77.5550, lat: 12.9730, height: 14 },
      { name: "Majestic Interchange", code: "MJST", line: "Purple", lon: 77.5726, lat: 12.9773, height: 16, isInterchange: true },
      { name: "Vidhana Soudha", code: "VDSN", line: "Purple", lon: 77.5925, lat: 12.9790, height: 14 },
      { name: "Cubbon Park", code: "CBPK", line: "Purple", lon: 77.5980, lat: 12.9780, height: 14 },
      { name: "MG Road Interchange", code: "MGRD", line: "Purple", lon: 77.6078, lat: 12.9753, height: 15, isInterchange: true },
      { name: "Trinity", code: "TRNT", line: "Purple", lon: 77.6170, lat: 12.9730, height: 14 },
      { name: "Halasuru", code: "HLSR", line: "Purple", lon: 77.6260, lat: 12.9750, height: 14 },
      { name: "Indiranagar", code: "INDR", line: "Purple", lon: 77.6385, lat: 12.9780, height: 15 },
      { name: "Baiyappanahalli", code: "BYPL", line: "Purple", lon: 77.6530, lat: 12.9910, height: 14 },
      { name: "KR Puram Interchange", code: "KRPM", line: "Purple", lon: 77.6780, lat: 13.0010, height: 16, isInterchange: true },
      { name: "Hoodi", code: "HODI", line: "Purple", lon: 77.7150, lat: 12.9910, height: 14 },
      { name: "Kundalahalli", code: "KNDH", line: "Purple", lon: 77.7280, lat: 12.9790, height: 14 },
      { name: "Whitefield (Kadugodi)", code: "WTFD", line: "Purple", lon: 77.7510, lat: 12.9690, height: 15 }
    ]
  },

  // 2. Green Line (Nagasandra - Yeshwantpur - Majestic - National College - Silk Institute)
  {
    id: "green-line",
    name: "Namma Metro Green Line",
    color: "#22c55e", // Clean emerald green
    deckHeight: 14,
    deckWidth: 8.5,
    coordinates: [
      [77.5020, 13.0480], // Nagasandra
      [77.5100, 13.0410], // Dasarahalli
      [77.5180, 13.0330], // Jalahalli
      [77.5250, 13.0290], // Peenya
      [77.5500, 13.0230], // Yeshwantpur
      [77.5550, 13.0130], // Sandal Soap Factory
      [77.5560, 12.9980], // Rajajinagar
      [77.5600, 12.9880], // Kuvempu Road
      [77.5670, 12.9830], // Srirampura
      [77.5726, 12.9773], // Majestic (Interchange)
      [77.5750, 12.9610], // KR Market
      [77.5740, 12.9510], // National College
      [77.5800, 12.9460], // Lalbagh
      [77.5810, 12.9370], // South End Circle
      [77.5800, 12.9300], // Jayanagar
      [77.5800, 12.9210], // RV Road (Interchange)
      [77.5730, 12.9150], // Banashankari
      [77.5740, 12.9070], // Jaya Prakash Nagar
      [77.5710, 12.8950], // Yelachenahalli
      [77.5600, 12.8830], // Konanakunte Cross
      [77.5480, 12.8730], // Doddakallasandra
      [77.5380, 12.8620]  // Silk Institute
    ],
    stations: [
      { name: "Nagasandra", code: "NGSD", line: "Green", lon: 77.5020, lat: 13.0480, height: 14 },
      { name: "Yeshwantpur", code: "YSHP", line: "Green", lon: 77.5500, lat: 13.0230, height: 15, isInterchange: true },
      { name: "Rajajinagar", code: "RJNR", line: "Green", lon: 77.5560, lat: 12.9980, height: 14 },
      { name: "KR Market", code: "KRMT", line: "Green", lon: 77.5750, lat: 12.9610, height: 14 },
      { name: "National College", code: "NTCL", line: "Green", lon: 77.5740, lat: 12.9510, height: 14 },
      { name: "Lalbagh", code: "LBNG", line: "Green", lon: 77.5800, lat: 12.9460, height: 14 },
      { name: "South End Circle", code: "SEC", line: "Green", lon: 77.5810, lat: 12.9370, height: 14 },
      { name: "Jayanagar", code: "JYNR", line: "Green", lon: 77.5800, lat: 12.9300, height: 14 },
      { name: "RV Road Interchange", code: "RVRD", line: "Green", lon: 77.5800, lat: 12.9210, height: 16, isInterchange: true },
      { name: "Banashankari", code: "BSNK", line: "Green", lon: 77.5730, lat: 12.9150, height: 14 },
      { name: "Silk Institute", code: "SKIT", line: "Green", lon: 77.5380, lat: 12.8620, height: 14 }
    ]
  },

  // 3. Yellow Line (RV Road to Bommasandra via Silk Board & Electronic City)
  {
    id: "yellow-line",
    name: "Namma Metro Yellow Line",
    color: "#eab308", // Vivid gold/yellow
    deckHeight: 16,
    deckWidth: 8.5,
    coordinates: [
      [77.5800, 12.9210], // RV Road
      [77.5910, 12.9190], // Ragigudda
      [77.5990, 12.9170], // Jayadeva Hospital (Double Interchange)
      [77.6110, 12.9160], // BTM Layout
      [77.6230, 12.9170], // Central Silk Board (Double-Decker Flyover)
      [77.6250, 12.9080], // Bommanahalli
      [77.6320, 12.8980], // Hongasandra
      [77.6410, 12.8900], // Kudlu Gate
      [77.6520, 12.8800], // Singasandra
      [77.6610, 12.8680], // Hosa Road
      [77.6630, 12.8540], // Beratena Agrahara
      [77.6635, 12.8450], // Electronic City 1
      [77.6770, 12.8390], // Electronic City 2
      [77.6810, 12.8290], // Huskur Road
      [77.6830, 12.8210], // Hebbagodi
      [77.6910, 12.8120]  // Bommasandra
    ],
    stations: [
      { name: "Jayadeva Interchange", code: "JYDV", line: "Yellow", lon: 77.5990, lat: 12.9170, height: 18, isInterchange: true },
      { name: "Central Silk Board", code: "CSB", line: "Yellow", lon: 77.6230, lat: 12.9170, height: 18, isInterchange: true },
      { name: "Kudlu Gate", code: "KDLG", line: "Yellow", lon: 77.6410, lat: 12.8900, height: 16 },
      { name: "Electronic City 1", code: "ELC1", line: "Yellow", lon: 77.6635, lat: 12.8450, height: 16 },
      { name: "Electronic City 2", code: "ELC2", line: "Yellow", lon: 77.6770, lat: 12.8390, height: 16 },
      { name: "Bommasandra", code: "BMSD", line: "Yellow", lon: 77.6910, lat: 12.8120, height: 16 }
    ]
  },

  // 4. Blue Line (ORR Airport Metro Corridor - Silk Board to Hebbal to Airport)
  {
    id: "blue-line",
    name: "Namma Metro Blue Line (ORR Corridor)",
    color: "#3b82f6", // Vibrant royal blue
    deckHeight: 14,
    deckWidth: 8.5,
    coordinates: [
      [77.6230, 12.9170], // Central Silk Board
      [77.6380, 12.9120], // HSR Layout
      [77.6410, 12.9240], // Agara
      [77.6630, 12.9260], // Ibbalur
      [77.6740, 12.9320], // Bellandur
      [77.6890, 12.9410], // Kadubeesanahalli
      [77.6970, 12.9560], // Marathahalli
      [77.6980, 12.9680], // ISRO / Kartarpalya
      [77.6990, 12.9790], // Doddanekundi
      [77.6950, 12.9910], // Mahadevapura
      [77.6780, 13.0010], // KR Puram Interchange
      [77.6580, 13.0120], // Kasturi Nagar
      [77.6480, 13.0240], // Kalyan Nagar
      [77.6180, 13.0410], // Nagavara Interchange
      [77.5920, 13.0350]  // Hebbal Interchange
    ],
    stations: [
      { name: "Agara Lake", code: "AGRA", line: "Blue", lon: 77.6410, lat: 12.9240, height: 14 },
      { name: "Bellandur Tech Zone", code: "BLND", line: "Blue", lon: 77.6740, lat: 12.9320, height: 14 },
      { name: "Marathahalli Bridge", code: "MRTH", line: "Blue", lon: 77.6970, lat: 12.9560, height: 15 },
      { name: "Kalyan Nagar", code: "KLNR", line: "Blue", lon: 77.6480, lat: 13.0240, height: 14 },
      { name: "Hebbal Junction", code: "HBBL", line: "Blue", lon: 77.5920, lat: 13.0350, height: 16, isInterchange: true }
    ]
  }
];
