import { cfg, json, body, sess, jget, jset, kv, lock, unlock, hash, getbal, setbal, cd } from "../../me.js";

function liveview(r, bal) {
  return { ok: true, over: false, st: r.st, step: r.step, mult: r.mult, mines: r.mines.length, revealed: r.revealed, bet: r.bet, commit: r.commit, client: r.client, bal };
}

function doneview(r, bal) {
  return { ok: true, over: true, won: r.st === "won", ...r.res, commit: r.commit, step: r.step, mines: r.mines.length, revealed: r.revealed, bal };
}

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") return json(res, 405, { ok: false, error: "Только POST" });
    const s = sess(req);
    if (!s) return json(res, 401, { ok: false, error: "Сначала войди" });
    const b = await body(req);
    const round = String(b.round || "");
    if (!/^[0-9a-f]{24}$/.test(round)) return json(res, 400, { ok: false, error: "Нет раунда" });
    const r = await jget("r:mines:" + round);
    if (!r) return json(res, 400, { ok: false, error: "Раунд не найден или истёк" });
    if (r.uid !== s.uid) return json(res, 403, { ok: false, error: "Это не твой раунд" });
    const bal = await getbal(s.uid);
    if (b.action === "state") {
      if (r.st === "won" || r.st === "bust") return json(res, 200, doneview(r, bal));
      if (r.st === "live") return json(res, 200, liveview(r, bal));
      return json(res, 200, { ok: true, over: false, st: "new", bal });
    }
    if (b.action === "cash") {
      if (r.st === "won" || r.st === "bust") return json(res, 200, doneview(r, bal));
      if (r.st !== "live") return json(res, 400, { ok: false, error: "Раунд ещё не начат" });
      if (!await lock(s.uid)) return json(res, 429, { ok: false, error: "Подожди, прошлая операция ещё идёт" });
      try {
        const cur = await jget("r:mines:" + round);
        if (cur.st === "won" || cur.st === "bust") return json(res, 200, doneview(cur, await getbal(s.uid)));
        const cb = await getbal(s.uid);
        const win = cur.step === 0 ? cur.bet : Math.floor(cur.bet * cur.mult);
        const mult = cur.step === 0 ? 1 : cur.mult;
        await setbal(s.uid, cb + win);
        cur.st = "won";
        cur.res = { win, mult, layout: cur.mines, clicks: cur.clicks, seed: cur.seed, client: cur.client };
        await jset("r:mines:" + round, cur, 1800);
        await kv("DEL", "live:mines:" + s.uid);
        return json(res, 200, doneview(cur, cb + win));
      } finally {
        await unlock(s.uid);
      }
    }
    if (b.action === "click") {
      if (r.st === "won" || r.st === "bust") return json(res, 200, doneview(r, bal));
      if (r.st !== "live") return json(res, 400, { ok: false, error: "Раунд ещё не начат" });
      const cell = Number(b.cell);
      if (!Number.isInteger(cell) || cell < 0 || cell > 15) return json(res, 400, { ok: false, error: "Клетка от 0 до 15" });
      if (r.revealed.includes(cell)) return json(res, 200, liveview(r, bal));
      if (!await cd(s.uid, "mclick", 120)) return json(res, 429, { ok: false, error: "Слишком быстро" });
      if (!await lock(s.uid)) return json(res, 429, { ok: false, error: "Подожди, прошлая операция ещё идёт" });
      try {
        const cur = await jget("r:mines:" + round);
        if (cur.st !== "live") return json(res, 200, doneview(cur, await getbal(s.uid)));
        if (cur.revealed.includes(cell)) return json(res, 200, liveview(cur, await getbal(s.uid)));
        if (cur.mines.includes(cell)) {
          cur.st = "bust";
          cur.res = { win: 0, mult: 0, layout: cur.mines, clicks: cur.clicks, seed: cur.seed, client: cur.client };
          await jset("r:mines:" + round, cur, 1800);
          await kv("DEL", "live:mines:" + s.uid);
          return json(res, 200, { ok: true, safe: false, ...doneview(cur, await getbal(s.uid)) });
        }
        cur.revealed.push(cell);
        cur.clicks.push(cell);
        cur.step += 1;
        cur.mult = Math.round(cur.mult * cfg.steps[cur.step - 1] * 10000) / 10000;
        if (cur.step < 6) {
          const cands = [];
          for (let i = 0; i < 16; i++) {
            if (!cur.revealed.includes(i) && !cur.mines.includes(i)) cands.push(i);
          }
          cands.sort((a, b2) => {
            const ha = hash(cur.seed + ":" + cur.client + ":a:" + cur.step + ":" + a);
            const hb = hash(cur.seed + ":" + cur.client + ":a:" + cur.step + ":" + b2);
            return ha < hb ? -1 : ha > hb ? 1 : 0;
          });
          cur.mines.push(cands[0]);
        }
        if (cur.step === 6) {
          const cb = await getbal(s.uid);
          const win = Math.floor(cur.bet * cur.mult);
          await setbal(s.uid, cb + win);
          cur.st = "won";
          cur.res = { win, mult: cur.mult, layout: cur.mines, clicks: cur.clicks, seed: cur.seed, client: cur.client };
          await jset("r:mines:" + round, cur, 1800);
          await kv("DEL", "live:mines:" + s.uid);
          return json(res, 200, { ok: true, safe: true, ...doneview(cur, cb + win) });
        }
        await jset("r:mines:" + round, cur, 1800);
        return json(res, 200, { ok: true, safe: true, ...liveview(cur, await getbal(s.uid)) });
      } finally {
        await unlock(s.uid);
      }
    }
    return json(res, 400, { ok: false, error: "Неизвестное действие" });
  } catch {
    return json(res, 503, { ok: false, error: "Хранилище недоступно. Попробуй позже." });
  }
}
