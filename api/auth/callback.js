import { cfg, query, cookies, unsign, seal, setcookie, delcook, jget, jset, setbal } from "../me.js";

function go(res, url) {
  res.statusCode = 302;
  res.setHeader("Location", url);
  res.setHeader("Cache-Control", "no-store");
  res.end();
}

export default async function handler(req, res) {
  try {
    const q = query(req);
    if (q.get("error")) return go(res, "/?err=denied");
    let code = q.get("code") || "";
    const mauth = q.get("mauth") || "";
    if (!code && mauth && mauth !== "1" && mauth !== "true") code = mauth;
    const state = q.get("state") || "";
    const oc = cookies(req).ostate;
    const os = oc ? unsign(oc) : null;
    delcook(res, "ostate", req.headers.host);
    if (!code) return go(res, "/?err=code");
    if (!os || !os.s || os.s !== state || Date.now() - os.t > 600000) return go(res, "/?err=state");
    const app = os.a === "krunk" ? "krunk" : "main";
    const id = app === "krunk" ? cfg.kid : cfg.mid;
    const secret = app === "krunk" ? cfg.ksec : cfg.sec;
    if (!secret || !cfg.ss) return go(res, "/?err=env");
    const tr = await fetch(cfg.host + "/api/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, client_id: id, client_secret: secret }),
      signal: AbortSignal.timeout(9000)
    });
    const td = await tr.json().catch(() => null);
    if (!tr.ok || !td) return go(res, "/?err=token");
    const tok = td.access_token || td.token || (td.data && (td.data.access_token || td.data.token)) || "";
    if (!tok) return go(res, "/?err=token");
    const ur = await fetch(cfg.host + "/api/oauth/userinfo", {
      headers: { Authorization: "Bearer " + tok },
      signal: AbortSignal.timeout(9000)
    });
    const ud = await ur.json().catch(() => null);
    if (!ur.ok || !ud) return go(res, "/?err=profile");
    const u = ud.user && typeof ud.user === "object" ? ud.user : ud;
    const uid = u.id ?? u.sub ?? u.uid ?? ud.id;
    if (uid == null) return go(res, "/?err=profile");
    const nick = String(u.nickname ?? u.username ?? u.name ?? u.login ?? "Игрок").slice(0, 40);
    const life = Math.min(Number(td.expires_in) > 0 ? Number(td.expires_in) * 1000 : 7 * 86400000, 7 * 86400000);
    const payload = { uid: String(uid), nick, tok, demo: false, exp: Date.now() + life };
    if (app === "krunk") {
      setcookie(res, "krsess", seal(payload), life / 86400000, req.headers.host);
      return go(res, "/krunk");
    }
    setcookie(res, "sess", seal(payload), life / 86400000, req.headers.host);
    if (await jget("b:" + payload.uid) == null) await setbal(payload.uid, 0);
    const ev = await jget("kr:event");
    if (ev && (ev.st === "open" || ev.st === "pending")) {
      const bets = await jget("kr:bets") || [];
      if (bets.some(x => x.uid === payload.uid && !x.demo)) {
        const ttl = Math.max(3600, Math.ceil((ev.ends - Date.now()) / 1000) + 86400);
        await jset("kt:" + payload.uid, { t: seal({ tok }) }, ttl);
      }
    }
    return go(res, "/");
  } catch {
    return go(res, "/?err=server");
  }
}
