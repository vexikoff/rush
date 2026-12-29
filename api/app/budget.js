import { json, sess, reserve, limits, jack } from "../me.js";

export default async function handler(req, res) {
  try {
    const s = sess(req);
    const rv = await reserve(s && !s.demo ? s.tok : null);
    const lim = limits(rv.v);
    return json(res, 200, { ok: true, reserve: rv.v, est: rv.est, jackpot: jack(rv.v), ...lim });
  } catch {
    return json(res, 503, { ok: false, error: "Хранилище недоступно. Попробуй позже." });
  }
}
