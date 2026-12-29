import { cfg, json, body, sess, jget, jset, lock, unlock, idem, cd, seal, margy, isadmin } from "../me.js";

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") return json(res, 405, { ok: false, error: "Только POST" });
    const s = sess(req);
    if (!s) return json(res, 401, { ok: false, error: "Сначала войди через Margy ID" });
    const b = await body(req);
    const amount = Number(b.amount);
    if (!Number.isInteger(amount) || amount < cfg.krmin) return json(res, 400, { ok: false, error: "Минимальная ставка: " + cfg.krmin });
    const ev = await jget("kr:event");
    if (!ev || ev.st !== "open") return json(res, 400, { ok: false, error: "Ивент не идёт" });
    if (Date.now() >= ev.ends) return json(res, 400, { ok: false, error: "Приём ставок закрыт" });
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
          const ttl = Math.ceil((ev.ends - Date.now()) / 1000) + 86400;
          await jset("kt:" + s.uid, { t: seal({ tok: s.tok }) }, ttl);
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
  } catch {
    return json(res, 503, { ok: false, error: "Хранилище недоступно. Попробуй позже." });
  }
}
