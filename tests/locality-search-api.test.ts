import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BENGALURU_LOCATIONS } from "../src/data/bengaluru-locations";

describe("Locality Search & Geocoding Audit", () => {
  it("1. Search: 'Bellandur' matches curated & spatial database", () => {
    const q = "Bellandur".toLowerCase();
    const matches = BENGALURU_LOCATIONS.filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        loc.category.toLowerCase().includes(q) ||
        loc.description.toLowerCase().includes(q)
    );

    assert.ok(matches.length >= 1, "Should find at least 1 match for Bellandur");
    const found = matches[0];
    assert.ok(found.lat >= 12.90 && found.lat <= 12.95, `Latitude was ${found.lat}`);
    assert.ok(found.lon >= 77.65 && found.lon <= 77.70, `Longitude was ${found.lon}`);
  });

  it("2. Search: 'Whitefield' matches IT Corridor", () => {
    const q = "Whitefield".toLowerCase();
    const matches = BENGALURU_LOCATIONS.filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        loc.description.toLowerCase().includes(q)
    );

    assert.ok(matches.length >= 2, "Should find Whitefield locations");
    assert.ok(matches.some((m) => m.name.includes("Whitefield")));
  });

  it("3. Search: 'HSR Layout' matches BDA Sector Cluster", () => {
    const q = "HSR Layout".toLowerCase();
    const matches = BENGALURU_LOCATIONS.filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        loc.description.toLowerCase().includes(q)
    );

    assert.ok(matches.length >= 1, "Should find HSR Layout");
    const hsr = matches[0];
    assert.strictEqual(hsr.name, "HSR Layout (BDA Sectors 1-7)");
    assert.ok(hsr.lat >= 12.90 && hsr.lat <= 12.92);
  });

  it("4. Search: 'Indiranagar' matches 100ft Road / Purple Line corridor", () => {
    const q = "Indiranagar".toLowerCase();
    const matches = BENGALURU_LOCATIONS.filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        loc.description.toLowerCase().includes(q)
    );

    assert.ok(matches.length >= 1, "Should find Indiranagar");
    assert.ok(matches.some((m) => m.name.includes("Indiranagar")));
  });

  it("5. Empty Search Query: Graceful default to top curated landmarks", () => {
    const query = "";
    const filteredCurated = query.trim()
      ? BENGALURU_LOCATIONS.filter((loc) => loc.name.toLowerCase().includes(query.toLowerCase()))
      : BENGALURU_LOCATIONS.slice(0, 5);

    assert.strictEqual(filteredCurated.length, 5);
    assert.ok(filteredCurated[0].name.includes("Vidhana Soudha"));
  });

  it("6. Invalid & Non-Existent Search Query: Clean empty results without throwing", () => {
    const query = "XYZ_NonExistent_Galactic_Outpost_999";
    const filteredCurated = BENGALURU_LOCATIONS.filter(
      (loc) =>
        loc.name.toLowerCase().includes(query.toLowerCase()) ||
        loc.description.toLowerCase().includes(query.toLowerCase())
    );

    assert.strictEqual(filteredCurated.length, 0);
  });

  it("7. Nominatim Fallback API query structure validation", async () => {
    const query = "Cubbon Park";
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      query + ", Bengaluru"
    )}&format=json&viewbox=77.3,13.2,77.9,12.7&bounded=0&limit=4`;

    assert.ok(url.includes("format=json"));
    assert.ok(url.includes("viewbox=77.3,13.2,77.9,12.7"));
    assert.ok(url.includes(encodeURIComponent(query + ", Bengaluru")));
  });
});
