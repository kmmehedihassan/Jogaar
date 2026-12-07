/**
 * Prepares the production build for static hosting such as GitHub Pages.
 *
 * GitHub Pages only serves real files, so a link straight to /discover would
 * otherwise get the "404" page. This script writes a copy of index.html for
 * every known page, each with its own title, description and link-preview
 * tags, plus a sitemap and robots.txt for search engines.
 *
 *   SITE_URL=https://you.github.io/Jogaar PUBLIC_URL=/Jogaar npm run build:pages
 */
const fs = require("fs");
const path = require("path");

const BUILD = path.join(__dirname, "..", "build");
const SITE_URL = (process.env.SITE_URL || "").replace(/\/+$/, "");
const campaigns = require("../src/data/campaigns.json");

if (!SITE_URL) {
  console.warn("build-pages: SITE_URL is not set; link previews will use relative URLs.");
}

const base = fs.readFileSync(path.join(BUILD, "index.html"), "utf8");
const manifest = require(path.join(BUILD, "asset-manifest.json")).files;
const asset = (key) => manifest[key];

/** Each page's code chunk (named in src/App.js), fetched in parallel with the main bundle. */
const CHUNKS = {
  discover: "page-discover.js",
  campaigns: "page-campaign.js",
  "how-it-works": "page-info.js",
  stories: "page-info.js",
  start: "page-start.js",
  login: "page-auth.js",
  register: "page-auth.js",
  dashboard: "page-dashboard.js",
  admin: "page-admin.js",
};

/** <link rel="preload"> for a built-in campaign cover, matching the <img> srcSet/sizes on the page. */
function imagePreload(key, sizes) {
  const big = asset(`static/media/${key}.webp`);
  const small = asset(`static/media/${key}-600.webp`);
  if (!big) return "";
  const set = small ? ` imagesrcset="${small} 600w, ${big} 1200w" imagesizes="${sizes}"` : "";
  return `<link rel="preload" as="image" type="image/webp" href="${big}"${set} fetchpriority="high"/>`;
}

const CARD_SIZES = "(max-width: 600px) 100vw, (max-width: 880px) 50vw, 380px";
// Discover lists the campaign with the most backers first.
const topCampaign = [...campaigns].sort((a, b) => b.backers - a.backers)[0];
const absolute = (p) => `${SITE_URL}${p}`;

// With a separate API server (e.g. on Render), start connecting to it while the page loads.
const API_URL = process.env.REACT_APP_API_URL || "";
const API_ORIGIN = /^https?:\/\//.test(API_URL) ? new URL(API_URL).origin : "";

const DEFAULT_DESCRIPTION = "Back local entrepreneurs in Bangladesh, or raise money for your own business.";

/** Public pages search engines may list; the rest are marked noindex. */
const pages = [
  { route: "", title: "Jogaar — Crowdfunding for small businesses", description: DEFAULT_DESCRIPTION, index: true },
  {
    route: "discover",
    title: "Discover campaigns · Jogaar",
    description: "Find and back small businesses across Bangladesh: food, crafts, fashion, farming and more.",
    index: true,
  },
  {
    route: "how-it-works",
    title: "How it works · Jogaar",
    description: "Start a campaign for free, set a goal, offer rewards and get funded by your community.",
    index: true,
  },
  {
    route: "stories",
    title: "Success stories · Jogaar",
    description: "Real entrepreneurs who turned community support into thriving businesses.",
    index: true,
  },
  ...campaigns.map((c) => ({
    route: `campaigns/${c.id}`,
    title: `${c.title} · Jogaar`,
    description: c.summary,
    index: true,
    image: c.image,
  })),
  { route: "start", title: "Start a campaign · Jogaar", description: DEFAULT_DESCRIPTION },
  { route: "login", title: "Log in · Jogaar", description: DEFAULT_DESCRIPTION },
  { route: "register", title: "Create an account · Jogaar", description: DEFAULT_DESCRIPTION },
  { route: "dashboard", title: "Dashboard · Jogaar", description: DEFAULT_DESCRIPTION },
  { route: "admin", title: "Admin · Jogaar", description: DEFAULT_DESCRIPTION },
];

const escape = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function render({ route, title, description, index, image }) {
  const url = absolute(`/${route}${route ? "/" : ""}`);
  let html = base
    .replace(/<title>[^<]*<\/title>/, `<title>${escape(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${escape(description)}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${escape(title)}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${escape(description)}$2`)
    .replace(/(<meta property="og:image" content=")[^"]*(\/img\/og-image\.jpg")/, `$1${SITE_URL}$2`);
  const chunk = asset(CHUNKS[route.split("/")[0]]);
  const extra = [
    API_ORIGIN ? `<link rel="preconnect" href="${API_ORIGIN}" crossorigin/>` : "",
    SITE_URL ? `<link rel="canonical" href="${url}"/><meta property="og:url" content="${url}"/>` : "",
    index ? "" : `<meta name="robots" content="noindex"/>`,
    chunk ? `<link rel="preload" as="script" href="${chunk}"/>` : "",
    image ? imagePreload(image, "(max-width: 880px) 100vw, 760px") : "",
    route === "discover" && topCampaign ? imagePreload(topCampaign.image, CARD_SIZES) : "",
  ].join("");
  html = html.replace("</head>", `${extra}</head>`);
  // Only the home page shows the hero photo.
  if (route !== "") html = html.replace(/<link[^>]*data-home-only[^>]*>/, "");
  return html;
}

for (const page of pages) {
  const dir = path.join(BUILD, page.route);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), render(page));
}

// Anything else (campaigns created by users, typos) falls back to the app, which shows its own 404 page.
fs.writeFileSync(
  path.join(BUILD, "404.html"),
  render({ route: "404", title: "Jogaar", description: DEFAULT_DESCRIPTION, index: false })
);

if (SITE_URL) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = pages
    .filter((p) => p.index)
    .map((p) => `  <url><loc>${absolute(`/${p.route}${p.route ? "/" : ""}`)}</loc><lastmod>${today}</lastmod></url>`);
  fs.writeFileSync(
    path.join(BUILD, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`
  );
  fs.writeFileSync(path.join(BUILD, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${absolute("/sitemap.xml")}\n`);
}

// Tell GitHub Pages to serve files as they are (no Jekyll processing).
fs.writeFileSync(path.join(BUILD, ".nojekyll"), "");

console.log(`build-pages: wrote ${pages.length} pages, 404.html${SITE_URL ? ", sitemap.xml and robots.txt" : ""}.`);
