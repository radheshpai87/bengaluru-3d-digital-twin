import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { compile, look, type Book } from "../src/lib/lingo";

const book = (l: "kn" | "ml") => compile(JSON.parse(readFileSync(`public/i18n/${l}.json`, "utf8")) as Book);
const kn = book("kn"), ml = book("ml"), rows = (f: string) => readFileSync(`i18n/${f}.tsv`, "utf8").split("\n").filter((l) => l.includes("\t") && !l.startsWith("en\t") && !l.startsWith("#")).map((l) => l.split("\t"));

describe("Kannada and Malayalam", () => {
  it("are built from the tables as they are now", () => { for (const [en, k, m] of rows("strings")) { assert.equal(look(kn, en), k.replace(/\s+/g, " ").trim(), en); assert.equal(look(ml, en), m.replace(/\s+/g, " ").trim(), en); } });
  it("translate plain text, and keep the spaces around it", () => { assert.equal(look(kn, "Open the map"), "ನಕ್ಷೆ ತೆರೆಯಿರಿ"); assert.equal(look(ml, " Open the map "), " മാപ്പ് തുറക്കുക "); });
  it("keep numbers and put them where the language wants them", () => {
    assert.equal(look(kn, "13.5 m of 12 m"), "13.5 ಮೀ, ಮಿತಿ 12 ಮೀ"); assert.equal(look(ml, "8 December 2026"), "2026 ഡിസംബർ 8"); assert.equal(look(kn, "3 of 7"), "7 ರಲ್ಲಿ 3");
    const h = look(kn, "Height is 32.0 m, above 12 m. Plots up to 250 m²: 12 m, not counting a stilt floor.")!; assert.match(h, /32\.0/); assert.match(h, /[ಀ-೿]/); assert.doesNotMatch(h, /Plots|counting/);
  });
  it("translate the parts of a pattern that are words, and leave names alone", () => { assert.equal(look(kn, "About the plate Waterlogging"), "ಪದರದ ಬಗ್ಗೆ: ನೀರು ನಿಲ್ಲುವಿಕೆ"); assert.equal(look(kn, "Attiguppe"), null); assert.equal(look(ml, "Around Attiguppe metro station"), "Attiguppe മെട്രോ സ്റ്റേഷന്റെ പരിസരം"); });
  it("do not treat any text with numbers as a date", () => { assert.equal(look(kn, "Hotels and leisure, 1"), "ಹೋಟೆಲ್ ಮತ್ತು ವಿರಾಮ, 1"); assert.equal(look(kn, "Plan of Bangalore, 1791") ?? "Plan of Bangalore, 1791", "Plan of Bangalore, 1791"); /* a name with a year stays as it is */ });
  it("leave text with no letters as it is", () => { assert.equal(look(kn, "42"), null); assert.equal(look(kn, "· "), null); });
  it("are read by the server from a file that is not browser-only", () => { assert.doesNotMatch(readFileSync("src/lib/langs.ts", "utf8"), /use client/); assert.match(readFileSync("src/app/layout.tsx", "utf8"), /from "@\/lib\/langs"/); });
});
