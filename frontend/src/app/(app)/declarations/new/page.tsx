import { pageTitle } from "@/i18n/server";
import { DraftsList } from "@/components/declarations/drafts-list";

export async function generateMetadata() {
  return { title: await pageTitle("Yangi deklaratsiyalar") };
}

export default function DraftsPage() {
  return <DraftsList />;
}
