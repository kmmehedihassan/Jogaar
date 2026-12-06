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

> **About the live demo:** it runs entirely in your browser, so nothing is sent to a server. Accounts, campaigns and contributions are saved in *your* browser only, and payments use a demo checkout. The first account you create becomes that browser's admin, so you can try every feature. For a shared platform with real payments, run the [full app](#option-2--full-app-with-the-server).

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
| **Tests** | 24 website tests (React Testing Library) and 19 API tests (`node:test`), run by GitHub Actions on every pull request |
| **Performance** | Pages load on demand (code splitting), responsive WebP images, each page's code and photo are preloaded, and nothing jumps while loading |
| **SEO and sharing** | Each page has its own title, description and link-preview image, plus a sitemap |
| **Security** | scrypt passwords, hashed session tokens, rate-limited logins, validation of everything on the server, and payments verified server-to-server |

Built with **React 18**, **React Router**, **Node.js + Express**, **SQLite** (better-sqlite3), and **SSLCommerz**. No UI framework: a small hand-written design system in `src/styles/global.css`.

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

The server (`server/`) stores accounts, campaigns, rewards, contributions, comments, notifications and reports in SQLite, and serves the website.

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
| `JOGAAR_DB` | `server/data/jogaar.db` | Path to the SQLite file |
| `ADMIN_EMAILS` | _(none)_ | Comma-separated emails of admin accounts |
| `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD` | _(none)_ | Turn on real payments (see below) |
| `SSLCOMMERZ_LIVE` | `false` | `true` uses the live gateway; otherwise the sandbox |
| `PUBLIC_URL` | `http://localhost:PORT` | The server's public address; SSLCommerz sends callbacks here |
| `SITE_URL` | `PUBLIC_URL` | The website's address, where backers return after paying |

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

- **Website (live demo):** every push to `master` builds the site and publishes it to GitHub Pages at **https://kmmehedihassan.github.io/Jogaar/** (`.github/workflows/pages.yml`).
- **Full app with server, database and payments:** a free Oracle Cloud server and a one-command setup with automatic HTTPS. See [deploy/README.md](deploy/README.md).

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
  db.js             SQLite schema, migrations and sample data
  index.js          starts the server and serves the built website
  test/             API and payment tests
scripts/            build helpers (GitHub Pages pages, sitemap; server build)
deploy/             free hosting kit: Docker Compose, Caddy (HTTPS), setup script, guide
docs/screenshots/   images used in this README
```
