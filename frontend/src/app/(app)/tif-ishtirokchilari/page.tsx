import { pageTitle } from "@/i18n/server";
import { ParticipantsRegistry } from "@/components/registry/derived-registries";

export async function generateMetadata() {
  return { title: await pageTitle("TIF ishtirokchilari") };
}

export default function ParticipantsPage() {
  return <ParticipantsRegistry />;
}
