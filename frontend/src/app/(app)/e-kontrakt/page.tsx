import { pageTitle } from "@/i18n/server";
import { ContractsRegistry } from "@/components/registry/derived-registries";

export async function generateMetadata() {
  return { title: await pageTitle("E-kontrakt") };
}

export default function EContractPage() {
  return <ContractsRegistry />;
}
