/** Overture's place categories, folded into a few groups for the exploded view. First match wins. */
export const PLACE_GROUPS = [
  { id: "education", kind: "facility", label: "Schools and colleges", color: "#257de0", re: /school|educat|learning|college|universit|library|tutor|campus/ },
  { id: "health", kind: "facility", label: "Health", color: "#ec4647", re: /hospital|clinic|health|medic|dental|pharmacy|diagnostic|surgery|care_facility|womens_care/ },
  { id: "transport", kind: "facility", label: "Bus and rail", color: "#008a17", re: /transit|train_station|airport|^bus_|^metro$/ },
  { id: "worship", kind: "facility", label: "Worship", color: "#ee7fac", re: /worship|religious/ },
  { id: "civic", kind: "facility", label: "Government and community", color: "#00b894", re: /government|police|fire_station|post_office|civic|community|public_utility|senior_living/ },
  { id: "food", kind: "business", label: "Food and drink", color: "#f2a600", re: /restaurant|eatery|cafe|coffee|^bar$|food|bakery|beverage|juice|brewery|lounge/ },
  { id: "stay", kind: "business", label: "Hotels and leisure", color: "#6a4ce2", re: /hotel|lodging|resort|bed_and|gym|fitness|sport|theat|venue|event|entertain|club|stadium|gallery|swimming/ },
  { id: "shop", kind: "business", label: "Shops", color: "#f47230", re: /shopping|store|dealer|mall|supplier|wholesale/ },
  { id: "office", kind: "business", label: "Offices and money", color: "#257de0", re: /corporate|professional|bank|financ|b2b|technical|design|real_estate|attorney|legal|media|^atm$|telecom|insurance|manufactur|research/ },
  { id: "service", kind: "business", label: "Other services", color: "#00b894", re: /service|rental|gas_station|advising|storage|laundry|parking/ },
] as const;
export const placeGroup = (c: string) => PLACE_GROUPS.find((g) => g.re.test(c));
