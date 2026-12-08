"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { BasePlate, PrintineSemiRendererHandle } from "@printine/pod-editor";
import type { EasyContext } from "@/lib/design-product";
import {
  backgroundRules, colorEditable, currentObject, easyFields, fieldTargets, fontChoices, hexColor, imagePatch, mergeMovement,
  options, patchObject, printable, textOptions, type DesignData, type EasyField,
} from "@/lib/easy";
import { rendererView } from "@/lib/renderer-view";

// Browser-only SDK components from the light `semi-renderer` entry (no full designer, Pixi or Babylon).
const PrintineSemiRenderer = dynamic(() => import("@printine/pod-editor/semi-renderer").then(m => m.PrintineSemiRenderer), { ssr: false });
const PrintineSemiInteractEditor = dynamic(() => import("@printine/pod-editor/semi-renderer").then(m => m.PrintineSemiInteractEditor), { ssr: false });

type Area = BasePlate["areas"][number];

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

/** Work titles may carry an auto-generated " — mdl_…" suffix; it is noise on a product page. */
const displayTitle = (title: string) => title.replace(/\s+[—-]\s+mdl_[A-Za-z0-9_]+$/, "");

/* ---------- Small presentational pieces ---------- */

const ICONS: Record<string, ReactNode> = {
  left: <path d="m15 6-6 6 6 6" />,
  right: <path d="m9 6 6 6-6 6" />,
  move: <path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" />,
  upload: <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />,
  sparkle: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="9.5" rx="2" /><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" /></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.9 1.4-1.9-.3-1 .3-2.1 1.4-2.1H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10.5" cy="7.5" r="1" /><circle cx="15" cy="8" r="1" /></>,
};

function Icon({ name, size = 18 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
  );
}

/** The home page's top bar: brand only, with a bottom border. */
function SiteNav() {
  return (
    <header className="site__nav">
      <div className="site__nav-inner">
        <a className="site__brand" href="/" aria-label="Printine Editor SDK, home">
          <img className="site__wordmark" src="/printine-logo.svg" alt="Printine" width={122} height={24} />
          <span className="site__product">Editor SDK</span>
        </a>
      </div>
    </header>
  );
}

/** A color picker drawn as a swatch: rainbow when it offers any color, filled once one is chosen. */
function ColorDot({ label, value, rainbow = false, selected = false, onChange }: { label: string; value?: string; rainbow?: boolean; selected?: boolean; onChange: (color: string) => void }) {
  return (
    <label className={`pdp-color${rainbow || !value ? " is-rainbow" : ""}${selected ? " is-selected" : ""}`} style={rainbow || !value ? undefined : { background: value }}>
      <input type="color" aria-label={label} value={hexColor(value, "#ffffff")} onChange={event => onChange(event.target.value)} />
    </label>
  );
}

/* Rendering overlay, in the spirit of storefront-demo's sparkle loader. */
const PARTICLES = ["#FBBF24", "#A78BFA", "#34D399", "#60A5FA", "#F87171", "#FB923C"];
function RenderingOverlay() {
  return (
    <div className="pdp__rendering" role="status" aria-label="Updating preview">
      <div className="pdp__wand" aria-hidden="true">
        {PARTICLES.map((color, index) => {
          const angle = index * Math.PI * 2 / PARTICLES.length;
          return <i key={color} style={{ background: color, marginTop: 30 * Math.sin(angle), marginLeft: 30 * Math.cos(angle), animationDelay: `${index * 0.23}s` }} />;
        })}
        <Icon name="sparkle" size={30} />
      </div>
      <span>Updating preview</span>
    </div>
  );
}

/** Placeholder with the page's own layout, shown while the work and its base plate load. */
/** A grey bar standing in for one line of text, inside the real text element so spacing matches. */
const SkeletonText = ({ width }: { width: string }) => <span className="skeleton skeleton--text" style={{ width }} />;

/**
 * Placeholder with the loaded page's own elements and classes, so nothing moves
 * when the data arrives: only text, controls and images are replaced by grey shapes.
 */
function EasySkeleton() {
  return (
    <div className="site pdp-page">
      <SiteNav />
      <main className="pdp" aria-busy="true" aria-label="Loading the design">
        <div className="pdp__grid">
          <div className="pdp__media">
            <span className="skeleton skeleton--canvas" />
            <div className="pdp__thumbs">{[0, 1, 2, 3, 4].map(i => <span key={i} className="skeleton skeleton--thumb" />)}</div>
          </div>
          <div className="pdp__summary">
            <p className="eyebrow"><SkeletonText width="16em" /></p>
            <h1 className="pdp__title"><SkeletonText width="72%" /></h1>
            <div className="pdp__heading"><h2><SkeletonText width="13em" /></h2></div>
            <div className="pdp__panel">
              <span className="skeleton skeleton--free" />
              <div className="pdp-group">
                <h3 className="pdp-group__title"><SkeletonText width="8em" /></h3>
                <div className="pdp-field">
                  <div className="pdp-field__label"><strong><SkeletonText width="9em" /></strong></div>
                  <div className="pdp-palette">{[0, 1, 2, 3].map(i => <span key={i} className="skeleton skeleton--swatch" />)}</div>
                </div>
              </div>
              <div className="pdp-group">
                <h3 className="pdp-group__title"><SkeletonText width="5em" /></h3>
                <div className="pdp-field">
                  <div className="pdp-field__label"><strong><SkeletonText width="6em" /></strong></div>
                  <div className="pdp-photo">
                    <span className="skeleton skeleton--photo" />
                    <span className="pdp-photo__text"><SkeletonText width="95%" /><br /><SkeletonText width="60%" /></span>
                    <div className="pdp-photo__actions"><span className="skeleton skeleton--button" /></div>
                  </div>
                </div>
              </div>
            </div>
            <ul className="pdp__assurance">
              <li><span className="skeleton skeleton--icon" /><span><SkeletonText width="24em" /></span></li>
              <li><span className="skeleton skeleton--icon" /><span><SkeletonText width="20em" /></span></li>
            </ul>
          </div>
        </div>
      </main>
    </div>
  );
}

/* ---------- Page ---------- */

export function EasyCustomizer({ workId }: { workId: string }) {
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
  /** Latest rendered image of each view, so thumbnails show the personalized product once seen. */
  const [renders, setRenders] = useState<Record<string, string>>({});
  const rendererRef = useRef<PrintineSemiRendererHandle | null>(null);
  const sequence = useRef<Record<string, number>>({});

  // 1. Load the approved work.
  useEffect(() => {
    let cancelled = false;
    api<EasyContext>(`/api/easy-context/${encodeURIComponent(workId)}`)
      .then(loaded => { if (cancelled) return; setContext(loaded); setData(loaded.designData); })
      .catch(cause => { if (!cancelled) setLoadError(cause instanceof Error ? cause.message : "Could not load the design."); });
    return () => { cancelled = true; };
  }, [workId]);

  // 2. Re-render the preview shortly after the shopper stops changing things.
  useEffect(() => {
    const timer = window.setTimeout(() => setPreviewData(printable(data)), 250);
    return () => window.clearTimeout(timer);
  }, [data]);

  // Release the thumbnail images when leaving the page.
  const rendersRef = useRef(renders);
  rendersRef.current = renders;
  useEffect(() => () => Object.values(rendersRef.current).forEach(url => URL.revokeObjectURL(url)), []);

  // Controls come from the approved design, never from the shopper's copy.
  const fields = useMemo(() => context ? easyFields(context.designData) : [], [context]);
  const views = context?.basePlate.renders ?? [];
  const view = views[viewIndex];
  const preview = useMemo(() => view ? rendererView(view) : null, [view]);

  const report = useCallback((cause: unknown) => setMessage(cause instanceof Error ? cause.message : "Could not update the design."), []);
  const onRendered = useCallback(({ renderId, blob }: { renderId: string | number; blob: Blob }) => {
    setFirstRendered(true);
    setRenders(previous => {
      if (previous[renderId]) URL.revokeObjectURL(previous[renderId]);
      return { ...previous, [renderId]: URL.createObjectURL(blob) };
    });
  }, []);
  const onRenderError = useCallback((cause: unknown) => { setFirstRendered(true); report(cause); }, [report]);
  const step = (direction: 1 | -1) => setViewIndex(index => (index + direction + views.length) % views.length);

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
  if (!context || !preview || !view) return <EasySkeleton />;

  const background = backgroundRules(context.backgroundCustomized);
  const showBackground = background.enabled && (background.free || background.presets.length > 0);
  const activeBackground = Object.values(data).find(state => typeof state.color === "string" && state.color)?.color as string | undefined;
  const movingArea = moving && context.basePlate.areas.find(area => area.name === moving.areaName);
  // The product is shown under its Model name; the work title is the fallback.
  const title = context.modelName || displayTitle(context.title);

  // Fields grouped by print area, in design order, headed by the area's display name.
  const groups: { area: Area | undefined; fields: EasyField[] }[] = [];
  for (const field of fields) {
    const group = groups.find(item => item.fields[0].areaName === field.areaName);
    if (group) group.fields.push(field);
    else groups.push({ area: context.basePlate.areas.find(area => area.name === field.areaName), fields: [field] });
  }

  return (
    <div className="site pdp-page">
      <SiteNav />
      <main className="pdp">
        <div className="pdp__grid">
          {/* ---------- Gallery: the live preview of the selected view ---------- */}
          <section className="pdp__media" aria-label="Preview">
            <div className="pdp__stage">
              <PrintineSemiRenderer
                ref={rendererRef}
                className="pdp__render"
                render={preview}
                designData={previewData}
                alt={`${title}, view ${viewIndex + 1}`}
                onLoadingChange={setRendering}
                onRendered={onRendered}
                onError={onRenderError}
              />
              {/* The skeleton stays over the canvas until the first preview image is ready. */}
              {firstRendered ? null : <span className="skeleton skeleton--canvas pdp__stage-skeleton" aria-hidden="true" />}
              {/* Later, the previous image stays visible under a light overlay while a new view or edit renders. */}
              {rendering && firstRendered ? <RenderingOverlay /> : null}
              {views.length > 1 ? (
                <>
                  <button type="button" className="pdp__arrow pdp__arrow--prev" aria-label="Previous view" onClick={() => step(-1)}><Icon name="left" size={20} /></button>
                  <button type="button" className="pdp__arrow pdp__arrow--next" aria-label="Next view" onClick={() => step(1)}><Icon name="right" size={20} /></button>
                  <span className="pdp__count" aria-live="polite">{viewIndex + 1} / {views.length}</span>
                </>
              ) : null}
              <span className="pdp__live"><Icon name="eye" size={14} /> Live preview</span>
            </div>
            {views.length > 1 ? (
              <div className="pdp__thumbs" role="tablist" aria-label="Views">
                {views.map((item, index) => (
                  <button key={item.id} type="button" role="tab" aria-selected={index === viewIndex} aria-label={`View ${index + 1}`}
                    className={index === viewIndex ? "is-active" : ""} onClick={() => setViewIndex(index)}>
                    <img src={renders[item.id] ?? item.preview_image ?? item.image} alt="" draggable={false} />
                  </button>
                ))}
              </div>
            ) : null}
          </section>

          {/* ---------- Summary: product info and the personalization form ---------- */}
          <div className="pdp__summary">
            <p className="eyebrow">Printine · Designer collection</p>
            <h1 className="pdp__title">{title}</h1>

            <div className="pdp__heading">
              <h2>Personalize this design</h2>
            </div>

            <section className="pdp__panel" aria-label="Personalize">
              <span className="pdp__free"><Icon name="sparkle" size={14} /> Free personalization</span>

              {showBackground ? (
                <div className="pdp-group">
                  <h3 className="pdp-group__title">Background</h3>
                  <div className="pdp-field">
                    <div className="pdp-field__label"><strong>Background color</strong></div>
                    <div className="pdp-palette">
                      <button type="button" className="pdp-palette__unset" aria-label="No background color" aria-pressed={!activeBackground} onClick={() => setBackground("")} />
                      {background.presets.map(color => (
                        <button key={color} type="button" style={{ background: color }} aria-label={`Use ${color}`}
                          aria-pressed={activeBackground?.toLowerCase() === color.toLowerCase()} onClick={() => setBackground(color)} />
                      ))}
                      {background.free ? (() => {
                        // A custom color fills the picker; a preset (or none) leaves it as the rainbow "any color" swatch.
                        const custom = Boolean(activeBackground) && !background.presets.some(color => color.toLowerCase() === activeBackground!.toLowerCase());
                        return <ColorDot rainbow={!custom} selected={custom} label="Custom background color" value={activeBackground} onChange={setBackground} />;
                      })() : null}
                    </div>
                  </div>
                </div>
              ) : null}

              {groups.map(group => (
                <div className="pdp-group" key={group.fields[0].areaName}>
                  <h3 className="pdp-group__title">{group.area?.display_name || group.fields[0].areaName}</h3>
                  {group.fields.map(field => {
                    const key = `${field.areaName}:${field.id}`;
                    const object = currentObject(data, field);
                    const config = field.config;
                    const fonts = fontChoices(field);
                    const fixedTexts = textOptions(field);
                    const imageOptions = options(field);
                    const fontIndex = fonts.findIndex(font => Object.entries(font.patch).every(([name, value]) => String(object[name] ?? "") === String(value ?? "")));
                    const text = drafts[key] ?? String(object.text ?? "");
                    const maxCount = Number(config.maxCount) || 0;
                    const moveButton = config.moveable === true
                      ? <button type="button" className="pdp-field__move" onClick={() => setMoving(field)} disabled={pending > 0}><Icon name="move" size={14} /> Move</button> : null;
                    return (
                      <div className="pdp-field" key={key}>
                        <div className="pdp-field__label">
                          <strong>{field.label}</strong>
                          {field.type === "text" && maxCount && !fixedTexts.length ? <span className="pdp-field__count">{text.length}/{maxCount}</span> : null}
                          {field.type === "text" ? moveButton : null}
                        </div>
                        {config.description ? <p className="pdp-field__hint">{String(config.description)}</p> : null}

                        {field.type === "text" ? (fixedTexts.length ? (
                          <select value={String(object.text ?? "")} onChange={event => void changeText(field, { text: event.target.value })}>
                            {fixedTexts.map(option => <option key={option} value={option}>{option}</option>)}
                          </select>
                        ) : (
                          <textarea rows={2} maxLength={maxCount || undefined} placeholder={String(config.hintText || "")} value={text}
                            onChange={event => { const next = event.target.value; setDrafts(previous => ({ ...previous, [key]: next })); void changeText(field, { text: next }); }} />
                        )) : imageOptions.length ? (
                          <div className="pdp-options">
                            {imageOptions.map((option, index) => (
                              <button key={index} type="button" aria-pressed={object.src === option.value}
                                onClick={() => change(field, { src: option.value, originSrc: option.value, fullSizeSrc: option.fullSizeSrc || option.value,
                                  ...(option.thumbnailScale ? { thumbnailScale: option.thumbnailScale } : {}) })}>
                                <img src={String(option.thumbnailUrl || option.value)} alt={String(option.label || option.name || `Option ${index + 1}`)} />
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="pdp-photo">
                            {object.src ? <img src={String(object.src)} alt="" /> : <span className="pdp-photo__empty">Photo</span>}
                            <span className="pdp-photo__text">Use your own photo. It fills the same frame.</span>
                            <div className="pdp-photo__actions">
                              {moveButton}
                              <label className={`pdp-photo__replace${pending > 0 ? " is-disabled" : ""}`}>
                                <Icon name="upload" size={14} /> Replace
                                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={pending > 0}
                                  onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void replaceImage(field, file); }} />
                              </label>
                            </div>
                          </div>
                        )}

                        {(field.type === "text" && fonts.length) || colorEditable(field) ? (
                          <div className="pdp-field__style">
                            {field.type === "text" && fonts.length ? (
                              <select aria-label={`${field.label} font`} value={fontIndex < 0 ? "" : String(fontIndex)}
                                onChange={event => { const font = fonts[Number(event.target.value)]; if (font) void changeText(field, font.patch); }}>
                                {fontIndex < 0 ? <option value="">{String(object.fontFamily || "Font")}</option> : null}
                                {fonts.map((font, index) => <option key={index} value={index}>{font.label}</option>)}
                              </select>
                            ) : <span className="pdp-field__style-label">Color</span>}
                            {colorEditable(field) ? (
                              <ColorDot label={`${field.label} color`} value={hexColor(object.fill)}
                                onChange={fill => field.type === "text" ? void changeText(field, { fill }) : change(field, { fill })} />
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ))}

              {!fields.length && !showBackground ? <p className="pdp-field__hint">This design has no customizable elements.</p> : null}
            </section>

            <ul className="pdp__assurance">
              <li><Icon name="eye" size={16} /> The preview is rendered in your browser as you edit</li>
              <li><Icon name="lock" size={16} /> Only what the designer unlocked can change</li>
            </ul>
          </div>
        </div>
      </main>

      {/* Move: an interaction canvas for one print area; only `moveable` objects can be dragged. */}
      {moving && movingArea ? (
        <div className="pdp-move" role="dialog" aria-modal="true" aria-label={`Move ${moving.label}`}>
          <div className="pdp-move__panel">
            <header className="pdp-move__head">
              <div>
                <strong>Move {moving.label}</strong>
                <span>Drag, resize or rotate it inside {movingArea.display_name || movingArea.name}.</span>
              </div>
              <button type="button" className="button button--primary" onClick={() => setMoving(null)}>Done</button>
            </header>
            <PrintineSemiInteractEditor
              key={`${moving.areaName}:${moving.id}`}
              className="pdp-move__canvas"
              viewArea={movingArea}
              viewState={data[moving.areaName]}
              activeObjectId={moving.id}
              onChange={state => setData(previous => ({ ...previous, [moving.areaName]: mergeMovement(previous[moving.areaName], state) }))}
              acquireResources={sources => rendererRef.current
                ? rendererRef.current.acquireResources(sources) : Promise.reject(new Error("The preview is still loading."))}
            />
          </div>
        </div>
      ) : null}

      <div className="toasts" aria-live="polite">
        {message ? <p role="alert" className="toast toast--error" onClick={() => setMessage("")}>{message}</p> : null}
      </div>
    </div>
  );
}
