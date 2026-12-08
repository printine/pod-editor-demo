import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import RevealOnScroll from "@/components/RevealOnScroll";

/** Demo IDs, fixed for now. Full Custom needs a published Model; semi-custom an easy_customize design work. */
const FULL_CUSTOM_MODEL_ID = "mdl_89d74fea53dc4426"; // running shoes
const SEMI_CUSTOM_WORK_ID = "prd_1f74d28d73b447e39117"; // leather notebook sleeve, puppy illustration

const SITE_URL = "https://www.printine.dev";
const DEVELOPERS_URL = "https://developers.printine.dev/";
const NPM_URL = "https://www.npmjs.com/package/@printine/pod-editor";
const GITHUB_URL = "https://github.com/printine/pod-editor-demo";
/** The full demo store built on the SDK. */
const STORE_URL = "https://demo.printine.dev/";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const FULL_HREF = `/design/${FULL_CUSTOM_MODEL_ID}`;
const SEMI_HREF = `/easy/${SEMI_CUSTOM_WORK_ID}`;

/* ---------- Icons (inline, stroke-based) ---------- */

const ICONS: Record<string, ReactNode> = {
  text: <path d="M5 7V5h14v2M12 5v14M9 19h6" />,
  image: <><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></>,
  shapes: <><circle cx="7.5" cy="7.5" r="3.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /><path d="M17 3.5 20.5 10h-7z" /><path d="M4 14.5h6v6H4z" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.9 1.4-1.9-.3-1 .3-2.1 1.4-2.1H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10.5" cy="7.5" r="1" /><circle cx="15" cy="8" r="1" /></>,
  browser: <><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M3 9h18M6.5 6.5h.01M9 6.5h.01" /></>,
  server: <><rect x="3" y="4" width="18" height="7" rx="2" /><rect x="3" y="13" width="18" height="7" rx="2" /><path d="M7 7.5h.01M7 16.5h.01" /></>,
  cloud: <path d="M7 18.5a4.5 4.5 0 0 1-.4-9A6 6 0 0 1 18 9.5a4.5 4.5 0 0 1 .5 9z" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  bag: <><path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z" /><path d="M9 10V7a3 3 0 0 1 6 0v3" /></>,
};

/** Filled brand marks for the external links. */
const NpmMark = () => (
  <svg className="icon" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M1.76 0C.79 0 0 .79 0 1.76v20.48C0 23.21.79 24 1.76 24h20.48c.97 0 1.76-.79 1.76-1.76V1.76C24 .79 23.21 0 22.24 0zM5.13 5.32l13.84.02-.01 13.84H15.5l.01-10.39h-3.46l-.01 10.38H5.11z" />
  </svg>
);
const GithubMark = () => (
  <svg className="icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M8 0c4.42 0 8 3.58 8 8a8.01 8.01 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A8 8 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
  </svg>
);

function Icon({ name, size = 20 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

/** Staggered entrance delay, read by the `.rise` animation. */
const delay = (i: number) => ({ "--i": i }) as CSSProperties;

/* ---------- Content ---------- */

const FEATURES = [
  { icon: "text", title: "Text", text: "Add lines of text and style them with the editor’s font library.", tint: "#eef0fb", color: "#3540a5" },
  { icon: "image", title: "Photos", text: "Upload new photos or reuse earlier ones from “My images”.", tint: "#fff1e6", color: "#d9631e" },
  { icon: "shapes", title: "Shapes & clipart", text: "Drop in ready-made shapes and clipart from a shared library.", tint: "#e6f8f9", color: "#11878f" },
  { icon: "eye", title: "Live mockups", text: "Every change shows up on realistic product views right away.", tint: "#eaf2ff", color: "#2563eb" },
];

const MODES = [
  {
    id: "full-custom",
    index: "01",
    name: "Full Custom",
    title: "A complete designer for every print area",
    text: "Shoppers start from a blank product and design each print area themselves, with a live mockup beside the canvas.",
    image: "/screens/full-editor.jpg",
    imageWidth: 1440,
    imageHeight: 900,
    imageAlt: "The Full Custom editor with a photo placed on the right shoe and a live mockup preview",
    features: [
      "Text, photos, shapes and clipart on every print area",
      "Live 2D mockup while editing, plus a full-screen preview",
      "Upload photos and reuse them from “My images”",
      "Undo, redo, layers and zoom, like a desktop design tool",
    ],
    href: FULL_HREF,
  },
  {
    id: "semi-custom",
    index: "02",
    name: "Semi-custom",
    title: "Personalize an approved design",
    text: "A designer prepares the artwork; shoppers change what it allows in a simple form next to a live preview.",
    image: "/screens/semi-editor.jpg",
    imageWidth: 1200,
    imageHeight: 730,
    imageAlt: "The semi-custom page: a leather notebook sleeve with a live preview and view thumbnails on the left, and background color and photo controls on the right",
    features: [
      "Swap the photos, text, colors and positions the designer unlocked",
      "A form built from each element’s customConfig",
      "Background color from presets or a free color picker",
      "New photos fill the original frame; text re-fits as you type",
    ],
    href: SEMI_HREF,
  },
];

const FLOW = [
  { icon: "browser", title: "Browser", text: "SDK components draw the canvas and the mockups, and call this app for data, uploads and saving." },
  { icon: "server", title: "Your server", text: "A few route handlers add the App key, load what the editor needs and serve it from your own origin." },
  { icon: "cloud", title: "Printine", text: "Product Models, approved design works and the font, shape and clipart library." },
];

/** What this app implements for the SDK, and where. */
const HOST_APIS = [
  { what: "Base plate (print areas and mockup views)", how: "basePlate", route: "/api/base-plate/{modelId}" },
  { what: "Model images", how: "URLs inside basePlate", route: "/api/model-assets/…" },
  { what: "Fonts, shapes and clipart", how: "requested by the SDK itself", route: "/api/v1/editor/*" },
  { what: "Photo upload and “My images”", how: "adapters.uploadImage, adapters.assets", route: "/api/uploads" },
  { what: "Preset colors", how: "adapters.library.colors", route: "constant in the page" },
  { what: "Full-screen 2D preview", how: "onRenderPreview", route: "rendered in the browser" },
  { what: "Semi-custom design work and its files", how: "fetched by the page", route: "/api/easy-context, /api/easy-assets" },
];

const SNIPPET = `const PrintineDesigner = dynamic(
  () => import("@printine/pod-editor")
    .then(m => m.PrintineDesigner),
  { ssr: false }, // browser only
);

<PrintineDesigner
  productId={variantId}   // the product variant
  basePlate={basePlate}   // loaded by your server
  adapters={{ uploadImage, assets, library }}
  onRenderPreview={renderViews}
/>`;

const STEPS = [
  { title: "Install the SDK", code: "npm install @printine/pod-editor", text: "One package for both modes. Semi-custom pages import the lighter @printine/pod-editor/semi-renderer entry." },
  { title: "Add your App key", code: "PRINTINE_APP_KEY=…", text: "Put it in .env with the models:read, assets:read and designs:read scopes." },
  { title: "Run it", code: "npm run dev", text: "Open localhost:3000 and try both demos, then swap in your own Model and design work IDs." },
];

/** Identifiers and paths render as code; plain-language cells don't. */
const cell = (value: string) => !value.includes(" ") || value.includes(",") ? <code>{value}</code> : value;

/** A tiny highlighter for the snippet: comments, strings, keywords, JSX tags, props and calls. */
function highlight(code: string) {
  const token = /(\/\/.*)|("[^"]*")|\b(const|import|false|true)\b|(<\/?[A-Z]\w*|\/>)|(\w+)(?==)|(\w+)(?=\()/g;
  const out: ReactNode[] = [];
  let last = 0;
  for (let m: RegExpExecArray | null; (m = token.exec(code)); ) {
    if (m.index > last) out.push(code.slice(last, m.index));
    const kind = m[1] ? "comment" : m[2] ? "string" : m[3] ? "keyword" : m[4] ? "tag" : m[5] ? "prop" : "call";
    out.push(<span key={m.index} className={`tk tk--${kind}`}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  out.push(code.slice(last));
  return out;
}

/* ---------- Page ---------- */

export default function Home() {
  return (
    <div className="site">
      <RevealOnScroll />
      <header className="site__nav">
        <div className="site__nav-inner">
          <a className="site__brand" href="/" aria-label="Printine Editor SDK, home">
            <img className="site__wordmark" src="/printine-logo.svg" alt="Printine" width={122} height={24} />
            <span className="site__product">Editor SDK</span>
          </a>
          <div className="site__nav-right">
            <nav aria-label="Sections">
              <a href="#modes">Modes</a>
              <a href="#how-it-works">How it works</a>
              <a href="#get-started">Get started</a>
            </nav>
            <div className="site__links">
              <a className="ext-link" href={NPM_URL} target="_blank" rel="noreferrer" aria-label="npm">
                <NpmMark /> <span className="ext-link__label">npm</span>
              </a>
              <a className="ext-link" href={GITHUB_URL} target="_blank" rel="noreferrer" aria-label="GitHub">
                <GithubMark /> <span className="ext-link__label">GitHub</span>
              </a>
            </div>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="hero">
          <div className="hero__bg" aria-hidden="true">
            <span className="blob blob--brand" />
            <span className="blob blob--warm" />
            <span className="blob blob--teal" />
            <span className="hero__dots" />
          </div>

          <div className="hero__inner">
            <div className="hero__text">
              <p className="pill rise" style={delay(0)}>
                <span className="pill__dot" />
                @printine/pod-editor &middot; Integration example
              </p>
              <h1 className="rise" style={delay(1)}>
                Let shoppers design <span className="gradient-text">their own products</span>
              </h1>
              <p className="lead rise" style={delay(2)}>
                A small store that embeds the Printine product designer. Try both ways to personalize
                print-on-demand products, from a blank canvas to a ready-made design with a few things to change.
              </p>
              <div className="hero__actions rise" style={delay(3)}>
                <a className="button button--primary" href={FULL_HREF}>
                  Try Full Custom <Icon name="arrow" size={18} />
                </a>
                <a className="button" href={SEMI_HREF}>
                  Try Semi-custom <Icon name="arrow" size={18} />
                </a>
              </div>
              <code className="install rise" style={delay(4)}>npm install @printine/pod-editor</code>
            </div>

            <div className="stage rise" style={delay(2)} aria-hidden="true">
              <figure className="float-card float-card--shoe">
                <img src="/screens/shoe.jpg" alt="" width={800} height={800} />
                <figcaption>Full Custom</figcaption>
              </figure>
              <figure className="float-card float-card--notebook">
                <img src="/screens/notebook.jpg" alt="" width={800} height={800} />
                <figcaption>Semi-custom</figcaption>
              </figure>

              <div className="ui ui--toolbar">
                <b className="ui__highlight" />
                <span><Icon name="text" size={18} /></span>
                <span><Icon name="image" size={18} /></span>
                <span><Icon name="shapes" size={18} /></span>
                <span><Icon name="palette" size={18} /></span>
              </div>
              <div className="ui ui--swatches">
                <i style={{ background: "#ff8a3d" }} />
                <i style={{ background: "#22b8c4" }} className="is-active" />
                <i style={{ background: "#3b82f6" }} />
                <i style={{ background: "#bcdcf5" }} />
                <i style={{ background: "#15161f" }} />
              </div>
              <div className="ui ui--toast">
                <span className="ui__check"><Icon name="check" size={14} /></span>
                Preview updated
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="features-wrap" aria-label="What shoppers can do">
          <div className="features reveal">
            {FEATURES.map(feature => (
              <div className="feature" key={feature.title} style={{ "--tint": feature.tint, "--tint-ink": feature.color } as CSSProperties}>
                <span className="feature__icon"><Icon name={feature.icon} /></span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Modes */}
        <section className="section" id="modes">
          <div className="section__head reveal">
            <p className="eyebrow">Two modes</p>
            <h2>Pick how much freedom shoppers get</h2>
            <p className="lead">Hand over a blank canvas, or a finished design with just the right things left open.</p>
          </div>

          <div className="modes">
            {MODES.map((mode, i) => (
              <article className={`mode${i % 2 ? " mode--flip" : ""}`} key={mode.id} id={mode.id}>
                <a className="mode__media" data-reveal href={mode.href} aria-label={`Open the ${mode.name} demo`}>
                  <div className="browser">
                    <div className="browser__bar" aria-hidden="true">
                      <i /><i /><i />
                    </div>
                    <img src={mode.image} alt={mode.imageAlt} width={mode.imageWidth} height={mode.imageHeight} loading="lazy" />
                  </div>
                </a>
                <div className="mode__body" data-reveal>
                  <div className="mode__kicker">
                    <span className="mode__index">{mode.index}</span>
                    <span className="mode__name">{mode.name}</span>
                  </div>
                  <h3>{mode.title}</h3>
                  <p className="mode__text">{mode.text}</p>
                  <ul className="checks">
                    {mode.features.map(feature => (
                      <li key={feature}>
                        <span className="check" aria-hidden="true">
                          <svg viewBox="0 0 16 16"><path d="M4.5 8.2 7 10.5l4.5-5" pathLength={1} /></svg>
                        </span>
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <div className="mode__footer">
                    <a className="button button--primary" href={mode.href}>
                      Open the demo <Icon name="arrow" size={18} />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="section section--tinted" id="how-it-works">
          <div className="section__head reveal">
            <p className="eyebrow">How it works</p>
            <h2>The SDK draws; your server talks to Printine</h2>
            <p className="lead">
              SDK components handle the canvas and the previews. A handful of route handlers in this app
              load products from Printine and hand them to the editor from your own origin.
            </p>
          </div>

          <ol className="flow reveal">
            {FLOW.map((step, i) => (
              <li key={step.title}>
                <div className="flow__top">
                  <span className="flow__icon"><Icon name={step.icon} size={22} /></span>
                  <span className="flow__step">Step {i + 1}</span>
                </div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>

          <div className="how reveal">
            <div className="panel how__table">
              <h3>What the host provides</h3>
              <div className="table-scroll">
                <table>
                  <thead><tr><th>Capability</th><th>SDK hook</th><th>In this app</th></tr></thead>
                  <tbody>
                    {HOST_APIS.map(row => (
                      <tr key={row.what}><td>{row.what}</td><td data-label="SDK hook">{cell(row.how)}</td><td data-label="In this app">{cell(row.route)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="panel panel--dark how__code">
              <div className="code-head">
                <span className="code-head__dots" aria-hidden="true"><i /><i /><i /></span>
                <span>Designer.tsx</span>
              </div>
              <pre><code>{highlight(SNIPPET)}</code></pre>
            </div>
          </div>
        </section>

        {/* Get started */}
        <section className="section" id="get-started">
          <div className="section__head reveal">
            <p className="eyebrow">Get started</p>
            <h2>Running locally in three steps</h2>
          </div>
          <ol className="steps reveal">
            {STEPS.map((step, i) => (
              <li className="step" key={step.title}>
                <span className="step__num">{i + 1}</span>
                <h3>{step.title}</h3>
                <code className="step__code">{step.code}</code>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* The full demo store */}
        <section className="cta-wrap">
          <a className="cta reveal" href={STORE_URL} target="_blank" rel="noreferrer">
            <div className="cta__glow" aria-hidden="true" />
            <span className="cta__icon" aria-hidden="true"><Icon name="bag" size={28} /></span>
            <div className="cta__text">
              <p className="cta__eyebrow">Demo store</p>
              <h2>See it in a complete store</h2>
              <p>Both editors running inside a full storefront, from browsing products to checkout.</p>
            </div>
            <span className="button button--light">Visit the demo store <Icon name="arrow" size={18} /></span>
          </a>
        </section>
      </main>

      <footer className="site__footer">
        <div className="site__footer-inner">
          <a className="site__package" href={NPM_URL} target="_blank" rel="noreferrer">
            <code>@printine/pod-editor</code>
          </a>
          <nav aria-label="Resources">
            <a href={SITE_URL} target="_blank" rel="noreferrer">Printine</a>
            <a href={DEVELOPERS_URL} target="_blank" rel="noreferrer">Developers</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
