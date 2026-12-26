import { ALL_COUNTRIES, type CountryRow } from "@/lib/countries.data";

/** Ro'yxat boshida turadigan (eng ko'p ishlatiladigan) davlatlar. */
const PRIORITY = ["860", "156", "643", "398", "417", "762", "795", "004", "792", "276", "840", "356", "112", "804"];

export const PRIORITY_COUNTRIES: CountryRow[] = [
  ...PRIORITY.map((c) => ALL_COUNTRIES.find((x) => x.value === c)).filter((x): x is CountryRow => !!x),
  ...ALL_COUNTRIES.filter((x) => !PRIORITY.includes(x.value)),
];

const BY_CODE = new Map(ALL_COUNTRIES.map((c) => [c.value, c]));
export const findCountry = (code?: string | null) => (code ? BY_CODE.get(code) : undefined);
