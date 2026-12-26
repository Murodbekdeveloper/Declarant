import { PrintDeclaration } from "@/components/declarations/print-declaration";

/** Chop etish sahifasi — yon panelsiz (app layout'dan tashqarida). */
export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PrintDeclaration id={id} />;
}
