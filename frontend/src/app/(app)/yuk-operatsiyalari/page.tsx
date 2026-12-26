import { pageTitle } from "@/i18n/server";
import { CargoOperationsRegistry } from "@/components/registry/derived-registries";

export async function generateMetadata() {
  return { title: await pageTitle("Yuk operatsiyalari") };
}

export default function CargoOperationsPage() {
  return <CargoOperationsRegistry />;
}
