"use strict";
/**
 * Jogaar REST API. All routes are mounted under /api by server/index.js.
 * The browser-only store in src/api/local.js follows the same rules.
 */
const crypto = require("crypto");
const express = require("express");
const { methodFromCardType, PaymentGatewayError } = require("./sslcommerz");

const DAY = 24 * 60 * 60 * 1000;
const SESSION_TTL = 30 * DAY;
const CATEGORIES = ["Food & Drink", "Crafts", "Fashion", "Agriculture", "Retail", "Services"];
const BUILT_IN_IMAGES = ["pottery", "jewellery", "cafe", "boutique", "poultry", "handloom"];
const METHODS = ["bKash", "Nagad", "Card"];
const DURATIONS = [15, 30, 45, 60];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PASSWORD_RE = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}$/;
const MAX_IMAGE_CHARS = 1_500_000; // ~1.1 MB once decoded
const REPORT_REASONS = ["spam", "fraud", "offensive", "other"];

class HttpError extends Error {
  constructor(status, message, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}
const fail = (status, message, field) => {
  throw new HttpError(status, message, field);
};

const randomId = (bytes = 8) => crypto.randomBytes(bytes).toString("hex");
const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
const str = (v) => (typeof v === "string" ? v.trim() : "");

function hashPassword(password, salt) {
  return new Promise((resolve, reject) =>
    crypto.scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key.toString("hex"))))
  );
}

async function passwordMatches(password, user) {
  const actual = Buffer.from(await hashPassword(password, user.salt), "hex");
  const expected = Buffer.from(user.password_hash, "hex");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

/** Very small in-memory limiter for login attempts (per IP + email). */
function createLimiter({ max, windowMs }) {
  const hits = new Map();
  return {
    check(key) {
      const now = Date.now();
      const entry = hits.get(key);
      if (!entry || entry.reset < now) {
        hits.set(key, { count: 1, reset: now + windowMs });
        return true;
      }
      entry.count += 1;
      return entry.count <= max;
    },
    clear(key) {
      hits.delete(key);
    },
  };
}

/**
 * @param db       database from openDb() (SQLite or PostgreSQL; see database.js)
 * @param options
 *   adminEmails  accounts with these emails are admins
 *   payments     a payment gateway from createSslcommerz(), or null for the demo checkout
 *   publicUrl    address the payment gateway sends callbacks to (this server)
 *   siteUrl      address of the website, where backers return after paying
 *   corsOrigins  other web addresses allowed to call this API from a browser
 *                (e.g. the GitHub Pages site when the API runs on Render)
 */
function createApp(db, options = {}) {
  const payments = options.payments || null;
  const publicUrl = (options.publicUrl || "http://localhost:4000").replace(/\/+$/, "");
  const siteUrl = (options.siteUrl || publicUrl).replace(/\/+$/, "");
  const adminEmails = new Set(
    (options.adminEmails || (process.env.ADMIN_EMAILS || "").split(","))
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
  const isAdmin = (u) => Boolean(u && adminEmails.has(u.email));
  const corsOrigins = new Set((options.corsOrigins || []).map((o) => o.replace(/\/+$/, "")));
  const api = express.Router();

  // Cross-origin access for the website when it's hosted elsewhere (e.g. GitHub Pages).
  // Sign-in uses a bearer token header, not cookies, so no credentials are shared.
  api.use((req, res, next) => {
    const origin = req.get("origin");
    if (origin && corsOrigins.has(origin)) {
      res.set("Access-Control-Allow-Origin", origin);
      res.set("Vary", "Origin");
      res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
      res.set("Access-Control-Max-Age", "86400");
      if (req.method === "OPTIONS") return res.status(204).end();
    }
    return next();
  });
  api.use(express.json({ limit: "3mb" }));
  const loginLimiter = createLimiter({ max: 10, windowMs: 15 * 60 * 1000 });

  /* ------------------------------ helpers ------------------------------ */

  // Every query helper takes an optional `t` (a transaction from db.tx) and uses the
  // shared connection otherwise.
  const q = {
    userById: (id, t = db) => t.get("SELECT * FROM users WHERE id = ?", [id]),
    userByEmail: (email, t = db) => t.get("SELECT * FROM users WHERE email = ?", [email]),
    session: (hash, t = db) => t.get("SELECT * FROM sessions WHERE token_hash = ? AND expires_at > ?", [hash, Date.now()]),
    campaign: (id, t = db) => t.get("SELECT * FROM campaigns WHERE id = ?", [id]),
    claimed: (id, t = db) =>
      t.all(
        "SELECT reward_id, COUNT(*) AS n FROM pledges WHERE campaign_id = ? AND reward_id IS NOT NULL GROUP BY reward_id",
        [id]
      ),
    payment: (tranId, t = db) => t.get("SELECT * FROM payments WHERE tran_id = ?", [String(tranId || "")]),
  };

  const publicUser = (u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    contact: u.contact,
    bio: u.bio,
    isAdmin: isAdmin(u),
    createdAt: u.created_at,
  });

  function shapeCampaign(row, claimed, updates) {
    return {
      id: row.id,
      ownerId: row.owner_id,
      ownerName: row.owner_name,
      title: row.title,
      category: row.category,
      location: row.location,
      image: row.image,
      summary: row.summary,
      story: JSON.parse(row.story),
      goal: row.goal,
      raised: row.raised,
      backers: row.backers,
      verified: Boolean(row.verified),
      hidden: Boolean(row.hidden),
      rewards: JSON.parse(row.rewards).map((r) => ({ ...r, claimed: claimed[r.id] || 0 })),
      updates: updates.map((u) => ({ id: u.id, title: u.title, body: u.body, createdAt: u.created_at })),
      createdAt: row.created_at,
      endsAt: row.ends_at,
    };
  }

  async function presentCampaign(row, t = db) {
    const claimed = Object.fromEntries((await q.claimed(row.id, t)).map((r) => [r.reward_id, r.n]));
    const updates = await t.all("SELECT * FROM updates WHERE campaign_id = ? ORDER BY created_at DESC", [row.id]);
    return shapeCampaign(row, claimed, updates);
  }

  /** Presents many campaigns with two extra queries in total (not two per campaign). */
  async function presentAll(rows) {
    if (!rows.length) return [];
    const claimed = {};
    for (const r of await db.all(
      "SELECT campaign_id, reward_id, COUNT(*) AS n FROM pledges WHERE reward_id IS NOT NULL GROUP BY campaign_id, reward_id"
    )) {
      (claimed[r.campaign_id] = claimed[r.campaign_id] || {})[r.reward_id] = r.n;
    }
    const updates = {};
    for (const u of await db.all("SELECT * FROM updates ORDER BY created_at DESC")) {
      (updates[u.campaign_id] = updates[u.campaign_id] || []).push(u);
    }
    return rows.map((row) => shapeCampaign(row, claimed[row.id] || {}, updates[row.id] || []));
  }

  const presentPledge = (p) => ({
    id: p.id,
    campaignId: p.campaign_id,
    userName: p.user_name,
    amount: p.amount,
    message: p.message,
    method: p.method,
    rewardId: p.reward_id,
    rewardTitle: p.reward_title,
    createdAt: p.created_at,
  });

  const presentComment = (m) => ({
    id: m.id,
    campaignId: m.campaign_id,
    userId: m.user_id,
    userName: m.user_name,
    isOwner: Boolean(m.is_owner),
    body: m.body,
    createdAt: m.created_at,
  });

  async function startSession(userId) {
    const token = randomId(32);
    const now = Date.now();
    await db.run("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)", [
      sha256(token),
      userId,
      now,
      now + SESSION_TTL,
    ]);
    return token;
  }

  /** The signed-in user, or null (for routes that work either way). */
  async function optionalUser(req) {
    const header = req.get("authorization") || "";
    if (!header.startsWith("Bearer ")) return null;
    const session = await q.session(sha256(header.slice(7)));
    return (session && (await q.userById(session.user_id))) || null;
  }

  async function notify(userId, type, row, actorName = "", amount = null, t = db) {
    if (!userId) return;
    await t.run(
      `INSERT INTO notifications (id, user_id, type, campaign_id, campaign_title, actor_name, amount, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [randomId(8), userId, type, row.id, row.title, actorName, amount, Date.now()]
    );
  }

  async function auth(req) {
    const header = req.get("authorization") || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    const session = token && (await q.session(sha256(token)));
    const user = session && (await q.userById(session.user_id));
    if (!user) fail(401, "Your session has expired. Please log in again.");
    req.tokenHash = sha256(token);
    return user;
  }

  /** Loads a campaign the viewer may see. `lock` re-reads it locked inside a transaction. */
  async function findCampaign(id, viewer, t = db) {
    const row = await t.get(`SELECT * FROM campaigns WHERE id = ?${t === db ? "" : t.lock}`, [id]);
    if (!row) fail(404, "This campaign no longer exists.");
    // Hidden campaigns are only visible to their owner and admins.
    if (row.hidden && !(viewer && (viewer.id === row.owner_id || isAdmin(viewer)))) {
      fail(404, "This campaign no longer exists.");
    }
    return row;
  }

  async function ownCampaign(user, id) {
    const row = await findCampaign(id, user);
    if (row.owner_id !== user.id) fail(403, "Only the campaign owner can do that.");
    return row;
  }

  function validateRewards(input) {
    if (input === undefined) return [];
    if (!Array.isArray(input) || input.length > 5) fail(400, "A campaign can have up to 5 rewards.", "rewards");
    return input.map((r) => {
      const title = str(r && r.title).slice(0, 60);
      const amount = Math.round(Number(r && r.amount));
      const limit = Math.round(Number(r && r.limit));
      if (title.length < 2) fail(400, "Every reward needs a title.", "rewards");
      if (!Number.isFinite(amount) || amount < 100 || amount > 1000000)
        fail(400, "Reward amounts must be between ৳100 and ৳10,00,000.", "rewards");
      return {
        id: typeof r.id === "string" && /^[\w-]{1,32}$/.test(r.id) ? r.id : randomId(4),
        title,
        description: str(r.description).slice(0, 200),
        amount,
        ...(limit > 0 ? { limit: Math.min(limit, 100000) } : {}),
      };
    });
  }

  function validateImage(image, required) {
    if (!image) {
      if (required) fail(400, "Choose a cover image.", "image");
      return null;
    }
    if (BUILT_IN_IMAGES.includes(image)) return image;
    if (typeof image === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) {
      if (image.length > MAX_IMAGE_CHARS) fail(400, "That image is too large.", "image");
      return image;
    }
    return fail(400, "That image format isn't supported.", "image");
  }

  function validateCampaign(body, { minGoal = 0, creating }) {
    const title = str(body.title);
    const location = str(body.location);
    const summary = str(body.summary);
    const story = str(body.story);
    const goal = Math.round(Number(body.goal));
    if (title.length < 5 || title.length > 70) fail(400, "Give your campaign a title of 5–70 characters.", "title");
    if (!CATEGORIES.includes(body.category)) fail(400, "Choose a category.", "category");
    if (!location || location.length > 80) fail(400, "Where is your business based?", "location");
    if (!Number.isFinite(goal) || goal < Math.max(10000, minGoal) || goal > 10000000)
      fail(400, "That funding goal isn't allowed.", "goal");
    if (summary.length < 20 || summary.length > 140) fail(400, "Write a summary of 20–140 characters.", "summary");
    if (story.length < 100 || story.length > 10000) fail(400, "Your story must be at least 100 characters.", "story");
    const durationDays = Number(body.durationDays);
    if (creating && !DURATIONS.includes(durationDays)) fail(400, "Choose a campaign duration.", "durationDays");
    return {
      title,
      category: body.category,
      location,
      summary,
      goal,
      durationDays,
      story: JSON.stringify(
        story
          .split(/\n\s*\n/)
          .map((p) => p.trim())
          .filter(Boolean)
      ),
      rewards: validateRewards(body.rewards),
    };
  }

  const slugify = (t) =>
    t
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "campaign";

  // Wraps async handlers so thrown errors reach the error middleware.
  const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

  /* -------------------------------- auth -------------------------------- */

  api.post(
    "/auth/register",
    h(async (req, res) => {
      const name = str(req.body.name);
      const email = str(req.body.email).toLowerCase();
      const password = typeof req.body.password === "string" ? req.body.password : "";
      const contact = str(req.body.contact);
      if (name.length < 2 || name.length > 80) fail(400, "Please enter your full name.", "name");
      if (!EMAIL_RE.test(email)) fail(400, "Enter a valid email address.", "email");
      if (!PASSWORD_RE.test(password))
        fail(400, "Use at least 8 characters with an uppercase letter, a lowercase letter and a number.", "password");
      if (contact && !/^\+?[0-9\s-]{7,15}$/.test(contact)) fail(400, "Enter a valid phone number.", "contact");
      if (await q.userByEmail(email)) fail(409, "An account with this email already exists.", "email");
      const salt = randomId(16);
      const user = {
        id: randomId(8),
        name,
        email,
        contact,
        bio: "",
        salt,
        password_hash: await hashPassword(password, salt),
        created_at: Date.now(),
      };
      try {
        await db.run(
          "INSERT INTO users (id, name, email, contact, bio, salt, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          [user.id, user.name, user.email, user.contact, user.bio, user.salt, user.password_hash, user.created_at]
        );
      } catch (err) {
        // Two sign-ups with the same email at the same moment: the database's UNIQUE rule decides.
        if (/unique|duplicate/i.test(err.message)) fail(409, "An account with this email already exists.", "email");
        throw err;
      }
      res.status(201).json({ token: await startSession(user.id), user: publicUser(user) });
    })
  );

  api.post(
    "/auth/login",
    h(async (req, res) => {
      const email = str(req.body.email).toLowerCase();
      const password = typeof req.body.password === "string" ? req.body.password : "";
      const key = `${req.ip}|${email}`;
      if (!loginLimiter.check(key)) fail(429, "Too many login attempts. Please wait 15 minutes and try again.");
      const user = await q.userByEmail(email);
      if (!user || !(await passwordMatches(password, user))) fail(401, "Incorrect email or password.");
      loginLimiter.clear(key);
      res.json({ token: await startSession(user.id), user: publicUser(user) });
    })
  );

  api.post(
    "/auth/logout",
    h(async (req, res) => {
      await auth(req);
      await db.run("DELETE FROM sessions WHERE token_hash = ?", [req.tokenHash]);
      res.status(204).end();
    })
  );

  api.get(
    "/auth/me",
    h(async (req, res) => res.json(publicUser(await auth(req))))
  );

  api.patch(
    "/auth/me",
    h(async (req, res) => {
      const user = await auth(req);
      const name = str(req.body.name);
      const contact = str(req.body.contact);
      const bio = str(req.body.bio).slice(0, 300);
      if (name.length < 2 || name.length > 80) fail(400, "Please enter your full name.", "name");
      if (contact && !/^\+?[0-9\s-]{7,15}$/.test(contact)) fail(400, "Enter a valid phone number.", "contact");
      await db.run("UPDATE users SET name = ?, contact = ?, bio = ? WHERE id = ?", [name, contact, bio, user.id]);
      res.json(publicUser(await q.userById(user.id)));
    })
  );

  api.post(
    "/auth/password",
    h(async (req, res) => {
      const user = await auth(req);
      const current = typeof req.body.current === "string" ? req.body.current : "";
      const next = typeof req.body.next === "string" ? req.body.next : "";
      if (!(await passwordMatches(current, user))) fail(400, "Your current password is incorrect.", "current");
      if (!PASSWORD_RE.test(next))
        fail(400, "Use at least 8 characters with an uppercase letter, a lowercase letter and a number.", "next");
      const salt = randomId(16);
      const hash = await hashPassword(next, salt);
      await db.tx(async (t) => {
        await t.run("UPDATE users SET salt = ?, password_hash = ? WHERE id = ?", [salt, hash, user.id]);
        await t.run("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?", [user.id, req.tokenHash]);
      });
      res.status(204).end();
    })
  );

  /* ------------------------------ campaigns ----------------------------- */

  api.get(
    "/campaigns",
    h(async (req, res) =>
      res.json(await presentAll(await db.all("SELECT * FROM campaigns WHERE hidden = 0 ORDER BY created_at DESC")))
    )
  );

  api.get(
    "/campaigns/:id",
    h(async (req, res) => {
      const row = await findCampaign(req.params.id, await optionalUser(req));
      const pledges = (
        await db.all("SELECT * FROM pledges WHERE campaign_id = ? ORDER BY created_at DESC LIMIT 100", [row.id])
      ).map(presentPledge);
      const comments = (
        await db.all("SELECT * FROM comments WHERE campaign_id = ? ORDER BY created_at DESC LIMIT 200", [row.id])
      ).map(presentComment);
      res.json({ campaign: await presentCampaign(row), pledges, comments });
    })
  );

  api.post(
    "/campaigns",
    h(async (req, res) => {
      const user = await auth(req);
      const v = validateCampaign(req.body, { creating: true });
      const image = validateImage(req.body.image, true);
      const now = Date.now();
      const id = `${slugify(v.title)}-${randomId(3)}`;
      await db.run(
        `INSERT INTO campaigns
          (id, owner_id, owner_name, title, category, location, image, summary, story, goal, raised, backers, rewards, created_at, ends_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)`,
        [
          id,
          user.id,
          user.name,
          v.title,
          v.category,
          v.location,
          image,
          v.summary,
          v.story,
          v.goal,
          JSON.stringify(v.rewards),
          now,
          now + v.durationDays * DAY,
        ]
      );
      res.status(201).json(await presentCampaign(await q.campaign(id)));
    })
  );

  api.patch(
    "/campaigns/:id",
    h(async (req, res) => {
      const user = await auth(req);
      const row = await ownCampaign(user, req.params.id);
      if (Number(req.body.goal) < row.raised)
        fail(400, "The goal can't be lower than the amount already raised.", "goal");
      const v = validateCampaign(req.body, { minGoal: row.raised });
      const image = validateImage(req.body.image, false) || row.image;
      // Rewards someone already chose are kept even if removed from the form.
      const claimedIds = new Set((await q.claimed(row.id)).map((r) => r.reward_id));
      const kept = JSON.parse(row.rewards).filter((r) => claimedIds.has(r.id) && !v.rewards.some((n) => n.id === r.id));
      await db.run(
        "UPDATE campaigns SET title = ?, category = ?, location = ?, summary = ?, story = ?, goal = ?, rewards = ?, image = ? WHERE id = ?",
        [v.title, v.category, v.location, v.summary, v.story, v.goal, JSON.stringify([...v.rewards, ...kept]), image, row.id]
      );
      res.json(await presentCampaign(await q.campaign(row.id)));
    })
  );

  api.delete(
    "/campaigns/:id",
    h(async (req, res) => {
      const row = await ownCampaign(await auth(req), req.params.id);
      if (row.raised > 0) fail(409, "Campaigns that have received contributions can't be deleted.");
      await db.run("DELETE FROM campaigns WHERE id = ?", [row.id]);
      res.status(204).end();
    })
  );

  api.post(
    "/campaigns/:id/updates",
    h(async (req, res) => {
      const row = await ownCampaign(await auth(req), req.params.id);
      const title = str(req.body.title).slice(0, 80);
      const body = str(req.body.body).slice(0, 1000);
      if (title.length < 3 || body.length < 10) fail(400, "Add a title and a few sentences for your backers.");
      await db.tx(async (t) => {
        await t.run("INSERT INTO updates (id, campaign_id, title, body, created_at) VALUES (?, ?, ?, ?, ?)", [
          randomId(6),
          row.id,
          title,
          body,
          Date.now(),
        ]);
        const backers = await t.all("SELECT DISTINCT user_id FROM pledges WHERE campaign_id = ?", [row.id]);
        for (const b of backers) await notify(b.user_id, "update", row, row.owner_name, null, t);
      });
      res.status(201).json(await presentCampaign(await q.campaign(row.id)));
    })
  );

  function validAmount(value) {
    const amount = Math.round(Number(value));
    if (!Number.isFinite(amount) || amount < 100) fail(400, "The minimum contribution is ৳100.", "amount");
    if (amount > 1000000) fail(400, "The maximum single contribution is ৳10,00,000.", "amount");
    return amount;
  }

  const rewardClaimed = async (campaignId, rewardId, t = db) =>
    (await t.get("SELECT COUNT(*) AS n FROM pledges WHERE campaign_id = ? AND reward_id = ?", [campaignId, rewardId])).n;

  /** Checks that `user` may back campaign `row` with `amount` (and the reward, if any). Returns the reward. */
  async function checkPledge(row, user, amount, rewardId, t = db) {
    if (row.hidden) fail(409, "This campaign is under review.");
    if (row.ends_at <= Date.now()) fail(409, "This campaign has ended.");
    if (row.owner_id === user.id) fail(403, "You can't back your own campaign.");
    if (!rewardId) return null;
    const reward = JSON.parse(row.rewards).find((r) => r.id === rewardId);
    if (!reward) fail(409, "That reward is no longer available.");
    if (amount < reward.amount) fail(400, "Your contribution is below this reward's minimum.", "amount");
    if (reward.limit && (await rewardClaimed(row.id, reward.id, t)) >= reward.limit) fail(409, "This reward has sold out.");
    return reward;
  }

  /**
   * Inserts a pledge and updates the campaign totals. Call inside a transaction in which
   * the campaign row was read with `t.lock`, so pledges to one campaign are serialised.
   */
  async function recordPledge(t, row, user, { amount, method, message, anonymous, reward }) {
    const repeat = await t.get("SELECT 1 AS x FROM pledges WHERE campaign_id = ? AND user_id = ?", [row.id, user.id]);
    const record = {
      id: randomId(8),
      campaign_id: row.id,
      user_id: user.id,
      user_name: anonymous ? "Anonymous" : user.name,
      amount,
      message: str(message).slice(0, 280),
      method,
      reward_id: reward ? reward.id : null,
      reward_title: reward ? reward.title : null,
      created_at: Date.now(),
    };
    await t.run(
      `INSERT INTO pledges (id, campaign_id, user_id, user_name, amount, message, method, reward_id, reward_title, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.id,
        record.campaign_id,
        record.user_id,
        record.user_name,
        record.amount,
        record.message,
        record.method,
        record.reward_id,
        record.reward_title,
        record.created_at,
      ]
    );
    await t.run("UPDATE campaigns SET raised = raised + ?, backers = backers + ? WHERE id = ?", [
      amount,
      repeat ? 0 : 1,
      row.id,
    ]);
    await notify(row.owner_id, "pledge", row, record.user_name, amount, t);
    return record;
  }

  // Demo checkout: records the pledge straight away. Turned off when a real gateway is configured.
  api.post(
    "/campaigns/:id/pledges",
    h(async (req, res) => {
      const user = await auth(req);
      if (payments) fail(409, "Please complete your contribution on the payment page.");
      const amount = validAmount(req.body.amount);
      const method = METHODS.includes(req.body.method) ? req.body.method : fail(400, "Choose a payment method.", "method");
      const result = await db.tx(async (t) => {
        const row = await findCampaign(req.params.id, user, t);
        const reward = await checkPledge(row, user, amount, req.body.rewardId, t);
        const pledge = await recordPledge(t, row, user, {
          amount,
          method,
          message: req.body.message,
          anonymous: Boolean(req.body.anonymous),
          reward,
        });
        return { pledge, campaign: await presentCampaign(await q.campaign(row.id, t), t) };
      });
      res.status(201).json({ campaign: result.campaign, pledge: presentPledge(result.pledge) });
    })
  );

  /* ------------------------------ payments ------------------------------ */

  api.get("/config", (req, res) =>
    res.json({ payments: payments ? payments.name : "demo", sandbox: payments ? Boolean(payments.sandbox) : true })
  );

  // Real checkout: create a pending payment and send the backer to the gateway's payment page.
  api.post(
    "/campaigns/:id/checkout",
    h(async (req, res) => {
      const user = await auth(req);
      if (!payments) fail(409, "Online payments are not set up on this server.");
      const amount = validAmount(req.body.amount);
      const row = await findCampaign(req.params.id, user);
      const reward = await checkPledge(row, user, amount, req.body.rewardId);
      const tranId = `JGR${Date.now().toString(36).toUpperCase()}${randomId(6).toUpperCase()}`;
      const now = Date.now();
      await db.run(
        `INSERT INTO payments (tran_id, campaign_id, user_id, amount, reward_id, message, anonymous, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [tranId, row.id, user.id, amount, reward ? reward.id : null, str(req.body.message).slice(0, 280), req.body.anonymous ? 1 : 0, now, now]
      );
      try {
        const session = await payments.createSession({
          tranId,
          amount,
          productName: `Contribution to ${row.title}`,
          customer: { name: user.name, email: user.email, phone: user.contact },
          urls: {
            success: `${publicUrl}/api/payments/success`,
            fail: `${publicUrl}/api/payments/fail`,
            cancel: `${publicUrl}/api/payments/cancel`,
            ipn: `${publicUrl}/api/payments/ipn`,
          },
        });
        res.status(201).json({ url: session.url, tranId });
      } catch (err) {
        await db.run("UPDATE payments SET status = 'failed', updated_at = ? WHERE tran_id = ?", [Date.now(), tranId]);
        if (err instanceof PaymentGatewayError) {
          console.error(err.message);
          fail(502, "The payment service is unavailable right now. Please try again in a few minutes.");
        }
        throw err;
      }
    })
  );

  /**
   * Confirms a payment with the gateway and records the pledge exactly once.
   * Returns the payment row (or null if the tran_id is unknown).
   */
  async function confirmPayment(tranId, valId) {
    const payment = await q.payment(tranId);
    if (!payment) return null;
    if (payment.status === "paid") return payment;
    if (!valId) return payment;
    const v = await payments.validate(String(valId));
    if (!v.valid || v.tranId !== payment.tran_id || v.currency !== "BDT" || Math.abs(v.amount - payment.amount) > 0.01) {
      console.warn(`Payment ${payment.tran_id} failed validation (status ${v.status}).`);
      return payment;
    }
    await db.tx(async (t) => {
      // Lock the payment: if the redirect and the IPN arrive together, only one records it.
      const current = await t.get(`SELECT * FROM payments WHERE tran_id = ?${t.lock}`, [payment.tran_id]);
      if (current.status === "paid") return;
      const row = await t.get(`SELECT * FROM campaigns WHERE id = ?${t.lock}`, [payment.campaign_id]);
      const user = await q.userById(payment.user_id, t);
      if (!row || !user) return;
      // The money has moved, so the pledge is always recorded. A reward that sold out
      // while the backer was paying is dropped rather than overbooked.
      let reward = payment.reward_id ? JSON.parse(row.rewards).find((r) => r.id === payment.reward_id) || null : null;
      if (reward && reward.limit && (await rewardClaimed(row.id, reward.id, t)) >= reward.limit) reward = null;
      const pledge = await recordPledge(t, row, user, {
        amount: payment.amount,
        method: methodFromCardType(v.cardType),
        message: payment.message,
        anonymous: Boolean(payment.anonymous),
        reward,
      });
      await t.run("UPDATE payments SET status = 'paid', val_id = ?, method = ?, pledge_id = ?, updated_at = ? WHERE tran_id = ?", [
        String(valId),
        v.cardType,
        pledge.id,
        Date.now(),
        payment.tran_id,
      ]);
    });
    return q.payment(payment.tran_id);
  }

  const backTo = (payment, result) =>
    payment
      ? `${siteUrl}/campaigns/${encodeURIComponent(payment.campaign_id)}?payment=${result}`
      : `${siteUrl}/discover?payment=${result}`;

  // The gateway sends the backer's browser to these with a form POST.
  const formBody = express.urlencoded({ extended: false, limit: "100kb" });

  api.post(
    "/payments/success",
    formBody,
    h(async (req, res) => {
      if (!payments) return res.redirect(303, `${siteUrl}/`);
      let payment;
      try {
        payment = await confirmPayment(req.body.tran_id, req.body.val_id);
      } catch (err) {
        console.error(err.message);
        payment = await q.payment(req.body.tran_id);
        return res.redirect(303, backTo(payment, "pending"));
      }
      return res.redirect(303, backTo(payment, payment && payment.status === "paid" ? "success" : "failed"));
    })
  );

  for (const outcome of ["fail", "cancel"]) {
    api.post(
      `/payments/${outcome}`,
      formBody,
      h(async (req, res) => {
        const payment = await q.payment(req.body.tran_id);
        if (payment && payment.status === "pending") {
          await db.run("UPDATE payments SET status = ?, updated_at = ? WHERE tran_id = ? AND status = 'pending'", [
            outcome === "fail" ? "failed" : "cancelled",
            Date.now(),
            payment.tran_id,
          ]);
        }
        res.redirect(303, backTo(payment, outcome === "fail" ? "failed" : "cancelled"));
      })
    );
  }

  // Server-to-server notice from the gateway; confirms the payment even if the backer closed the tab.
  api.post(
    "/payments/ipn",
    formBody,
    h(async (req, res) => {
      if (!payments) return res.status(404).end();
      const payment = await confirmPayment(req.body.tran_id, req.body.val_id);
      return res.status(payment ? 200 : 404).json({ status: payment ? payment.status : "unknown" });
    })
  );

  /* ------------------------------ comments ------------------------------ */

  api.post(
    "/campaigns/:id/comments",
    h(async (req, res) => {
      const user = await auth(req);
      const row = await findCampaign(req.params.id, user);
      const body = str(req.body.body).slice(0, 1000);
      if (body.length < 2) fail(400, "Write a comment first.", "body");
      const comment = {
        id: randomId(8),
        campaign_id: row.id,
        user_id: user.id,
        user_name: user.name,
        is_owner: row.owner_id === user.id ? 1 : 0,
        body,
        created_at: Date.now(),
      };
      await db.run(
        `INSERT INTO comments (id, campaign_id, user_id, user_name, is_owner, body, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [comment.id, comment.campaign_id, comment.user_id, comment.user_name, comment.is_owner, comment.body, comment.created_at]
      );
      if (row.owner_id !== user.id) await notify(row.owner_id, "comment", row, user.name);
      res.status(201).json(presentComment(comment));
    })
  );

  api.delete(
    "/comments/:id",
    h(async (req, res) => {
      const user = await auth(req);
      const comment = await db.get("SELECT * FROM comments WHERE id = ?", [req.params.id]);
      if (comment) {
        const row = await q.campaign(comment.campaign_id);
        if (comment.user_id !== user.id && !(row && row.owner_id === user.id) && !isAdmin(user))
          fail(403, "You can only delete your own comments.");
        await db.run("DELETE FROM comments WHERE id = ?", [comment.id]);
      }
      res.status(204).end();
    })
  );

  /* ----------------------------- current user --------------------------- */

  const savedIds = async (userId) =>
    (await db.all("SELECT campaign_id FROM saved WHERE user_id = ? ORDER BY created_at DESC", [userId])).map(
      (r) => r.campaign_id
    );

  api.get(
    "/me/saved",
    h(async (req, res) => res.json(await savedIds((await auth(req)).id)))
  );

  api.post(
    "/me/saved/:id",
    h(async (req, res) => {
      const user = await auth(req);
      const row = await findCampaign(req.params.id, user);
      const removed = await db.run("DELETE FROM saved WHERE user_id = ? AND campaign_id = ?", [user.id, row.id]);
      if (!removed.changes) {
        await db.run(
          db.dialect === "postgres"
            ? "INSERT INTO saved (user_id, campaign_id, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING"
            : "INSERT OR IGNORE INTO saved (user_id, campaign_id, created_at) VALUES (?, ?, ?)",
          [user.id, row.id, Date.now()]
        );
      }
      res.json(await savedIds(user.id));
    })
  );

  api.get(
    "/me/dashboard",
    h(async (req, res) => {
      const user = await auth(req);
      const myCampaigns = await presentAll(
        await db.all("SELECT * FROM campaigns WHERE owner_id = ? ORDER BY created_at DESC", [user.id])
      );
      const pledgeRows = await db.all("SELECT * FROM pledges WHERE user_id = ? ORDER BY created_at DESC", [user.id]);
      const pledgedCampaigns = await presentAll(
        await db.all(
          "SELECT * FROM campaigns WHERE id IN (SELECT DISTINCT campaign_id FROM pledges WHERE user_id = ?)",
          [user.id]
        )
      );
      const byId = Object.fromEntries(pledgedCampaigns.map((c) => [c.id, c]));
      const myPledges = pledgeRows.map((p) => ({ ...presentPledge(p), campaign: byId[p.campaign_id] || null }));
      const saved = await presentAll(
        await db.all(
          "SELECT c.* FROM saved s JOIN campaigns c ON c.id = s.campaign_id WHERE s.user_id = ? AND c.hidden = 0 ORDER BY s.created_at DESC",
          [user.id]
        )
      );
      res.json({ myCampaigns, myPledges, saved });
    })
  );

  /* ---------------------------- notifications --------------------------- */

  api.get(
    "/me/notifications",
    h(async (req, res) => {
      const user = await auth(req);
      const items = (
        await db.all("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30", [user.id])
      ).map((n) => ({
        id: n.id,
        type: n.type,
        campaignId: n.campaign_id,
        campaignTitle: n.campaign_title,
        actorName: n.actor_name,
        amount: n.amount,
        read: Boolean(n.read_at),
        createdAt: n.created_at,
      }));
      const unread = (
        await db.get("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL", [user.id])
      ).n;
      res.json({ items, unread });
    })
  );

  api.post(
    "/me/notifications/read",
    h(async (req, res) => {
      const user = await auth(req);
      await db.run("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL", [Date.now(), user.id]);
      res.status(204).end();
    })
  );

  /* ------------------------------- reports ------------------------------ */

  api.post(
    "/reports",
    h(async (req, res) => {
      const user = await auth(req);
      const targetType = req.body.targetType;
      const reason = req.body.reason;
      if (!["campaign", "comment"].includes(targetType)) fail(400, "Invalid request.");
      if (!REPORT_REASONS.includes(reason)) fail(400, "Choose a reason.", "reason");
      let campaignId;
      if (targetType === "campaign") {
        campaignId = (await findCampaign(String(req.body.targetId || ""), user)).id;
      } else {
        const comment = await db.get("SELECT * FROM comments WHERE id = ?", [String(req.body.targetId || "")]);
        if (!comment) fail(404, "That comment no longer exists.");
        campaignId = comment.campaign_id;
      }
      const targetId = targetType === "campaign" ? campaignId : String(req.body.targetId);
      const existing = await db.get(
        "SELECT 1 AS x FROM reports WHERE user_id = ? AND target_type = ? AND target_id = ? AND resolved_at IS NULL",
        [user.id, targetType, targetId]
      );
      if (!existing) {
        await db.run(
          `INSERT INTO reports (id, target_type, target_id, campaign_id, user_id, reason, details, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [randomId(8), targetType, targetId, campaignId, user.id, reason, str(req.body.details).slice(0, 300), Date.now()]
        );
      }
      res.status(201).json({ ok: true });
    })
  );

  /* -------------------------------- admin ------------------------------- */

  async function requireAdmin(req) {
    const user = await auth(req);
    if (!isAdmin(user)) fail(403, "Only admins can do that.");
    return user;
  }

  api.get(
    "/admin/overview",
    h(async (req, res) => {
      await requireAdmin(req);
      const count = async (sql) => (await db.get(sql)).n;
      const reports = (
        await db.all(
          `SELECT r.*, u.name AS reporter_name, c.title AS campaign_title, m.body AS comment_body, m.user_name AS comment_author
           FROM reports r
           JOIN users u ON u.id = r.user_id
           LEFT JOIN campaigns c ON c.id = r.campaign_id
           LEFT JOIN comments m ON r.target_type = 'comment' AND m.id = r.target_id
           WHERE r.resolved_at IS NULL
           ORDER BY r.created_at DESC`
        )
      ).map((r) => ({
        id: r.id,
        targetType: r.target_type,
        targetId: r.target_id,
        campaignId: r.campaign_id,
        campaignTitle: r.campaign_title,
        commentBody: r.comment_body,
        commentAuthor: r.comment_author,
        reason: r.reason,
        details: r.details,
        reporterName: r.reporter_name,
        createdAt: r.created_at,
      }));
      res.json({
        stats: {
          users: await count("SELECT COUNT(*) AS n FROM users"),
          campaigns: await count("SELECT COUNT(*) AS n FROM campaigns"),
          pledges: await count("SELECT COUNT(*) AS n FROM pledges"),
          raised: await count("SELECT COALESCE(SUM(amount), 0) AS n FROM pledges"),
          openReports: reports.length,
        },
        campaigns: await presentAll(await db.all("SELECT * FROM campaigns ORDER BY created_at DESC")),
        reports,
      });
    })
  );

  api.patch(
    "/admin/campaigns/:id",
    h(async (req, res) => {
      await requireAdmin(req);
      const row = await q.campaign(req.params.id);
      if (!row) fail(404, "This campaign no longer exists.");
      const verified = typeof req.body.verified === "boolean" ? req.body.verified : Boolean(row.verified);
      const hidden = typeof req.body.hidden === "boolean" ? req.body.hidden : Boolean(row.hidden);
      await db.run("UPDATE campaigns SET verified = ?, hidden = ? WHERE id = ?", [verified ? 1 : 0, hidden ? 1 : 0, row.id]);
      if (verified && !row.verified) await notify(row.owner_id, "verified", row);
      if (hidden && !row.hidden) await notify(row.owner_id, "hidden", row);
      res.json(await presentCampaign(await q.campaign(row.id)));
    })
  );

  api.post(
    "/admin/reports/:id/resolve",
    h(async (req, res) => {
      await requireAdmin(req);
      const report = await db.get("SELECT * FROM reports WHERE id = ?", [req.params.id]);
      if (!report) fail(404, "That report no longer exists.");
      const action = req.body.action === "remove" ? "remove" : "dismiss";
      await db.tx(async (t) => {
        if (action === "remove") {
          if (report.target_type === "comment") {
            await t.run("DELETE FROM comments WHERE id = ?", [report.target_id]);
          } else {
            const row = await q.campaign(report.target_id, t);
            if (row && !row.hidden) {
              await t.run("UPDATE campaigns SET hidden = 1 WHERE id = ?", [row.id]);
              await notify(row.owner_id, "hidden", row, "", null, t);
            }
          }
        }
        // Resolve every open report about the same thing.
        await t.run("UPDATE reports SET resolved_at = ? WHERE target_type = ? AND target_id = ? AND resolved_at IS NULL", [
          Date.now(),
          report.target_type,
          report.target_id,
        ]);
      });
      res.status(204).end();
    })
  );

  /**
   * Lightweight liveness check for the host's health checks and uptime monitors. It doesn't
   * touch the database, so a free hosted database (e.g. Neon) can still go to sleep.
   */
  api.get("/ping", (req, res) => res.json({ ok: true }));

  /** Deeper check: also confirms the database answers. */
  api.get(
    "/health",
    h(async (req, res) => {
      await db.get("SELECT 1 AS ok");
      res.json({ ok: true, database: db.dialect });
    })
  );

  api.use((req, res) => res.status(404).json({ error: "Not found." }));

  // eslint-disable-next-line no-unused-vars
  api.use((err, req, res, next) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message, ...(err.field ? { field: err.field } : {}) });
      return;
    }
    if (err.type === "entity.too.large") {
      res.status(413).json({ error: "That upload is too large." });
      return;
    }
    if (err.type === "entity.parse.failed") {
      res.status(400).json({ error: "Invalid request." });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong on our side. Please try again." });
  });

  const app = express();
  app.disable("x-powered-by");
  app.use("/api", api);
  return app;
}

module.exports = { createApp };
