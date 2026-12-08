"use client";

import { useCallback, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { BasePlate } from "@printine/pod-editor";
import { rendererView } from "@/lib/renderer-view";

const PrintineSemiRenderer = dynamic(
  () => import("@printine/pod-editor/semi-renderer").then(module => module.PrintineSemiRenderer),
  { ssr: false },
);

type View = BasePlate["renders"][number];
type DesignData = Record<string, Record<string, unknown>>;
type Job = { id: string; view: View; designData: DesignData; resolve: (blob: Blob) => void; reject: (error: Error) => void; timer: number };

/**
 * Renders a design onto one product view in the browser, one view at a time.
 * Used for onRenderPreview (full-screen 2D preview) and as the save preview
 * when the editor provides no previewBlob. Mount `element` anywhere.
 *
 * colorMode: "placement" (Full Custom) colors each print area separately;
 * "global" (semi-custom default) uses one background color for the view.
 */
export function useLocalRenderer(colorMode: "placement" | "global" = "placement") {
  const queue = useRef<Job[]>([]);
  const current = useRef<Job | null>(null);
  const [job, setJob] = useState<Job | null>(null);

  const next = useCallback(() => {
    current.current = queue.current.shift() ?? null;
    setJob(current.current);
  }, []);

  const finish = useCallback((id: string, result: Blob | Error) => {
    const active = current.current;
    if (!active || active.id !== id) return;
    window.clearTimeout(active.timer);
    if (result instanceof Error) active.reject(result); else active.resolve(result);
    next();
  }, [next]);

  const render = useCallback((view: View, designData: DesignData) => new Promise<Blob>((resolve, reject) => {
    const id = crypto.randomUUID();
    const timer = window.setTimeout(() => finish(id, new Error("Rendering the preview took too long.")), 60_000);
    queue.current.push({ id, view: rendererView(view), designData, resolve, reject, timer });
    if (!current.current) next();
  }), [finish, next]);

  const element = job ? (
    <div className="render-capture" aria-hidden="true">
      <PrintineSemiRenderer
        key={job.id}
        render={job.view}
        designData={job.designData}
        colorMode={colorMode}
        onRendered={({ blob }) => finish(job.id, blob)}
        onError={error => finish(job.id, error)}
      />
    </div>
  ) : null;

  return { render, element };
}
