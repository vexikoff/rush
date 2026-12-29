import { cfg, json, body, sess, krsess, jget, jset, rnd, isadmin, margy } from "../me.js";

function totals(bets) {
  const map = {};
  for (const b of bets) {
    if (!map[b.uid]) map[b.uid] = { nick: b.nick, total: 0, first: b.t, demo: Boolean(b.demo) };
    map[b.uid].total += b.amount;
    if (b.t < map[b.uid].first) map[b.uid].first = b.t;
  }
  return Object.values(map).sort((a, b) => b.total - a.total || a.first - b.first);
}

export default async function handler(req, res) {
  try {
    const s = sess(req);
    const kr = krsess(req);
    if (req.method === "POST") {
      const b = await body(req);
      if (b.action === "mark") {
        if (!kr) return json(res, 401, { ok: false, error: "Нужен вход через Krunk-приложение" });
        const r = await margy("/api/oauth/profile", kr.tok, { method: "POST", body: { status: "Участвую в Margy Rush" }, nosec: true });
        if (!r.ok) return json(res, 502, { ok: false, error: "Margy ID не принял запись профиля" });
        return json(res, 200, { ok: true });
      }
      if (!s || !isadmin(s.uid)) return json(res, 403, { ok: false, error: "Только инициатор или админ" });
      const ev = await jget("kr:event");
      if (b.action === "photo") {
        if (!ev) return json(res, 400, { ok: false, error: "Сначала создай ивент" });
        const photo = String(b.photo || "").trim();
        if (photo && !/^https?:\/\/\S{1,500}$/.test(photo)) return json(res, 400, { ok: false, error: "Фото: нужна ссылка http(s)" });
        ev.photo = photo || null;
        await jset("kr:event", ev);
        return json(res, 200, { ok: true, event: ev });
      }
      if (b.action === "save") {
        const bets = await jget("kr:bets") || [];
        if (ev && ev.st !== "done" && bets.length > 0) return json(res, 400, { ok: false, error: "Сначала заверши текущий ивент" });
        const title = String(b.title || "").trim().slice(0, 80);
        const prize = String(b.prize || "").trim().slice(0, 200);
        const desc = String(b.desc || "").trim().slice(0, 400);
        const ends = Number(b.ends);
        const photo = String(b.photo || "").trim();
        if (!title || !prize) return json(res, 400, { ok: false, error: "Нужны название и подарок" });
        if (!Number.isInteger(ends) || ends < Date.now() + 60000 || ends > Date.now() + 30 * 86400000) return json(res, 400, { ok: false, error: "Дедлайн: от минуты до 30 дней вперёд" });
        if (photo && !/^https?:\/\/\S{1,500}$/.test(photo)) return json(res, 400, { ok: false, error: "Фото: нужна ссылка http(s)" });
        if (ev) await jset("kr:prev", { event: ev, bets });
        const next = { id: rnd(6), title, prize, desc, photo: photo || null, ends, st: "open", by: s.uid, t: Date.now() };
        await jset("kr:event", next);
        await jset("kr:bets", []);
        return json(res, 200, { ok: true, event: next });
      }
      return json(res, 400, { ok: false, error: "Неизвестное действие" });
    }
    const ev = await jget("kr:event");
    const bets = await jget("kr:bets") || [];
    const board = totals(bets);
    const pot = bets.filter(b => !b.demo).reduce((a, b) => a + b.amount, 0);
    const potdemo = bets.filter(b => b.demo).reduce((a, b) => a + b.amount, 0);
    const my = s ? (bets.filter(b => b.uid === s.uid).reduce((a, b) => a + b.amount, 0)) : 0;
    return json(res, 200, {
      ok: true,
      event: ev,
      board,
      pot,
      potdemo,
      leader: board[0] || null,
      my,
      admin: s ? isadmin(s.uid) : false,
      krunk: Boolean(kr),
      now: Date.now(),
      krmin: cfg.krmin,
      krcap: cfg.krcap
    });
  } catch {
    return json(res, 503, { ok: false, error: "Хранилище недоступно. Попробуй позже." });
  }
}
