import { pageTitle } from "@/i18n/server";
import { DeclarationWizard } from "@/components/wizard/declaration-wizard";

export async function generateMetadata() {
  return { title: await pageTitle("Deklaratsiya yaratish") };
}

export default function CreateDeclarationPage() {
  return <DeclarationWizard />;
}
