# Deploying Jogaar online for free: end-to-end guide

There are two free ways to put Jogaar online. You can do both: most people start with Part 1 (5 minutes) and add Part 2 when they want real users and payments.

| | **Part 1: GitHub Pages** | **Part 2: Oracle Cloud Always Free** |
| --- | --- | --- |
| What runs | The website only | The whole app: website, server, database |
| Where data lives | In each visitor's own browser | On your server, shared by everyone |
| Real payments | No (demo checkout) | Yes, with SSLCommerz |
| You need | Your GitHub account | An Oracle Cloud account (a card for identity verification; Always Free resources are never charged) |
| Time | ~5 minutes | ~30–45 minutes the first time |
| Address | `https://kmmehedihassan.github.io/Jogaar/` | `https://<server-ip>.sslip.io` (free) or your own domain |
| Cost | Free | Free |

> Free plans change. These steps match GitHub's and Oracle's offers as of December 2026, so check their pages if a screen looks different.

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

### What this version can and can't do

- ✅ Every page and feature works: campaigns, rewards, comments, dashboard, admin, Bangla, dark mode.
- ⚠️ Data is stored **in each visitor's browser**. Two people don't see each other's accounts or contributions, and clearing the browser resets the data.
- ⚠️ Payments use the **demo checkout** (nothing is charged).

That makes it perfect as a demo or portfolio link. For a real shared platform, continue with Part 2.

### Troubleshooting

| Problem | Fix |
| --- | --- |
| "404 — There isn't a GitHub Pages site here" | Pages isn't switched on, or is set to the wrong branch. Redo Step 1. |
| The site shows an old version | Check the latest **Deploy to GitHub Pages** run in **Actions** succeeded; then hard-refresh (Ctrl+Shift+R). |
| The workflow fails at "Publish to the gh-pages branch" | Settings → Actions → General → **Workflow permissions** → choose **Read and write permissions** → Save, then re-run. |

---

## Part 2: The full app on Oracle Cloud Always Free (30–45 minutes)

You'll get the real platform: one shared database, admin accounts you choose, HTTPS, and optional real payments through SSLCommerz. It runs on a small virtual server that Oracle gives away for free permanently.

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

### Why Oracle, and not Render, Railway, Koyeb or Fly.io?

As of December 2026 their free plans either **sleep when idle and erase local files**, or are trial credits rather than a lasting free plan. Render's free web services, for example, lose their files, and so the SQLite database, whenever they restart or spin down: every account and contribution would disappear. Oracle's Always Free server keeps its disk, so your data stays.
