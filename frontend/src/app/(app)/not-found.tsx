import Link from "next/link";
import { getT } from "@/i18n/server";

export default async function NotFound() {
  const t = await getT();
  return (
    <div className="mx-auto mt-16 max-w-lg rounded-xl bg-white p-8 text-center shadow-sm">
      <p className="text-5xl font-bold text-cargo-blue">404</p>
      <h1 className="mt-3 text-lg font-semibold text-slate-800">{t("Sahifa topilmadi")}</h1>
      <p className="mt-1 text-[13.5px] text-slate-500">{t("Bunday bo‘lim mavjud emas yoki manzil noto‘g‘ri kiritilgan.")}</p>
      <Link
        href="/declarations/new"
        className="mt-5 inline-flex rounded-md bg-cargo-blue px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-cargo-blue-600"
      >
        {t("Bosh sahifaga qaytish")}
      </Link>
    </div>
  );
}
