"use strict";
/**
 * Starts the Jogaar server: the REST API under /api and, when `npm run build`
 * has been run, the website itself.
 *
 *   PORT          port to listen on (default 4000)
 *   DATABASE_URL  PostgreSQL connection string (e.g. from Neon); without it, SQLite is used
 *   JOGAAR_DB     SQLite file (default server/data/jogaar.db)
 *   ADMIN_EMAILS  comma-separated admin emails
 *   PUBLIC_URL    this server's public address, used for payment callbacks
 *                 (default: Render's address when running on Render, else http://localhost:PORT)
 *   SITE_URL      the website's address, where backers return after paying
 *                 (default PUBLIC_URL; set http://localhost:3000 with `npm start`)
 *   CORS_ORIGINS  extra web addresses allowed to call the API from a browser
 *                 (default: SITE_URL's address when it differs from this server)
 *   SSLCOMMERZ_STORE_ID / SSLCOMMERZ_STORE_PASSWORD
 *                 enable real payments through SSLCommerz; without them the
 *                 demo checkout is used
 *   SSLCOMMERZ_LIVE=true  use the live gateway instead of the sandbox
 */
const fs = require("fs");
const path = require("path");
const express = require("express");
const { openDb } = require("./db");
const { createApp } = require("./app");
const { createSslcommerz } = require("./sslcommerz");

const port = Number(process.env.PORT) || 4000;
// Render tells each service its public address in RENDER_EXTERNAL_URL.
const publicUrl = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${port}`;

let payments = null;
if (process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD) {
  payments = createSslcommerz({
    storeId: process.env.SSLCOMMERZ_STORE_ID,
    storePassword: process.env.SSLCOMMERZ_STORE_PASSWORD,
    sandbox: process.env.SSLCOMMERZ_LIVE !== "true",
  });
}

async function main() {
  const db = await openDb();
  const siteUrl = process.env.SITE_URL || publicUrl;
  // When the website lives elsewhere (e.g. GitHub Pages), let it call this API.
  const corsOrigins = (process.env.CORS_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean);
  const siteOrigin = new URL(siteUrl).origin;
  if (siteOrigin !== new URL(publicUrl).origin) corsOrigins.push(siteOrigin);
  if (process.env.NODE_ENV !== "production") corsOrigins.push("http://localhost:3000");
  const app = createApp(db, { payments, publicUrl, siteUrl, corsOrigins });
  // Behind Render's or Caddy's proxy, trust their X-Forwarded-For so login limits apply per visitor.
  app.set("trust proxy", "loopback, linklocal, uniquelocal");

  const buildDir = path.join(__dirname, "..", "build");
  const hasWebsite = fs.existsSync(path.join(buildDir, "index.html"));
  if (!hasWebsite && siteUrl !== publicUrl) {
    // API-only deployment (e.g. on Render): send people who open the server's address to the website.
    app.get("/", (req, res) => res.redirect(302, siteUrl));
  }
  if (hasWebsite) {
    app.use(express.static(buildDir, { index: false, maxAge: "1h" }));
    // Single-page app: let the React router handle every other path.
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
      res.sendFile(path.join(buildDir, "index.html"));
    });
  }

  const server = app.listen(port, () => {
    console.log(`Jogaar server running at http://localhost:${port} (public address: ${publicUrl})`);
    console.log(`Database: ${db.dialect === "postgres" ? "PostgreSQL (DATABASE_URL)" : "SQLite"}`);
    console.log(hasWebsite ? "Website: served from ./build" : `Website: ${siteUrl} (API only here)`);
    if (corsOrigins.length) console.log(`Browser access allowed from: ${corsOrigins.join(", ")}`);
    console.log(
      payments
        ? `Payments: SSLCommerz ${payments.sandbox ? "sandbox (test mode)" : "LIVE"}, callbacks to ${publicUrl}`
        : "Payments: demo checkout (set SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD for real payments)"
    );
  });

  // Hosts stop the app with SIGTERM when redeploying: finish requests, then close the database.
  process.on("SIGTERM", () => {
    server.close(() => db.close().finally(() => process.exit(0)));
  });
}

main().catch((err) => {
  console.error("Jogaar could not start:", err.message);
  process.exit(1);
});
