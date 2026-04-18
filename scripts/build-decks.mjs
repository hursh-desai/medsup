/**
 * Reads Meds_Up_Filled.xlsx from repo root and writes decks.json.
 * Each sheet = one deck; row 1 = headers, data rows = cards.
 */
import * as XLSX from "xlsx";
import { readFileSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const xlsxPath = join(root, "Meds_Up_Filled.xlsx");
const outPath = join(root, "decks.json");

const SHEET_ORDER = [
  "Renal",
  "Cardio",
  "Respiratory",
  "Neuro",
  "Reproductive",
  "Skin",
  "GI",
  "Endocrine",
  "Musculoskeletal",
  "Heme Onc",
];

function cellStr(v) {
  if (v == null || v === "") return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  return String(v).trim();
}

const wb = XLSX.read(readFileSync(xlsxPath), { type: "buffer" });

const decks = [];

for (const deckName of SHEET_ORDER) {
  const sheet = wb.Sheets[deckName];
  if (!sheet) {
    console.error(`Missing sheet: ${deckName}`);
    process.exit(1);
  }
  const rows = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });
  if (rows.length < 2) {
    console.error(`Sheet ${deckName} has no data rows`);
    process.exit(1);
  }

  const cards = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const text = cellStr(row[0]);
    if (!text) continue;
    cards.push({
      text,
      symptoms: cellStr(row[1]),
      etiology: cellStr(row[2]),
      diagnostics: cellStr(row[3]),
      treatment: cellStr(row[4]),
    });
  }

  decks.push({
    deck_name: deckName,
    num_cards: cards.length,
    cards,
  });
}

const payload = { decks };
writeFileSync(outPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
console.log(`Wrote ${outPath} (${decks.length} decks, ${decks.reduce((n, d) => n + d.cards.length, 0)} cards)`);
