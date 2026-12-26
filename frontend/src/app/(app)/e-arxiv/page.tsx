import { pageTitle } from "@/i18n/server";
import { EArchive } from "@/components/registry/e-archive";

export async function generateMetadata() {
  return { title: await pageTitle("E-Arxiv") };
}

export default function EArchivePage() {
  return <EArchive />;
}
