<div align="center">

<img src="public/icon-192.png" width="80" height="80" alt="Jogaar logo" />

# Jogaar

### Crowdfunding for small businesses and aspiring entrepreneurs in Bangladesh

Back a local business in a few taps, or raise money for your own: with reward tiers, updates, comments, notifications, Bangla and English, dark mode, and real payments through SSLCommerz (bKash, Nagad, Rocket and cards).

[![Live site](https://img.shields.io/badge/live-kmmehedihassan.github.io%2FJogaar-1f8a5b?style=for-the-badge&logo=githubpages&logoColor=white)](https://kmmehedihassan.github.io/Jogaar/)

[![CI](https://github.com/kmmehedihassan/Jogaar/actions/workflows/ci.yml/badge.svg)](https://github.com/kmmehedihassan/Jogaar/actions/workflows/ci.yml)
[![Deploy](https://github.com/kmmehedihassan/Jogaar/actions/workflows/pages.yml/badge.svg)](https://github.com/kmmehedihassan/Jogaar/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![React 18](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=white)
![Node.js 22](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169e1?logo=postgresql&logoColor=white)

[**Open the live site**](https://kmmehedihassan.github.io/Jogaar/) · [Features](#features) · [Run it locally](#getting-started) · [API](#api-reference) · [Host it for free](deploy/README.md)

<img src="docs/screenshots/home.webp" alt="Jogaar home page: hero with search, funding totals and featured campaigns" width="100%" />

</div>

---

## Contents

- [Why Jogaar](#why-jogaar)
- [Live now](#live-now)
- [Features](#features): backers, entrepreneurs, admins, [payments](#-real-payments-with-sslcommerz), Bangla, dark mode, phones
- [How it works](#how-it-works)
- [Quality](#quality)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [API reference](#api-reference)
- [Payments (SSLCommerz)](#payments-sslcommerz)
- [Hosting for free](#hosting-for-free)
- [Project structure](#project-structure)
- [Contributing](#contributing)
- [License](#license)

---

## Why Jogaar

*Jogaar* (জোগাড়) means "to gather what you need". Small businesses in Bangladesh, such as a tea stall, a tailoring shop or a home bakery, often can't get a bank loan. But their neighbours, customers and family will happily chip in, especially for a thank-you reward. Jogaar makes that easy and trustworthy:

- **Made for Bangladesh:** amounts in Taka (৳), the whole interface in **Bangla or English**, and payment by **bKash, Nagad, Rocket** or card.
- **Built on trust:** every payment is confirmed directly with the payment gateway, admins verify campaigns, and anyone can report a problem.
- **Light and fast:** works well on low-end phones and slow connections, and loads only what each page needs.

---

## Live now

| | Address | Runs on |
| --- | --- | --- |
| 🌐 **Website** | https://kmmehedihassan.github.io/Jogaar/ | GitHub Pages, rebuilt on every push to `master` |
| ⚙️ **API server** | https://jogaar-api.onrender.com/api/health | Render (free web service, Singapore) |
| 🗄️ **Database** | PostgreSQL 17 | Neon (free, Singapore) |
| 💳 **Payments** | SSLCommerz **sandbox** (test mode: [try it](#-real-payments-with-sslcommerz)) | bKash, Nagad, Rocket, cards; no real money moves |

Everything runs on free plans. The server sleeps after 15 minutes without visitors; the first visit after that shows **"Starting the server…"** for up to a minute while it wakes up.

---

## Features

### 🙋 For backers

| | |
| --- | --- |
| **Find businesses to support.** Search from the home page, or press <kbd>/</kbd> on Discover. Filter by category and sort by most backed, most funded, newest or ending soon. Each card shows progress, days left, and labels for **Ending soon**, **New**, **Funded** and **Verified**. | <img src="docs/screenshots/discover.webp" alt="Discover page with search, category filters and campaign cards" /> |
| **Back a campaign with a reward.** Pick a reward tier (the amount adjusts to its minimum), add a message, or give anonymously. Limited rewards show how many are left and can never be oversold. | <img src="docs/screenshots/campaign.webp" alt="Campaign page with funding progress and reward tiers" /> |
| **Join the conversation and share.** Comment on campaigns (owners get a *Creator* badge), share on WhatsApp or Facebook or copy the link, save favourites with ♥, and report anything suspicious. | <img src="docs/screenshots/comments-share.webp" alt="Comments, share menu and contribution confirmation" /> |
| **Discover more.** Every campaign suggests similar ones, starting with the same category. | <img src="docs/screenshots/related.webp" alt="More campaigns you might like" /> |

### 🚀 For entrepreneurs

| | |
| --- | --- |
| **Start a campaign in minutes.** Set a goal and deadline, write your story, add a cover photo and up to 5 reward tiers. The draft is saved as you type, so closing the tab loses nothing. | <img src="docs/screenshots/start.webp" alt="Start a campaign form with rewards editor" /> |
| **Your dashboard.** See your totals, your campaigns, your contributions, saved campaigns and profile settings. A **notification bell** tells you about new backers and comments. On your campaign page you can post updates to your backers, edit the campaign or delete it. | <img src="docs/screenshots/dashboard.webp" alt="Dashboard overview" /> |

### 🛡️ For admins

| | |
| --- | --- |
| **Moderation.** Review reports, then remove comments or hide campaigns. Mark trustworthy campaigns as **Verified** (blue badge). Owners are notified either way. Platform stats at a glance. | <img src="docs/screenshots/admin.webp" alt="Admin page with reports and platform stats" /> |
| **Reporting.** Anyone signed in can report a campaign or comment, with a reason. | <img src="docs/screenshots/report.webp" alt="Report dialog" /> |

Admins are the accounts whose emails are listed in the server's `ADMIN_EMAILS` setting.

### 💳 Real payments with SSLCommerz

Backers pay on **SSLCommerz's secure page** with **bKash, Nagad, Rocket, Upay, cards or internet banking**. Jogaar never sees card numbers or PINs, and the server **confirms every payment directly with SSLCommerz** before counting it. The live site runs in **sandbox (test) mode** right now, so you can try the whole flow and no real money moves.

These screenshots are a real run through the SSLCommerz sandbox:

| 1. Choose an amount and reward | 2. Pay by card… | …or by mobile banking |
| :---: | :---: | :---: |
| <img src="docs/screenshots/payment-1-checkout.webp" alt="Pledge form with amount chips, message, and the Continue to payment button" width="260" /> | <img src="docs/screenshots/payment-2-sslcommerz.webp" alt="SSLCommerz payment page with the test card filled in" width="250" /> | <img src="docs/screenshots/payment-2-mobile-banking.webp" alt="SSLCommerz mobile banking options: bKash, Nagad, mCash, Upay and more" width="250" /> |

| 3. Back on Jogaar, payment confirmed | 4. In the backer's dashboard |
| :---: | :---: |
| <img src="docs/screenshots/payment-3-confirmed.webp" alt="Campaign page showing 'Thank you! Your payment was received' and the raised amount going up" /> | <img src="docs/screenshots/payment-4-contributions.webp" alt="Dashboard Contributions tab listing the payment, method and reward" /> |
| **5. The owner is notified instantly** | **Cancelled or failed? Nothing is charged** |
| <img src="docs/screenshots/payment-6-owner-notified.webp" alt="Campaign owner's notification: Nusrat Jahan backed Retro Cafe with ৳2,500" /> | <img src="docs/screenshots/payment-5-cancelled.webp" alt="Campaign page showing 'You cancelled the payment. Nothing was charged.'" /> |

<table>
<tr>
<td width="250"><img src="docs/screenshots/payment-phone.webp" alt="SSLCommerz checkout on a phone, showing bKash, Rocket, Upay and other mobile wallets" width="230" /></td>
<td>

**Works the same on phones.** Most backers in Bangladesh pay with a mobile wallet, so checkout is designed for small screens from start to finish.

**Try it yourself on the live site.** Log in, open any campaign, click **Continue to payment** and use the sandbox test card:

| Card number | Expiry | CVV | OTP |
| --- | --- | --- | --- |
| `4111 1111 1111 1111` | any future date | `111` | `111111` |

For mobile banking in the sandbox, choose any wallet and pick the *success* option.

**Safe by design**
- The amount, transaction ID, currency and validation ID must all match before a contribution is recorded.
- It is counted **exactly once**, even if the redirect and SSLCommerz's background notice (IPN) arrive at the same moment.
- Limited rewards can't be oversold, even when several people pay at once.
- Without SSLCommerz settings, the server uses a clearly labelled demo checkout instead.

</td>
</tr>
</table>

### 🇧🇩 বাংলা, 🌙 dark mode and 📱 phones

The whole interface switches to **Bangla** in one tap, including Bangla digits and dates. Dark mode follows your device, or use the toggle. Every page is designed for phones first.

<img src="docs/screenshots/bangla-dark.webp" alt="Campaign page in Bangla and dark mode" width="100%" />

<img src="docs/screenshots/mobile.webp" alt="Jogaar on a phone: home, campaign and menu" width="100%" />

### ✨ Small things that make it pleasant

- **Friendly errors and toasts:** clear messages in both languages, never a blank screen; a crash in one page doesn't take down the site.
- **Remembers you:** saved campaigns, language, theme and your unfinished campaign draft.
- **Keyboard and screen-reader friendly:** a skip link, visible focus, labelled controls, and dialogs that trap focus.
- **Sharing looks good:** every page has its own title, description and link-preview image.
- **Two modes, one codebase:** connected to the server it's a shared platform; on its own it runs as a demo that keeps data in the browser.

---

## How it works

```mermaid
flowchart LR
    A[Entrepreneur<br/>starts a campaign] --> B[Campaign page<br/>goal · story · rewards]
    B --> C[Backers find it<br/>search · share · related]
    C --> D[Back with a reward<br/>bKash · Nagad · card]
    D --> E[Server confirms<br/>payment with SSLCommerz]
    E --> F[Progress updates<br/>owner notified]
    F --> G[Owner posts updates<br/>and delivers rewards]
    B -. report .-> H[Admin reviews<br/>verify · hide · remove]
```

---

## Quality

| | |
| --- | --- |
| **Lighthouse** (mobile · desktop) | Home **99 · 99** for performance; **100** for accessibility, best practices and SEO on every page tested |
| **Accessibility** | **0 issues** from axe-core (WCAG 2.1 AA) across 32 page states in light and dark mode |
| **Tests** | 24 website tests (React Testing Library) and 23 API tests (`node:test`), run by GitHub Actions on **both SQLite and PostgreSQL**. They include stress tests proving that simultaneous payments are counted once and limited rewards can't be oversold |
| **Performance** | Code splitting per page, responsive WebP images, each page's code and photo preloaded, and no layout jumps while loading |
| **SEO** | Per-page titles, descriptions, canonical links and preview images, plus `sitemap.xml` and `robots.txt` |
| **Security** | scrypt password hashing, hashed session tokens, rate-limited logins, server-side validation of everything, row locks on payments and reward limits, payments verified server-to-server, and the API only accepts calls from the website's own address |

---

## Architecture

```mermaid
flowchart LR
    U((Visitor)) --> W[Website<br/>React 18 · GitHub Pages]
    W -- "REST /api (HTTPS)" --> S[API server<br/>Node.js · Express · Render]
    S -- "pg (pooled)" --> D[(PostgreSQL<br/>Neon)]
    S -- "create session · validate" --> P[SSLCommerz]
    P -- "IPN + redirect back" --> S
```

| Layer | Technology |
| --- | --- |
| Website | React 18, React Router 5, Create React App. No UI framework: a small hand-written design system in `src/styles/global.css` |
| Text | English and Bangla in `src/i18n/strings.js` |
| Data layer | `src/api/client.js` picks `remote.js` (the server) when `REACT_APP_API_URL` is set, otherwise `local.js` (browser storage) |
| Server | Node.js 22, Express 5 |
| Database | **PostgreSQL** when `DATABASE_URL` is set (Neon in production), otherwise **SQLite** (one file, zero setup). One async interface over both in `server/database.js` |
| Payments | SSLCommerz, with server-to-server validation |
| CI/CD | GitHub Actions: tests on every push, website published to GitHub Pages; Render redeploys the server from `master` |

---

## Getting started

You need **Node.js 18 or newer** (22 recommended).

```bash
git clone https://github.com/kmmehedihassan/Jogaar.git
```

```bash
cd Jogaar && npm install
```

### Option 1: the website only (no server)

```bash
npm start
```

Opens http://localhost:3000. All data is kept in your browser, like a demo.

### Option 2: the full app with the server

```bash
npm run build:server
```

```bash
npm run server
```

Then open http://localhost:4000. Without `DATABASE_URL` the server creates a SQLite file at `server/data/jogaar.db` with the sample campaigns.

`npm run server` also reads `.env.local` if it exists. So after `neon deploy` (which writes `DATABASE_URL` there), it uses your Neon database. That file holds the password and is never committed.

**While developing**, run `npm run server` in one terminal and `npm start` in another, with `REACT_APP_API_URL=/api` in `.env.local`. The dev server forwards `/api` to port 4000.

### Option 3: Docker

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

To run the server tests against PostgreSQL too, set `TEST_DATABASE_URL` to a **throwaway** database (its tables are dropped first).

---

## Configuration

**Server** (environment variables):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | Port the server listens on |
| `DATABASE_URL` | _(none)_ | PostgreSQL connection string, e.g. Neon's **pooled** address. Without it, SQLite is used |
| `JOGAAR_DB` | `server/data/jogaar.db` | Path to the SQLite file |
| `ADMIN_EMAILS` | _(none)_ | Comma-separated emails of admin accounts |
| `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD` | _(none)_ | Turn on real payments |
| `SSLCOMMERZ_LIVE` | `false` | `true` uses the live gateway; otherwise the sandbox |
| `PUBLIC_URL` | `http://localhost:PORT` | The server's public address; SSLCommerz sends callbacks here. On Render it's detected automatically |
| `SITE_URL` | `PUBLIC_URL` | The website's address, where backers return after paying. If it's a different address (e.g. GitHub Pages), it's also allowed to call the API |
| `CORS_ORIGINS` | _(none)_ | Extra comma-separated web addresses allowed to call the API |

**Website** (set when building):

| Variable | Purpose |
| --- | --- |
| `REACT_APP_API_URL` | The API address, e.g. `https://jogaar-api.onrender.com/api`. Without it the site runs in demo mode. On GitHub it comes from the repository variable `JOGAAR_API_URL` |
| `PUBLIC_URL` / `SITE_URL` | Where the site is served (set by the Pages workflow) |

---

## API reference

All routes live under `/api` and use JSON. Routes marked 🔒 need the `Authorization: Bearer <token>` header returned by register or login; 👑 needs an admin account.

| Method | Route | What it does |
| --- | --- | --- |
| `POST` | `/auth/register` · `/auth/login` | Create an account or log in; returns a session token |
| `POST` | `/auth/logout` 🔒 | End the session |
| `GET` · `PATCH` | `/auth/me` 🔒 | Read or update your profile |
| `POST` | `/auth/password` 🔒 | Change password |
| `GET` | `/campaigns` · `/campaigns/:id` | List campaigns, or one campaign with rewards, updates and comments |
| `POST` | `/campaigns` 🔒 | Start a campaign |
| `PATCH` · `DELETE` | `/campaigns/:id` 🔒 | Edit or delete your campaign |
| `POST` | `/campaigns/:id/updates` 🔒 | Post an update to your backers |
| `POST` | `/campaigns/:id/pledges` 🔒 | Back a campaign (demo checkout) |
| `POST` | `/campaigns/:id/checkout` 🔒 | Start a real SSLCommerz payment |
| `POST` | `/payments/success` · `fail` · `cancel` · `ipn` | SSLCommerz callbacks (validated server-to-server) |
| `POST` · `DELETE` | `/campaigns/:id/comments` · `/comments/:id` 🔒 | Comment, or delete a comment |
| `GET` · `POST` | `/me/saved` · `/me/saved/:id` 🔒 | List or toggle saved campaigns |
| `GET` | `/me/dashboard` 🔒 | Your totals, campaigns and contributions |
| `GET` · `POST` | `/me/notifications` · `/me/notifications/read` 🔒 | Notifications, and mark them read |
| `POST` | `/reports` 🔒 | Report a campaign or comment |
| `GET` | `/admin/overview` 👑 | Platform stats and open reports |
| `PATCH` | `/admin/campaigns/:id` 👑 | Verify or hide a campaign |
| `POST` | `/admin/reports/:id/resolve` 👑 | Resolve a report |
| `GET` | `/config` · `/ping` · `/health` | Payment mode; liveness check (no database); health check with the database type |

---

## Payments (SSLCommerz)

1. The server creates a pending payment and asks SSLCommerz for a payment page.
2. The backer pays with bKash, Nagad, Rocket, a card or internet banking. Jogaar never sees card numbers or PINs.
3. SSLCommerz sends the backer back (`/api/payments/success`, `fail` or `cancel`) and also notifies `/api/payments/ipn` directly.
4. The server asks SSLCommerz to **confirm** the payment: the validation ID, transaction ID, amount and currency must all match. Only then is the contribution recorded, **exactly once**, even if the redirect and the IPN arrive at the same moment.

**Try the sandbox** (no account needed):

```bash
SSLCOMMERZ_STORE_ID=testbox SSLCOMMERZ_STORE_PASSWORD=qwerty npm run server
```

Use the test card `4111 1111 1111 1111`, any future expiry, CVV `111` and OTP `111111`.

**Going live:** get a merchant account at [sslcommerz.com](https://sslcommerz.com), then set your live store ID and password, `SSLCOMMERZ_LIVE=true`, and an `https://` `PUBLIC_URL`. Keep the password in your host's secret settings, never in code.

---

## Hosting for free

| Part | Free service | What it does |
| --- | --- | --- |
| Website | **GitHub Pages** | Rebuilt and published on every push to `master` |
| Server | **Render** (`render.yaml` Blueprint) | The API, payments and notifications. Sleeps when idle; the site shows "Starting the server…" while it wakes |
| Database | **Neon** (PostgreSQL) | All shared data; no card needed |

Alternatively, run everything on one always-on **Oracle Cloud Always Free** server, with a one-command setup and automatic HTTPS.

The click-by-click guide for each option is in **[deploy/README.md](deploy/README.md)**.

---

## Project structure

```
src/
  api/              data layer: local.js (browser storage), remote.js (server API); client.js picks one
  components/       Navbar, Footer, CampaignCard, ShareButton, NotificationBell, ReportDialog, ServerWaking, Modal…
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
scripts/            build helpers (per-page HTML for GitHub Pages, sitemap; server build)
deploy/             hosting guide, plus the Oracle kit: Docker Compose, Caddy (HTTPS), setup script
render.yaml         Render Blueprint for the free API server
neon.ts             Neon project configuration (used by the Neon CLI)
docs/screenshots/   images used in this README
```

---

## Contributing

Issues and pull requests are welcome.

1. Fork the repository and create a branch, e.g. `feature/campaign-faq`.
2. Make your change. Keep both languages in `src/i18n/strings.js` up to date.
3. Run `npm test` and `npm run test:server`; both must pass.
4. Open a pull request describing what changed and why, with a screenshot for UI changes.

Never commit secrets: `.env.local`, database addresses and payment passwords stay out of Git.

---

## License

Released under the [MIT License](LICENSE). You're free to use, change and share Jogaar, including commercially, as long as the copyright notice is kept.

<div align="center">

Made with ❤️ for small businesses in Bangladesh.

</div>
