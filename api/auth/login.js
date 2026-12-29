import { cfg, json, query, rnd, sign, setcookie } from "../me.js";

export default async function handler(req, res) {
  const q = query(req);
  const app = q.get("app") === "krunk" ? "krunk" : "main";
  if (!cfg.ss) return json(res, 500, { ok: false, error: "Нет SESSION_SECRET в окружении Vercel" });
  if (app === "main" && !cfg.sec) return json(res, 500, { ok: false, error: "Нет MARGY_CLIENT_SECRET в окружении Vercel" });
  if (app === "krunk" && !cfg.ksec) return json(res, 500, { ok: false, error: "Нет KRUNK_CLIENT_SECRET в окружении Vercel" });
  const state = rnd(16);
  setcookie(res, "ostate", sign({ s: state, a: app, t: Date.now() }), 600 / 86400, req.headers.host);
  const id = app === "krunk" ? cfg.kid : cfg.mid;
  const redir = app === "krunk" ? cfg.dom + "/krunk" : cfg.dom + "/?mauth=";
  const scope = app === "krunk" ? "profile profile:write" : "profile rewards methods coins:read coins:grant coins:spend";
  const url = cfg.host + "/?oauth=1&client_id=" + encodeURIComponent(id) + "&redirect_uri=" + encodeURIComponent(redir) + "&scope=" + encodeURIComponent(scope) + "&state=" + state;
  res.statusCode = 302;
  res.setHeader("Location", url);
  res.setHeader("Cache-Control", "no-store");
  res.end();
}
