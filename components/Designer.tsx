"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type {
  BasePlate, DesignerAdapters, DesignerAsset, DesignerError, DesignerImageUploadResult, DesignerPage,
  DesignerProductInfo, DesignerRenderPreviewInput, SemiCustomBackground,
} from "@printine/pod-editor";
import "@printine/pod-editor/styles.css";
import { useLocalRenderer } from "./useLocalRenderer";

// The editor needs the DOM: load it in the browser only.
// While its code downloads, a blank white screen matches the editor's own white loading screen.
const PrintineDesigner = dynamic(() => import("@printine/pod-editor").then(module => module.PrintineDesigner), {
  ssr: false,
  loading: () => <div className="designer-boot" />,
});

type EditorContext = { modelId: string; version: number; variantId: string; basePlate: BasePlate; productInfo: DesignerProductInfo };
type SavedDesign = {
  id: string; modelId: string; modelVersion: number; variantId: string;
  designData: Record<string, Record<string, unknown>>; backgroundCustomized?: SemiCustomBackground;
};
type DesignData = Record<string, Record<string, unknown>>;

/**
 * Stand-in base plate for the loading screen. With `loading` the editor shows its own
 * loading screen and does not initialize, but it still checks for an id and one area.
 */
const LOADING_BASE_PLATE = { id: "loading", areas: [{}] } as unknown as BasePlate;

/** Preset colors for the color pickers (adapters.library.colors). Host-owned; could come from an API. */
const PRESET_COLORS = ["#FFFFFF", "#000000", "#E11D48", "#F97316", "#FACC15", "#22C55E", "#0EA5E9", "#6366F1", "#A855F7"];

/** fetch() that returns JSON or throws the API's error message. */
async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, credentials: "same-origin", cache: "no-store" });
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status}).`);
  return body as T;
}

/** The SDK needs complete URLs; this app's APIs return same-origin paths. */
const absolute = (url: string) => new URL(url, window.location.origin).toString();

export function Designer({ modelId, variantId, designId }: { modelId: string; variantId?: string; designId?: string }) {
  const [context, setContext] = useState<EditorContext | null>(null);
  const [saved, setSaved] = useState<SavedDesign | null>(null);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const { render, element: rendererElement } = useLocalRenderer();
  const previewUrls = useRef<string[]>([]);

  // 1. Load the saved design (if reopening one), then the base plate of its Model version.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const design = designId ? await api<SavedDesign>(`/api/designs/${encodeURIComponent(designId)}`) : null;
      if (design && design.modelId !== modelId) throw new Error("This design belongs to a different Model.");
      const query = new URLSearchParams();
      const variant = design?.variantId ?? variantId;
      if (variant) query.set("variant", variant);
      if (design) query.set("version", String(design.modelVersion));
      const loaded = await api<EditorContext>(`/api/base-plate/${encodeURIComponent(modelId)}?${query}`);
      if (!cancelled) { setSaved(design); setContext(loaded); }
    })().catch(cause => { if (!cancelled) setLoadError(cause instanceof Error ? cause.message : "Could not open the editor."); });
    return () => { cancelled = true; };
  }, [modelId, variantId, designId]);

  useEffect(() => () => previewUrls.current.forEach(url => URL.revokeObjectURL(url)), []);

  // The editor asks "Leave site?" on every page exit. After Done that question makes no
  // sense, so `leavingAfterDone` lets this capture listener, which runs before the editor's
  // own listener, stop it. Back, reload and closing the tab still ask.
  const leavingAfterDone = useRef(false);
  useEffect(() => {
    const skipPrompt = (event: Event) => { if (leavingAfterDone.current) event.stopImmediatePropagation(); };
    window.addEventListener("beforeunload", skipPrompt, { capture: true });
    return () => window.removeEventListener("beforeunload", skipPrompt, { capture: true });
  }, []);

  /** Host-side errors: show them, then rethrow so the SDK resets its loading state. */
  const fail = useCallback((cause: unknown): never => {
    setMessage(cause instanceof Error ? cause.message : "Something went wrong.");
    throw cause;
  }, []);

  // 2. Adapters. Keep this object stable: a new reference restarts editor initialization.
  const adapters = useMemo<DesignerAdapters>(() => ({
    // Upload button; also used to persist pasted/generated images (design-data) and template previews.
    uploadImage: async ({ file, purpose, metadata }) => {
      const form = new FormData();
      form.set("file", file);
      form.set("purpose", purpose);
      if (metadata) form.set("metadata", JSON.stringify(metadata));
      const result = await api<DesignerImageUploadResult>("/api/uploads", { method: "POST", body: form }).catch(fail);
      return { ...result, url: absolute(result.url) };
    },
    // "My images"
    assets: {
      list: async ({ page, pageSize }) => {
        const data = await api<DesignerPage<DesignerAsset>>(`/api/uploads?page=${page}&pageSize=${pageSize}`).catch(fail);
        return { ...data, items: data.items.map(item => ({ ...item, url: absolute(item.url) })) };
      },
      remove: async ({ id }) => { await api(`/api/uploads/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(fail); },
    },
    // No `templates`: the editor then hides "My designs" and "Save as design".
    // Fonts, shapes and clipart are omitted on purpose: the SDK then reads
    // this app's /api/v1/editor/* proxy. Colors have no default source.
    library: {
      colors: { list: async () => PRESET_COLORS },
    },
  }), [fail]);

  // 3. Full-screen 2D preview when the editor has no live preview image: render every view locally.
  const renderPreview = useCallback(async (input: DesignerRenderPreviewInput) => {
    if (!context) throw new Error("The editor is not ready.");
    const designData = input.design_data as DesignData;
    const blobs: Blob[] = [];
    for (const view of context.basePlate.renders) blobs.push(await render(view, designData));
    previewUrls.current.forEach(url => URL.revokeObjectURL(url));
    previewUrls.current = blobs.map(blob => URL.createObjectURL(blob));
    return previewUrls.current;
  }, [context, render]);

  // 4. Done: this demo does not keep designs, so it just goes back to the home page.
  // The promise never resolves: the page is unloading, and the editor keeps its saving state until then.
  const save = useCallback(() => {
    leavingAfterDone.current = true;
    window.location.href = "/";
    return new Promise<void>(() => {});
  }, []);

  const onError = useCallback((error: DesignerError) => {
    console.error("[PrintineDesigner]", error.code, error.cause);
    setMessage(`${error.message} (${error.code})`);
  }, []);
  const onEvent = useCallback((event: { name: string }) => console.info("[PrintineDesigner]", event.name), []);
  // Navigate straight away; the editor's own "Leave site?" prompt asks the shopper to confirm.
  const onClose = useCallback(() => { window.location.href = "/"; }, []);

  if (loadError) return <main className="status"><h1>Could not open the editor</h1><p>{loadError}</p><a href="/">Back</a></main>;
  if (!context) return <PrintineDesigner key="loading" productId={variantId ?? ""} basePlate={LOADING_BASE_PLATE} loading />;

  return (
    <>
      <PrintineDesigner
        key={`${context.modelId}@${context.version}:${context.variantId}:${saved?.id ?? "new"}`}
        productId={context.variantId}
        basePlate={context.basePlate}
        productInfo={context.productInfo}
        initialDesignData={saved?.designData}
        initialBackgroundCustomized={saved?.backgroundCustomized}
        adapters={adapters}
        locale="en-US"
        onSave={save}
        onRenderPreview={renderPreview}
        onClose={onClose}
        onError={onError}
        onEvent={onEvent}
      />
      {rendererElement}
      <div className="toasts" aria-live="polite">
        {message ? <p role="alert" className="toast toast--error" onClick={() => setMessage("")}>{message}</p> : null}
      </div>
    </>
  );
}
