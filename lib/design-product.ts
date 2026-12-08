import type { BasePlate } from "@printine/pod-editor";
import { toBasePlate, SAFE_ID, type Manifest } from "./model";
import { appOrigin, printineFetch, PrintineError } from "./printine";

/**
 * Semi-custom (Easy Customize) works: a design approved in Printine Designer
 * Center, whose `customConfig` marks which text/images the shopper may change.
 * Needs a key with designs:read.
 */

type Row = Record<string, unknown>;
const isRow = (value: unknown): value is Row => Boolean(value) && typeof value === "object" && !Array.isArray(value);

type WorkSummary = { id: string; revision: number; modelId: string; mode: string; title?: string; name?: string };
type ContextResponse = {
  schemaVersion: number; workId: string; revision: number; mode: string; modelId: string; modelVersion: number;
  manifest: Manifest & { placements: (Manifest["placements"][number] & { maskUrl?: string; editorUrl?: string })[] };
  designReference: { design_data: Row; background_customized?: Row };
  assets: { id: string; url: string; role: string }[];
  model?: { name?: string };
};

export type EasyContext = {
  workId: string; revision: number; modelId: string; modelVersion: number; title: string;
  /** Display details for the product page. */
  modelName?: string;
  basePlate: BasePlate;
  /** The approved design: Fabric JSON per print area, with every resource URL pointing at this app. */
  designData: Record<string, Row>;
  /** Background color rules: { enable, palette (free choice), colors (presets) }. */
  backgroundCustomized?: Row;
};

export async function readWork(workId: string): Promise<WorkSummary> {
  if (!SAFE_ID.test(workId)) throw new PrintineError("Invalid design work ID.", 400);
  const work = await (await printineFetch(`/v1/design-products/${workId}`)).json() as WorkSummary;
  if (work.mode !== "easy_customize") throw new PrintineError("This design work is not semi-custom (easy_customize).", 409);
  if (!Number.isSafeInteger(work.revision) || work.revision < 1) throw new PrintineError("This design work has no approved revision.", 409);
  return work;
}

/** Gateway path of a work resource → this app's proxy (absolute: the renderer's workers need full URLs). */
function localize(value: unknown, workId: string, revision: number): unknown {
  const prefix = `/v1/design-products/${workId}/customization-assets/`;
  if (typeof value === "string") {
    if (!value.startsWith(prefix)) return value;
    const url = new URL(value, "https://gateway.invalid");
    if (url.searchParams.get("revision") !== String(revision)) throw new PrintineError("A resource has a different revision.", 502);
    return `${appOrigin()}/api/easy-assets/${workId}/${revision}/${url.pathname.slice(prefix.length)}`;
  }
  if (Array.isArray(value)) return value.map(item => localize(item, workId, revision));
  if (!isRow(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key,
    // Some saved areas keep their Fabric state as a JSON string in `object`.
    key === "object" && typeof item === "string" && item.trim().startsWith("{")
      ? JSON.stringify(localize(JSON.parse(item), workId, revision))
      : localize(item, workId, revision)]));
}

/** Older saved areas store `{ object: "<fabric json>" }` instead of `{ objects: [...] }`. */
function normalizeDesignData(value: Row): Record<string, Row> {
  return Object.fromEntries(Object.entries(value).map(([area, raw]) => {
    if (!isRow(raw)) throw new PrintineError("The approved design is invalid.", 502);
    let state: Row = raw;
    if (!Array.isArray(raw.objects) && typeof raw.object === "string") state = { ...raw, ...JSON.parse(raw.object) };
    const { object: _legacy, ...rest } = state;
    return [area, { ...rest, objects: Array.isArray(state.objects) ? state.objects : [] }];
  }));
}

export async function readEasyContext(workId: string, revision?: number): Promise<EasyContext> {
  const work = await readWork(workId);
  const pinned = revision ?? work.revision;
  if (!Number.isSafeInteger(pinned) || pinned < 1 || pinned > work.revision) throw new PrintineError("Invalid revision.", 400);
  const raw = await (await printineFetch(`/v1/design-products/${workId}/customization-context?revision=${pinned}`)).json() as ContextResponse;
  if (raw.schemaVersion !== 1 || raw.workId !== workId || raw.revision !== pinned || raw.mode !== "easy_customize" ||
    !isRow(raw.manifest) || !raw.manifest.placements?.length || !isRow(raw.designReference?.design_data)) {
    throw new PrintineError("The design work context is not usable.", 502);
  }
  const context = localize(raw, workId, pinned) as ContextResponse;
  const { manifest, assets } = context;

  // The context already carries an authorized URL for each Model asset it uses.
  const basePlate = toBasePlate(manifest, assetId => {
    const asset = assets.find(item => item.id === assetId && item.role === "model");
    if (asset) return asset.url;
    for (const placement of manifest.placements) {
      if (placement.maskAssetId === assetId && placement.maskUrl) return placement.maskUrl;
      if (placement.editorAssetId === assetId && placement.editorUrl) return placement.editorUrl;
    }
    type ViewUrls = { sourceAssetId: string | null; sourceUrl?: string; layers: { assetId: string | null; assetUrl?: string }[] };
    for (const view of manifest.views as ViewUrls[]) {
      if (view.sourceAssetId === assetId && view.sourceUrl) return view.sourceUrl;
      const layer = view.layers.find(item => item.assetId === assetId);
      if (layer?.assetUrl) return layer.assetUrl;
    }
    return "";
  });

  return {
    workId, revision: pinned, modelId: context.modelId, modelVersion: context.modelVersion,
    title: work.title || work.name || workId, basePlate,
    modelName: typeof context.model?.name === "string" ? context.model.name : undefined,
    designData: normalizeDesignData(context.designReference.design_data),
    backgroundCustomized: context.designReference.background_customized,
  };
}

/** Gateway path for one work resource, after checking the path is a plain relative file path. */
export function easyAssetPath(workId: string, revision: string, path: string[]) {
  if (!SAFE_ID.test(workId) || !/^[1-9]\d{0,8}$/.test(revision) || path.length < 1 || path.length > 4 ||
    path.some(part => !part || part === "." || part === ".." || part.length > 200 || /[\\/\x00-\x1f]/.test(part))) return null;
  return `/v1/design-products/${workId}/customization-assets/${path.map(encodeURIComponent).join("/")}?revision=${revision}`;
}
