/**
 * Gemini javobini JSON'ga parse qilish — markdown, kesilgan va trailing data uchun mustahkam.
 * Python `gemini_service._parse_json_response` va yordamchilarining aynan ko'chirmasi.
 */

export class JsonParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'JsonParseError';
  }
}

type JsonObject = Record<string, any>;

function tryParse(text: string): { ok: true; value: any } | { ok: false; error: Error } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (e) {
    return { ok: false, error: e as Error };
  }
}

/** Stack-based parser — birinchi to'liq balanced JSON object'ni topadi. */
export function extractFirstJsonObject(text: string): JsonObject | null {
  if (!text || text[0] !== '{') return null;

  let inString = false;
  let escapeNext = false;
  let depth = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (escapeNext) {
      escapeNext = false;
      continue;
    }
    if (ch === '\\' && inString) {
      escapeNext = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        const r = tryParse(text.slice(0, i + 1));
        return r.ok ? r.value : null;
      }
    }
  }
  return null;
}

function countChar(s: string, c: string): number {
  let n = 0;
  for (const ch of s) if (ch === c) n++;
  return n;
}

/**
 * Kesilgan JSON'ni tuzatishga urinish:
 *   - Yopilmagan stringlarni yopish
 *   - Yopilmagan { va [ larni yopish
 */
export function tryRepairTruncatedJson(text: string): string | null {
  // Quick check — already balanced?
  if (countChar(text, '{') === countChar(text, '}') && countChar(text, '[') === countChar(text, ']')) {
    return null;
  }

  let inString = false;
  let escapeNext = false;
  const stack: string[] = [];

  for (const ch of text) {
    if (escapeNext) {
      escapeNext = false;
      continue;
    }
    if (ch === '\\' && inString) {
      escapeNext = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === '{') stack.push('}');
    else if (ch === '[') stack.push(']');
    else if (ch === '}' || ch === ']') {
      if (stack.length && stack[stack.length - 1] === ch) {
        stack.pop();
      } else {
        return null; // malformed
      }
    }
  }

  let repaired = text;
  // Trailing comma olib tashlash
  repaired = repaired.replace(/,\s*$/, '');
  // Trailing key without value: "key":
  repaired = repaired.replace(/"\s*:\s*$/, '": null');
  // Trailing key with just key opened: "key
  if (inString) repaired = repaired.replace(/"[^"]*$/, 'null');

  // Stack'da qolgan elementlarni yopish (teskari tartibda)
  for (let i = stack.length - 1; i >= 0; i--) repaired += stack[i];

  return repaired;
}

export function parseJsonResponse(raw: string): JsonObject {
  let text = raw.trim();

  // 1. Markdown code block tozalash
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  if (fenced) text = fenced[1].trim();

  // 2. Birinchi { dan boshlanish
  const start = text.indexOf('{');
  if (start < 0) throw new JsonParseError("AI javobida JSON yo'q");
  text = text.slice(start);

  // 3. Direct parse — eng oddiy holat
  const direct = tryParse(text);
  if (direct.ok) return direct.value;
  // 3a. "Extra data" (JS: "Unexpected non-whitespace character after JSON") — birinchi obyektni ajratish
  if (/non-whitespace character after JSON/i.test(direct.error.message)) {
    const obj = extractFirstJsonObject(text);
    if (obj !== null) return obj;
  }

  // 4. Oxiri to'g'ri yopilmagan — repair urinish
  const repaired = tryRepairTruncatedJson(text);
  if (repaired !== null) {
    const r = tryParse(repaired);
    if (r.ok) return r.value;
  }

  // 5. Birinchi balanced JSON object'ni topish
  const first = extractFirstJsonObject(text);
  if (first !== null) return first;

  // 6. Trailing junk — eng oxirgi } gacha qirqish
  const end = text.lastIndexOf('}');
  if (end > 0) {
    const r = tryParse(text.slice(0, end + 1));
    if (r.ok) return r.value;
  }

  throw new JsonParseError('AI javobi JSON emas (token limit yoki format xatosi)');
}
