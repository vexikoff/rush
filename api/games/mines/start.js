import { cfg, json, body, sess, jget, jset, lock, unlock, hash, rnd, reserve, limits, betok, seedok, getbal, setbal, cd } from "../../me.js";

export default async function handler(req, res) {
  try {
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
  } catch {
    return json(res, 503, { ok: false, error: "Хранилище недоступно. Попробуй позже." });
  }
}
