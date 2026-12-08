import type { BasePlate } from "@printine/pod-editor";
import { printineFetch, PrintineError } from "./printine";

/** The parts of a Printine Model manifest the editor needs. */
type ManifestLayer = {
  id: string; role: string; name: string; placementId: string | null; assetId: string | null;
  frame: { x: number; y: number; width: number; height: number };
  blendMode?: string; opacity?: number; zIndex?: number; warp?: Record<string, unknown> | null;
};
export type Manifest = {
  id: string; version: number;
  flags?: { defaultPrintColor?: string | null };
  variants: { id: string }[];
  placements: {
    id: string; code: string; name: string; widthMm: number; heightMm: number;
    maskAssetId: string | null; editorAssetId?: string | null;
  }[];
  views: { id: string; name: string; defaultPrintColor?: string | null; sourceAssetId: string | null; layers: ManifestLayer[] }[];
  assetFiles?: Record<string, { fileName: string }>;
};
type ModelSummary = { id: string; name?: string; title?: string; publishedVersion: number };

export const SAFE_ID = /^[A-Za-z0-9_-]{1,128}$/;

// Manifests of a published version never change; cache them briefly so the
// many asset requests of one editor session don't each refetch the manifest.
const manifests = new Map<string, { expiresAt: number; pending: Promise<Manifest> }>();

export async function readModel(modelId: string): Promise<ModelSummary> {
  if (!SAFE_ID.test(modelId)) throw new PrintineError("Invalid Model ID.", 400);
  const model = await (await printineFetch(`/v1/models/${modelId}`)).json() as ModelSummary;
  if (!Number.isSafeInteger(model.publishedVersion) || model.publishedVersion < 1) {
    throw new PrintineError("This Model has no published version.", 409);
  }
  return model;
}

export function readManifest(modelId: string, version: number): Promise<Manifest> {
  if (!SAFE_ID.test(modelId) || !Number.isSafeInteger(version) || version < 1) {
    return Promise.reject(new PrintineError("Invalid Model ID or version.", 400));
  }
  const key = `${modelId}@${version}`, now = Date.now();
  const cached = manifests.get(key);
  if (cached && cached.expiresAt > now) return cached.pending;
  const pending = printineFetch(`/v1/models/${modelId}/manifest?version=${version}`)
    .then(response => response.json() as Promise<Manifest>)
    .then(manifest => {
      if (manifest.id !== modelId || manifest.version !== version || !manifest.placements?.length || !Array.isArray(manifest.views)) {
        throw new PrintineError("The Model manifest is not editable.", 502);
      }
      return manifest;
    });
  manifests.set(key, { expiresAt: now + 5 * 60_000, pending });
  pending.catch(() => manifests.delete(key));
  return pending;
}

/** Same-origin URL of a Model asset, served by app/api/model-assets. */
function modelAssetUrl(manifest: Manifest, assetId: string) {
  const file = manifest.assetFiles?.[assetId]?.fileName;
  if (!file) return "";
  return `/api/model-assets/${manifest.id}/${manifest.version}/${encodeURIComponent(assetId)}/${encodeURIComponent(file)}`;
}

function printColor(value: unknown): { defaultPrintColor?: string | null } {
  if (value === null) return { defaultPrintColor: null };
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? { defaultPrintColor: value.toUpperCase() } : {};
}

/** Transparent workspace for a print area that has no editor/mask SVG. */
function blankArea(width: number, height: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect id="bg" width="${width}" height="${height}" fill="transparent"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * Manifest → BasePlate, the object PrintineDesigner needs.
 * - placements → areas: the editable print areas (canvas size scaled so the long side is 1600px)
 * - views      → renders: the live 2D mockups; "printable" layers receive the design of their area
 *
 * `resolveAsset` maps a manifest asset ID to a browser URL. Full Custom uses the
 * Model asset proxy; semi-custom uses the URLs its design work context provides.
 */
export function toBasePlate(manifest: Manifest, resolveAsset: (assetId: string) => string = id => modelAssetUrl(manifest, id)): BasePlate {
  const assetUrl = (assetId: string | null) => assetId ? resolveAsset(assetId) : "";
  const material = printColor(manifest.flags?.defaultPrintColor);
  const areas: BasePlate["areas"] = manifest.placements.map((placement, index) => {
    const scale = 1600 / Math.max(placement.widthMm, placement.heightMm);
    const width = Math.max(1, Math.round(placement.widthMm * scale));
    const height = Math.max(1, Math.round(placement.heightMm * scale));
    const image = assetUrl(placement.editorAssetId || placement.maskAssetId);
    if (placement.editorAssetId && !image) throw new PrintineError("A print-area SVG is missing from the manifest.", 502);
    return {
      ...material, id: placement.id, name: placement.id, display_name: placement.name || placement.code,
      image: image || blankArea(width, height), width, height, is_default: index === 0 ? 1 : 0,
    };
  });

  const renders: BasePlate["renders"] = manifest.views.flatMap((view, viewIndex) => {
    const layers = [...view.layers].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
    const background = layers.find(layer => layer.role === "background" && assetUrl(layer.assetId));
    if (!background) return [];
    const viewColor = printColor(view.defaultPrintColor !== undefined ? view.defaultPrintColor : material.defaultPrintColor);
    const renderAreas: BasePlate["renders"][number]["render_areas"] = [];
    layers.forEach((layer, layerIndex) => {
      const image = assetUrl(layer.assetId);
      if (!image || layer.role === "thumbnail") return;
      const { x, y, width, height } = layer.frame;
      const common = { id: viewIndex * 1000 + layerIndex, name: layer.name || layer.role, image, width, height, x, y, texture: "" };
      const area = areas.find(item => item.id === layer.placementId);
      if (layer.role === "printable" && area) {
        renderAreas.push({
          ...common, ...viewColor, design: 1, area,
          texture_transform: {
            ...(layer.warp || {}),
            blendMode: layer.warp?.blendMode || layer.blendMode || "multiply",
            opacity: viewColor.defaultPrintColor ? layer.opacity ?? layer.warp?.opacity ?? 1 : layer.warp?.opacity ?? layer.opacity ?? 1,
          },
        });
      } else {
        renderAreas.push({ ...common, design: 0, export: { blend: layer.blendMode || "normal", opacity: layer.opacity ?? 1 } });
      }
    });
    const image = assetUrl(view.sourceAssetId) || assetUrl(background.assetId);
    return [{ ...viewColor, id: viewIndex + 1, image, preview_image: image, render_areas: renderAreas }];
  });

  return {
    ...material, id: manifest.id, colors: [], preview_img01: "", preview_img02: "", custom_color: 0, custom_shape: 0,
    areas, renders, render_list: renders.map(item => ({ id: item.id })), td_renders: [],
  };
}
