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
| `lib/storage/` | Upload storage behind one interface: R2 + D1 on Cloudflare (`cloudflare.ts`), `./data` in `npm run dev` (`local.ts`) |
| `lib/visitor.ts` | Anonymous visitor ID cookie that scopes "My images" to each browser |
| `components/useLocalRenderer.tsx` | Renders a design onto product views in the browser, for the Full Custom 2D preview |
| `app/page.tsx`, `public/screens/` | Home page and its screenshots, taken from this app |
| `app/api/base-plate/[modelId]` | `basePlate`, variant ID and product display info |
| `app/api/model-assets/...` | Model image proxy (base plate SVGs, mockup layers) |
| `app/api/v1/editor/[...path]` | Asset library proxy the SDK requests by default (the path is fixed) |
| `app/api/easy-context/[workId]`, `app/api/easy-assets/...` | Semi-custom context and design work asset proxy |
| `app/api/uploads`, `app/api/files` | Uploads / "My images", and serving stored files |
| `wrangler.example.jsonc`, `open-next.config.ts`, `migrations/` | Cloudflare Workers config template, OpenNext adapter config, D1 schema |

## Deploy to Cloudflare

The app runs on Cloudflare Workers through the [OpenNext adapter](https://opennext.js.org/cloudflare). Uploaded images go to an R2 bucket and the "My images" list to a D1 database; `lib/storage/` picks them up automatically when the bindings exist.

### Configure

`wrangler.example.jsonc` is a template. Copy it to `wrangler.jsonc`, which is git-ignored so your Worker name, domain and resource names stay out of the repository, and fill in your own values:

```bash
cp wrangler.example.jsonc wrangler.jsonc
```

### Preview locally in the Workers runtime

```bash
cp .dev.vars.example .dev.vars   # then set PRINTINE_APP_KEY
npm run db:migrate:local         # create the local D1 table
npm run preview                  # build and serve at http://localhost:8787
```

R2 and D1 are emulated locally under `.wrangler/`; no Cloudflare account is needed.

### First deployment

```bash
npx wrangler login
npx wrangler secret put PRINTINE_APP_KEY
npm run deploy    # build, deploy, then apply the D1 migrations
```

The first deploy creates the R2 bucket and the D1 database named in `wrangler.jsonc` if they do not exist yet, and binds them; later deploys reuse them. R2 has to be enabled once for the account in the Cloudflare dashboard. The D1 entry has no `database_id`, so no account-specific ID is needed; when you deploy from your own machine, Wrangler offers to write the new ID into `wrangler.jsonc`, which you can keep or discard.

Without `routes` the Worker is served at its `workers.dev` address. To use your own domain, add a route marked `custom_domain`; Cloudflare then creates its DNS record and certificate. Asset URLs follow whichever address the site is opened at, so nothing else needs to change.

### Deploy from GitHub

To deploy on every push, connect the repository in the Cloudflare dashboard (Workers & Pages → Create → Import a repository) and use:

| Setting | Value |
| --- | --- |
| Build command | `printf '%s' "$WRANGLER_CONFIG" > wrangler.jsonc && npx opennextjs-cloudflare build` |
| Deploy command | `npx opennextjs-cloudflare deploy && npm run db:migrate` |
| Build variable | `WRANGLER_CONFIG`: the full contents of your `wrangler.jsonc` |

The repository has no `wrangler.jsonc`, so the build writes it from the `WRANGLER_CONFIG` build variable. Add `PRINTINE_APP_KEY` as a secret under the Worker's Settings → Variables and Secrets. The R2 bucket and D1 database are created by the first deploy.

## Full Custom integration notes

- **Browser only**: in Next.js, load the editor with `next/dynamic(..., { ssr: false })`; `'use client'` alone is not enough.
- **`productId` is the variant ID**, returned as `variant_id` in the design data.
- **Keep references stable**: wrap `basePlate`, `adapters` and callbacks in `useMemo` / `useCallback`, since a new reference restarts editor initialization. Change the `key` when switching Model or variant.
- **Show the editor's own loading screen**: while the base plate loads, the example mounts `PrintineDesigner` with `loading` and a stand-in base plate (an `id` and one area), then swaps in the real one.
- **Complete URLs**: URLs returned by uploads and "My images" must load directly in the browser; the example completes them with `new URL(url, origin)`.
- **Report host errors, then throw**: when an adapter fails, show the error first, then throw or reject. The SDK restores its loading state without showing another message.
- **`onSave` and the leave prompt**: the editor asks "Leave site?" whenever the page unloads. The example's `onSave` returns to the home page and skips that prompt for this one navigation; going back, reloading or closing the tab still asks.
- **"My images" belongs to the shopper**: each browser gets an anonymous visitor ID cookie (`lib/visitor.ts`), and the list and delete routes only touch that visitor's images. With accounts, use the signed-in user's ID instead.
- **"My designs" templates are optional**: without `adapters.templates` the editor hides "Save as design".
- **Asset library proxy**: the SDK requests `/api/v1/editor/fonts`, `/shapes` and `/clipart-categories` from the page's origin, and file URLs must point back at this proxy. The example rewrites them to the origin of the incoming request, so they match whatever address the site is opened at.

## Semi-custom integration notes

- **The host builds the form**: the SDK has no semi-custom form. What can change, and how, comes from each object's `customConfig` in the design data (fields are described at the top of `lib/easy.ts`). Build the form from the work's original data, not from the shopper's edited copy.
- **Change text with `updateText()`**: setting `text` alone keeps the old width. `updateText()` returns the re-fitted geometry to merge back into the object; pass the font too so it measures with the right one.
- **Objects that share a `syncKey` change together**, such as the same name on the front and back.
- **New photos keep the layout**: they cover-fit and center in the original image frame.
- **Complete asset URLs**: the renderer loads images and fonts in a Worker, so the server returns absolute URLs built from the origin of the incoming request.
- **Light entry point**: import from `@printine/pod-editor/semi-renderer` to avoid loading the full editor, Pixi or Babylon.

## Documentation

- npm package: [@printine/pod-editor](https://www.npmjs.com/package/@printine/pod-editor)
- SDK docs shipped with the package: `node_modules/@printine/pod-editor/docs/`
- Printine developer docs: [developers.printine.dev](https://developers.printine.dev/)

## License

[MIT](LICENSE) © Printine
