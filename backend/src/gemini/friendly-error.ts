/**
 * Gemini xatolarini foydalanuvchiga tushunarli, QAT'IY matnlarga aylantirish.
 * Frontend shu matnlarni lug'at orqali ru/en ga tarjima qiladi — matnni o'zgartirsangiz,
 * frontend/src/i18n/dictionaries ham yangilang.
 */
export const AI_ERRORS = {
  noKey: "AI kaliti sozlanmagan (GEMINI_API_KEY). Administratorga murojaat qiling.",
  auth: "AI kaliti yaroqsiz yoki to'liq ko'chirilmagan (401). Administratorga murojaat qiling.",
  rateLimit: "AI so'rovlar limiti tugadi (429). Birozdan keyin qayta urinib ko'ring yoki Billing'ni yoqing.",
  overload: "AI serveri hozir band (503). Birozdan keyin qayta urinib ko'ring.",
  modelMissing: "Tanlangan AI modeli bu kalit uchun mavjud emas. Administratorga murojaat qiling.",
  generic: "AI xizmatida kutilmagan xato yuz berdi. Qayta urinib ko'ring.",
} as const;

export function friendlyAiError(raw: string | null | undefined): string {
  const s = raw ?? '';
  const l = s.toLowerCase();
  if (l.includes('gemini_api_key') || l.includes('api key topilmadi')) return AI_ERRORS.noKey;
  if (
    s.includes('401') ||
    s.includes('API_KEY_INVALID') ||
    s.includes('UNAUTHENTICATED') ||
    l.includes('api key not valid') ||
    l.includes('invalid authentication')
  )
    return AI_ERRORS.auth;
  if (s.includes('429') || s.includes('RESOURCE_EXHAUSTED') || l.includes('quota') || l.includes('rate limit'))
    return AI_ERRORS.rateLimit;
  if (l.includes('404') && (l.includes('not found') || l.includes('no longer available')))
    return AI_ERRORS.modelMissing;
  if (
    l.includes('503') ||
    l.includes('504') ||
    l.includes('overloaded') ||
    l.includes('high demand') ||
    l.includes('unavailable') ||
    l.includes('timeout') ||
    l.includes('deadline') ||
    l.includes('abort')
  )
    return AI_ERRORS.overload;
  return AI_ERRORS.generic;
}
