# Deploying Jogaar online for free: end-to-end guide

Jogaar can run online for free in three ways. Most people do **Part 1 + Part 2**: the website on GitHub Pages, and the server and database on Render + Neon. All three parts are free and need no credit card in most cases.

| | **Part 1: GitHub Pages only** | **Part 2: + Render + Neon** (recommended) | **Part 3: Oracle Cloud** (alternative) |
| --- | --- | --- | --- |
| What you get | The website as a demo | **The full app**: shared accounts, real data, admins, notifications, real payments | The full app, on your own server |
| Where data lives | Each visitor's browser | Neon (hosted PostgreSQL) | A disk on your server |
| Card needed | No | Neon: no. Render: usually not (it sometimes asks to verify) | Yes, for identity verification (not charged) |
| Time | 5 minutes | +20 minutes, all in the browser | 30–45 minutes, with a terminal |
| Trade-off | Not shared | The free server **sleeps after 15 minutes idle**; the first visit after that takes up to a minute (the site shows a notice) | Never sleeps; you manage a server |
| Website address | `https://kmmehedihassan.github.io/Jogaar/` | same | `https://<server-ip>.sslip.io` or your domain |

> Free plans change. These steps match GitHub's, Render's, Neon's and Oracle's offers as of December 2026, so check their pages if a screen looks different.

---

## Part 1: The website on GitHub Pages (5 minutes)

Every push to `master` runs `.github/workflows/pages.yml`, which builds the site and publishes it to the `gh-pages` branch. You only need to tell GitHub to serve that branch, once.

### Step 1: Turn on Pages

1. Open **https://github.com/kmmehedihassan/Jogaar/settings/pages**. (Or: repository → **Settings** tab → **Pages** in the left menu.)
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Under **Branch**, choose **`gh-pages`** and folder **`/ (root)`**, then click **Save**.

   > If `gh-pages` isn't in the list, open the **Actions** tab, choose **Deploy to GitHub Pages** → **Run workflow** → **Run workflow**, wait about 2 minutes for it to finish, then come back.

4. Wait 1–2 minutes. The Pages settings page then shows **"Your site is live at https://kmmehedihassan.github.io/Jogaar/"**.

### Step 2: Check it works

Open these, and each should show the right page:

- https://kmmehedihassan.github.io/Jogaar/ (home)
- https://kmmehedihassan.github.io/Jogaar/discover/
- https://kmmehedihassan.github.io/Jogaar/campaigns/retro-cafe/

Then create an account. In this version the first account created in a browser is that browser's admin, so you'll see the **Admin** link in the account menu.

### Step 3: Updating

Nothing to do. Every push to `master` republishes the site within about 2 minutes. You can watch the run in the **Actions** tab.

### What this version can and can't do (until you do Part 2)

- ✅ Every page and feature works: campaigns, rewards, comments, dashboard, admin, Bangla, dark mode.
- ⚠️ Data is stored **in each visitor's browser**. Two people don't see each other's accounts or contributions, and clearing the browser resets the data.
- ⚠️ Payments use the **demo checkout** (nothing is charged).

That's perfect as a demo link. **Part 2 turns this same website into the full, shared platform.**

### Troubleshooting

| Problem | Fix |
| --- | --- |
| "404 — There isn't a GitHub Pages site here" | Pages isn't switched on, or is set to the wrong branch. Redo Step 1. |
| The site shows an old version | Check the latest **Deploy to GitHub Pages** run in **Actions** succeeded; then hard-refresh (Ctrl+Shift+R). |
| The workflow fails at "Publish to the gh-pages branch" | Settings → Actions → General → **Workflow permissions** → choose **Read and write permissions** → Save, then re-run. |

---

## Part 2: The full app with Render + Neon (about 20 minutes, no server to manage)

After this part, the website from Part 1 talks to a real server:

```
Visitors ──► GitHub Pages (website) ──► Render (Jogaar server, free) ──► Neon (PostgreSQL database, free)
```

### Step 1: Create the free database on Neon (5 minutes)

1. Go to **https://neon.com** and click **Sign up**. Choose **Continue with GitHub** (no card needed).
2. Create a project:
   - **Project name:** `jogaar`
   - **Region:** **AWS Asia Pacific (Singapore)**, the same region as the server in Step 2, so they're fast together.
   - Keep the other defaults and click **Create project**.
3. On the project dashboard, click **Connect** (or **Connection string**), make sure the database is `neondb` and **Connection pooling** is on, and **copy the connection string**. It looks like this (note `-pooler` in the address):

   ```
   postgresql://neondb_owner:AbC123xyz@ep-cool-name-123456-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```

   Using the Neon CLI instead? `neon deploy` writes the same address into `.env.local` as `DATABASE_URL` (the pooled one). `npm run server` reads that file, so your own computer uses Neon too.

   This contains a password: **keep it private**. Never put it on GitHub. You'll paste it into Render only.

Jogaar creates its tables and sample campaigns by itself the first time the server starts.

### Step 2: Start the server on Render (10 minutes)

The repository contains a **Render Blueprint** (`render.yaml`) that sets everything up.

1. Go to **https://render.com** and click **Get Started**. Choose **GitHub** to sign up.
2. In the Render dashboard, click **New +** → **Blueprint**.
3. **Connect your GitHub account** when asked, and give Render access to the **`Jogaar`** repository (choosing "Only select repositories" is fine).
4. Select **kmmehedihassan/Jogaar**. Render reads `render.yaml` and shows one service, **`jogaar-api`** (Free plan, Singapore).
5. Render asks for two values:
   - **`DATABASE_URL`**: paste the Neon connection string from Step 1.
   - **`ADMIN_EMAILS`**: the email you'll sign up with on Jogaar, for example `you@gmail.com`. That account gets the Admin page. Separate several emails with commas.
6. Click **Apply** (or **Deploy Blueprint**). The first deploy takes 1–3 minutes.
7. Open the service **jogaar-api** and copy its address at the top, for example `https://jogaar-api.onrender.com`. Render may add letters if the name is taken, like `https://jogaar-api-x1y2.onrender.com`.
8. Check it works: open **`<your Render address>/api/health`** in your browser. You should see:

   ```json
   {"ok":true,"database":"postgres"}
   ```

> **If Render asks for a card:** Render sometimes asks to verify a card as an anti-abuse check, even for free services; it isn't charged. If you'd rather not, use Part 3 (Oracle) instead, or try again later from the same account.

### Step 3: Connect the website to the server (3 minutes)

1. Open **https://github.com/kmmehedihassan/Jogaar/settings/variables/actions**. (Or: repository → **Settings** → **Secrets and variables** → **Actions** → **Variables** tab.)
2. Click **New repository variable**:
   - **Name:** `JOGAAR_API_URL`
   - **Value:** your Render address followed by `/api`, for example `https://jogaar-api.onrender.com/api`
   - Click **Add variable**.
3. Rebuild the website: open the **Actions** tab → **Deploy to GitHub Pages** → **Run workflow** → **Run workflow**. Wait about 2 minutes until it shows a green tick.

### Step 4: Check everything works (2 minutes)

1. Open **https://kmmehedihassan.github.io/Jogaar/**. If the server was asleep, you'll see **"Starting the server…"** for up to a minute. That's normal on the free plan.
2. **Sign up with your admin email.** Your account menu now has **Admin**.
3. Open the site on your phone or in another browser, sign up as someone else, and back a campaign or leave a comment. Your first account gets a 🔔 notification. **Everyone now shares the same data.** 🎉

### Step 5 (optional): Real payments with SSLCommerz

1. In Render, open **jogaar-api** → **Environment** → **Add Environment Variable**, and add:

   | Key | Value (sandbox, for testing) |
   | --- | --- |
   | `SSLCOMMERZ_STORE_ID` | `testbox` |
   | `SSLCOMMERZ_STORE_PASSWORD` | `qwerty` |

2. Click **Save changes**; Render redeploys automatically (about 1 minute).
3. On the website, "Back this campaign" becomes **Continue to payment**. Test with card `4111 1111 1111 1111`, any future expiry, CVV `111`, OTP `111111`.
4. **Going live:** when SSLCommerz approves your merchant account (apply at **https://sslcommerz.com**; it needs business or trade documents), replace the two values with your live store ID and password, and add `SSLCOMMERZ_LIVE` = `true`.

Payment callbacks go to the Render address automatically. Backers return to the GitHub Pages site (`SITE_URL` in `render.yaml`).

### Everyday tasks

| Task | How |
| --- | --- |
| Update the app | Push to `master`. Render redeploys the server and GitHub Pages rebuilds the website automatically. |
| See the server's log | Render → jogaar-api → **Logs** |
| Change settings (admins, payments) | Render → jogaar-api → **Environment** → edit → **Save changes** |
| Look at or back up the data | Neon → your project → **Tables** (browse), or **Backup & Restore** |
| Stop the server sleeping (optional) | Create a free monitor at **https://uptimerobot.com** that opens `<your Render address>/api/ping` every 10 minutes. One always-on free service fits in Render's 750 free hours a month. `/api/ping` doesn't wake the database, so Neon's free hours aren't used up. |

### Free-plan limits worth knowing

- **Render free:** the server sleeps after 15 minutes without visitors (about a minute to wake), with 750 running hours a month. Its disk isn't kept, which is why the data lives on Neon.
- **Neon free:** 1 GB of storage and about 100 hours of database compute a month. The database sleeps when idle and wakes in under a second. That's plenty for Jogaar at this stage.

### Troubleshooting

| Problem | Fix |
| --- | --- |
| The site still behaves like the demo (data not shared) | Check the `JOGAAR_API_URL` variable (Step 3: it must end in `/api`), then re-run **Deploy to GitHub Pages**. |
| "Can't reach the server" on the site | Open `<Render address>/api/health`. If that fails, check Render → jogaar-api → **Logs**. |
| Render log says it can't connect to the database | Re-copy the Neon connection string into `DATABASE_URL` (Render → Environment), including `?sslmode=require`. |
| No Admin link | Your sign-up email must match `ADMIN_EMAILS` exactly. Fix it in Render → Environment, then log out and back in. |
| Render's deploy fails | Open the deploy's log in Render. Most often `DATABASE_URL` is missing. |
| You renamed the repository or account | Update `SITE_URL` in Render → Environment to the new GitHub Pages address. |

---

## Part 3 (alternative): The full app on Oracle Cloud Always Free (30–45 minutes)

Choose this instead of Part 2 if you want a server that **never sleeps** and are comfortable using a terminal. You get the whole app (website, server and database) on one small virtual server that Oracle gives away for free permanently, with HTTPS and optional real payments.

### What you need

- An email address and a phone number.
- A debit or credit card for Oracle's identity check. Oracle places a small temporary hold that is released. Always Free resources are never billed, as long as you don't upgrade the account to "Pay As You Go".
- About 45 minutes.

### Step 1: Create your Oracle Cloud account

1. Go to **https://www.oracle.com/cloud/free/** and click **Start for free**.
2. Fill in your details. For **Home Region**, choose **Singapore (Southeast)** or **India West (Mumbai)**: they're the closest to Bangladesh. **You can't change this later.**
3. Verify your email and phone, add the card, and finish. Setting up the account can take a few minutes.
4. Sign in at **https://cloud.oracle.com**.

### Step 2: Create the server

1. In the console menu (☰), go to **Compute → Instances**, and click **Create instance**.
2. **Name:** `jogaar`.
3. **Image and shape → Edit:**
   - **Image:** click **Change image** → **Ubuntu** → **Canonical Ubuntu 24.04** → **Select image**.
   - **Shape:** click **Change shape** → **Ampere** → **VM.Standard.A1.Flex**, set **1–2 OCPUs** and **6–12 GB memory** → **Select shape**. It's labelled *Always Free-eligible*.
   - If you later get **"Out of host capacity"**: try again in a few hours, or pick the shape **VM.Standard.E2.1.Micro** (AMD, also Always Free). It's slower, but enough for Jogaar.
4. **Networking:** keep the defaults (a new virtual cloud network and public subnet). Make sure **Assign a public IPv4 address** is **Yes**.
5. **Add SSH keys:** choose **Generate a key pair for me**, then click **Save private key**. It downloads a file like `ssh-key-2026-12-06.key`. **Keep it safe:** it's the only way to log in to the server.
6. Click **Create**. After 1–2 minutes the instance turns **Running**. Copy its **Public IP address**, for example `152.67.1.23`.

### Step 3: Open the web ports (80 and 443)

Oracle blocks web traffic by default.

1. On the instance page, under **Primary VNIC**, click the **Subnet** link.
2. Click **Security Lists** → **Default Security List for …**.
3. Click **Add Ingress Rules** and fill in:
   - **Source CIDR:** `0.0.0.0/0`
   - **IP Protocol:** TCP
   - **Destination Port Range:** `80,443`
   - Click **Add Ingress Rules**.

(The setup script in Step 5 also opens these ports in the server's own firewall.)

### Step 4: Connect to the server

**Windows (PowerShell):**

```powershell
icacls "$HOME\Downloads\ssh-key-2026-12-06.key" /inheritance:r /grant:r "$($env:USERNAME):(R)"
```

```powershell
ssh -i "$HOME\Downloads\ssh-key-2026-12-06.key" ubuntu@152.67.1.23
```

**macOS / Linux:**

```bash
chmod 600 ~/Downloads/ssh-key-2026-12-06.key
```

```bash
ssh -i ~/Downloads/ssh-key-2026-12-06.key ubuntu@152.67.1.23
```

Replace the file name and IP with yours. Type `yes` when asked about the fingerprint. You're in when the prompt looks like `ubuntu@jogaar:~$`.

### Step 5: Install Jogaar (one command)

```bash
curl -fsSL https://raw.githubusercontent.com/kmmehedihassan/Jogaar/master/deploy/setup-server.sh | bash
```

The script:

1. installs Docker;
2. opens ports 80 and 443 in the server firewall;
3. downloads Jogaar into `~/Jogaar`;
4. asks for your **admin email**. Type the email you'll sign up with; that account gets the Admin page;
5. builds and starts Jogaar with **Caddy**, which gets a free HTTPS certificate automatically.

The first build takes **5–10 minutes**. At the end it prints your address:

```
Done! Jogaar will be live at: https://152-67-1-23.sslip.io
```

(`sslip.io` is a free service that turns your IP into a web address, so you don't need to buy a domain.)

### Step 6: Check it works

1. Open the printed address. If the browser warns about the certificate, wait a minute and refresh: Caddy is still fetching it.
2. **Sign up with the admin email** from Step 5. Your account menu shows **Admin**.
3. Back a campaign, post a comment, and open the site in another browser or on your phone: the data is shared now.

### Step 7 (optional): Real payments with SSLCommerz

First try the **sandbox** (test mode, no real money):

```bash
nano ~/Jogaar/deploy/.env
```

Set:

```
SSLCOMMERZ_STORE_ID=testbox
SSLCOMMERZ_STORE_PASSWORD=qwerty
SSLCOMMERZ_LIVE=false
```

Save (Ctrl+O, Enter, Ctrl+X) and apply:

```bash
bash ~/Jogaar/deploy/setup-server.sh
```

"Back this campaign" now becomes **Continue to payment**. Test with card `4111 1111 1111 1111`, any future expiry, CVV `111`, OTP `111111`.

**Going live:** apply for a merchant account at **https://sslcommerz.com** (it needs your business or trade documents). When you receive your live store ID and password, put them in `.env` with `SSLCOMMERZ_LIVE=true` and run the script again. The store password is a secret: only ever put it in this `.env` file on the server, never in GitHub.

### Step 8 (optional): Your own domain

1. Buy a domain (for example a `.com`, or a `.com.bd` from a local registrar).
2. In the domain's DNS settings, add an **A record**: host `@` (or a subdomain such as `www`) → value: your server IP.
3. On the server, set `DOMAIN=yourdomain.com` in `~/Jogaar/deploy/.env` and run `bash ~/Jogaar/deploy/setup-server.sh`. HTTPS is set up automatically.

### Everyday tasks

| Task | Command (on the server) |
| --- | --- |
| Update to the latest code from GitHub | `bash ~/Jogaar/deploy/setup-server.sh` |
| Change settings | `nano ~/Jogaar/deploy/.env`, then run the script again |
| See the app's log | `sudo docker compose -f ~/Jogaar/deploy/docker-compose.yml logs -f app` |
| Restart | `sudo docker compose -f ~/Jogaar/deploy/docker-compose.yml restart` |
| Back up the database to your home folder | `sudo docker compose -f ~/Jogaar/deploy/docker-compose.yml exec -T app cat server/data/jogaar.db > ~/jogaar-backup-$(date +%F).db` |
| Download that backup to your computer (run on your computer) | `scp -i <your-key> ubuntu@<server-ip>:~/jogaar-backup-*.db .` |

### Troubleshooting

| Problem | Fix |
| --- | --- |
| The site doesn't open at all | Check Step 3 (ingress rule for 80 and 443), then run the setup script again: it re-opens the server firewall. |
| Certificate warning that doesn't go away | Ports 80/443 must be reachable for Caddy to get the certificate. Check Step 3, then run `sudo docker compose -f ~/Jogaar/deploy/docker-compose.yml logs caddy`. |
| No Admin link | Your sign-up email must exactly match `ADMIN_EMAILS` in `.env`. Fix it, run the script again, and log in again. |
| "Out of host capacity" when creating the server | Try again later, or use the `VM.Standard.E2.1.Micro` shape. |
| Payments return to the wrong address | `PUBLIC_URL` is set from `DOMAIN` automatically; make sure `DOMAIN` is your current address. |
| Oracle says the instance may be reclaimed for being idle | Oracle can reclaim Always Free instances that are almost completely idle for 7 days. A site with visitors is rarely affected. Upgrading to Pay As You Go removes this (Always Free resources stay free), but only if you're comfortable having a card on a paid account. |

### Why not Railway, Koyeb or Fly.io?

As of December 2026 their free offers are trial credits or paid plans for new users, not lasting free plans. Render's free plan works (Part 2) because the data is kept on Neon instead of Render's disk, which is erased whenever the server restarts.
