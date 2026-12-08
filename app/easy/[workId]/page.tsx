import { EasyCustomizer } from "@/components/EasyCustomizer";

/**
 * /easy/{workId}
 * Semi-custom: the shopper changes only what the approved design allows.
 */
export default async function EasyPage({ params }: { params: Promise<{ workId: string }> }) {
  const { workId } = await params;
  return <EasyCustomizer workId={workId} />;
}
