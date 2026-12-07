"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { openDb } = require("../db");
const { freshDb } = require("./helpers");
const { createApp } = require("../app");
const { methodFromCardType } = require("../sslcommerz");

/** A stand-in for SSLCommerz that records sessions and lets tests decide validation results. */
function fakeGateway() {
  const sessions = new Map();
  const validations = new Map();
  return {
    name: "sslcommerz",
    sandbox: true,
    sessions,
    validations,
    calls: { validate: 0 },
    async createSession(s) {
      sessions.set(s.tranId, s);
      return { url: `https://gateway.test/pay/${s.tranId}` };
    },
    async validate(valId) {
      this.calls.validate += 1;
      return validations.get(valId) || { valid: false, status: "INVALID_TRANSACTION" };
    },
  };
}

let server;
let base;
let db;
const gateway = fakeGateway();

test.before(async () => {
  db = await freshDb();
  const app = createApp(db, {
    payments: gateway,
    publicUrl: "http://api.test",
    siteUrl: "http://site.test",
  });
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
test.after(async () => {
  server.close();
  await db.close();
});

async function call(path, { method = "GET", token, body, form } = {}) {
  const res = await fetch(base + path, {
    method,
    redirect: "manual",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : form ? new URLSearchParams(form).toString() : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch (_) {}
  return { status: res.status, data, location: res.headers.get("location") };
}

let n = 0;
async function newUser() {
  n += 1;
  const { data } = await call("/auth/register", {
    method: "POST",
    body: { name: `Backer ${n}`, email: `backer${n}@example.com`, password: "Secret123" },
  });
  return data;
}

async function checkout(user, body) {
  return call("/campaigns/mishu-pottery/checkout", { method: "POST", token: user.token, body });
}

const validFor = (tranId, amount, extra = {}) => ({
  valid: true,
  status: "VALID",
  tranId,
  amount,
  currency: "BDT",
  cardType: "BKASH-BKash",
  ...extra,
});

test("config reports the gateway, and the demo checkout is switched off", async () => {
  const config = await call("/config");
  assert.deepEqual(config.data, { payments: "sslcommerz", sandbox: true });
  const u = await newUser();
  const demo = await call("/campaigns/mishu-pottery/pledges", {
    method: "POST",
    token: u.token,
    body: { amount: 500, method: "bKash" },
  });
  assert.equal(demo.status, 409, "pledges can't skip the payment page");
});

test("checkout validates input and creates a gateway session", async () => {
  const u = await newUser();
  assert.equal((await call("/campaigns/mishu-pottery/checkout", { method: "POST", body: { amount: 500 } })).status, 401);
  assert.equal((await checkout(u, { amount: 50 })).status, 400);
  assert.equal((await checkout(u, { amount: 1000, rewardId: "r3" })).status, 400, "below the reward minimum");

  const res = await checkout(u, { amount: 2000, rewardId: "r2", message: "Go Mishu!" });
  assert.equal(res.status, 201);
  assert.match(res.data.url, /^https:\/\/gateway\.test\/pay\/JGR/);
  const session = gateway.sessions.get(res.data.tranId);
  assert.equal(session.amount, 2000);
  assert.equal(session.urls.success, "http://api.test/api/payments/success");
  assert.equal(session.urls.ipn, "http://api.test/api/payments/ipn");
  assert.equal(session.customer.email, u.user.email);

  // Nothing is recorded until the payment is confirmed.
  const detail = await call("/campaigns/mishu-pottery");
  assert.equal(detail.data.pledges.length, 0);
});

test("a validated payment records the pledge once, even if both callbacks arrive", async () => {
  const u = await newUser();
  const before = (await call("/campaigns/mishu-pottery")).data.campaign;
  const { data } = await checkout(u, { amount: 2000, rewardId: "r2", message: "Go Mishu!", anonymous: true });
  gateway.validations.set("VAL-1", validFor(data.tranId, 2000));

  const back = await call("/payments/success", {
    method: "POST",
    form: { tran_id: data.tranId, val_id: "VAL-1", status: "VALID", amount: "2000.00" },
  });
  assert.equal(back.status, 303);
  assert.equal(back.location, "http://site.test/campaigns/mishu-pottery?payment=success");

  const ipn = await call("/payments/ipn", { method: "POST", form: { tran_id: data.tranId, val_id: "VAL-1", status: "VALID" } });
  assert.equal(ipn.status, 200);
  assert.equal(ipn.data.status, "paid");
  const again = await call("/payments/success", { method: "POST", form: { tran_id: data.tranId, val_id: "VAL-1" } });
  assert.equal(again.location, "http://site.test/campaigns/mishu-pottery?payment=success");

  const after = (await call("/campaigns/mishu-pottery")).data;
  assert.equal(after.campaign.raised, before.raised + 2000, "counted exactly once");
  assert.equal(after.pledges.length, 1);
  assert.equal(after.pledges[0].method, "bKash");
  assert.equal(after.pledges[0].userName, "Anonymous");
  assert.equal(after.pledges[0].rewardTitle, "Hand-painted cup");
  assert.equal(after.pledges[0].message, "Go Mishu!");

  const dash = await call("/me/dashboard", { token: u.token });
  assert.equal(dash.data.myPledges.length, 1);
});

test("forged or mismatched callbacks never record a pledge", async () => {
  const u = await newUser();
  const before = (await call("/campaigns/mishu-pottery")).data.campaign.raised;
  const { data } = await checkout(u, { amount: 5000 });

  // Unknown val_id: the gateway says it's not a real payment.
  let back = await call("/payments/success", { method: "POST", form: { tran_id: data.tranId, val_id: "FORGED", status: "VALID" } });
  assert.equal(back.location, "http://site.test/campaigns/mishu-pottery?payment=failed");

  // A real payment, but for a smaller amount than this checkout.
  gateway.validations.set("VAL-SMALL", validFor(data.tranId, 100));
  back = await call("/payments/success", { method: "POST", form: { tran_id: data.tranId, val_id: "VAL-SMALL" } });
  assert.equal(back.location, "http://site.test/campaigns/mishu-pottery?payment=failed");

  // A real payment that belongs to a different transaction.
  gateway.validations.set("VAL-OTHER", validFor("SOMEONE-ELSES", 5000));
  back = await call("/payments/success", { method: "POST", form: { tran_id: data.tranId, val_id: "VAL-OTHER" } });
  assert.equal(back.location, "http://site.test/campaigns/mishu-pottery?payment=failed");

  // Unknown transaction.
  back = await call("/payments/success", { method: "POST", form: { tran_id: "NOPE", val_id: "VAL-1" } });
  assert.equal(back.location, "http://site.test/discover?payment=failed");

  assert.equal((await call("/campaigns/mishu-pottery")).data.campaign.raised, before);
});

test("failed and cancelled payments send the backer back without recording anything", async () => {
  const u = await newUser();
  const { data } = await checkout(u, { amount: 700 });
  const cancelled = await call("/payments/cancel", { method: "POST", form: { tran_id: data.tranId } });
  assert.equal(cancelled.location, "http://site.test/campaigns/mishu-pottery?payment=cancelled");
  const second = await checkout(u, { amount: 700 });
  const failed = await call("/payments/fail", { method: "POST", form: { tran_id: second.data.tranId } });
  assert.equal(failed.location, "http://site.test/campaigns/mishu-pottery?payment=failed");

  // A payment that later validates (e.g. the IPN arrives after a failed redirect) still counts.
  gateway.validations.set("VAL-LATE", validFor(second.data.tranId, 700));
  const ipn = await call("/payments/ipn", { method: "POST", form: { tran_id: second.data.tranId, val_id: "VAL-LATE" } });
  assert.equal(ipn.data.status, "paid");
});

test("a reward that sells out while someone pays is dropped, not overbooked", async () => {
  // Retro Cafe has unlimited rewards; use Karim's farm visit (limit 20) and fill it up.
  const buyers = [];
  for (let i = 0; i < 20; i++) buyers.push(await newUser());
  const late = await newUser();
  const lateCheckout = await call("/campaigns/karim-poultry/checkout", {
    method: "POST",
    token: late.token,
    body: { amount: 3000, rewardId: "r2" },
  });
  for (const [i, b] of buyers.entries()) {
    const { data } = await call("/campaigns/karim-poultry/checkout", { method: "POST", token: b.token, body: { amount: 3000, rewardId: "r2" } });
    gateway.validations.set(`VAL-FILL-${i}`, validFor(data.tranId, 3000));
    await call("/payments/ipn", { method: "POST", form: { tran_id: data.tranId, val_id: `VAL-FILL-${i}` } });
  }
  gateway.validations.set("VAL-LATE-REWARD", validFor(lateCheckout.data.tranId, 3000));
  await call("/payments/ipn", { method: "POST", form: { tran_id: lateCheckout.data.tranId, val_id: "VAL-LATE-REWARD" } });
  const detail = (await call("/campaigns/karim-poultry")).data;
  const visit = detail.campaign.rewards.find((r) => r.id === "r2");
  assert.equal(visit.claimed, 20);
  const latePledge = detail.pledges.find((p) => p.userName === late.user.name);
  assert.equal(latePledge.amount, 3000, "the money still counts");
  assert.equal(latePledge.rewardTitle, null);
});

test("gateway outages return a clear error", async () => {
  const broken = createApp(await openDb({ file: ":memory:" }), {
    payments: {
      name: "sslcommerz",
      sandbox: true,
      async createSession() {
        const { PaymentGatewayError } = require("../sslcommerz");
        throw new PaymentGatewayError("down");
      },
    },
  });
  const s = await new Promise((resolve) => {
    const srv = broken.listen(0, () => resolve(srv));
  });
  const url = `http://127.0.0.1:${s.address().port}/api`;
  const reg = await (await fetch(`${url}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Some One", email: "x@example.com", password: "Secret123" }),
  })).json();
  const res = await fetch(`${url}/campaigns/retro-cafe/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${reg.token}` },
    body: JSON.stringify({ amount: 500 }),
  });
  assert.equal(res.status, 502);
  s.close();
});

test("card types map to payment methods", () => {
  assert.equal(methodFromCardType("BKASH-BKash"), "bKash");
  assert.equal(methodFromCardType("NAGAD-Nagad"), "Nagad");
  assert.equal(methodFromCardType("DBBLMOBILEB-Dbbl Mobile Banking"), "Rocket");
  assert.equal(methodFromCardType("VISA-Dutch Bangla"), "Card");
  assert.equal(methodFromCardType("MASTER-Brac bankd"), "Card");
  assert.equal(methodFromCardType("something-new"), "SSLCommerz");
});

test("simultaneous confirmations of one payment record it exactly once", async () => {
  const u = await newUser();
  const before = (await call("/campaigns/retro-cafe")).data.campaign.raised;
  const { data } = await call("/campaigns/retro-cafe/checkout", { method: "POST", token: u.token, body: { amount: 900 } });
  gateway.validations.set("VAL-RACE", validFor(data.tranId, 900));
  const results = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      call(i % 2 ? "/payments/ipn" : "/payments/success", { method: "POST", form: { tran_id: data.tranId, val_id: "VAL-RACE" } })
    )
  );
  assert.ok(results.every((r) => r.status === 200 || r.status === 303));
  const after = (await call("/campaigns/retro-cafe")).data;
  assert.equal(after.campaign.raised, before + 900, "counted once");
  assert.equal(after.pledges.filter((p) => p.amount === 900).length, 1);
});
