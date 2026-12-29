import { json, sess, getbal, jget, margy, picknum } from "../me.js";

export default async function handler(req, res) {
  try {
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
  } catch {
    return json(res, 503, { ok: false, error: "Хранилище недоступно. Попробуй позже." });
  }
}
