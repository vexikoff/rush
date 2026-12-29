import { cfg, json, body, sess, getbal, setbal, jget, jset, lock, unlock, idem, margy, picknum } from "../me.js";

export default async function handler(req, res) {
  try {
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
  } catch {
    return json(res, 503, { ok: false, error: "Хранилище недоступно. Попробуй позже." });
  }
}
