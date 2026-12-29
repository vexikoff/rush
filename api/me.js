import { createHash as chash, createHmac as chmac, randomBytes as rbytes, createCipheriv as aciph, createDecipheriv as adciph, timingSafeEqual as teq } from "node:crypto";

const env = process.env;

export const cfg = {
  mid: env.MARGY_CLIENT_ID || "app_621872617b237b33",
  kid: env.KRUNK_CLIENT_ID || "app_cf346d133c4d208f",
  sec: env.MARGY_CLIENT_SECRET || "",
  ksec: env.KRUNK_CLIENT_SECRET || "",
  ss: env.SESSION_SECRET || "",
  kvurl: env.KV_REST_API_URL || "",
  kvtok: env.KV_REST_API_TOKEN || "",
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

export const demo = !cfg.kvurl || !cfg.kvtok;
export const oauth = Boolean(cfg.sec && cfg.ss);
export const kroauth = Boolean(cfg.ksec && cfg.ss);

export function json(res, code, obj) {
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(obj));
}

export function query(req) {
  return new URL(req.url, "http://local").searchParams;
}

export async function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); } catch { return {}; }
}

export function cookies(req) {
  const h = req.headers.cookie || "";
  const out = {};
  for (const part of h.split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function setcookie(res, name, val, days, host) {
  const secure = !host || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const c = name + "=" + encodeURIComponent(val) + "; Path=/; HttpOnly;" + (secure ? " Secure;" : "") + " SameSite=Lax; Max-Age=" + Math.floor(days * 86400);
  const prev = res.getHeader("Set-Cookie");
  res.setHeader("Set-Cookie", prev ? [].concat(prev, c) : c);
}

export function delcook(res, name, host) {
  const secure = !host || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const c = name + "=; Path=/; HttpOnly;" + (secure ? " Secure;" : "") + " SameSite=Lax; Max-Age=0";
  const prev = res.getHeader("Set-Cookie");
  res.setHeader("Set-Cookie", prev ? [].concat(prev, c) : c);
}

function key() {
  return chash("sha256").update(cfg.ss || "margyrushdemokey").digest();
}

export function seal(obj) {
  const iv = rbytes(12);
  const c = aciph("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64url");
}

export function open(s) {
  try {
    const b = Buffer.from(s, "base64url");
    const d = adciph("aes-256-gcm", key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    const pt = Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
    return JSON.parse(pt);
  } catch { return null; }
}

export function sign(obj) {
  const p = Buffer.from(JSON.stringify(obj)).toString("base64url");
  const s = chmac("sha256", cfg.ss || "margyrushdemokey").update(p).digest("base64url");
  return p + "." + s;
}

export function unsign(s) {
  try {
    const [p, sig] = s.split(".");
    const exp = chmac("sha256", cfg.ss || "margyrushdemokey").update(p).digest("base64url");
    const a = Buffer.from(sig || "");
    const b = Buffer.from(exp);
    if (a.length !== b.length || !teq(a, b)) return null;
    return JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
  } catch { return null; }
}

export function sess(req) {
  const c = cookies(req).sess;
  if (!c) return null;
  const s = open(c);
  if (!s || !s.uid) return null;
  if (s.exp && s.exp < Date.now()) return null;
  return s;
}

export function krsess(req) {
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

export async function kv(...cmd) {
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

export async function jget(k) {
  const v = await kv("GET", k);
  if (v == null) return null;
  try { return JSON.parse(v); } catch { return null; }
}

export async function jset(k, obj, ttl) {
  if (ttl) return kv("SET", k, JSON.stringify(obj), "EX", String(ttl));
  return kv("SET", k, JSON.stringify(obj));
}

export async function lock(uid) {
  for (let i = 0; i < 6; i++) {
    const ok = await kv("SET", "lock:" + uid, "1", "NX", "EX", "6");
    if (ok === "OK") return true;
    await new Promise(r => setTimeout(r, 120));
  }
  return false;
}

export async function unlock(uid) {
  await kv("DEL", "lock:" + uid);
}

export function hash(s) {
  return chash("sha256").update(s).digest("hex");
}

export function uni(s) {
  return Number(BigInt("0x" + hash(s).slice(0, 16))) / 18446744073709551616;
}

export function rnd(n) {
  return rbytes(n).toString("hex");
}

export async function margy(path, tok, opts = {}) {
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

export function picknum(data, keys) {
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

export async function getbal(uid) {
  const v = await jget("b:" + uid);
  return v && typeof v.n === "number" ? v.n : 0;
}

export async function setbal(uid, n) {
  await jset("b:" + uid, { n });
}

export async function reserve(tok) {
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

export function limits(resv) {
  const max = Math.max(cfg.minbet, Math.min(cfg.maxbet, Math.floor(resv * 0.1), Math.floor(resv / 3.6)));
  return { minbet: cfg.minbet, maxbet: max, mincash: cfg.mincash };
}

export function jack(resv) {
  const on = resv >= 5000;
  const pool = on ? Math.floor(Math.min(resv * 0.15, resv - 3000)) : 0;
  return { on, pool };
}

export async function cd(uid, tag, ms) {
  const k = "cd:" + uid + ":" + tag;
  const last = await kv("GET", k);
  const now = Date.now();
  if (last && now - Number(last) < ms) return false;
  await kv("SET", k, String(now), "EX", "60");
  return true;
}

export async function idem(uid, k, fn) {
  if (!k) return await fn();
  const key = "idem:" + uid + ":" + k;
  const old = await jget(key);
  if (old) return old;
  const out = await fn();
  if (out && out.ok !== false) await jset(key, out, 86400);
  return out;
}

export function isadmin(uid) {
  return cfg.admins.includes(uid) || Boolean(env.KRUNK_INITIATOR_ID && uid === env.KRUNK_INITIATOR_ID);
}

export function betok(bet, lim) {
  return Number.isInteger(bet) && bet >= lim.minbet && bet <= lim.maxbet;
}

export function seedok(c) {
  return typeof c === "string" && /^[0-9a-f]{8,64}$/.test(c);
}

export default async function handler(req, res) {
  try {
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
  } catch {
    return json(res, 503, { ok: false, error: "Хранилище недоступно. Попробуй позже." });
  }
}
