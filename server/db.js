"use strict";
/**
 * Jogaar's tables, upgrades and sample data, for SQLite and PostgreSQL alike.
 *
 *   const db = await openDb();                       // DATABASE_URL → Postgres, else SQLite
 *   const db = await openDb({ file: ":memory:" });   // throwaway SQLite (tests)
 */
const fs = require("fs");
const path = require("path");
const { connect } = require("./database");

const DAY = 24 * 60 * 60 * 1000;
const SEED_FILE = path.join(__dirname, "..", "src", "data", "campaigns.json");

/** Timestamps and money need 64-bit integers: INTEGER in SQLite, BIGINT in PostgreSQL. */
function schema(dialect) {
  const BIG = dialect === "postgres" ? "BIGINT" : "INTEGER";
  return `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  contact TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at ${BIG} NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at ${BIG} NOT NULL,
  expires_at ${BIG} NOT NULL
);
CREATE TABLE IF NOT EXISTS campaigns (
  id TEXT PRIMARY KEY,
  owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  owner_name TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  location TEXT NOT NULL,
  image TEXT NOT NULL,
  summary TEXT NOT NULL,
  story TEXT NOT NULL,
  goal ${BIG} NOT NULL,
  raised ${BIG} NOT NULL DEFAULT 0,
  backers INTEGER NOT NULL DEFAULT 0,
  rewards TEXT NOT NULL DEFAULT '[]',
  verified INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at ${BIG} NOT NULL,
  ends_at ${BIG} NOT NULL
);
CREATE TABLE IF NOT EXISTS updates (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at ${BIG} NOT NULL
);
CREATE TABLE IF NOT EXISTS pledges (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  amount ${BIG} NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  method TEXT NOT NULL,
  reward_id TEXT,
  reward_title TEXT,
  created_at ${BIG} NOT NULL
);
CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  is_owner INTEGER NOT NULL DEFAULT 0,
  body TEXT NOT NULL,
  created_at ${BIG} NOT NULL
);
CREATE TABLE IF NOT EXISTS saved (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  created_at ${BIG} NOT NULL,
  PRIMARY KEY (user_id, campaign_id)
);
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('campaign', 'comment')),
  target_id TEXT NOT NULL,
  campaign_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at ${BIG} NOT NULL,
  resolved_at ${BIG}
);
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  campaign_id TEXT,
  campaign_title TEXT NOT NULL DEFAULT '',
  actor_name TEXT NOT NULL DEFAULT '',
  amount ${BIG},
  created_at ${BIG} NOT NULL,
  read_at ${BIG}
);
CREATE TABLE IF NOT EXISTS payments (
  tran_id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount ${BIG} NOT NULL,
  reward_id TEXT,
  message TEXT NOT NULL DEFAULT '',
  anonymous INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'cancelled')),
  val_id TEXT,
  method TEXT,
  pledge_id TEXT,
  created_at ${BIG} NOT NULL,
  updated_at ${BIG} NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_reports_open ON reports(resolved_at);
CREATE INDEX IF NOT EXISTS idx_pledges_campaign ON pledges(campaign_id);
CREATE INDEX IF NOT EXISTS idx_pledges_user ON pledges(user_id);
CREATE INDEX IF NOT EXISTS idx_comments_campaign ON comments(campaign_id);
CREATE INDEX IF NOT EXISTS idx_updates_campaign ON updates(campaign_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
`;
}

/** Brings SQLite files created by older versions up to date (PostgreSQL databases start current). */
async function migrate(db) {
  if (db.dialect !== "sqlite") return;
  const cols = db.raw.prepare("PRAGMA table_info(campaigns)").all().map((c) => c.name);
  if (!cols.includes("verified")) {
    db.raw.exec("ALTER TABLE campaigns ADD COLUMN verified INTEGER NOT NULL DEFAULT 0");
    // Sample campaigns (no owner account) count as verified.
    db.raw.exec("UPDATE campaigns SET verified = 1 WHERE owner_id IS NULL");
  }
  if (!cols.includes("hidden")) db.raw.exec("ALTER TABLE campaigns ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0");
}

async function seed(t, now = Date.now()) {
  const raw = JSON.parse(fs.readFileSync(SEED_FILE, "utf8"));
  for (const c of raw) {
    await t.run(
      `INSERT INTO campaigns
        (id, owner_id, owner_name, title, category, location, image, summary, story, goal, raised, backers, rewards, verified, created_at, ends_at)
        VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        c.id,
        c.ownerName,
        c.title,
        c.category,
        c.location,
        c.image,
        c.summary,
        JSON.stringify(c.story),
        c.goal,
        c.raised,
        c.backers,
        JSON.stringify(c.rewards || []),
        now - c.createdDaysAgo * DAY,
        now + c.endsInDays * DAY,
      ]
    );
    for (const u of c.updates || []) {
      await t.run("INSERT INTO updates (id, campaign_id, title, body, created_at) VALUES (?, ?, ?, ?, ?)", [
        `${c.id}-${u.id}`,
        c.id,
        u.title,
        u.body,
        now - u.daysAgo * DAY,
      ]);
    }
    for (const m of c.comments || []) {
      await t.run(
        "INSERT INTO comments (id, campaign_id, user_id, user_name, is_owner, body, created_at) VALUES (?, ?, NULL, ?, ?, ?, ?)",
        [`${c.id}-${m.id}`, c.id, m.userName, m.isOwner ? 1 : 0, m.body, now - m.daysAgo * DAY]
      );
    }
  }
}

/** Opens the database, creates or upgrades the tables, and adds the sample campaigns once. */
async function openDb(options = {}) {
  const db = connect(options);
  await db.exec(schema(db.dialect));
  await migrate(db);
  await db.tx(async (t) => {
    const seeded = await t.get(`SELECT value FROM meta WHERE key = 'seeded'${t.lock}`);
    if (seeded) return;
    // Another server starting at the same moment may be seeding too: only one wins.
    const claimed = await t.run(
      db.dialect === "postgres"
        ? "INSERT INTO meta (key, value) VALUES ('seeded', ?) ON CONFLICT (key) DO NOTHING"
        : "INSERT OR IGNORE INTO meta (key, value) VALUES ('seeded', ?)",
      [String(Date.now())]
    );
    if (claimed.changes) await seed(t);
  });
  return db;
}

module.exports = { openDb };
