# @printine/pod-editor integration example

A minimal Next.js store that embeds [`@printine/pod-editor`](https://www.npmjs.com/package/@printine/pod-editor), the Printine product designer, and shows both ways to personalize print-on-demand products:

- **Full Custom**: the complete `PrintineDesigner` editor. Open it with a Model ID and shoppers design every print area themselves, with a live mockup beside the canvas. This app provides everything the editor asks the host for: photo uploads, "My images", the font/shape/clipart library proxy, preset colors and the full-screen 2D preview.
- **Semi-custom**: `PrintineSemiRenderer` + `PrintineSemiInteractEditor`. Open it with an approved design work ID and shoppers change only the text, photos, colors, positions and background color the designer unlocked. The form is built by this app from the design data; the preview renders in the browser.

See a complete storefront built on the same SDK at [demo.printine.dev](https://demo.printine.dev/), and the Printine developer docs at [developers.printine.dev](https://developers.printine.dev/).

## Getting started

Requires Node.js 22+ and npm.

```bash
npm install
cp .env.example .env   # then set PRINTINE_APP_KEY
npm run dev
```

Open http://localhost:3000. The home page links to both demos; the demo Model ID and design work ID are at the top of `app/page.tsx`. Replace them with your own, or open a page directly:

```
/design/<modelId>                      Full Custom, first variant of the Model
/design/<modelId>?variant=<variantId>  Full Custom, a specific variant
/easy/<workId>                         Semi-custom (the work must use easy_customize mode)
```

### Environment variables

| Variable | Description |
| --- | --- |
| `PRINTINE_APP_KEY` | Printine App key. Used on the server only; never expose it with a `NEXT_PUBLIC_` prefix. |
| `PRINTINE_API_BASE_URL` | Printine Gateway origin. Defaults to `https://api.printine.dev`. |
| `APP_ORIGIN` | The exact origin the browser opens this app at. Asset URLs handed to the SDK point here. |

The App key needs these scopes:

| Scope | Used for |
| --- | --- |
| `models:read` | Full Custom: Models and base plate assets |
| `assets:read` | Full Custom: fonts, shapes and clipart |
| `designs:read` | Semi-custom: design works and their assets |

## How Full Custom works

```
Browser                                  This app (server)                     Printine Gateway
───────                                  ─────────────────                     ────────────────
Designer.tsx ── GET /api/base-plate/{id} ─▶ read Model + manifest ───────────▶ /v1/models/{id}[/manifest]
             ◀─ { basePlate, variantId } ── manifest → basePlate (lib/model.ts)
PrintineDesigner
  ├─ base plate SVGs / mockup layers ─ GET /api/model-assets/... ─▶ manifest files only ─▶ /v1/models/{id}/assets/...
  ├─ fonts / shapes / clipart ──────── GET /api/v1/editor/* ─────▶ relay, rewrite file URLs ─▶ /api/v1/editor/*
  ├─ adapters.uploadImage ──────────── POST /api/uploads
  ├─ adapters.assets ───────────────── GET /api/uploads, DELETE /api/uploads/{id}
  ├─ adapters.library.colors ───────── PRESET_COLORS constant
  ├─ onRenderPreview ───────────────── each view rendered in the browser with PrintineSemiRenderer
  └─ onSave ────────────────────────── back to the home page
```

## How semi-custom works

```
Browser                                  This app (server)                     Printine Gateway
───────                                  ─────────────────                     ────────────────
EasyCustomizer.tsx ─ GET /api/easy-context/{workId} ─▶ read work + customization context ─▶ /v1/design-products/{id}[/customization-context]
                   ◀─ { basePlate, designData, backgroundCustomized }
                      asset paths rewritten to /api/easy-assets/..., manifest → basePlate
  ├─ images / fonts ── GET /api/easy-assets/... ─────────────────────▶ /v1/design-products/{id}/customization-assets/...
  ├─ form ──────────── built from each object's customConfig (lib/easy.ts)
  ├─ edit text ─────── rendererRef.updateText() re-fits it, then the result is merged into designData
  ├─ replace photo ─── POST /api/uploads, then cover-fit into the original frame
  ├─ move ──────────── PrintineSemiInteractEditor; only moveable objects can be dragged
  └─ preview ───────── PrintineSemiRenderer, re-rendered 250 ms after designData changes
```

## Project structure

| Path | Purpose |
| --- | --- |
| `components/Designer.tsx` | **Full Custom, start here**: loads the base plate, implements the adapters and callbacks, mounts `PrintineDesigner` |
| `components/EasyCustomizer.tsx` | **Semi-custom, start here**: loads the work, builds the form, edits text/photos/colors/background, move, preview |
| `lib/easy.ts` | Semi-custom rules: finds editable elements from `customConfig`, synced edits, photo cover-fit, merging moves |
| `lib/design-product.ts` | Reads a design work and its customization context, rewrites asset URLs, builds `basePlate` |
| `lib/model.ts` | Reads a Model and its manifest, and turns the manifest into the SDK's `basePlate` |
| `lib/printine.ts` | Server-side Gateway requests with the App key |
| `lib/renderer-view.ts` | Prepares a base plate view for `PrintineSemiRenderer` |
| `lib/storage.ts` | File-based storage under `./data` for uploads |
| `components/useLocalRenderer.tsx` | Renders a design onto product views in the browser, for the Full Custom 2D preview |
| `app/page.tsx`, `public/screens/` | Home page and its screenshots, taken from this app |
| `app/api/base-plate/[modelId]` | `basePlate`, variant ID and product display info |
| `app/api/model-assets/...` | Model image proxy (base plate SVGs, mockup layers) |
| `app/api/v1/editor/[...path]` | Asset library proxy the SDK requests by default (the path is fixed) |
| `app/api/easy-context/[workId]`, `app/api/easy-assets/...` | Semi-custom context and design work asset proxy |
| `app/api/uploads`, `app/api/files` | Uploads / "My images", and serving stored files |

## Full Custom integration notes

- **Browser only**: in Next.js, load the editor with `next/dynamic(..., { ssr: false })`; `'use client'` alone is not enough.
- **`productId` is the variant ID**, returned as `variant_id` in the design data.
- **Keep references stable**: wrap `basePlate`, `adapters` and callbacks in `useMemo` / `useCallback`, since a new reference restarts editor initialization. Change the `key` when switching Model or variant.
- **Show the editor's own loading screen**: while the base plate loads, the example mounts `PrintineDesigner` with `loading` and a stand-in base plate (an `id` and one area), then swaps in the real one.
- **Complete URLs**: URLs returned by uploads and "My images" must load directly in the browser; the example completes them with `new URL(url, origin)`.
- **Report host errors, then throw**: when an adapter fails, show the error first, then throw or reject. The SDK restores its loading state without showing another message.
- **`onSave` and the leave prompt**: the editor asks "Leave site?" whenever the page unloads. The example's `onSave` returns to the home page and skips that prompt for this one navigation; going back, reloading or closing the tab still asks.
- **"My designs" templates are optional**: without `adapters.templates` the editor hides "Save as design".
- **Asset library proxy**: the SDK requests `/api/v1/editor/fonts`, `/shapes` and `/clipart-categories` from the page's origin, and file URLs must point back at this proxy. Set `APP_ORIGIN` to the origin the browser actually uses.

## Semi-custom integration notes

- **The host builds the form**: the SDK has no semi-custom form. What can change, and how, comes from each object's `customConfig` in the design data (fields are described at the top of `lib/easy.ts`). Build the form from the work's original data, not from the shopper's edited copy.
- **Change text with `updateText()`**: setting `text` alone keeps the old width. `updateText()` returns the re-fitted geometry to merge back into the object; pass the font too so it measures with the right one.
- **Objects that share a `syncKey` change together**, such as the same name on the front and back.
- **New photos keep the layout**: they cover-fit and center in the original image frame.
- **Complete asset URLs**: the renderer loads images and fonts in a Worker, so the server returns absolute URLs based on `APP_ORIGIN`.
- **Light entry point**: import from `@printine/pod-editor/semi-renderer` to avoid loading the full editor, Pixi or Babylon.

## Documentation

- npm package: [@printine/pod-editor](https://www.npmjs.com/package/@printine/pod-editor)
- SDK docs shipped with the package: `node_modules/@printine/pod-editor/docs/`
- Printine developer docs: [developers.printine.dev](https://developers.printine.dev/)

## License

[MIT](LICENSE) © Printine
