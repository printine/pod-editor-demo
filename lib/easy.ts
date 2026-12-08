/**
 * Semi-custom rules, all driven by the approved design itself.
 *
 * Each Fabric object the designer made customizable carries a `customConfig`:
 *   name / description / hintText   label and help text
 *   maxCount                        max text length
 *   options[]                       fixed text choices, or image choices ({ value: url, thumbnailUrl })
 *   enableOptionalFont + optionalFontList   allowed fonts
 *   enableColor                     text color may change (SVG images always may)
 *   moveable                        shopper may move / resize / rotate it
 *   syncKey                         objects sharing a key change together (e.g. front and back name)
 * The host builds its own form from these; the SDK only renders and fits text.
 */

type Row = Record<string, unknown>;
export type DesignData = Record<string, Row>;
export type EasyField = {
  id: string; areaName: string; type: "text" | "image"; label: string;
  config: Row; original: Row;
};
export type FontChoice = { label: string; patch: Row };

const isRow = (value: unknown): value is Row => Boolean(value) && typeof value === "object" && !Array.isArray(value);

/** Every object in a list, including the children of groups. */
export function flatten(nodes: unknown): Row[] {
  return Array.isArray(nodes) ? nodes.filter(isRow).flatMap(node => [node, ...flatten(node.objects)]) : [];
}

/** Customizable elements of the approved design, in design order. Synced copies appear once. */
export function easyFields(approved: DesignData): EasyField[] {
  const fields: EasyField[] = [];
  const synced = new Set<string>();
  for (const [areaName, state] of Object.entries(approved)) {
    for (const object of flatten(state.objects)) {
      if (typeof object.id !== "string" || !isRow(object.customConfig) || typeof object.type !== "string") continue;
      const type = object.type === "image" ? "image" : object.type.toLowerCase().includes("text") ? "text" : null;
      if (!type) continue;
      const config = object.customConfig;
      if (config.syncKey) {
        if (synced.has(String(config.syncKey))) continue;
        synced.add(String(config.syncKey));
      }
      fields.push({ id: object.id, areaName, type, config, original: object,
        label: String(config.name || object.name || object.text || "Custom element") });
    }
  }
  return fields;
}

/** The field's object as it is now, and every object that changes with it. */
export function currentObject(data: DesignData, field: EasyField): Row {
  return flatten(data[field.areaName]?.objects).find(item => item.id === field.id) ?? field.original;
}
export function fieldTargets(data: DesignData, field: EasyField) {
  return Object.entries(data).flatMap(([areaName, state]) => flatten(state.objects)
    .filter(object => areaName === field.areaName && object.id === field.id ||
      Boolean(field.config.syncKey) && isRow(object.customConfig) && object.customConfig.syncKey === field.config.syncKey)
    .map(object => ({ areaName, object })));
}

/** Writes `changes` into one object (by area + id), returning new design data. */
export function patchObject(data: DesignData, areaName: string, id: unknown, changes: Row): DesignData {
  const patch = (nodes: unknown[]): unknown[] => nodes.map(node => !isRow(node) ? node
    : node.id === id ? { ...node, ...changes }
    : Array.isArray(node.objects) ? { ...node, objects: patch(node.objects) } : node);
  const state = data[areaName];
  return { ...data, [areaName]: { ...state, objects: patch(Array.isArray(state.objects) ? state.objects : []) } };
}

export const options = (field: EasyField): Row[] => Array.isArray(field.config.options) ? field.config.options.filter(isRow) : [];

export function textOptions(field: EasyField): string[] {
  const values = options(field).filter(option => typeof option.value === "string").map(option => String(option.value));
  if (!values.length) return [];
  const original = typeof field.original.text === "string" ? field.original.text : "";
  return [...new Set([original, ...values].filter(Boolean))];
}

export function fontChoices(field: EasyField): FontChoice[] {
  if (field.config.enableOptionalFont !== true || !Array.isArray(field.config.optionalFontList)) return [];
  return field.config.optionalFontList.filter(isRow).flatMap(font => typeof font.family !== "string" || !Array.isArray(font.files) ? []
    : font.files.filter(isRow).map(file => ({
      label: `${font.family} ${file.weight ?? ""} ${file.style ?? ""}`.trim(),
      patch: { fontFamily: font.family, fontWeight: file.weight, fontStyle: file.style, fontPath: file.url || "" },
    })));
}

export const colorEditable = (field: EasyField) =>
  field.original.sourceType === "svg" || field.type === "text" && field.config.enableColor === true;

/** `#rrggbb` for an <input type="color">; Fabric may store `rgb(r,g,b)` or `#rgb`. */
export function hexColor(value: unknown, fallback = "#000000"): string {
  if (typeof value !== "string") return fallback;
  const color = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(color)) return color;
  if (/^#[0-9a-f]{3}$/.test(color)) return `#${[...color.slice(1)].map(c => c + c).join("")}`;
  const rgb = color.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  return rgb ? `#${rgb.slice(1, 4).map(n => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("")}` : fallback;
}

/** New image inside the old image's box: cover-fit and center-crop, so the layout never moves. */
export function imagePatch(object: Row, url: string, width: number, height: number): Row {
  const boxWidth = Number(object.width) * Math.abs(Number(object.scaleX ?? 1));
  const boxHeight = Number(object.height) * Math.abs(Number(object.scaleY ?? 1));
  if (![width, height, boxWidth, boxHeight].every(n => Number.isFinite(n) && n > 0)) throw new Error("The image dimensions are invalid.");
  const scale = Math.max(boxWidth / width, boxHeight / height);
  return {
    src: url, originSrc: url, fullSizeSrc: url,
    width: boxWidth / scale, height: boxHeight / scale,
    scaleX: scale * Math.sign(Number(object.scaleX ?? 1)), scaleY: scale * Math.sign(Number(object.scaleY ?? 1)),
    cropX: (width - boxWidth / scale) / 2, cropY: (height - boxHeight / scale) / 2,
  };
}

/** Background rules of the approved design. */
export function backgroundRules(value: unknown) {
  const config = isRow(value) ? value : {};
  return {
    enabled: config.enable === true,
    free: config.palette === true,
    presets: Array.isArray(config.colors) ? config.colors.filter((color): color is string => typeof color === "string") : [],
  };
}

/**
 * PrintineSemiInteractEditor returns the whole area after a move. Copy back only
 * the transform of objects allowed to move, converting from its workspace size to ours.
 */
export function mergeMovement(previous: Row, moved: Row): Row {
  const before = isRow(previous.workspaceMetadata) ? previous.workspaceMetadata : null;
  const after = isRow(moved.workspaceMetadata) ? moved.workspaceMetadata : null;
  const ratio = before && after ? Math.min(Number(after.width) / Number(before.width), Number(after.height) / Number(before.height)) : 1;
  const convert = before && after && Number.isFinite(ratio) && ratio > 0;
  const incoming = new Map(flatten(moved.objects).map(object => [object.id, object]));
  const keys = ["left", "top", "scaleX", "scaleY", "angle", "flipX", "flipY", "skewX", "skewY"];
  const patch = (nodes: unknown[]): unknown[] => nodes.map(node => {
    if (!isRow(node)) return node;
    const next = incoming.get(node.id);
    if (!next || !isRow(node.customConfig) || node.customConfig.moveable !== true) return node;
    const result = { ...node };
    for (const key of keys) if (next[key] !== undefined) result[key] = next[key];
    if (convert) {
      result.left = Number(before.centerX) + (Number(result.left) - Number(after.centerX)) / ratio;
      result.top = Number(before.centerY) + (Number(result.top) - Number(after.centerY)) / ratio;
      result.scaleX = Number(result.scaleX) / ratio;
      result.scaleY = Number(result.scaleY) / ratio;
    }
    return result;
  });
  return { ...previous, objects: patch(Array.isArray(previous.objects) ? previous.objects : []) };
}

/** The renderer only needs areas that print something. */
export function printable(data: DesignData): DesignData {
  return Object.fromEntries(Object.entries(data).filter(([, state]) =>
    Array.isArray(state.objects) && state.objects.length > 0 || typeof state.color === "string" && Boolean(state.color)));
}
