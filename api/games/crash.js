import { cfg, json, body, sess, jget, jset, kv, lock, unlock, hash, uni, rnd, reserve, limits, betok, seedok, getbal, setbal, cd } from "../me.js";

function point(u, v) {
  if (u < 0.25) return Math.round((0.4 + 0.59 * v) * 100) / 100;
  if (u < 0.61) return 1;
  if (u < 0.97) return Math.round((1.01 + 0.59 * v) * 100) / 100;
  if (u < 0.99) return Math.round((1.61 + 0.79 * v) * 100) / 100;
  return Math.round((2.41 + 1.19 * v) * 100) / 100;
}

function curmult(r) {
  return Math.min(cfg.cap, 1 + cfg.rate * (Date.now() - r.t0) / 1000);
}

function doneview(r, bal) {
  return { ok: true, over: true, ...r.res, commit: r.commit, bal };
}

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") return json(res, 405, { ok: false, error: "Только POST" });
    const s = sess(req);
    if (!s) return json(res, 401, { ok: false, error: "Сначала войди" });
    const b = await body(req);
    if (b.action === "commit") {
      const live = await jget("live:crash:" + s.uid);
      if (live) {
        const lr = await jget("r:crash:" + live.r);
        if (lr && lr.st === "live") {
          if (curmult(lr) >= lr.crash) {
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
      if (r.st === "won" || r.st === "lost" || r.st === "refund") return json(res, 200, doneview(r, await getbal(s.uid)));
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
        const crash = point(u, v);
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
      if (r.st === "won" || r.st === "lost" || r.st === "refund") return json(res, 200, doneview(r, await getbal(s.uid)));
      if (r.st !== "live") return json(res, 400, { ok: false, error: "Раунд ещё не начат" });
      if (!await lock(s.uid)) return json(res, 429, { ok: false, error: "Подожди, прошлая операция ещё идёт" });
      try {
        const cur = await jget("r:crash:" + round);
        if (cur.st !== "live") return json(res, 200, doneview(cur, await getbal(s.uid)));
        const m = Math.floor(curmult(cur) * 100) / 100;
        const cb = await getbal(s.uid);
        if (m >= cur.crash) {
          cur.st = "lost";
          cur.res = { win: 0, mult: cur.crash, crash: cur.crash, seed: cur.seed, client: cur.client, won: false };
          await jset("r:crash:" + round, cur, 600);
          await kv("DEL", "live:crash:" + s.uid);
          return json(res, 200, doneview(cur, cb));
        }
        const win = Math.floor(cur.bet * m);
        cur.st = "won";
        cur.res = { win, mult: m, crash: cur.crash, seed: cur.seed, client: cur.client, won: true };
        await setbal(s.uid, cb + win);
        await jset("r:crash:" + round, cur, 600);
        await kv("DEL", "live:crash:" + s.uid);
        return json(res, 200, doneview(cur, cb + win));
      } finally {
        await unlock(s.uid);
      }
    }
    if (b.action === "status") {
      if (r.st === "won" || r.st === "lost" || r.st === "refund") return json(res, 200, doneview(r, await getbal(s.uid)));
      if (r.st !== "live") return json(res, 200, { ok: true, over: false, st: "new", bal: await getbal(s.uid) });
      const m = curmult(r);
      if (m >= r.crash) {
        if (!await lock(s.uid)) return json(res, 429, { ok: false, error: "Подожди" });
        try {
          const cur = await jget("r:crash:" + round);
          if (cur.st !== "live") return json(res, 200, doneview(cur, await getbal(s.uid)));
          cur.st = "lost";
          cur.res = { win: 0, mult: cur.crash, crash: cur.crash, seed: cur.seed, client: cur.client, won: false };
          await jset("r:crash:" + round, cur, 600);
          await kv("DEL", "live:crash:" + s.uid);
          return json(res, 200, doneview(cur, await getbal(s.uid)));
        } finally {
          await unlock(s.uid);
        }
      }
      return json(res, 200, { ok: true, over: false, mult: Math.floor(m * 100) / 100, t0: r.t0, rate: cfg.rate, cap: cfg.cap, commit: r.commit, client: r.client, bet: r.bet, bal: await getbal(s.uid) });
    }
    return json(res, 400, { ok: false, error: "Неизвестное действие" });
  } catch {
    return json(res, 503, { ok: false, error: "Хранилище недоступно. Попробуй позже." });
  }
}
