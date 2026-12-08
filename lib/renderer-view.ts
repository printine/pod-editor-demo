import type { BasePlate } from "@printine/pod-editor";
import { BLEND_MODES_MAP } from "@printine/pod-editor/engine/constants";

type View = BasePlate["renders"][number];
const normalized = new WeakMap<View, View>();

/**
 * PrintineSemiRenderer passes blend modes on as strings and drops "normal"
 * (Pixi's NORMAL is 0). Give the renderer numeric modes; the editor keeps the
 * original view. Cached so the same view keeps the same object reference.
 */
export function rendererView(view: View): View {
  const cached = normalized.get(view);
  if (cached) return cached;
  const result: View = {
    ...view,
    render_areas: view.render_areas.map(area => {
      const mode = area.texture_transform?.blendMode;
      if (typeof mode !== "string" || !(mode in BLEND_MODES_MAP)) return area;
      return { ...area, texture_transform: { ...area.texture_transform, blendMode: BLEND_MODES_MAP[mode as keyof typeof BLEND_MODES_MAP] } };
    }),
  };
  normalized.set(view, result);
  return result;
}
