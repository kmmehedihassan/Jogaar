# Hosting Jogaar for free

There are two free ways to put Jogaar online. You can use both.

| | **A. GitHub Pages** | **B. Oracle Cloud Always Free** |
| --- | --- | --- |
| What runs | The website only (browser-only mode) | The whole app: website, server, database |
| Where data lives | In each visitor's own browser | On your server, shared by everyone |
| Real payments | No (demo checkout) | Yes, with SSLCommerz |
| Sign-ups needed | None | Oracle Cloud account (needs a card for identity verification; Always Free resources aren't charged) |
| Setup time | Automatic | About 30 minutes |
| Address | `https://kmmehedihassan.github.io/Jogaar/` | `https://<your-server-ip>.sslip.io` (free) or your own domain |

> Free plans change often. These steps match the providers' plans as of December 2026, so check their pricing pages before relying on them.

---

## A. GitHub Pages (website only)

The workflow `.github/workflows/pages.yml` builds the site on every push to `master` and publishes it to the `gh-pages` branch. GitHub serves it at **https://kmmehedihassan.github.io/Jogaar/**.

If the site ever doesn't appear, check **Settings → Pages**: the source should be **Deploy from a branch**, branch **`gh-pages`**, folder **`/ (root)`**.

Good to know:

- Everything works, but accounts, campaigns and contributions are saved **only in the visitor's browser**. It's a great demo or portfolio link, not a shared platform.
- The first account created in a browser becomes that browser's admin.
- Each page gets its own title, description and link preview, and there's a sitemap for search engines (`scripts/build-pages.js`).

---

## B. Oracle Cloud Always Free (full app, ~30 minutes)

Oracle's Always Free tier includes a small virtual server that stays free, with enough room for Jogaar, its database and HTTPS. As of 2026 the Arm allowance is 2 CPU cores and 12 GB of memory, which is plenty.

### 1. Create the server

1. Sign up at **https://www.oracle.com/cloud/free/**. Choose a home region close to Bangladesh, such as **Singapore** or **Mumbai**. You can't change the home region later.
2. In the console, go to **Compute → Instances → Create instance**.
   - **Image:** Canonical **Ubuntu 24.04**.
   - **Shape:** *Ampere* → `VM.Standard.A1.Flex`, 1–2 OCPUs and 6–12 GB memory. These are marked "Always Free eligible".
     If Arm capacity is "out of host capacity", try again later, or use the always-free AMD `VM.Standard.E2.1.Micro`. It's slower, but it works.
   - **SSH keys:** download the private key it offers, or paste your own public key.
3. Click **Create** and note the **Public IP address**.

### 2. Open the web ports in Oracle's network

1. Open the instance, then its **Subnet**, then the **Default Security List**.
2. **Add Ingress Rules**: Source CIDR `0.0.0.0/0`, IP protocol TCP, destination port `80`.
3. Add a second rule the same way for port `443`.

### 3. Install Jogaar

Connect to the server (replace the key path and the IP):

```bash
ssh -i path/to/your-key.key ubuntu@YOUR.SERVER.IP
```

Then run the setup script. It installs Docker, opens the server's firewall, downloads Jogaar, asks for your admin email, and starts everything:

```bash
curl -fsSL https://raw.githubusercontent.com/kmmehedihassan/Jogaar/master/deploy/setup-server.sh | bash
```

When it finishes it prints your address, for example `https://152-67-1-23.sslip.io`. Open it and sign up with the admin email you entered.

### 4. Settings and updates

- Settings are in `~/Jogaar/deploy/.env`: admin emails, your own domain, and SSLCommerz keys for real payments. After editing it, run the setup script again.
- **To update** to the latest code, run the setup script again.
- **Your own domain:** point its DNS `A` record at the server IP, set `DOMAIN=yourdomain.com` in `.env`, and run the script again. HTTPS is set up automatically.
- **Backups:** the database lives in the `deploy_jogaar-data` Docker volume. To copy it out:

  ```bash
  sudo docker compose -f ~/Jogaar/deploy/docker-compose.yml exec app sh -c 'cat server/data/jogaar.db' > jogaar-backup.db
  ```

### Why not Render, Railway, Koyeb or Fly.io?

As of December 2026 their free plans either **sleep when idle and erase local files**, or are trial credits rather than a lasting free plan. Render's free web services, for example, lose their files (and so the SQLite database) whenever they restart or spin down. They're fine for a quick try, but every account and contribution would disappear, so they aren't a home for the full app.
