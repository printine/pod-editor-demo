"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { PrintineSemiRendererHandle } from "@printine/pod-editor";
import type { EasyContext } from "@/lib/design-product";
import {
  backgroundRules, colorEditable, currentObject, easyFields, fieldTargets, fontChoices, hexColor, imagePatch, mergeMovement,
  options, patchObject, printable, textOptions, type DesignData, type EasyField,
} from "@/lib/easy";
import { rendererView } from "@/lib/renderer-view";

// Browser-only SDK components from the light `semi-renderer` entry (no full designer, Pixi or Babylon).
const PrintineSemiRenderer = dynamic(() => import("@printine/pod-editor/semi-renderer").then(m => m.PrintineSemiRenderer), { ssr: false });
const PrintineSemiInteractEditor = dynamic(() => import("@printine/pod-editor/semi-renderer").then(m => m.PrintineSemiInteractEditor), { ssr: false });

type SavedDesign = { id: string; kind: string; workId?: string; workRevision?: number; designData: DesignData };

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, credentials: "same-origin", cache: "no-store" });
  const body = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status}).`);
  return body as T;
}

function loadImage(url: string) {
  const image = new Image();
  image.src = url;
  return image.decode().then(() => image);
}

/** Placeholder with the page's own layout, shown while the work and its base plate load. */
function EasySkeleton() {
  return (
    <main className="easy" aria-busy="true" aria-label="Loading the design">
      <header className="easy__header">
        <a href="/">← Back</a>
        <span className="skeleton skeleton--title" />
      </header>
      <section className="easy__preview">
        <span className="skeleton skeleton--canvas" />
        <div className="easy__views">
          {[0, 1, 2, 3].map(i => <span key={i} className="skeleton skeleton--pill" />)}
        </div>
      </section>
      <section className="easy__form">
        <div className="easy__field">
          <span className="skeleton skeleton--label" />
          <div className="easy__swatches">{[0, 1, 2, 3, 4].map(i => <span key={i} className="skeleton skeleton--swatch" />)}</div>
        </div>
        <div className="easy__field">
          <span className="skeleton skeleton--label" />
          <div className="easy__photo"><span className="skeleton skeleton--thumb" /><span className="skeleton skeleton--chip" /></div>
        </div>
        <div className="easy__field">
          <span className="skeleton skeleton--label" />
          <span className="skeleton skeleton--control" />
        </div>
      </section>
    </main>
  );
}

export function EasyCustomizer({ workId, designId }: { workId: string; designId?: string }) {
  const [context, setContext] = useState<EasyContext | null>(null);
  const [data, setData] = useState<DesignData>({});
  const [previewData, setPreviewData] = useState<DesignData>({});
  const [viewIndex, setViewIndex] = useState(0);
  const [moving, setMoving] = useState<EasyField | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const [rendering, setRendering] = useState(false);
  const [firstRendered, setFirstRendered] = useState(false);
  const rendererRef = useRef<PrintineSemiRendererHandle | null>(null);
  const sequence = useRef<Record<string, number>>({});

  // 1. Load the approved work (pinned to a saved design's revision when reopening one).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = designId ? await api<SavedDesign>(`/api/designs/${encodeURIComponent(designId)}`) : null;
      if (saved && (saved.kind !== "easy" || saved.workId !== workId)) throw new Error("This design belongs to a different work.");
      const loaded = await api<EasyContext>(`/api/easy-context/${encodeURIComponent(workId)}${saved ? `?revision=${saved.workRevision}` : ""}`);
      if (cancelled) return;
      setContext(loaded);
      setData(saved?.designData ?? loaded.designData);
    })().catch(cause => { if (!cancelled) setLoadError(cause instanceof Error ? cause.message : "Could not load the design."); });
    return () => { cancelled = true; };
  }, [workId, designId]);

  // 2. Re-render the preview shortly after the shopper stops changing things.
  useEffect(() => {
    const timer = window.setTimeout(() => setPreviewData(printable(data)), 250);
    return () => window.clearTimeout(timer);
  }, [data]);

  // Controls come from the approved design, never from the shopper's copy.
  const fields = useMemo(() => context ? easyFields(context.designData) : [], [context]);
  const view = context?.basePlate.renders[viewIndex];
  const preview = useMemo(() => view ? rendererView(view) : null, [view]);

  const report = useCallback((cause: unknown) => setMessage(cause instanceof Error ? cause.message : "Could not update the design."), []);
  const onRendered = useCallback(() => setFirstRendered(true), []);
  const onRenderError = useCallback((cause: unknown) => { setFirstRendered(true); report(cause); }, [report]);

  /**
   * Text must be re-fitted, not just replaced: updateText() returns the new
   * geometry (width, scale, position) for each synced copy. Only the latest
   * edit of a field is applied.
   */
  async function changeText(field: EasyField, changes: Record<string, unknown>) {
    const key = `${field.areaName}:${field.id}`;
    const token = (sequence.current[key] ?? 0) + 1;
    sequence.current[key] = token;
    setPending(count => count + 1); setMessage("");
    try {
      const renderer = rendererRef.current;
      if (!renderer) throw new Error("The preview is still loading.");
      const patches: { areaName: string; object: Record<string, unknown>; changes: Record<string, unknown> }[] = [];
      for (const target of fieldTargets(data, field)) {
        // Keep the object's own font so fitting measures with the right one.
        const font = Object.fromEntries(["fontFamily", "fontPath", "fontWeight", "fontStyle"]
          .filter(name => target.object[name] !== undefined).map(name => [name, target.object[name]]));
        const geometry = await renderer.updateText(target.object, { ...font, ...changes });
        if (!geometry) throw new Error("This text cannot be updated.");
        patches.push({ ...target, changes: { ...changes, ...geometry } });
      }
      if (sequence.current[key] !== token) return;
      setData(previous => patches.reduce((next, item) => patchObject(next, item.areaName, item.object.id, item.changes), previous));
    } catch (cause) {
      report(cause);
    } finally {
      setPending(count => count - 1);
    }
  }

  /** Color and image-option changes apply as-is to every synced copy. */
  function change(field: EasyField, changes: Record<string, unknown>) {
    setData(previous => fieldTargets(previous, field)
      .reduce((next, target) => patchObject(next, target.areaName, target.object.id, changes), previous));
  }

  /** A shopper photo: upload it, then cover-fit it into each target's existing box. */
  async function replaceImage(field: EasyField, file: File) {
    setPending(count => count + 1); setMessage("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("purpose", "design-data");
      const { url } = await api<{ url: string }>("/api/uploads", { method: "POST", body: form });
      const absolute = new URL(url, window.location.origin).href;
      const image = await loadImage(absolute);
      setData(previous => fieldTargets(previous, field).reduce((next, target) => patchObject(next, target.areaName, target.object.id,
        imagePatch(target.object, absolute, image.naturalWidth, image.naturalHeight)), previous));
    } catch (cause) {
      report(cause);
    } finally {
      setPending(count => count - 1);
    }
  }

  function setBackground(color: string) {
    setData(previous => Object.fromEntries(Object.entries(previous).map(([area, state]) => [area, { ...state, color }])));
  }

  if (loadError) return <main className="status"><h1>Could not open the design</h1><p>{loadError}</p><a href="/">Back</a></main>;
  if (!context || !preview) return <EasySkeleton />;

  const background = backgroundRules(context.backgroundCustomized);
  const activeBackground = Object.values(data).find(state => typeof state.color === "string")?.color as string | undefined;
  const movingArea = moving && context.basePlate.areas.find(area => area.name === moving.areaName);

  return (
    <main className="easy">
      <header className="easy__header">
        <a href="/">← Back</a>
        <h1>{context.title}</h1>
      </header>

      <section className="easy__preview" aria-label="Preview">
        <div className="easy__stage">
          <PrintineSemiRenderer
            ref={rendererRef}
            className="easy__canvas"
            render={preview}
            designData={previewData}
            onLoadingChange={setRendering}
            onRendered={onRendered}
            onError={onRenderError}
          />
          {/* The skeleton stays over the canvas until the first preview image is ready. */}
          {firstRendered ? null : <span className="skeleton skeleton--canvas easy__stage-skeleton" aria-hidden="true" />}
        </div>
        {/* Later, the previous image stays visible while a new view or edit renders. */}
        {rendering && firstRendered ? <p className="easy__rendering" role="status">Rendering preview…</p> : null}
        {context.basePlate.renders.length > 1 ? (
          <div className="easy__views" role="tablist">
            {context.basePlate.renders.map((item, index) => (
              <button key={item.id} type="button" role="tab" aria-selected={index === viewIndex} onClick={() => setViewIndex(index)}>
                View {index + 1}
              </button>
            ))}
          </div>
        ) : null}
      </section>

      <section className="easy__form" aria-label="Personalize">
        {background.enabled && (background.free || background.presets.length > 0) ? (
          <div className="easy__field">
            <strong>Background color</strong>
            <div className="easy__swatches">
              <button type="button" className="easy__swatch easy__swatch--none" aria-label="No background" aria-pressed={!activeBackground} onClick={() => setBackground("")} />
              {background.presets.map(color => (
                <button key={color} type="button" className="easy__swatch" style={{ background: color }} aria-label={color}
                  aria-pressed={activeBackground?.toLowerCase() === color.toLowerCase()} onClick={() => setBackground(color)} />
              ))}
              {background.free ? <input type="color" aria-label="Custom background" value={hexColor(activeBackground, "#ffffff")} onChange={event => setBackground(event.target.value)} /> : null}
            </div>
          </div>
        ) : null}

        {fields.map(field => {
          const key = `${field.areaName}:${field.id}`;
          const object = currentObject(data, field);
          const config = field.config;
          const fonts = fontChoices(field);
          const fixedTexts = textOptions(field);
          const imageOptions = options(field);
          const fill = hexColor(object.fill);
          const fontIndex = fonts.findIndex(font => Object.entries(font.patch).every(([name, value]) => String(object[name] ?? "") === String(value ?? "")));
          return (
            <div className="easy__field" key={key}>
              <div className="easy__label">
                <strong>{field.label}</strong>
                {config.moveable === true ? <button type="button" onClick={() => setMoving(field)} disabled={pending > 0}>Move</button> : null}
              </div>
              {config.description ? <p className="easy__hint">{String(config.description)}</p> : null}

              {field.type === "text" ? (fixedTexts.length ? (
                <select value={String(object.text ?? "")} onChange={event => void changeText(field, { text: event.target.value })}>
                  {fixedTexts.map(text => <option key={text} value={text}>{text}</option>)}
                </select>
              ) : (
                <textarea rows={2} maxLength={Number(config.maxCount) || undefined} placeholder={String(config.hintText || "")}
                  value={drafts[key] ?? String(object.text ?? "")}
                  onChange={event => { const text = event.target.value; setDrafts(previous => ({ ...previous, [key]: text })); void changeText(field, { text }); }} />
              )) : imageOptions.length ? (
                <div className="easy__images">
                  {imageOptions.map((option, index) => (
                    <button key={index} type="button" aria-pressed={object.src === option.value}
                      onClick={() => change(field, { src: option.value, originSrc: option.value, fullSizeSrc: option.fullSizeSrc || option.value,
                        ...(option.thumbnailScale ? { thumbnailScale: option.thumbnailScale } : {}) })}>
                      <img src={String(option.thumbnailUrl || option.value)} alt={String(option.label || option.name || `Option ${index + 1}`)} />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="easy__photo">
                  {object.src ? <img src={String(object.src)} alt="" /> : null}
                  <label>Replace photo
                    <input type="file" accept="image/jpeg,image/png,image/webp" disabled={pending > 0}
                      onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void replaceImage(field, file); }} />
                  </label>
                </div>
              )}

              {field.type === "text" && fonts.length ? (
                <select aria-label={`${field.label} font`} value={fontIndex < 0 ? "" : String(fontIndex)}
                  onChange={event => { const font = fonts[Number(event.target.value)]; if (font) void changeText(field, font.patch); }}>
                  {fontIndex < 0 ? <option value="">{String(object.fontFamily || "Font")}</option> : null}
                  {fonts.map((font, index) => <option key={index} value={index}>{font.label}</option>)}
                </select>
              ) : null}
              {colorEditable(field) ? (
                <label className="easy__color">Color
                  <input type="color" value={fill} onChange={event => field.type === "text"
                    ? void changeText(field, { fill: event.target.value }) : change(field, { fill: event.target.value })} />
                </label>
              ) : null}
            </div>
          );
        })}
        {!fields.length && !background.enabled ? <p>This design has no customizable elements.</p> : null}
      </section>

      {/* 4. Move: an interaction canvas for one print area; only `moveable` objects can be dragged. */}
      {moving && movingArea ? (
        <div className="easy__move" role="dialog" aria-label={`Move ${moving.label}`}>
          <PrintineSemiInteractEditor
            key={`${moving.areaName}:${moving.id}`}
            className="easy__move-canvas"
            viewArea={movingArea}
            viewState={data[moving.areaName]}
            activeObjectId={moving.id}
            onChange={state => setData(previous => ({ ...previous, [moving.areaName]: mergeMovement(previous[moving.areaName], state) }))}
            acquireResources={sources => rendererRef.current
              ? rendererRef.current.acquireResources(sources) : Promise.reject(new Error("The preview is still loading."))}
          />
          <button type="button" onClick={() => setMoving(null)}>Done</button>
        </div>
      ) : null}

      <div className="toasts" aria-live="polite">
        {message ? <p role="alert" className="toast toast--error" onClick={() => setMessage("")}>{message}</p> : null}
      </div>
    </main>
  );
}
