import { notFound } from "next/navigation";
import { SentDeclarations } from "@/components/registry/sent-declarations";
import { CATEGORIES, CATEGORY_TITLES, isCategory } from "@/lib/categories";
import { pageTitle } from "@/i18n/server";

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({ category }));
}

export async function generateMetadata({ params }: PageProps<"/declarations/sent/[category]">) {
  const { category } = await params;
  return { title: isCategory(category) ? await pageTitle(CATEGORY_TITLES[category]) : "CARGO-CUSTOMS" };
}

export default async function SentDeclarationsPage({ params }: PageProps<"/declarations/sent/[category]">) {
  const { category } = await params;
  if (!isCategory(category)) notFound();
  return <SentDeclarations category={category} />;
}
