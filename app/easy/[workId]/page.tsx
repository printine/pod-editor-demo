import { EasyCustomizer } from "@/components/EasyCustomizer";

/**
 * /easy/{workId}?design={savedDesignId}
 * Semi-custom: the shopper changes only what the approved design allows.
 */
export default async function EasyPage({ params, searchParams }: {
  params: Promise<{ workId: string }>;
  searchParams: Promise<{ design?: string }>;
}) {
  const { workId } = await params;
  const { design } = await searchParams;
  return <EasyCustomizer workId={workId} designId={design} />;
}
