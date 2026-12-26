// Koddagi tarjima qilinadigan o'zbekcha matnlarni yig'adi va lug'atlarda yo'qlarini ko'rsatadi.
// Ishlatish: node scripts/i18n-extract.mjs [--json]
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve("src");
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!p.includes(`${path.sep}i18n${path.sep}dictionaries`) && !p.includes(`${path.sep}ui`)) walk(p); }
    else if (/\.(tsx?|mjs)$/.test(e.name) && !p.includes("tnved-mock") && !p.includes(`${path.sep}app${path.sep}reference`)) files.push(p);
  }
})(ROOT);

const STR = String.raw`"((?:[^"\\]|\\.)*)"`;
const patterns = [
  new RegExp(String.raw`\bt\(\s*` + STR, "g"),
  new RegExp(String.raw`\b(?:label|title|subtitle|header|placeholder|question|emptyTitle|name)\s*[:=]\s*\{?\s*` + STR, "g"),
  new RegExp(String.raw`pageTitle\(\s*` + STR, "g"),
  new RegExp(String.raw`^\s*\[\s*"[\w.]+"\s*,\s*` + STR + String.raw`\s*\]`, "gm"), // SECTIONS: ["key", "Label"]
  new RegExp(String.raw`^\s*\[\s*` + STR + String.raw`\s*,`, "gm"), // KeyValueGrid: ["Label", value]
];
const found = new Map();
for (const f of files) {
  const src = fs.readFileSync(f, "utf8");
  for (const re of patterns) {
    for (const m of src.matchAll(re)) {
      const s = m[1].replace(/\\"/g, '"');
      if (!/[A-Za-z\u0400-\u04FF]/.test(s)) continue;
      if (!found.has(s)) found.set(s, path.relative(ROOT, f));
    }
  }
}
// Hafta kunlari va kategoriyalar (massiv/obyekt qiymatlari)
found.set("Bosh sahifa", "components/layout/topbar.tsx");
found.set("Broker", "components/registry/declaration-detail.tsx");
for (const w of ["Yakshanba","Dushanba","Seshanba","Chorshanba","Payshanba","Juma","Shanba"]) found.set(w, "components/layout/topbar.tsx");
const cats = fs.readFileSync(path.join(ROOT, "lib/categories.ts"), "utf8");
for (const m of cats.matchAll(/:\s*"([^"]+)"/g)) found.set(m[1], "lib/categories.ts");

// Tarjima qilinmaydiganlar: kodlar, valyutalar, brendlar, test ma'lumot, texnik qiymatlar
const SKIP = /^([a-z_]+(?:\.[a-z_]+)+|[a-z]+_[a-z_]+|carrier-type|English|Русский|O‘zbekcha|USD|EUR|UZS|CNY|RUB|kg|m|VIN|CMR|Job ID|AI model|CARGO-CUSTOMS|MAN TGX|WMA\.\.\.|AA1234567|01A123BC|TOSHKENT|\+998\.\.\.|email@example\.com|dd\/mm\/yyyy|Packing list|— |- NINGBO.*|- HUAWEI.*|\d{9} - .*|КОНДИЦИОНЕР.*|Технологик|Хавони совутиш|AT\d+|.*\(AT\d+\)|TIR Carnet ilovasi|Universal)$/;
const keys = [...found.keys()].filter((k) => !SKIP.test(k)).sort((a, b) => a.localeCompare(b));

const dictKeys = (lang) => {
  const src = fs.readFileSync(path.join(ROOT, `i18n/dictionaries/${lang}.ts`), "utf8");
  const set = new Set();
  for (const m of src.matchAll(/^\s*("(?:[^"\\]|\\.)*")\s*:/gm)) set.add(JSON.parse(m[1]));
  return set;
};
const ru = dictKeys("ru"), en = dictKeys("en");
const missing = { ru: keys.filter((k) => !ru.has(k)), en: keys.filter((k) => !en.has(k)) };
if (process.argv.includes("--json")) console.log(JSON.stringify(keys, null, 1));
else {
  console.log(`Jami matnlar: ${keys.length}`);
  console.log(`ru da yo'q: ${missing.ru.length}`);
  console.log(`en da yo'q: ${missing.en.length}`);
  for (const k of missing.ru.slice(0, 400)) console.log("  - " + JSON.stringify(k) + "   [" + found.get(k) + "]");
  process.exitCode = missing.ru.length || missing.en.length ? 1 : 0;
}
