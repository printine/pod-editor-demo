import { Designer } from "@/components/Designer";

/**
 * /design/{modelId}?variant={variantId}&design={savedDesignId}
 * The editor is full-screen, so this page renders nothing else.
 */
export default async function DesignPage({ params, searchParams }: {
  params: Promise<{ modelId: string }>;
  searchParams: Promise<{ variant?: string; design?: string }>;
}) {
  const { modelId } = await params;
  const { variant, design } = await searchParams;
  return <Designer modelId={modelId} variantId={variant} designId={design} />;
}
