import { json, body, sess, jget, jset, kv, lock, unlock, hash, uni, rnd, reserve, limits, betok, seedok, getbal, setbal, cd } from "../me.js";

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

export default async function handler(req, res) {
  try {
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
  } catch {
    return json(res, 503, { ok: false, error: "Хранилище недоступно. Попробуй позже." });
  }
}
