<div align="center">

<img src="public/icon-192.png" width="72" height="72" alt="Jogaar logo" />

# Jogaar

**Crowdfunding for small businesses and aspiring entrepreneurs in Bangladesh.**

Back a local business in a few taps, or raise money for your own: with rewards, updates, comments, Bangla and English, dark mode, and real payments through SSLCommerz (bKash, Nagad, Rocket and cards).

[**Live demo →**](https://kmmehedihassan.github.io/Jogaar/) &nbsp;·&nbsp; [Screenshots](#screenshots) &nbsp;·&nbsp; [Run it locally](#getting-started) &nbsp;·&nbsp; [Host it for free](deploy/README.md)

[![CI](https://github.com/kmmehedihassan/Jogaar/actions/workflows/ci.yml/badge.svg)](https://github.com/kmmehedihassan/Jogaar/actions/workflows/ci.yml)
[![Deploy](https://github.com/kmmehedihassan/Jogaar/actions/workflows/pages.yml/badge.svg)](https://github.com/kmmehedihassan/Jogaar/actions/workflows/pages.yml)

<img src="docs/screenshots/home.webp" alt="Jogaar home page: hero with search, funding totals and featured campaigns" width="100%" />

</div>

> **Two ways to run it online, both free:** on its own, the GitHub Pages site is a demo that keeps data in each visitor's browser. Connect it to the free **Render + Neon** server and database, and it becomes the full shared platform with real accounts, notifications, admins and payments. The step-by-step guide is in [deploy/README.md](deploy/README.md).

---

## Features

### For backers

| | |
| --- | --- |
| **Find businesses to support.** Search from the home page or press <kbd>/</kbd> on Discover. Filter by category, sort by backers, funding or deadline. Cards show progress, days left, and labels for **Ending soon**, **New**, **Funded** and **Verified**. | <img src="docs/screenshots/discover.webp" alt="Discover page with search, category filters and campaign cards" /> |
| **Back a campaign with a reward.** Pick a reward tier (the amount adjusts to its minimum), add a message, or give anonymously. Limited rewards show how many are left. | <img src="docs/screenshots/campaign.webp" alt="Campaign page with funding progress and reward tiers" /> |
| **Join the conversation and share.** Comment on campaigns (owners get a *Creator* badge), share on WhatsApp or Facebook or copy the link, save campaigns with ♥, and report anything suspicious. | <img src="docs/screenshots/comments-share.webp" alt="Comments, share menu and contribution confirmation" /> |
| **Discover more.** Every campaign suggests similar ones, starting with the same category. | <img src="docs/screenshots/related.webp" alt="More campaigns you might like" /> |

### For entrepreneurs

| | |
| --- | --- |
| **Start a campaign in minutes.** Goal, deadline, story, cover photo and up to 5 reward tiers. Your draft is saved as you type, so closing the tab loses nothing. | <img src="docs/screenshots/start.webp" alt="Start a campaign form with rewards editor" /> |
| **Your dashboard.** Totals, your campaigns, your contributions, saved campaigns and profile settings. A notification bell tells you about new backers and comments. | <img src="docs/screenshots/dashboard.webp" alt="Dashboard overview" /> |

### For admins

| | |
| --- | --- |
| **Moderation.** Review reports, then remove comments or hide campaigns. Verify trustworthy campaigns (blue badge). Owners are notified either way. | <img src="docs/screenshots/admin.webp" alt="Admin page with reports and platform stats" /> |
| **Reporting.** Anyone signed in can report a campaign or comment with a reason. | <img src="docs/screenshots/report.webp" alt="Report dialog" /> |

### Real payments (SSLCommerz)

When the server has SSLCommerz credentials, backers pay on SSLCommerz's secure page with bKash, Nagad, Rocket, cards or internet banking. The server **confirms every payment directly with SSLCommerz** before recording it. Here is a real run through the SSLCommerz sandbox:

| 1. Choose amount and reward | 2. Pay on SSLCommerz | 3. Back on Jogaar, confirmed |
| --- | --- | --- |
| <img src="docs/screenshots/payment-1-checkout.webp" alt="Continue to payment" /> | <img src="docs/screenshots/payment-2-sslcommerz.webp" alt="SSLCommerz payment page" /> | <img src="docs/screenshots/payment-3-confirmed.webp" alt="Payment confirmed" /> |

### বাংলা, dark mode and phones

The whole interface switches to **Bangla** in one tap, with Bangla digits and dates. Dark mode follows your device or the toggle. Every page is designed for phones first.

<img src="docs/screenshots/bangla-dark.webp" alt="Campaign page in Bangla and dark mode" width="100%" />

<img src="docs/screenshots/mobile.webp" alt="Jogaar on a phone: home, campaign and menu" width="100%" />

---

## Quality

| | |
| --- | --- |
| **Lighthouse** (mobile · desktop) | Home **99 · 99** performance; **100** accessibility, best practices and SEO on every page tested |
| **Accessibility** | **0 issues** from axe-core (WCAG 2.1 AA) across 32 page states in light and dark mode. Keyboard navigation, a skip link, focus management and screen-reader labels throughout |
| **Tests** | 24 website tests (React Testing Library) and 23 API tests (`node:test`), run on **both SQLite and PostgreSQL** by GitHub Actions. Includes stress tests that simultaneous payments are counted once and limited rewards can't be oversold |
| **Performance** | Pages load on demand (code splitting), responsive WebP images, each page's code and photo are preloaded, and nothing jumps while loading |
| **SEO and sharing** | Each page has its own title, description and link-preview image, plus a sitemap |
| **Security** | scrypt passwords, hashed session tokens, rate-limited logins, validation of everything on the server, and payments verified server-to-server |

Built with **React 18**, **React Router**, **Node.js + Express**, **SQLite** or **PostgreSQL**, and **SSLCommerz**. No UI framework: a small hand-written design system in `src/styles/global.css`.

---

## Getting started

```bash
npm install
```

### Option 1 — website only (no server)

```bash
npm start
```

Opens http://localhost:3000. All data is kept in your browser, exactly like the live demo.

### Option 2 — full app with the server

The server (`server/`) stores accounts, campaigns, rewards, contributions, comments, notifications and reports, and serves the website. It uses **SQLite** (a single file, no setup) by default, or **PostgreSQL** when `DATABASE_URL` is set.

```bash
npm run build:server
```

```bash
npm run server
```

Then open http://localhost:4000. The database is created at `server/data/jogaar.db`, with the sample campaigns, on first run.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | Port the server listens on |
| `DATABASE_URL` | _(none)_ | PostgreSQL connection string (e.g. Neon). Without it, SQLite is used |
| `JOGAAR_DB` | `server/data/jogaar.db` | Path to the SQLite file |
| `ADMIN_EMAILS` | _(none)_ | Comma-separated emails of admin accounts |
| `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD` | _(none)_ | Turn on real payments (see below) |
| `SSLCOMMERZ_LIVE` | `false` | `true` uses the live gateway; otherwise the sandbox |
| `PUBLIC_URL` | `http://localhost:PORT` | The server's public address; SSLCommerz sends callbacks here |
| `SITE_URL` | `PUBLIC_URL` | The website's address, where backers return after paying. If it's on another address (e.g. GitHub Pages), it's also allowed to call the API |
| `CORS_ORIGINS` | _(none)_ | Extra comma-separated web addresses allowed to call the API |

`npm run server` also reads `.env.local` if it exists, so after `neon deploy` (which writes `DATABASE_URL` there) it uses your Neon database. That file holds the password and is never committed.

**While developing**, run `npm run server` in one terminal and `npm start` in another, with `REACT_APP_API_URL=/api` in `.env.local`. The dev server forwards `/api` to port 4000.

### Option 3 — Docker

```bash
docker build -t jogaar .
```

```bash
docker run -p 4000:4000 -v jogaar-data:/app/server/data -e ADMIN_EMAILS=you@example.com jogaar
```

### Tests

```bash
npm test
```

```bash
npm run test:server
```

To run the server tests against PostgreSQL too, set `TEST_DATABASE_URL` to a throwaway database (its tables are dropped first).

---

## Payments (SSLCommerz)

Without SSLCommerz settings the server uses the demo checkout, and nothing is charged. With them:

1. The server creates a pending payment and asks SSLCommerz for a payment page.
2. The backer pays with bKash, Nagad, Rocket, a card or internet banking. Jogaar never sees card numbers or PINs.
3. SSLCommerz sends the backer back (`/api/payments/success`, `fail` or `cancel`) and also notifies `/api/payments/ipn` directly.
4. The server asks SSLCommerz to **confirm** the payment: the validation ID, transaction ID, amount and currency must all match. Only then is the contribution recorded, exactly once.

**Try the sandbox.** No account needed:

```bash
SSLCOMMERZ_STORE_ID=testbox SSLCOMMERZ_STORE_PASSWORD=qwerty npm run server
```

Use the test card `4111 1111 1111 1111`, any future expiry, CVV `111` and OTP `111111`.

**Going live:** get a merchant account at [sslcommerz.com](https://sslcommerz.com), then set your live store ID and password, `SSLCOMMERZ_LIVE=true`, and `PUBLIC_URL` to your `https://` address. Keep the password in your host's secret settings, never in code.

---

## Hosting for free

| Part | Free service | What it does |
| --- | --- | --- |
| Website | **GitHub Pages** | Rebuilt and published on every push to `master` at **https://kmmehedihassan.github.io/Jogaar/** |
| Server | **Render** (`render.yaml` Blueprint) | The API, payments and notifications. Sleeps when idle; the site shows "Starting the server…" while it wakes |
| Database | **Neon** (PostgreSQL) | All shared data; no card needed |

Alternatively, run everything on one always-on **Oracle Cloud Always Free** server with a one-command setup and automatic HTTPS.

The step-by-step guide for each, click by click, is in **[deploy/README.md](deploy/README.md)**.

---

## Project structure

```
src/
  api/              data layer: local.js (browser storage), remote.js (server API); client.js picks one
  components/       Navbar, Footer, CampaignCard, ShareButton, NotificationBell, ReportDialog, Modal…
  context/          AuthContext (session, saved campaigns), UiContext (theme, language, toasts)
  pages/            Home, Discover, CampaignDetail, StartCampaign, Dashboard, Admin, Auth, Info, NotFound
  data/             sample campaigns (campaigns.json, shared with the server) and success stories
  i18n/strings.js   English and Bangla text
  styles/           design system and all styles
server/
  app.js            REST API under /api
  sslcommerz.js     payment gateway client
  db.js             tables, upgrades and sample data (both databases)
  database.js       one async interface over SQLite and PostgreSQL
  index.js          starts the server and serves the built website
  test/             API and payment tests
scripts/            build helpers (GitHub Pages pages, sitemap; server build)
deploy/             hosting guide, plus the Oracle kit: Docker Compose, Caddy (HTTPS), setup script
render.yaml         Render Blueprint for the free API server
docs/screenshots/   images used in this README
```
