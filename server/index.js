"use strict";
/**
 * Starts the Jogaar server: the REST API under /api and, when `npm run build`
 * has been run, the website itself.
 *
 *   PORT          port to listen on (default 4000)
 *   JOGAAR_DB     SQLite file (default server/data/jogaar.db)
 *   ADMIN_EMAILS  comma-separated admin emails
 *   PUBLIC_URL    this server's public address, used for payment callbacks
 *                 (default http://localhost:PORT)
 *   SITE_URL      the website's address, where backers return after paying
 *                 (default PUBLIC_URL; set http://localhost:3000 with `npm start`)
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
const publicUrl = process.env.PUBLIC_URL || `http://localhost:${port}`;

let payments = null;
if (process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD) {
  payments = createSslcommerz({
    storeId: process.env.SSLCOMMERZ_STORE_ID,
    storePassword: process.env.SSLCOMMERZ_STORE_PASSWORD,
    sandbox: process.env.SSLCOMMERZ_LIVE !== "true",
  });
}

const db = openDb();
const app = createApp(db, { payments, publicUrl, siteUrl: process.env.SITE_URL || publicUrl });

const buildDir = path.join(__dirname, "..", "build");
if (fs.existsSync(path.join(buildDir, "index.html"))) {
  app.use(express.static(buildDir, { index: false, maxAge: "1h" }));
  // Single-page app: let the React router handle every other path.
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(buildDir, "index.html"));
  });
}

app.listen(port, () => {
  console.log(`Jogaar server running at http://localhost:${port}`);
  console.log(
    payments
      ? `Payments: SSLCommerz ${payments.sandbox ? "sandbox (test mode)" : "LIVE"}, callbacks to ${publicUrl}`
      : "Payments: demo checkout (set SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD for real payments)"
  );
});
