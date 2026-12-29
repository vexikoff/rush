import { createHash as chash, createHmac as chmac, randomBytes as rbytes, createCipheriv as aciph, createDecipheriv as adciph, timingSafeEqual as teq } from "node:crypto";

const env = process.env;

const cfg = {
  mid: env.MARGY_CLIENT_ID || "app_621872617b237b33",
  kid: env.KRUNK_CLIENT_ID || "app_cf346d133c4d208f",
  sec: env.MARGY_CLIENT_SECRET || "",
  ksec: env.KRUNK_CLIENT_SECRET || "",
  ss: env.SESSION_SECRET || "",
  kvurl: env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL || "",
  kvtok: env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN || "",
  admins: (env.ADMIN_IDS || "").split(",").map(s => s.trim()).filter(Boolean),
  host: "https://id.narez.xyz",
  dom: "https://rush.vexikoff.xyz",
  minbet: 5,
  maxbet: 100,
  mincash: 50,
  krmin: 5,
  krcap: 500,
  steps: [1.33, 1.2, 1.1, 1.08, 1.05, 1.03],
  rate: 0.12,
  cap: 3.6
};

const demo = !cfg.kvurl || !cfg.kvtok;
const oauth = Boolean(cfg.sec && cfg.ss);
const kroauth = Boolean(cfg.ksec && cfg.ss);

function json(res, code, obj) {
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(obj));
}

function query(req) {
  return new URL(req.url, "http://local").searchParams;
}

async function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); } catch { return {}; }
}

function cookies(req) {
  const h = req.headers.cookie || "";
  const out = {};
  for (const part of h.split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function setcookie(res, name, val, days, host) {
  const secure = !host || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const c = name + "=" + encodeURIComponent(val) + "; Path=/; HttpOnly;" + (secure ? " Secure;" : "") + " SameSite=Lax; Max-Age=" + Math.floor(days * 86400);
  const prev = res.getHeader("Set-Cookie");
  res.setHeader("Set-Cookie", prev ? [].concat(prev, c) : c);
}

function delcook(res, name, host) {
  const secure = !host || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const c = name + "=; Path=/; HttpOnly;" + (secure ? " Secure;" : "") + " SameSite=Lax; Max-Age=0";
  const prev = res.getHeader("Set-Cookie");
  res.setHeader("Set-Cookie", prev ? [].concat(prev, c) : c);
}

function key() {
  return chash("sha256").update(cfg.ss || "margyrushdemokey").digest();
}

function seal(obj) {
  const iv = rbytes(12);
  const c = aciph("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64url");
}

function open(s) {
  try {
    const b = Buffer.from(s, "base64url");
    const d = adciph("aes-256-gcm", key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    const pt = Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
    return JSON.parse(pt);
  } catch { return null; }
}

function sign(obj) {
  const p = Buffer.from(JSON.stringify(obj)).toString("base64url");
  const s = chmac("sha256", cfg.ss || "margyrushdemokey").update(p).digest("base64url");
  return p + "." + s;
}

function unsign(s) {
  try {
    const [p, sig] = s.split(".");
    const exp = chmac("sha256", cfg.ss || "margyrushdemokey").update(p).digest("base64url");
    const a = Buffer.from(sig || "");
    const b = Buffer.from(exp);
    if (a.length !== b.length || !teq(a, b)) return null;
    return JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
  } catch { return null; }
}

function sess(req) {
  const c = cookies(req).sess;
  if (!c) return null;
  const s = open(c);
  if (!s || !s.uid) return null;
  if (s.exp && s.exp < Date.now()) return null;
  return s;
}

function krsess(req) {
  const c = cookies(req).krsess;
  if (!c) return null;
  const s = open(c);
  if (!s || !s.uid) return null;
  if (s.exp && s.exp < Date.now()) return null;
  return s;
}

function mem() {
  return globalThis.__mrmem || (globalThis.__mrmem = new Map());
}

async function kv(...cmd) {
  if (cfg.kvurl && cfg.kvtok) {
    const r = await fetch(cfg.kvurl, {
      method: "POST",
      headers: { Authorization: "Bearer " + cfg.kvtok, "Content-Type": "application/json" },
      body: JSON.stringify(cmd),
      signal: AbortSignal.timeout(7000)
    });
    const j = await r.json();
    if (!r.ok || j.error) throw new Error("kv");
    return j.result;
  }
  const op = String(cmd[0]).toUpperCase();
  const k = cmd[1];
  const m = mem();
  const ent = m.get(k);
  const live = ent && (ent.e === 0 || ent.e > Date.now()) ? ent : null;
  if (op === "GET") return live ? live.v : null;
  if (op === "DEL") { m.delete(k); return 1; }
  if (op === "SET") {
    if (cmd.includes("NX") && live) return null;
    let e = 0;
    const i = cmd.indexOf("EX");
    if (i >= 0) e = Date.now() + Number(cmd[i + 1]) * 1000;
    m.set(k, { v: String(cmd[2]), e });
    return "OK";
  }
  return null;
}

async function jget(k) {
  const v = await kv("GET", k);
  if (v == null) return null;
  try { return JSON.parse(v); } catch { return null; }
}

async function jset(k, obj, ttl) {
  if (ttl) return kv("SET", k, JSON.stringify(obj), "EX", String(ttl));
  return kv("SET", k, JSON.stringify(obj));
}

async function lock(uid) {
  for (let i = 0; i < 6; i++) {
    const ok = await kv("SET", "lock:" + uid, "1", "NX", "EX", "6");
    if (ok === "OK") return true;
    await new Promise(r => setTimeout(r, 120));
  }
  return false;
}

async function unlock(uid) {
  await kv("DEL", "lock:" + uid);
}

function hash(s) {
  return chash("sha256").update(s).digest("hex");
}

function uni(s) {
  return Number(BigInt("0x" + hash(s).slice(0, 16))) / 18446744073709551616;
}

function rnd(n) {
  return rbytes(n).toString("hex");
}

async function margy(path, tok, opts = {}) {
  try {
    const headers = { Authorization: "Bearer " + tok };
    if (!opts.nosec) headers["X-Client-Secret"] = opts.kr ? cfg.ksec : cfg.sec;
    if (opts.body) headers["Content-Type"] = "application/json";
    const r = await fetch(cfg.host + path, {
      method: opts.method || "GET",
      headers,
      ...(opts.body ? { body: JSON.stringify(opts.body) } : {}),
      signal: AbortSignal.timeout(9000)
    });
    const data = await r.json().catch(() => null);
    return { ok: r.ok, status: r.status, data };
  } catch { return { ok: false, status: 0, data: null }; }
}

function picknum(data, keys) {
  if (!data || typeof data !== "object") return null;
  for (const k of keys) {
    const v = data[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (v && typeof v === "object") {
      const n = picknum(v, ["amount", "balance", "coins", "budget", "value"]);
      if (n != null) return n;
    }
  }
  if (data.data && typeof data.data === "object") return picknum(data.data, keys);
  return null;
}

async function getbal(uid) {
  const v = await jget("b:" + uid);
  return v && typeof v.n === "number" ? v.n : 0;
}

async function setbal(uid, n) {
  await jset("b:" + uid, { n });
}

async function reserve(tok) {
  const c = await jget("budget");
  if (c && c.t > Date.now() - 60000) return { v: c.v, est: false };
  if (tok && cfg.sec) {
    const r = await margy("/api/oauth/app/budget", tok);
    if (r.ok && r.data) {
      const v = picknum(r.data, ["budget", "balance", "amount", "coins", "remaining"]);
      if (v != null) {
        await jset("budget", { v, t: Date.now() }, 120);
        return { v, est: false };
      }
    }
  }
  if (c) return { v: c.v, est: true };
  const d = await jget("reserve");
  if (d && typeof d.n === "number") return { v: d.n, est: !cfg.sec };
  await jset("reserve", { n: 750 });
  return { v: 750, est: true };
}

function limits(resv) {
  const max = Math.max(cfg.minbet, Math.min(cfg.maxbet, Math.floor(resv * 0.1), Math.floor(resv / 3.6)));
  return { minbet: cfg.minbet, maxbet: max, mincash: cfg.mincash };
}

function jack(resv) {
  const on = resv >= 5000;
  const pool = on ? Math.floor(Math.min(resv * 0.15, resv - 3000)) : 0;
  return { on, pool };
}

async function cd(uid, tag, ms) {
  const k = "cd:" + uid + ":" + tag;
  const last = await kv("GET", k);
  const now = Date.now();
  if (last && now - Number(last) < ms) return false;
  await kv("SET", k, String(now), "EX", "60");
  return true;
}

async function idem(uid, k, fn) {
  if (!k) return await fn();
  const key = "idem:" + uid + ":" + k;
  const old = await jget(key);
  if (old) return old;
  const out = await fn();
  if (out && out.ok !== false) await jset(key, out, 86400);
  return out;
}

function isadmin(uid) {
  return cfg.admins.includes(uid) || Boolean(env.KRUNK_INITIATOR_ID && uid === env.KRUNK_INITIATOR_ID);
}

function betok(bet, lim) {
  return Number.isInteger(bet) && bet >= lim.minbet && bet <= lim.maxbet;
}

function seedok(c) {
  return typeof c === "string" && /^[0-9a-f]{8,64}$/.test(c);
}

function go(res, url) {
  res.statusCode = 302;
  res.setHeader("Location", url);
  res.setHeader("Cache-Control", "no-store");
  res.end();
}

function table(u) {
  if (u < 0.10) return 0;
  if (u < 0.25) return 0.5;
  if (u < 0.40) return 0.7;
  if (u < 0.77) return 1;
  if (u < 0.92) return 1.2;
  if (u < 0.985) return 1.5;
  if (u < 0.995) return 2;
  return 2.5;
}

function mview(r, bal) {
  return { ok: true, over: false, st: r.st, step: r.step, mult: r.mult, mines: r.mines.length, revealed: r.revealed, bet: r.bet, commit: r.commit, client: r.client, bal };
}

function mdone(r, bal) {
  return { ok: true, over: true, won: r.st === "won", ...r.res, commit: r.commit, step: r.step, mines: r.mines.length, revealed: r.revealed, bal };
}

function cpoint(u, v) {
  if (u < 0.25) return Math.round((0.4 + 0.59 * v) * 100) / 100;
  if (u < 0.61) return 1;
  if (u < 0.97) return Math.round((1.01 + 0.59 * v) * 100) / 100;
  if (u < 0.99) return Math.round((1.61 + 0.79 * v) * 100) / 100;
  return Math.round((2.41 + 1.19 * v) * 100) / 100;
}

function cmult(r) {
  return Math.min(cfg.cap, 1 + cfg.rate * (Date.now() - r.t0) / 1000);
}

function cdone(r, bal) {
  return { ok: true, over: true, ...r.res, commit: r.commit, bal };
}

function totals(bets) {
  const map = {};
  for (const b of bets) {
    if (!map[b.uid]) map[b.uid] = { nick: b.nick, total: 0, first: b.t, demo: Boolean(b.demo) };
    map[b.uid].total += b.amount;
    if (b.t < map[b.uid].first) map[b.uid].first = b.t;
  }
  return Object.values(map).sort((a, b) => b.total - a.total || a.first - b.first);
}

async function hme(req, res) {
  const s = sess(req);
  if (req.method === "POST") {
    const b = await body(req);
    if (b.action === "logout") {
      delcook(res, "sess", req.headers.host);
      delcook(res, "krsess", req.headers.host);
      return json(res, 200, { ok: true });
    }
    if (b.action === "demo") {
      const uid = "demo" + rnd(4);
      setcookie(res, "sess", seal({ uid, nick: "Демо-игрок", demo: true, exp: Date.now() + 7 * 86400000 }), 7, req.headers.host);
      await setbal(uid, 500);
      await jset("db:" + uid, { n: 1000 });
      return json(res, 200, { ok: true });
    }
    return json(res, 400, { ok: false, error: "Неизвестное действие" });
  }
  const kr = krsess(req);
  let bal = 0;
  let margy = null;
  if (s) {
    bal = await getbal(s.uid);
    if (s.demo) {
      const d = await jget("db:" + s.uid);
      margy = d ? d.n : 1000;
    } else if (s.tok) {
      const r = await margy("/api/oauth/coins/balance", s.tok);
      if (r.ok && r.data) margy = picknum(r.data, ["balance", "coins", "amount"]);
    }
  }
  const rv = await reserve(s && !s.demo ? s.tok : null);
  const lim = limits(rv.v);
  return json(res, 200, {
    ok: true,
    user: s ? { id: s.uid, nick: s.nick, demo: Boolean(s.demo) } : null,
    bal,
    margy,
    reserve: rv.v,
    est: rv.est,
    ...lim,
    demo,
    oauth,
    kroauth,
    jackpot: jack(rv.v),
    krunk: kr ? { nick: kr.nick } : null,
    admin: s ? isadmin(s.uid) : false
  });
}

async function hlogin(req, res) {
  const q = query(req);
  const app = q.get("app") === "krunk" ? "krunk" : "main";
  if (!cfg.ss) return json(res, 500, { ok: false, error: "Нет SESSION_SECRET в окружении Vercel" });
  if (app === "main" && !cfg.sec) return json(res, 500, { ok: false, error: "Нет MARGY_CLIENT_SECRET в окружении Vercel" });
  if (app === "krunk" && !cfg.ksec) return json(res, 500, { ok: false, error: "Нет KRUNK_CLIENT_SECRET в окружении Vercel" });
  const state = rnd(16);
  setcookie(res, "ostate", sign({ s: state, a: app, t: Date.now() }), 600 / 86400, req.headers.host);
  const id = app === "krunk" ? cfg.kid : cfg.mid;
  const redir = app === "krunk" ? cfg.dom + "/krunk" : cfg.dom + "/?mauth=";
  const scope = app === "krunk" ? "profile profile:write" : "profile rewards methods coins:read coins:grant coins:spend";
  const url = cfg.host + "/?oauth=1&client_id=" + encodeURIComponent(id) + "&redirect_uri=" + encodeURIComponent(redir) + "&scope=" + encodeURIComponent(scope) + "&state=" + state;
  go(res, url);
}

async function hcall(req, res) {
  try {
    const q = query(req);
    if (q.get("error")) return go(res, "/?err=denied");
    let code = q.get("code") || "";
    const mauth = q.get("mauth") || "";
    if (!code && mauth && mauth !== "1" && mauth !== "true") code = mauth;
    const state = q.get("state") || "";
    const oc = cookies(req).ostate;
    const os = oc ? unsign(oc) : null;
    delcook(res, "ostate", req.headers.host);
    if (!code) return go(res, "/?err=code");
    if (!os || !os.s || os.s !== state || Date.now() - os.t > 600000) return go(res, "/?err=state");
    const app = os.a === "krunk" ? "krunk" : "main";
    const id = app === "krunk" ? cfg.kid : cfg.mid;
    const secret = app === "krunk" ? cfg.ksec : cfg.sec;
    if (!secret || !cfg.ss) return go(res, "/?err=env");
    const tr = await fetch(cfg.host + "/api/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, client_id: id, client_secret: secret }),
      signal: AbortSignal.timeout(9000)
    });
    const td = await tr.json().catch(() => null);
    if (!tr.ok || !td) return go(res, "/?err=token");
    const tok = td.access_token || td.token || (td.data && (td.data.access_token || td.data.token)) || "";
    if (!tok) return go(res, "/?err=token");
    const ur = await fetch(cfg.host + "/api/oauth/userinfo", {
      headers: { Authorization: "Bearer " + tok },
      signal: AbortSignal.timeout(9000)
    });
    const ud = await ur.json().catch(() => null);
    if (!ur.ok || !ud) return go(res, "/?err=profile");
    const u = ud.user && typeof ud.user === "object" ? ud.user : ud;
    const uid = u.id ?? u.sub ?? u.uid ?? ud.id;
    if (uid == null) return go(res, "/?err=profile");
    const nick = String(u.nickname ?? u.username ?? u.name ?? u.login ?? "Игрок").slice(0, 40);
    const life = Math.min(Number(td.expires_in) > 0 ? Number(td.expires_in) * 1000 : 7 * 86400000, 7 * 86400000);
    const payload = { uid: String(uid), nick, tok, demo: false, exp: Date.now() + life };
    if (app === "krunk") {
      setcookie(res, "krsess", seal(payload), life / 86400000, req.headers.host);
      return go(res, "/krunk");
    }
    setcookie(res, "sess", seal(payload), life / 86400000, req.headers.host);
    if (await jget("b:" + payload.uid) == null) await setbal(payload.uid, 0);
    const ev = await jget("kr:event");
    if (ev && ev.by === payload.uid && (ev.st === "open" || ev.st === "pending")) {
      const ttl = Math.max(3600, Math.ceil((ev.ends - Date.now()) / 1000) + 7 * 86400);
      await jset("kt:" + payload.uid, { t: seal({ tok }) }, ttl);
    }
    return go(res, "/");
  } catch {
    return go(res, "/?err=server");
  }
}

async function hbal(req, res) {
  const s = sess(req);
  if (!s) return json(res, 401, { ok: false, error: "Сначала войди" });
  const bal = await getbal(s.uid);
  let margy = null;
  if (s.demo) {
    const d = await jget("db:" + s.uid);
    margy = d ? d.n : 1000;
  } else if (s.tok) {
    const r = await margy("/api/oauth/coins/balance", s.tok);
    if (r.ok && r.data) margy = picknum(r.data, ["balance", "coins", "amount"]);
  }
  return json(res, 200, { ok: true, bal, margy });
}

async function hspend(req, res) {
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "Только POST" });
  const s = sess(req);
  if (!s) return json(res, 401, { ok: false, error: "Сначала войди" });
  const b = await body(req);
  const amount = Number(b.amount);
  if (!Number.isInteger(amount) || amount < cfg.mincash) return json(res, 400, { ok: false, error: "Минимальный депозит: " + cfg.mincash });
  if (amount > 100000) return json(res, 400, { ok: false, error: "Слишком много за раз" });
  if (!await lock(s.uid)) return json(res, 429, { ok: false, error: "Подожди, прошлая операция ещё идёт" });
  try {
    const out = await idem(s.uid, String(b.idem || "").slice(0, 64), async () => {
      const bal = await getbal(s.uid);
      if (s.demo) {
        const d = await jget("db:" + s.uid);
        const have = d ? d.n : 1000;
        if (have < amount) return { ok: false, error: "Не хватает коинов на демо-балансе Margy ID" };
        await jset("db:" + s.uid, { n: have - amount });
        await setbal(s.uid, bal + amount);
        const rv = await jget("reserve");
        await jset("reserve", { n: (rv ? rv.n : 750) + amount });
        return { ok: true, bal: bal + amount, margy: have - amount };
      }
      const r = await margy("/api/oauth/coins/spend", s.tok, { method: "POST", body: { amount, note: "Margy Rush: депозит" } });
      if (!r.ok) return { ok: false, error: "Margy ID отклонил списание. Проверь баланс и права приложения." };
      await setbal(s.uid, bal + amount);
      const margy = r.data ? picknum(r.data, ["balance", "coins", "amount"]) : null;
      return { ok: true, bal: bal + amount, margy };
    });
    return json(res, out.ok ? 200 : 400, out);
  } finally {
    await unlock(s.uid);
  }
}

async function hgrant(req, res) {
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "Только POST" });
  const s = sess(req);
  if (!s) return json(res, 401, { ok: false, error: "Сначала войди" });
  const b = await body(req);
  const amount = Number(b.amount);
  if (!Number.isInteger(amount) || amount < cfg.mincash) return json(res, 400, { ok: false, error: "Минимальный вывод: " + cfg.mincash });
  if (!await lock(s.uid)) return json(res, 429, { ok: false, error: "Подожди, прошлая операция ещё идёт" });
  try {
    const out = await idem(s.uid, String(b.idem || "").slice(0, 64), async () => {
      const bal = await getbal(s.uid);
      if (bal < amount) return { ok: false, error: "Не хватает коинов на балансе казино" };
      await setbal(s.uid, bal - amount);
      if (s.demo) {
        const d = await jget("db:" + s.uid);
        const have = d ? d.n : 1000;
        await jset("db:" + s.uid, { n: have + amount });
        const rv = await jget("reserve");
        await jset("reserve", { n: Math.max(0, (rv ? rv.n : 750) - amount) });
        return { ok: true, bal: bal - amount, margy: have + amount };
      }
      const r = await margy("/api/oauth/coins/grant", s.tok, { method: "POST", body: { amount, note: "Margy Rush: вывод" } });
      if (!r.ok) {
        await setbal(s.uid, bal);
        return { ok: false, error: "Margy ID отклонил выплату. Коины возвращены на баланс казино." };
      }
      const margy = r.data ? picknum(r.data, ["balance", "coins", "amount"]) : null;
      return { ok: true, bal: bal - amount, margy };
    });
    return json(res, out.ok ? 200 : 400, out);
  } finally {
    await unlock(s.uid);
  }
}

async function hbudget(req, res) {
  const s = sess(req);
  const rv = await reserve(s && !s.demo ? s.tok : null);
  const lim = limits(rv.v);
  return json(res, 200, { ok: true, reserve: rv.v, est: rv.est, jackpot: jack(rv.v), ...lim });
}

async function hslots(req, res) {
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "Только POST" });
  const s = sess(req);
  if (!s) return json(res, 401, { ok: false, error: "Сначала войди" });
  const b = await body(req);
  if (b.action === "commit") {
    if (!await cd(s.uid, "slots", 600)) return json(res, 429, { ok: false, error: "Слишком часто. Подожди секунду." });
    const round = rnd(12);
    const seed = rnd(24);
    const commit = hash(seed);
    await jset("r:slots:" + round, { uid: s.uid, seed, commit, st: "open", t: Date.now() }, 600);
    await jset("live:slots:" + s.uid, { r: round }, 600);
    return json(res, 200, { ok: true, round, commit });
  }
  if (b.action === "spin") {
    const round = String(b.round || "");
    if (!/^[0-9a-f]{24}$/.test(round)) return json(res, 400, { ok: false, error: "Нет раунда" });
    const r = await jget("r:slots:" + round);
    if (!r) return json(res, 400, { ok: false, error: "Раунд не найден или истёк. Раздай заново." });
    if (r.uid !== s.uid) return json(res, 403, { ok: false, error: "Это не твой раунд" });
    if (r.st === "done") {
      const bal = await getbal(s.uid);
      return json(res, 200, { ok: true, ...r.res, commit: r.commit, bal });
    }
    if (r.st !== "open") return json(res, 400, { ok: false, error: "Раунд уже закрыт" });
    if (Date.now() - r.t > 120000) return json(res, 400, { ok: false, error: "Раунд истёк. Раздай заново." });
    const live = await jget("live:slots:" + s.uid);
    if (!live || live.r !== round) return json(res, 400, { ok: false, error: "Раунд устарел. Раздай заново." });
    const client = String(b.client || "");
    if (!seedok(client)) return json(res, 400, { ok: false, error: "Нет клиентского сида" });
    const pick = Number(b.pick);
    if (!Number.isInteger(pick) || pick < 0 || pick > 35) return json(res, 400, { ok: false, error: "Карточка от 0 до 35" });
    const rv = await reserve(s.demo ? null : s.tok);
    const lim = limits(rv.v);
    const bet = Number(b.bet);
    if (!betok(bet, lim)) return json(res, 400, { ok: false, error: "Ставка от " + lim.minbet + " до " + lim.maxbet });
    if (!await lock(s.uid)) return json(res, 429, { ok: false, error: "Подожди, прошлая операция ещё идёт" });
    try {
      const bal = await getbal(s.uid);
      if (bal < bet) return json(res, 400, { ok: false, error: "Не хватает коинов. Внеси депозит." });
      const u = uni(r.seed + ":" + client + ":" + pick);
      const mult = table(u);
      const win = Math.floor(bet * mult);
      const nb = bal - bet + win;
      await setbal(s.uid, nb);
      r.st = "done";
      r.res = { bet, pick, client, mult, win, seed: r.seed };
      await jset("r:slots:" + round, r, 600);
      await kv("DEL", "live:slots:" + s.uid);
      return json(res, 200, { ok: true, mult, win, seed: r.seed, commit: r.commit, client, pick, bal: nb, bet });
    } finally {
      await unlock(s.uid);
    }
  }
  return json(res, 400, { ok: false, error: "Неизвестное действие" });
}

async function hmstart(req, res) {
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "Только POST" });
  const s = sess(req);
  if (!s) return json(res, 401, { ok: false, error: "Сначала войди" });
  const b = await body(req);
  if (b.action === "commit") {
    const live = await jget("live:mines:" + s.uid);
    if (live) {
      const lr = await jget("r:mines:" + live.r);
      if (lr && lr.st === "live") return json(res, 409, { ok: false, error: "У тебя незавершённый раунд", round: live.r });
    }
    if (!await cd(s.uid, "mines", 600)) return json(res, 429, { ok: false, error: "Слишком часто. Подожди секунду." });
    const round = rnd(12);
    const seed = rnd(24);
    const commit = hash(seed);
    await jset("r:mines:" + round, { uid: s.uid, seed, commit, st: "new", t: Date.now() }, 1800);
    await jset("live:mines:" + s.uid, { r: round }, 1800);
    return json(res, 200, { ok: true, round, commit });
  }
  if (b.action === "start") {
    const round = String(b.round || "");
    if (!/^[0-9a-f]{24}$/.test(round)) return json(res, 400, { ok: false, error: "Нет раунда" });
    let r = await jget("r:mines:" + round);
    if (!r) return json(res, 400, { ok: false, error: "Раунд не найден или истёк" });
    if (r.uid !== s.uid) return json(res, 403, { ok: false, error: "Это не твой раунд" });
    if (r.st === "live") {
      const bal = await getbal(s.uid);
      return json(res, 200, { ok: true, round, commit: r.commit, bet: r.bet, step: r.step, mult: r.mult, mines: r.mines.length, steps: cfg.steps, bal });
    }
    if (r.st !== "new") return json(res, 400, { ok: false, error: "Раунд уже завершён" });
    if (Date.now() - r.t > 120000) return json(res, 400, { ok: false, error: "Раунд истёк. Начни заново." });
    const live = await jget("live:mines:" + s.uid);
    if (!live || live.r !== round) return json(res, 400, { ok: false, error: "Раунд устарел. Начни заново." });
    const client = String(b.client || "");
    if (!seedok(client)) return json(res, 400, { ok: false, error: "Нет клиентского сида" });
    const rv = await reserve(s.demo ? null : s.tok);
    const lim = limits(rv.v);
    const bet = Number(b.bet);
    if (!betok(bet, lim)) return json(res, 400, { ok: false, error: "Ставка от " + lim.minbet + " до " + lim.maxbet });
    if (!await lock(s.uid)) return json(res, 429, { ok: false, error: "Подожди, прошлая операция ещё идёт" });
    try {
      r = await jget("r:mines:" + round);
      if (!r || r.st !== "new") return json(res, 400, { ok: false, error: "Раунд уже начат или закрыт" });
      const bal = await getbal(s.uid);
      if (bal < bet) return json(res, 400, { ok: false, error: "Не хватает коинов. Внеси депозит." });
      const cells = Array.from({ length: 16 }, (_, i) => i);
      cells.sort((a, b2) => {
        const ha = hash(r.seed + ":" + client + ":o:" + a);
        const hb = hash(r.seed + ":" + client + ":o:" + b2);
        return ha < hb ? -1 : ha > hb ? 1 : 0;
      });
      r.st = "live";
      r.bet = bet;
      r.client = client;
      r.mines = cells.slice(0, 4);
      r.revealed = [];
      r.clicks = [];
      r.step = 0;
      r.mult = 1;
      await setbal(s.uid, bal - bet);
      await jset("r:mines:" + round, r, 1800);
      return json(res, 200, { ok: true, round, commit: r.commit, bet, step: 0, mult: 1, mines: 4, steps: cfg.steps, bal: bal - bet });
    } finally {
      await unlock(s.uid);
    }
  }
  return json(res, 400, { ok: false, error: "Неизвестное действие" });
}

async function hmclick(req, res) {
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "Только POST" });
  const s = sess(req);
  if (!s) return json(res, 401, { ok: false, error: "Сначала войди" });
  const b = await body(req);
  const round = String(b.round || "");
  if (!/^[0-9a-f]{24}$/.test(round)) return json(res, 400, { ok: false, error: "Нет раунда" });
  const r = await jget("r:mines:" + round);
  if (!r) return json(res, 400, { ok: false, error: "Раунд не найден или истёк" });
  if (r.uid !== s.uid) return json(res, 403, { ok: false, error: "Это не твой раунд" });
  const bal = await getbal(s.uid);
  if (b.action === "state") {
    if (r.st === "won" || r.st === "bust") return json(res, 200, mdone(r, bal));
    if (r.st === "live") return json(res, 200, mview(r, bal));
    return json(res, 200, { ok: true, over: false, st: "new", bal });
  }
  if (b.action === "cash") {
    if (r.st === "won" || r.st === "bust") return json(res, 200, mdone(r, bal));
    if (r.st !== "live") return json(res, 400, { ok: false, error: "Раунд ещё не начат" });
    if (!await lock(s.uid)) return json(res, 429, { ok: false, error: "Подожди, прошлая операция ещё идёт" });
    try {
      const cur = await jget("r:mines:" + round);
      if (cur.st === "won" || cur.st === "bust") return json(res, 200, mdone(cur, await getbal(s.uid)));
      const cb = await getbal(s.uid);
      const win = cur.step === 0 ? cur.bet : Math.floor(cur.bet * cur.mult);
      const mult = cur.step === 0 ? 1 : cur.mult;
      await setbal(s.uid, cb + win);
      cur.st = "won";
      cur.res = { win, mult, layout: cur.mines, clicks: cur.clicks, seed: cur.seed, client: cur.client };
      await jset("r:mines:" + round, cur, 1800);
      await kv("DEL", "live:mines:" + s.uid);
      return json(res, 200, mdone(cur, cb + win));
    } finally {
      await unlock(s.uid);
    }
  }
  if (b.action === "click") {
    if (r.st === "won" || r.st === "bust") return json(res, 200, mdone(r, bal));
    if (r.st !== "live") return json(res, 400, { ok: false, error: "Раунд ещё не начат" });
    const cell = Number(b.cell);
    if (!Number.isInteger(cell) || cell < 0 || cell > 15) return json(res, 400, { ok: false, error: "Клетка от 0 до 15" });
    if (r.revealed.includes(cell)) return json(res, 200, mview(r, bal));
    if (!await cd(s.uid, "mclick", 120)) return json(res, 429, { ok: false, error: "Слишком быстро" });
    if (!await lock(s.uid)) return json(res, 429, { ok: false, error: "Подожди, прошлая операция ещё идёт" });
    try {
      const cur = await jget("r:mines:" + round);
      if (cur.st !== "live") return json(res, 200, mdone(cur, await getbal(s.uid)));
      if (cur.revealed.includes(cell)) return json(res, 200, mview(cur, await getbal(s.uid)));
      if (cur.mines.includes(cell)) {
        cur.st = "bust";
        cur.res = { win: 0, mult: 0, layout: cur.mines, clicks: cur.clicks, seed: cur.seed, client: cur.client };
        await jset("r:mines:" + round, cur, 1800);
        await kv("DEL", "live:mines:" + s.uid);
        return json(res, 200, { ok: true, safe: false, ...mdone(cur, await getbal(s.uid)) });
      }
      cur.revealed.push(cell);
      cur.clicks.push(cell);
      cur.step += 1;
      cur.mult = Math.round(cur.mult * cfg.steps[cur.step - 1] * 10000) / 10000;
      if (cur.step < 6) {
        const cands = [];
        for (let i = 0; i < 16; i++) {
          if (!cur.revealed.includes(i) && !cur.mines.includes(i)) cands.push(i);
        }
        cands.sort((a, b2) => {
          const ha = hash(cur.seed + ":" + cur.client + ":a:" + cur.step + ":" + a);
          const hb = hash(cur.seed + ":" + cur.client + ":a:" + cur.step + ":" + b2);
          return ha < hb ? -1 : ha > hb ? 1 : 0;
        });
        cur.mines.push(cands[0]);
      }
      if (cur.step === 6) {
        const cb = await getbal(s.uid);
        const win = Math.floor(cur.bet * cur.mult);
        await setbal(s.uid, cb + win);
        cur.st = "won";
        cur.res = { win, mult: cur.mult, layout: cur.mines, clicks: cur.clicks, seed: cur.seed, client: cur.client };
        await jset("r:mines:" + round, cur, 1800);
        await kv("DEL", "live:mines:" + s.uid);
        return json(res, 200, { ok: true, safe: true, ...mdone(cur, cb + win) });
      }
      await jset("r:mines:" + round, cur, 1800);
      return json(res, 200, { ok: true, safe: true, ...mview(cur, await getbal(s.uid)) });
    } finally {
      await unlock(s.uid);
    }
  }
  return json(res, 400, { ok: false, error: "Неизвестное действие" });
}

async function hcrash(req, res) {
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "Только POST" });
  const s = sess(req);
  if (!s) return json(res, 401, { ok: false, error: "Сначала войди" });
  const b = await body(req);
  if (b.action === "commit") {
    const live = await jget("live:crash:" + s.uid);
    if (live) {
      const lr = await jget("r:crash:" + live.r);
      if (lr && lr.st === "live") {
        if (cmult(lr) >= lr.crash) {
          lr.st = "lost";
          lr.res = { win: 0, mult: lr.crash, crash: lr.crash, seed: lr.seed, client: lr.client, won: false };
          await jset("r:crash:" + live.r, lr, 600);
          await kv("DEL", "live:crash:" + s.uid);
        } else {
          return json(res, 409, { ok: false, error: "Раунд ещё идёт", round: live.r });
        }
      }
    }
    if (!await cd(s.uid, "crash", 600)) return json(res, 429, { ok: false, error: "Слишком часто. Подожди секунду." });
    const round = rnd(12);
    const seed = rnd(24);
    const commit = hash(seed);
    await jset("r:crash:" + round, { uid: s.uid, seed, commit, st: "new", t: Date.now() }, 600);
    await jset("live:crash:" + s.uid, { r: round }, 600);
    return json(res, 200, { ok: true, round, commit });
  }
  const round = String(b.round || "");
  if (!/^[0-9a-f]{24}$/.test(round)) return json(res, 400, { ok: false, error: "Нет раунда" });
  const r = await jget("r:crash:" + round);
  if (!r) return json(res, 400, { ok: false, error: "Раунд не найден или истёк" });
  if (r.uid !== s.uid) return json(res, 403, { ok: false, error: "Это не твой раунд" });
  if (b.action === "start") {
    if (r.st === "live") {
      const bal = await getbal(s.uid);
      return json(res, 200, { ok: true, round, commit: r.commit, t0: r.t0, now: Date.now(), rate: cfg.rate, cap: cfg.cap, over: false, bal, bet: r.bet, client: r.client });
    }
    if (r.st === "won" || r.st === "lost" || r.st === "refund") return json(res, 200, cdone(r, await getbal(s.uid)));
    if (Date.now() - r.t > 120000) return json(res, 400, { ok: false, error: "Раунд истёк. Начни заново." });
    const live = await jget("live:crash:" + s.uid);
    if (!live || live.r !== round) return json(res, 400, { ok: false, error: "Раунд устарел. Начни заново." });
    const client = String(b.client || "");
    if (!seedok(client)) return json(res, 400, { ok: false, error: "Нет клиентского сида" });
    const rv = await reserve(s.demo ? null : s.tok);
    const lim = limits(rv.v);
    const bet = Number(b.bet);
    if (!betok(bet, lim)) return json(res, 400, { ok: false, error: "Ставка от " + lim.minbet + " до " + lim.maxbet });
    if (!await lock(s.uid)) return json(res, 429, { ok: false, error: "Подожди, прошлая операция ещё идёт" });
    try {
      const cur = await jget("r:crash:" + round);
      if (!cur || cur.st !== "new") return json(res, 400, { ok: false, error: "Раунд уже начат или закрыт" });
      const bal = await getbal(s.uid);
      if (bal < bet) return json(res, 400, { ok: false, error: "Не хватает коинов. Внеси депозит." });
      const u = uni(cur.seed + ":" + client + ":c");
      const v = uni(cur.seed + ":" + client + ":v");
      const crash = cpoint(u, v);
      cur.bet = bet;
      cur.client = client;
      cur.crash = crash;
      cur.t0 = Date.now();
      await setbal(s.uid, bal - bet);
      if (crash < 1) {
        cur.st = "lost";
        cur.res = { win: 0, mult: crash, crash, seed: cur.seed, client, won: false };
        await jset("r:crash:" + round, cur, 600);
        await kv("DEL", "live:crash:" + s.uid);
        return json(res, 200, { ok: true, over: true, won: false, win: 0, mult: crash, crash, seed: cur.seed, commit: cur.commit, client, bal: bal - bet, t0: cur.t0, now: Date.now(), rate: cfg.rate, cap: cfg.cap });
      }
      if (crash === 1) {
        cur.st = "refund";
        cur.res = { win: bet, mult: 1, crash: 1, seed: cur.seed, client, won: true };
        await setbal(s.uid, bal);
        await jset("r:crash:" + round, cur, 600);
        await kv("DEL", "live:crash:" + s.uid);
        return json(res, 200, { ok: true, over: true, won: true, win: bet, mult: 1, crash: 1, seed: cur.seed, commit: cur.commit, client, bal, t0: cur.t0, now: Date.now(), rate: cfg.rate, cap: cfg.cap });
      }
      cur.st = "live";
      await jset("r:crash:" + round, cur, 600);
      return json(res, 200, { ok: true, round, commit: cur.commit, t0: cur.t0, now: Date.now(), rate: cfg.rate, cap: cfg.cap, over: false, bal: bal - bet, bet, client });
    } finally {
      await unlock(s.uid);
    }
  }
  if (b.action === "cash") {
    if (r.st === "won" || r.st === "lost" || r.st === "refund") return json(res, 200, cdone(r, await getbal(s.uid)));
    if (r.st !== "live") return json(res, 400, { ok: false, error: "Раунд ещё не начат" });
    if (!await lock(s.uid)) return json(res, 429, { ok: false, error: "Подожди, прошлая операция ещё идёт" });
    try {
      const cur = await jget("r:crash:" + round);
      if (cur.st !== "live") return json(res, 200, cdone(cur, await getbal(s.uid)));
      const m = Math.floor(cmult(cur) * 100) / 100;
      const cb = await getbal(s.uid);
      if (m >= cur.crash) {
        cur.st = "lost";
        cur.res = { win: 0, mult: cur.crash, crash: cur.crash, seed: cur.seed, client: cur.client, won: false };
        await jset("r:crash:" + round, cur, 600);
        await kv("DEL", "live:crash:" + s.uid);
        return json(res, 200, cdone(cur, cb));
      }
      const win = Math.floor(cur.bet * m);
      cur.st = "won";
      cur.res = { win, mult: m, crash: cur.crash, seed: cur.seed, client: cur.client, won: true };
      await setbal(s.uid, cb + win);
      await jset("r:crash:" + round, cur, 600);
      await kv("DEL", "live:crash:" + s.uid);
      return json(res, 200, cdone(cur, cb + win));
    } finally {
      await unlock(s.uid);
    }
  }
  if (b.action === "status") {
    if (r.st === "won" || r.st === "lost" || r.st === "refund") return json(res, 200, cdone(r, await getbal(s.uid)));
    if (r.st !== "live") return json(res, 200, { ok: true, over: false, st: "new", bal: await getbal(s.uid) });
    const m = cmult(r);
    if (m >= r.crash) {
      if (!await lock(s.uid)) return json(res, 429, { ok: false, error: "Подожди" });
      try {
        const cur = await jget("r:crash:" + round);
        if (cur.st !== "live") return json(res, 200, cdone(cur, await getbal(s.uid)));
        cur.st = "lost";
        cur.res = { win: 0, mult: cur.crash, crash: cur.crash, seed: cur.seed, client: cur.client, won: false };
        await jset("r:crash:" + round, cur, 600);
        await kv("DEL", "live:crash:" + s.uid);
        return json(res, 200, cdone(cur, await getbal(s.uid)));
      } finally {
        await unlock(s.uid);
      }
    }
    return json(res, 200, { ok: true, over: false, mult: Math.floor(m * 100) / 100, t0: r.t0, rate: cfg.rate, cap: cfg.cap, commit: r.commit, client: r.client, bet: r.bet, bal: await getbal(s.uid) });
  }
  return json(res, 400, { ok: false, error: "Неизвестное действие" });
}

async function hkevent(req, res) {
  const s = sess(req);
  const kr = krsess(req);
  if (req.method === "POST") {
    const b = await body(req);
    if (b.action === "mark") {
      if (!kr) return json(res, 401, { ok: false, error: "Нужен вход через Krunk-приложение" });
      const r = await margy("/api/oauth/profile", kr.tok, { method: "POST", body: { status: "Участвую в Margy Rush" }, nosec: true });
      if (!r.ok) return json(res, 502, { ok: false, error: "Margy ID не принял запись профиля" });
      return json(res, 200, { ok: true });
    }
    if (!s || !isadmin(s.uid)) return json(res, 403, { ok: false, error: "Только инициатор или админ" });
    const ev = await jget("kr:event");
    if (b.action === "photo") {
      if (!ev) return json(res, 400, { ok: false, error: "Сначала создай ивент" });
      const photo = String(b.photo || "").trim();
      if (photo && !/^https?:\/\/\S{1,500}$/.test(photo)) return json(res, 400, { ok: false, error: "Фото: нужна ссылка http(s)" });
      ev.photo = photo || null;
      await jset("kr:event", ev);
      return json(res, 200, { ok: true, event: ev });
    }
    if (b.action === "save") {
      const bets = await jget("kr:bets") || [];
      if (ev && ev.st !== "done" && bets.length > 0) return json(res, 400, { ok: false, error: "Сначала заверши текущий ивент" });
      const title = String(b.title || "").trim().slice(0, 80);
      const prize = String(b.prize || "").trim().slice(0, 200);
      const desc = String(b.desc || "").trim().slice(0, 400);
      const ends = Number(b.ends);
      const photo = String(b.photo || "").trim();
      if (!title || !prize) return json(res, 400, { ok: false, error: "Нужны название и подарок" });
      if (!Number.isInteger(ends) || ends < Date.now() + 60000 || ends > Date.now() + 30 * 86400000) return json(res, 400, { ok: false, error: "Дедлайн: от минуты до 30 дней вперёд" });
      if (photo && !/^https?:\/\/\S{1,500}$/.test(photo)) return json(res, 400, { ok: false, error: "Фото: нужна ссылка http(s)" });
      if (ev) await jset("kr:prev", { event: ev, bets });
      const next = { id: rnd(6), title, prize, desc, photo: photo || null, ends, st: "open", by: s.uid, demo: Boolean(s.demo), t: Date.now() };
      await jset("kr:event", next);
      await jset("kr:bets", []);
      if (!s.demo) {
        const ttl = Math.ceil((ends - Date.now()) / 1000) + 7 * 86400;
        await jset("kt:" + s.uid, { t: seal({ tok: s.tok }) }, ttl);
      }
      return json(res, 200, { ok: true, event: next });
    }
    return json(res, 400, { ok: false, error: "Неизвестное действие" });
  }
  const ev = await jget("kr:event");
  const bets = await jget("kr:bets") || [];
  const board = totals(bets);
  const pot = bets.filter(b => !b.demo).reduce((a, b) => a + b.amount, 0);
  const potdemo = bets.filter(b => b.demo).reduce((a, b) => a + b.amount, 0);
  const my = s ? (bets.filter(b => b.uid === s.uid).reduce((a, b) => a + b.amount, 0)) : 0;
  return json(res, 200, {
    ok: true,
    event: ev,
    board,
    pot,
    potdemo,
    leader: board[0] || null,
    my,
    admin: s ? isadmin(s.uid) : false,
    krunk: Boolean(kr),
    now: Date.now(),
    krmin: cfg.krmin,
    krcap: cfg.krcap
  });
}

async function hkbet(req, res) {
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "Только POST" });
  const s = sess(req);
  if (!s) return json(res, 401, { ok: false, error: "Сначала войди через Margy ID" });
  const b = await body(req);
  const amount = Number(b.amount);
  if (!Number.isInteger(amount) || amount < cfg.krmin) return json(res, 400, { ok: false, error: "Минимальная ставка: " + cfg.krmin });
  const ev = await jget("kr:event");
  if (!ev || ev.st !== "open") return json(res, 400, { ok: false, error: "Ивент не идёт" });
  if (Date.now() >= ev.ends) return json(res, 400, { ok: false, error: "Приём ставок закрыт" });
  if (Boolean(s.demo) !== Boolean(ev.demo)) return json(res, 400, { ok: false, error: s.demo ? "Этот ивент на реальных коинах" : "Этот ивент демо. Выйди и включи демо-вход" });
  if (s.uid === ev.by || isadmin(s.uid)) return json(res, 403, { ok: false, error: "Инициатор и админы не ставят" });
  const bets = await jget("kr:bets") || [];
  const my = bets.filter(x => x.uid === s.uid).reduce((a, x) => a + x.amount, 0);
  if (my + amount > cfg.krcap) return json(res, 400, { ok: false, error: "Лимит на участника: " + cfg.krcap + " коинов" });
  if (!await cd(s.uid, "krbet", 3000)) return json(res, 429, { ok: false, error: "Ставки раз в 3 секунды" });
  if (!await lock(s.uid)) return json(res, 429, { ok: false, error: "Подожди, прошлая операция ещё идёт" });
  try {
    const out = await idem(s.uid, String(b.idem || "").slice(0, 64), async () => {
      const cur = await jget("kr:bets") || [];
      const mycur = cur.filter(x => x.uid === s.uid).reduce((a, x) => a + x.amount, 0);
      if (mycur + amount > cfg.krcap) return { ok: false, error: "Лимит на участника: " + cfg.krcap + " коинов" };
      if (s.demo) {
        const d = await jget("db:" + s.uid);
        const have = d ? d.n : 1000;
        if (have < amount) return { ok: false, error: "Не хватает демо-коинов" };
        await jset("db:" + s.uid, { n: have - amount });
      } else {
        const r = await margy("/api/oauth/coins/spend", s.tok, { method: "POST", body: { amount, note: "Margy Rush Krunk: ставка" } });
        if (!r.ok) return { ok: false, error: "Margy ID отклонил списание. Проверь баланс." };
      }
      cur.push({ uid: s.uid, nick: s.nick, amount, t: Date.now(), demo: Boolean(s.demo) });
      await jset("kr:bets", cur);
      const pot = cur.filter(x => !x.demo).reduce((a, x) => a + x.amount, 0);
      const potdemo = cur.filter(x => x.demo).reduce((a, x) => a + x.amount, 0);
      const map = {};
      for (const x of cur) {
        if (!map[x.uid]) map[x.uid] = { nick: x.nick, total: 0, first: x.t, demo: Boolean(x.demo) };
        map[x.uid].total += x.amount;
        if (x.t < map[x.uid].first) map[x.uid].first = x.t;
      }
      const board = Object.values(map).sort((a, b2) => b2.total - a.total || a.first - b2.first);
      return { ok: true, pot, potdemo, my: mycur + amount, leader: board[0] || null, board };
    });
    return json(res, out.ok ? 200 : 400, out);
  } finally {
    await unlock(s.uid);
  }
}

async function hkfinish(req, res) {
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "Только POST" });
  const s = sess(req);
  if (!s) return json(res, 401, { ok: false, error: "Сначала войди" });
  const ev = await jget("kr:event");
  if (!ev) return json(res, 400, { ok: false, error: "Ивента нет" });
  if (s.uid !== ev.by && !isadmin(s.uid)) return json(res, 403, { ok: false, error: "Только инициатор или админ" });
  if (ev.st === "done") return json(res, 200, { ok: true, winner: ev.winner || null, paid: ev.paid || 0 });
  if (Date.now() < ev.ends) return json(res, 400, { ok: false, error: "Ивент ещё идёт" });
  if (!await lock("kr")) return json(res, 429, { ok: false, error: "Подожди" });
  try {
    const cur = await jget("kr:event");
    if (cur.st === "done") return json(res, 200, { ok: true, winner: cur.winner || null, paid: cur.paid || 0 });
    const bets = await jget("kr:bets") || [];
    if (bets.length === 0) {
      cur.st = "done";
      cur.winner = null;
      cur.paid = 0;
      await jset("kr:event", cur);
      return json(res, 200, { ok: true, winner: null, paid: 0 });
    }
    const map = {};
    for (const x of bets) {
      if (!map[x.uid]) map[x.uid] = { uid: x.uid, nick: x.nick, total: 0, first: x.t, demo: Boolean(x.demo) };
      map[x.uid].total += x.amount;
      if (x.t < map[x.uid].first) map[x.uid].first = x.t;
    }
    const board = Object.values(map).sort((a, b) => b.total - a.total || a.first - b.first);
    const win = board[0];
    const pot = bets.reduce((a, x) => a + x.amount, 0);
    if (cur.demo) {
      const d = await jget("db:" + cur.by);
      await jset("db:" + cur.by, { n: (d ? d.n : 1000) + pot });
    } else {
      const kt = await jget("kt:" + cur.by);
      const tok = kt && kt.t ? (open(kt.t) || {}).tok : null;
      if (!tok) {
        cur.st = "pending";
        await jset("kr:event", cur);
        return json(res, 200, { ok: false, pending: true, error: "Банк не выплачен: токен инициатора истёк. Инициатору нужно снова войти через Margy ID, потом повтори выплату." });
      }
      const r = await margy("/api/oauth/coins/grant", tok, { method: "POST", body: { amount: pot, note: "Margy Rush Krunk: банк ивента" } });
      if (!r.ok) {
        cur.st = "pending";
        await jset("kr:event", cur);
        return json(res, 200, { ok: false, pending: true, error: "Выплата банка не прошла. Попробуй ещё раз позже." });
      }
    }
    cur.st = "done";
    cur.winner = { nick: win.nick, total: win.total, demo: win.demo };
    cur.paid = pot;
    await jset("kr:event", cur);
    return json(res, 200, { ok: true, winner: cur.winner, paid: pot });
  } finally {
    await unlock("kr");
  }
}

export default async function handler(req, res) {
  const u = new URL(req.url, "http://local");
  let p = String(u.searchParams.get("route") || "").replace(/^\/+/, "").replace(/\/+$/, "");
  if (!p) p = u.pathname.replace(/^\/api/, "").replace(/^\/+/, "").replace(/\/+$/, "");
  try {
    if (p === "me") return await hme(req, res);
    if (p === "auth/login") return await hlogin(req, res);
    if (p === "auth/callback") return await hcall(req, res);
    if (p === "coins/balance") return await hbal(req, res);
    if (p === "coins/spend") return await hspend(req, res);
    if (p === "coins/grant") return await hgrant(req, res);
    if (p === "app/budget") return await hbudget(req, res);
    if (p === "games/slots") return await hslots(req, res);
    if (p === "games/mines/start") return await hmstart(req, res);
    if (p === "games/mines/click") return await hmclick(req, res);
    if (p === "games/crash") return await hcrash(req, res);
    if (p === "krunk/event") return await hkevent(req, res);
    if (p === "krunk/bet") return await hkbet(req, res);
    if (p === "krunk/finish") return await hkfinish(req, res);
    return json(res, 404, { ok: false, error: "Нет такого адреса" });
  } catch {
    return json(res, 503, { ok: false, error: "Хранилище недоступно. Попробуй позже." });
  }
}
