"use strict";
/**
 * A fresh, empty database for each test file:
 *   - SQLite in memory by default;
 *   - PostgreSQL when TEST_DATABASE_URL is set (its tables are dropped first, so point
 *     it at a throwaway database). CI runs the tests both ways.
 */
const { openDb } = require("../db");

async function freshDb() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return openDb({ file: ":memory:" });
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: url });
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await pool.end();
  return openDb({ url });
}

module.exports = { freshDb };
