import { Designer } from "@/components/Designer";

/**
 * /design/{modelId}?variant={variantId}
 * The editor is full-screen, so this page renders nothing else.
 */
export default async function DesignPage({ params, searchParams }: {
  params: Promise<{ modelId: string }>;
  searchParams: Promise<{ variant?: string }>;
}) {
  const { modelId } = await params;
  const { variant } = await searchParams;
  return <Designer modelId={modelId} variantId={variant} />;
}
