/**
 * TNVED (TIF TN / HS-code) reference sample.
 *
 * The real data lives behind the authenticated endpoint
 *   GET /reference/api/tnvedList/0?...&sSearch=<query>
 * which returns the standard DataTables server-side shape:
 *   { sEcho, iTotalRecords, iTotalDisplayRecords, aaData: TnvedRow[] }
 *
 * This list is used as a local fallback by the API route when no
 * authenticated upstream is configured, so the search UX is testable
 * in development.
 */
export type TnvedRow = {
  id: string; // 10-digit TNVED code
  name: string; // description
  unit1: string; // primary unit of measure
  unit2: string; // additional unit of measure
};

export const TNVED_SAMPLE: TnvedRow[] = [
  { id: "8415101000", name: "Devorga yoki derazaga o‘rnatiladigan, bir butun konditsionerlar", unit1: "dona", unit2: "-" },
  { id: "8415108000", name: "Split-tizimli konditsionerlar (ajratilgan blokli)", unit1: "dona", unit2: "-" },
  { id: "8415810010", name: "Sovutish sikliga ega konditsionerlar (avtomobillar uchun)", unit1: "dona", unit2: "-" },
  { id: "8415900000", name: "Konditsioner qurilmalari uchun qismlar", unit1: "kg", unit2: "-" },
  { id: "8418102001", name: "Muzlatkich-muzqaymoqli kombinatsiyalar, sig‘imi > 340 l", unit1: "dona", unit2: "-" },
  { id: "8450111100", name: "Avtomatik kir yuvish mashinalari, sig‘imi <= 6 kg", unit1: "dona", unit2: "-" },
  { id: "8471300000", name: "Portativ raqamli hisoblash mashinalari (noutbuklar) <= 10 kg", unit1: "dona", unit2: "-" },
  { id: "8517120000", name: "Uyali yoki simsiz tarmoqlar uchun telefonlar (smartfonlar)", unit1: "dona", unit2: "-" },
  { id: "8528721000", name: "Rangli televizorlar, LED ekranli", unit1: "dona", unit2: "-" },
  { id: "8544429009", name: "Elektr o‘tkazgichlari, ulagichli, kuchlanish <= 1000 V, boshqalar", unit1: "kg", unit2: "-" },
  { id: "8708299009", name: "Avtomobil kuzovi qismlari va aksessuarlari, boshqalar", unit1: "kg", unit2: "dona" },
  { id: "8708701000", name: "G‘ildiraklar, qismlari va aksessuarlari (yig‘ish uchun)", unit1: "dona", unit2: "-" },
  { id: "8703231910", name: "Yengil avtomobillar, dvigatel hajmi 1500-3000 sm³, yangi", unit1: "dona", unit2: "sm³" },
  { id: "6403990000", name: "Charm yuzali poyabzal, boshqalar", unit1: "juft", unit2: "-" },
  { id: "6204620000", name: "Paxtadan tikilgan ayollar shimlari", unit1: "dona", unit2: "kg" },
  { id: "3923210000", name: "Etilen polimerlaridan qoplar va paketlar", unit1: "kg", unit2: "-" },
  { id: "3926909709", name: "Plastmassadan boshqa buyumlar", unit1: "kg", unit2: "-" },
  { id: "9403200008", name: "Metall mebel, boshqalar", unit1: "kg", unit2: "dona" },
  { id: "7308300000", name: "Eshik, deraza va ularning romlari, qora metalldan", unit1: "kg", unit2: "-" },
  { id: "1006304200", name: "Yarim oqartirilgan oq guruch, qadoqlangan <= 5 kg", unit1: "kg", unit2: "-" },
];
