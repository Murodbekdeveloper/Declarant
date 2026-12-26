/**
 * Gemini Vision uchun hujjat turi bo'yicha promptlar (Python `prompts.py`).
 *
 * PRINSIPLAR:
 *   1. Multi-language: uz/ru/en/zh/tr/de/fr/ar/fa va boshqalar
 *   2. To'liq extraction: hech narsa tashlab ketilmaydi
 *      - schema'dagi maydonlar → strukturalangan
 *      - schema'da bo'lmagan → additional_fields
 *      - muhr/imzo → stamps_and_signatures
 *      - qo'l yozuvi → handwritten_notes
 *      - hammasi → raw_text (safety net)
 *   3. Per-field confidence (high/medium/low)
 *   4. Original + normalized qiymatlar (sana ISO, valyuta number)
 *
 * Prompt matnlari `prompts.constants.ts` da (Python'dan aynan ko'chirilgan).
 */
import { DocumentType } from '@prisma/client';
import {
  CMR_PROMPT,
  DEKLARATSIYA_PROMPT,
  GENERIC_PROMPT,
  INVOICE_PROMPT,
  PACKING_LIST_PROMPT,
} from './prompts.constants';

export { DOC_TYPE_DETECTION_PROMPT, COMMON_PREAMBLE } from './prompts.constants';

export const PROMPT_MAP: Partial<Record<DocumentType, string>> = {
  [DocumentType.DEKLARATSIYA]: DEKLARATSIYA_PROMPT,
  [DocumentType.INVOICE]: INVOICE_PROMPT,
  [DocumentType.PACKING_LIST]: PACKING_LIST_PROMPT,
  [DocumentType.CMR]: CMR_PROMPT,
  [DocumentType.GENERIC]: GENERIC_PROMPT,
};

export function getExtractionPrompt(docType: DocumentType): string {
  const p = PROMPT_MAP[docType];
  if (!p) throw new Error(`Hujjat turi uchun prompt yo'q: ${docType}`);
  return p;
}

/**
 * Multi-page hujjat uchun har sahifa promptiga qo'shiladigan kontekst.
 * Tahlil aniq bo'lishi uchun AI ga aytadi:
 *   - bu nechinchi sahifa
 *   - jami nechta sahifa
 *   - header maydonlar 1-sahifada bo'lishi mumkin
 *   - items/packages — faqat shu sahifadan
 */
export function buildPageContext(
  pageIndex: number,
  totalPages: number,
  sourceFile?: string | null,
  sourcePage?: number | null,
): string {
  if (totalPages <= 1) return '';

  let srcInfo = '';
  if (sourceFile) {
    srcInfo = `\n  Source fayl: ${sourceFile}`;
    if (sourcePage && sourcePage > 1) srcInfo += ` (PDF ichida ${sourcePage}-sahifa)`;
  }

  const headerRule =
    pageIndex === 1
      ? "HEADER ma'lumotlar (raqam, sana, sender, receiver) — TO'LIQ to'ldiring."
      : "HEADER ma'lumotlar takrorlangan bo'lishi mumkin — bo'lsa qaytaring, bo'lmasa null.";

  return `

═══════════════════════════════════════════════
🔢 SEN HOZIR KO'RAYOTGAN: SAHIFA ${pageIndex}/${totalPages}
═══════════════════════════════════════════════
${srcInfo}

📋 SAHIFA TAHLIL QOIDALARI:

  1. Bu butun hujjatning faqat BIR sahifasi (jami ${totalPages} ta sahifa bor).
     Boshqa sahifalar alohida tahlil qilinadi va keyin BIRLASHTIRILADI.

  2. ${headerRule}

  3. items[] / packages[] / goods[] — faqat SHU sahifada KO'RINAYOTGAN qatorlarni yozing.
     Boshqa sahifalardagi narsalarni TAXMIN QILMANG.

  4. Total / jami summalar — faqat shu sahifada yozilgan bo'lsa qaytaring.
     Hisoblamang — bu boshqa sahifalardan ham kelishi mumkin.

  5. raw_text — faqat shu sahifaning matni.

  6. Sahifa nomeri (sahifa 1 of 5, 2/5 ko'rinadigan bo'lsa) — \`_meta.notes\` ga yozing.

  7. Hujjat boshlanishi/oxiri belgisi (footer, bosh sahifa, oxirgi sahifa) — \`_meta.notes\` ga.

⚠️ MUHIM: ITEMS NUMBERING
  Hujjatda asl tartib raqamlar bo'lsa (1, 2, 3, ...) — uni SAQLANG (item_number maydonida).
  Backend ularni keyin global tartib bilan yangilaydi.

═══════════════════════════════════════════════
`;
}

/** Bitta sahifa uchun prompt: base + page context. */
export function getExtractionPromptForPage(
  docType: DocumentType,
  pageIndex: number,
  totalPages: number,
  sourceFile?: string | null,
  sourcePage?: number | null,
): string {
  return getExtractionPrompt(docType) + buildPageContext(pageIndex, totalPages, sourceFile, sourcePage);
}

/** API endpoint uchun — qo'llab-quvvatlanadigan tillar. */
export function getSupportedLanguages(): Array<{ code: string; name: string; native: string }> {
  return [
    { code: 'uz', name: "O'zbek", native: "O'zbek" },
    { code: 'ru', name: 'Russian', native: 'Русский' },
    { code: 'en', name: 'English', native: 'English' },
    { code: 'zh', name: 'Chinese', native: '中文' },
    { code: 'tr', name: 'Turkish', native: 'Türkçe' },
    { code: 'de', name: 'German', native: 'Deutsch' },
    { code: 'fr', name: 'French', native: 'Français' },
    { code: 'ar', name: 'Arabic', native: 'العربية' },
    { code: 'fa', name: 'Persian', native: 'فارسی' },
    { code: 'ko', name: 'Korean', native: '한국어' },
    { code: 'ja', name: 'Japanese', native: '日本語' },
    { code: 'it', name: 'Italian', native: 'Italiano' },
    { code: 'es', name: 'Spanish', native: 'Español' },
    { code: 'kk', name: 'Kazakh', native: 'Қазақша' },
    { code: 'ky', name: 'Kyrgyz', native: 'Кыргызча' },
  ];
}
