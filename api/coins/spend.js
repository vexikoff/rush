import { cfg, json, body, sess, getbal, setbal, jget, jset, lock, unlock, idem, margy, picknum } from "../me.js";

export default async function handler(req, res) {
  try {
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
  } catch {
    return json(res, 503, { ok: false, error: "Хранилище недоступно. Попробуй позже." });
  }
}
