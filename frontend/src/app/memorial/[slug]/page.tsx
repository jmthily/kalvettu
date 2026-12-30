import MemorialPublicView from "@/components/MemorialPublicView";

export default async function MemorialPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ view?: string; print?: string; export?: string }>;
}) {
  const { slug } = await params;
  const qp = await searchParams;
  return (
    <MemorialPublicView
      slug={slug}
      initialView={qp.view === "book" ? "book" : "classic"}
      openPrintOptions={qp.print === "1"}
      exportMode={qp.export === "1"}
    />
  );
}
