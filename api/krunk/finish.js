import { json, sess, jget, jset, lock, unlock, open, margy, isadmin } from "../me.js";

export default async function handler(req, res) {
  try {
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
      const pot = bets.filter(x => Boolean(x.demo) === win.demo).reduce((a, x) => a + x.amount, 0);
      if (win.demo) {
        const d = await jget("db:" + win.uid);
        await jset("db:" + win.uid, { n: (d ? d.n : 1000) + pot });
      } else {
        const kt = await jget("kt:" + win.uid);
        const tok = kt && kt.t ? (open(kt.t) || {}).tok : null;
        if (!tok) {
          cur.st = "pending";
          await jset("kr:event", cur);
          return json(res, 200, { ok: false, pending: true, error: "Токен победителя истёк. Победителю нужно снова войти через Margy ID, потом повтори выплату." });
        }
        const r = await margy("/api/oauth/coins/grant", tok, { method: "POST", body: { amount: pot, note: "Margy Rush Krunk: победа" } });
        if (!r.ok) {
          cur.st = "pending";
          await jset("kr:event", cur);
          return json(res, 200, { ok: false, pending: true, error: "Выплата не прошла. Попробуй ещё раз позже." });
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
  } catch {
    return json(res, 503, { ok: false, error: "Хранилище недоступно. Попробуй позже." });
  }
}
