"use strict";
/**
 * One small, async database interface for the server, with two backends:
 *
 *   - SQLite (better-sqlite3): the default. One file on disk — great for your own
 *     computer, Docker and a VPS such as Oracle Cloud.
 *   - PostgreSQL (pg): used when DATABASE_URL is set — for hosted databases such as
 *     Neon, so the app can run on hosts without a persistent disk (e.g. Render free).
 *
 * Queries are written once, with `?` placeholders:
 *
 *   await db.all("SELECT * FROM users WHERE email = ?", [email])   -> rows
 *   await db.get(...)                                              -> first row or undefined
 *   await db.run(...)                                              -> { changes }
 *   await db.tx(async (t) => { await t.get(...); await t.run(...) })   (all or nothing)
 *
 * Inside db.tx, `t.lock` is " FOR UPDATE" on PostgreSQL and "" on SQLite. Add it to a
 * SELECT to lock the rows it reads until the transaction ends (SQLite transactions are
 * already fully serialised).
 */
const fs = require("fs");
const path = require("path");

/** Rewrites `?` placeholders as $1, $2, … for PostgreSQL. */
function toPg(sql) {
  let n = 0;
  return sql.replace(/\?/g, () => `$${++n}`);
}

/* --------------------------------- SQLite -------------------------------- */

function openSqlite(file) {
  const Database = require("better-sqlite3");
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const raw = new Database(file);
  raw.pragma("journal_mode = WAL");
  raw.pragma("foreign_keys = ON");

  const cache = new Map();
  const prepare = (sql) => {
    let stmt = cache.get(sql);
    if (!stmt) {
      stmt = raw.prepare(sql);
      cache.set(sql, stmt);
    }
    return stmt;
  };

  // better-sqlite3 is synchronous and uses one connection. A transaction can await
  // (e.g. a payment check), so other requests wait for it to finish instead of
  // slipping their statements into it.
  // Note: the `while (inTx) await idle` checks are written inline on purpose, so that
  // checking and starting a transaction happen in the same tick and can't interleave.
  let idle = Promise.resolve();
  let inTx = false;

  const handle = {
    all: async (sql, params = []) => prepare(sql).all(...params),
    get: async (sql, params = []) => prepare(sql).get(...params),
    run: async (sql, params = []) => ({ changes: prepare(sql).run(...params).changes }),
    lock: "",
  };

  const db = {
    dialect: "sqlite",
    raw,
    async all(sql, params) {
      while (inTx) await idle;
      return handle.all(sql, params);
    },
    async get(sql, params) {
      while (inTx) await idle;
      return handle.get(sql, params);
    },
    async run(sql, params) {
      while (inTx) await idle;
      return handle.run(sql, params);
    },
    async exec(sql) {
      while (inTx) await idle;
      raw.exec(sql);
    },
    async tx(fn) {
      while (inTx) await idle;
      inTx = true;
      let release;
      idle = new Promise((resolve) => {
        release = resolve;
      });
      raw.exec("BEGIN IMMEDIATE");
      try {
        const result = await fn(handle);
        raw.exec("COMMIT");
        return result;
      } catch (err) {
        if (raw.inTransaction) raw.exec("ROLLBACK");
        throw err;
      } finally {
        inTx = false;
        release();
      }
    },
    async close() {
      raw.close();
    },
  };
  return db;
}

/* ------------------------------- PostgreSQL ------------------------------ */

/**
 * Hosted databases such as Neon hand out URLs with sslmode=require. The pg driver already
 * treats that as verify-full (encrypted and the certificate checked) but prints a warning
 * on every start; spell it out so the logs stay clean and the behaviour can't change.
 */
function strictSsl(url) {
  return url.replace(/([?&]sslmode=)(prefer|require|verify-ca)(?=&|$)/, "$1verify-full");
}

function openPostgres(url) {
  url = strictSsl(url);
  const { Pool, types } = require("pg");
  // Return BIGINT (counts, timestamps, amounts) and NUMERIC (sums) as JavaScript numbers.
  types.setTypeParser(20, (v) => (v === null ? null : Number(v)));
  types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));

  const pool = new Pool({
    connectionString: url,
    max: Number(process.env.DATABASE_POOL_SIZE) || 5,
    // Hosted Postgres (Neon, Supabase…) may be waking from sleep: allow time to connect.
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 30000,
  });
  pool.on("error", (err) => console.error("Database connection error:", err.message));

  const using = (client) => ({
    all: async (sql, params = []) => (await client.query(toPg(sql), params)).rows,
    get: async (sql, params = []) => (await client.query(toPg(sql), params)).rows[0],
    run: async (sql, params = []) => ({ changes: (await client.query(toPg(sql), params)).rowCount }),
    lock: " FOR UPDATE",
  });

  const base = using(pool);
  return {
    dialect: "postgres",
    pool,
    ...base,
    async exec(sql) {
      await pool.query(sql);
    },
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn(using(client));
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end();
    },
  };
}

/**
 * Opens the database: PostgreSQL when `url` (or DATABASE_URL) is set, otherwise SQLite
 * at `file` (or JOGAAR_DB, default server/data/jogaar.db; ":memory:" for a throwaway one).
 */
/**
 * An explicit `file` (tests use ":memory:") always means SQLite, so a DATABASE_URL in the
 * environment can never point a test at a real database. Otherwise DATABASE_URL picks PostgreSQL.
 */
function connect({ url, file } = {}) {
  if (file) return openSqlite(file);
  url = (url || process.env.DATABASE_URL || "").trim();
  if (url && !/^postgres(ql)?:\/\//.test(url)) {
    // pg would otherwise fail with a puzzling "getaddrinfo ENOTFOUND base".
    throw new Error(
      `DATABASE_URL must be a connection string starting with postgresql:// (it starts with "${url.slice(0, 12)}…"). ` +
        "Copy it from Neon → Connect, with connection pooling on."
    );
  }
  if (url) return openPostgres(url);
  return openSqlite(process.env.JOGAAR_DB || path.join(__dirname, "data", "jogaar.db"));
}

module.exports = { connect, toPg };
