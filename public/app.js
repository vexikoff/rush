const st = {
  me: null,
  tab: "slots",
  kpage: location.pathname === "/krunk" || location.pathname === "/krunk/",
  sround: null, scommit: null, sclient: null, sbet: 10, sopen: false, slast: null,
  mround: null, mcommit: null, mclient: null, mbet: 10, mlive: false, mrev: [], mstep: 0, mmult: 1, mmines: 4, mlast: null,
  cround: null, ccommit: null, cclient: null, cbet: 10, clive: false, ct0: 0, coff: 0, crate: 0.12, ccap: 3.6, craf: 0, cpoll: 0, clast: null,
  kev: null,
  kkey: null
};

const icons = {
  grid: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',
  bomb: '<svg viewBox="0 0 24 24"><path d="M12 2l2 5 5-2-2 5 5 2-5 2 2 5-5-2-2 5-2-5-5 2 2-5-5-2 5-2-2-5 5 2z"/></svg>',
  chart: '<svg viewBox="0 0 24 24"><path d="M3 17l5-6 4 3 6-9"/><path d="M3 21h18"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="7" cy="18" r="2"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8-6.1-3.5-6.1 3.5 1.4-6.8L2.2 9.1l6.9-.8z"/></svg>',
  circ: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>',
  drop: '<svg viewBox="0 0 24 24"><path d="M12 3c4 5 7 8 7 12a7 7 0 01-14 0c0-4 3-7 7-12z"/></svg>',
  gift: '<svg viewBox="0 0 24 24"><path d="M20 12v9H4v-9"/><path d="M2 7h20v5H2z"/><path d="M12 22V7"/><path d="M12 7c-2 0-4-1-4-3 0-1 1-2 2-2 2 0 2 3 2 5z"/><path d="M12 7c2 0 4-1 4-3 0-1-1-2-2-2-2 0-2 3-2 5z"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/></svg>'
};

const texts = {
  "0": "Margy не хочет",
  "0.5": "Ну хоть что-то",
  "0.7": "Почти как зарплата",
  "1": "Возврат. Спасибо, что не ушли",
  "1.2": "Ты в плюсе, но не радуйся",
  "1.5": "Margy удивлён",
  "2": "ЖИРНЫЙ СРУШ",
  "2.5": "Ты выиграл. Мы в шоке"
};

const phrases = [
  "Загружаем медленно, как обещали",
  "Работаем отвратительно",
  "Секунду, читаем ваши чаты",
  "Теряем ваших друзей",
  "Margy Rush готов. Вы — нет"
];

const mnames = ["burst", "cookie9", "pent", "pill", "sunny", "cookie4", "oval"];
let msets = null;
let mraf = 0;
let midx = 0;
let mphase = 0;
let mprev = 0;
let mang = 0;

const SVG = "http://www.w3.org/2000/svg";
const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;

class Sp {
  constructor(v, k, c) { this.v = this.t = v; this.vel = 0; this.k = k; this.c = c; }
  u(dt) { this.vel += ((this.t - this.v) * this.k - this.vel * this.c) * dt; this.v += this.vel * dt; }
  done() { return Math.abs(this.t - this.v) < 0.0001 && Math.abs(this.vel) < 0.001; }
  snap() { this.v = this.t; this.vel = 0; }
}

const SFEQ = {
  cc: (x) => Math.sqrt(1 - Math.pow(1 - x, 2)),
  cs: (x) => Math.pow(1 - Math.pow(1 - x, 4), 1 / 4),
  cv: (x) => 1 - Math.sqrt(1 - Math.pow(x, 2)),
  lp: (x) => {
    const a = Math.pow(1 - Math.pow(1 - Math.min(x * 2, 1), 4), 1 / 4);
    const b = 1 - Math.sqrt(1 - Math.pow(1 - x, 2)) + 0.1;
    const s = 6 * Math.pow(x, 5) - 15 * Math.pow(x, 4) + 10 * Math.pow(x, 3);
    return a * (1 - s) + b * s;
  }
};

const running = new Set();
let beatlast = 0;
function beat(now) {
  const dt = Math.min(0.032, (now - beatlast) / 1000 || 0.016);
  beatlast = now;
  for (const one of Array.from(running)) {
    let busy = true;
    for (let i = 0; i < 4 && busy; i++) busy = one(dt / 4);
    if (!busy) running.delete(one);
  }
  if (running.size) requestAnimationFrame(beat);
}
function run(one) {
  if (!running.size) { beatlast = performance.now(); requestAnimationFrame(beat); }
  running.add(one);
}

function inknode(name, into, cls) {
  const made = document.createElementNS(SVG, name);
  if (cls) made.setAttribute("class", cls);
  into.appendChild(made);
  return made;
}

const ink = {
  on: false,
  art: null, roof: null, hang: null, seat: null,
  ready: false,
  W: 0, TOP: 0, ring: 20,
  pull: new Sp(0, 130, 11),
  fat: new Sp(0, 150, 9),
  left: new Sp(0, 210, 21),
  right: new Sp(0, 210, 21),
  drip: new Sp(1, 170, 9)
};

function neck(cx, top, base, waist, cy, rx, ry) {
  const s = cy - ry;
  return "M" + (cx - base) + "," + top + "C" + (cx - base * 0.42) + "," + top + " " + (cx - waist) + "," + mix(top, s, 0.28) + " " + (cx - waist) + "," + mix(top, s, 0.72) +
    "C" + (cx - waist) + "," + (s + ry * 0.12) + " " + (cx - rx) + "," + (cy - ry * 0.62) + " " + (cx - rx) + "," + cy + "A" + rx + "," + ry + " 0 0 0 " + (cx + rx) + "," + cy +
    "C" + (cx + rx) + "," + (cy - ry * 0.62) + " " + (cx + waist) + "," + (s + ry * 0.12) + " " + (cx + waist) + "," + mix(top, s, 0.72) +
    "C" + (cx + waist) + "," + mix(top, s, 0.28) + " " + (cx + base * 0.42) + "," + top + " " + (cx + base) + "," + top + "Z";
}

function inkdraw() {
  if (!ink.art) return;
  const W = ink.W;
  const at = (ink.left.x + ink.right.x) / 2;
  const deep = 54;
  const side = 34;
  const rest = W - at;
  const near = at < 260 ? deep : side;
  const cy = ink.TOP + 6 + ink.pull.x;
  const ring = ink.ring;
  ink.art.setAttribute("width", W);
  ink.art.setAttribute("height", Math.max(140, ink.TOP + 92));
  ink.roof.setAttribute("d", "M0,0H" + W + "V" + side + "C" + (W - rest * 0.37) + "," + side + " " + (W - rest * 0.5) + "," + deep + " " + at + "," + deep +
    "C" + at * 0.5 + "," + deep + " " + at * 0.37 + "," + near + " 0," + near + "Z");
  ink.hang.setAttribute("d", cy - ring > deep - 6 ? neck(at, deep - 5, 64, clamp(16 + ink.fat.x - Math.max(0, ink.pull.x) * 0.14, 6, 30), cy, ring, ring) :
    "M" + (at - ring) + "," + cy + "a" + ring + "," + ring + " 0 1 0 " + ring * 2 + ",0a" + ring + "," + ring + " 0 1 0 " + -ring * 2 + ",0Z");
  const w = ink.right.x - ink.left.x;
  const restw = Math.max(1, ink.right.to - ink.left.to);
  if (w < 8) { ink.seat.setAttribute("d", ""); return; }
  const h = 52 * clamp(1 - (w - restw) / restw * 0.22, 0.7, 1.06);
  const scy = ink.TOP + 26;
  const r = Math.min(h, w) / 2;
  const l = at - w / 2;
  const q = at + w / 2;
  const top = scy - h / 2;
  const low = scy + h / 2 + 6 + 3.5 * clamp(ink.drip.x, -0.6, 2.6);
  const reach = Math.max(w * 0.5 - r * 1.16, w * 0.16);
  const sidey = scy + (low - scy) * 0.64;
  const under = "C" + q + "," + sidey + " " + (at + reach) + "," + low + " " + at + "," + low + "C" + (at - reach) + "," + low + " " + l + "," + sidey + " " + l + "," + scy;
  ink.seat.setAttribute("d", "M" + l + "," + scy + "A" + r + "," + h / 2 + " 0 0 1 " + (l + r) + "," + top + "L" + (q - r) + "," + top + "A" + r + "," + h / 2 + " 0 0 1 " + q + "," + scy + under + "Z");
}

function inkstep(dt) {
  if (!ink.on) return false;
  ink.pull.u(dt);
  ink.fat.u(dt);
  ink.left.u(dt);
  ink.right.u(dt);
  ink.drip.u(dt);
  const busy = !ink.pull.done() || !ink.fat.done() || !ink.left.done() || !ink.right.done() || !ink.drip.done();
  if (!busy) { ink.pull.snap(); ink.fat.snap(); ink.left.snap(); ink.right.snap(); ink.drip.snap(); }
  inkdraw();
  return busy;
}

function inkmeasure() {
  ink.W = document.documentElement.clientWidth;
  const on = document.querySelector("#nav .tab.on");
  if (!on) return;
  const b = on.getBoundingClientRect();
  ink.TOP = b.top;
}

function inktabs(first) {
  if (!ink.on) return;
  const now = $("nav");
  const on = now ? now.querySelector(".tab.on") : null;
  if (!now || !on) return;
  const nb = now.getBoundingClientRect();
  const l = nb.left + on.offsetLeft;
  const r = l + on.offsetWidth;
  const forward = r > ink.right.to;
  ink.left.to = l;
  ink.right.to = r;
  const over = r - now.clientWidth + 16;
  const under = l - 16;
  if (now.scrollLeft < over) now.scrollLeft = over;
  if (now.scrollLeft > under) now.scrollLeft = under;
  inkmeasure();
  if (!ink.ready || first || calm) {
    ink.ready = true;
    ink.left.snap();
    ink.right.snap();
    ink.pull.snap();
    ink.fat.snap();
    ink.drip.snap();
    inkdraw();
    return;
  }
  ink.right.k = forward ? 340 : 150;
  ink.left.k = forward ? 150 : 340;
  ink.drip.v -= 7;
  ink.pull.v -= 40;
  ink.fat.v += 26;
  inkdraw();
  run(inkstep);
}

let inkscrollq = false;
function inkscroll() {
  if (inkscrollq) return;
  inkscrollq = true;
  requestAnimationFrame(() => {
    inkscrollq = false;
    if (!ink.on) return;
    inkmeasure();
    inkdraw();
  });
}

function inkresize() {
  inkmeasure();
  inktabs(true);
}

function inkstart() {
  if (ink.on) return;
  ink.on = true;
  const art = document.createElementNS(SVG, "svg");
  art.setAttribute("class", "oil");
  art.setAttribute("aria-hidden", "true");
  document.body.prepend(art);
  ink.art = art;
  ink.roof = inknode("path", art, "oil-roof");
  ink.hang = inknode("path", art, "oil-hang");
  ink.seat = inknode("path", art, "oil-seat");
  window.addEventListener("resize", inkresize);
  window.addEventListener("scroll", inkscroll, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(inkresize);
  inktabs(true);
}

function inkstop() {
  if (!ink.on) return;
  ink.on = false;
  window.removeEventListener("resize", inkresize);
  window.removeEventListener("scroll", inkscroll);
  if (ink.art) ink.art.remove();
  ink.art = ink.roof = ink.hang = ink.seat = null;
  ink.ready = false;
}

const GT = document.createElement("template");
GT.innerHTML = '<style>:host{display:inline-block;-webkit-tap-highlight-color:transparent;contain:layout style}.gb{position:relative;cursor:pointer;touch-action:none;user-select:none;transform-origin:50% 50%;border-radius:inherit;width:100%;height:100%;background:var(--glass-bg,rgba(36,46,36,.4));backdrop-filter:blur(var(--gblur,6px)) saturate(1.15);-webkit-backdrop-filter:blur(var(--gblur,6px)) saturate(1.15)}.gi{width:100%;height:100%;border-radius:inherit;overflow:hidden;position:absolute;top:0;left:0;z-index:3;pointer-events:none;display:flex;justify-content:center;align-items:center;background-color:var(--gtint,transparent)}.gs{color:var(--gc,#eef6ee);font-size:var(--gf,16px);font-weight:700;font-family:Commissioner,system-ui,sans-serif;text-shadow:0 1px 2px rgba(0,0,0,.35);letter-spacing:.01em;white-space:nowrap}.gv{position:absolute;width:0;height:0;overflow:hidden;pointer-events:none}.uc .gi{backdrop-filter:url(#lgf);-webkit-backdrop-filter:url(#lgf)}.fb .gi{background-color:var(--gfb,rgba(36,46,36,.55));box-shadow:inset 0 0 0 1px var(--gbd,rgba(255,255,255,.18))}</style><div class="gb" id="gb"><svg class="gv" id="gv"><defs><filter id="lgf" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur id="fb" in="SourceGraphic" stdDeviation="0.5" result="bl"/><feImage id="di" href="" x="0" y="0" width="200" height="80" result="dm" preserveAspectRatio="none"/><feDisplacementMap id="dp" in="bl" in2="dm" scale="50" xChannelSelector="R" yChannelSelector="G" result="dsp"/><feColorMatrix in="dsp" type="saturate" values="1.3" result="dsa"/><feImage id="si" href="" x="0" y="0" width="200" height="80" result="sp" preserveAspectRatio="none"/><feComponentTransfer in="sp" result="sf"><feFuncA id="sa" type="linear" slope="0.5"/></feComponentTransfer><feBlend in="sf" in2="dsa" mode="screen"/></filter></defs></svg><div class="gi" id="gi"><span class="gs"><slot>Button</slot></span></div></div>';

class LB extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this.shadowRoot.append(GT.content.cloneNode(true)); this.gb = this.shadowRoot.getElementById("gb"); this.gi = this.shadowRoot.getElementById("gi"); this.sv = this.shadowRoot.getElementById("gv"); this.cfg = {}; this.sp = {}; this.af = 0; this.lt = 0; }
  connectedCallback() { this.init(); }
  disconnectedCallback() { if (this.af) { cancelAnimationFrame(this.af); this.af = 0; } }
  static get observedAttributes() { return ["type", "w", "h", "r", "rp", "st", "bw", "bp", "gt", "rs", "so", "bl", "fb", "fs", "fp", "tt"]; }
  attributeChangedCallback(n, o, v) { if (o === v || !this.cfg.i) return; if (["type", "w", "h", "r", "rp"].includes(n)) { this.init(); return; } const k = n.replace(/-(\w)/g, (_, c) => c.toUpperCase()); this.cfg[k] = parseFloat(v) || v; if (!this.gb.classList.contains("fb")) this.uf(); }
  init() {
    const ty = this.getAttribute("type") || "pill";
    let w, h, r;
    if (ty === "circle") { w = h = parseFloat(this.getAttribute("w")) || parseFloat(this.getAttribute("h")) || 120; r = w / 2; }
    else if (ty === "pill") { w = parseFloat(this.getAttribute("w")) || 200; h = parseFloat(this.getAttribute("h")) || 80; r = h / 2; }
    else { w = parseFloat(this.getAttribute("w")) || 120; h = parseFloat(this.getAttribute("h")) || 120; r = Math.min(w, h) * 0.25; }
    const ar = parseFloat(this.getAttribute("r")); if (!isNaN(ar)) r = ar;
    this.gb.style.width = w + "px"; this.gb.style.height = h + "px"; this.gb.style.borderRadius = r + "px";
    this.sv.querySelectorAll("feImage").forEach(e => { e.setAttribute("width", String(w)); e.setAttribute("height", String(h)); });
    let bw = parseFloat(this.getAttribute("bw")); if (isNaN(bw)) bw = ty === "circle" ? Math.min(w, h) * 0.08 : Math.min(w, h) * 0.12;
    const bp = parseFloat(this.getAttribute("bp")); if (!isNaN(bp) && bp > 0) bw = Math.min(w, h) * (bp / 100);
    this.cfg = { su: this.getAttribute("st") || "cs", bw: bw, gt: parseFloat(this.getAttribute("gt")) || 80, ri: 1.5, rs: parseFloat(this.getAttribute("rs")) || 1.2, so: parseFloat(this.getAttribute("so")) || 0.6, bl: parseFloat(this.getAttribute("bl")) || 4, fbr: parseFloat(this.getAttribute("fb")) || 12, w: w, h: h, r: r, md: 0, i: true, hv: false, ps: false };
    this.gb.style.setProperty("--gblur", this.cfg.bl + "px");
    const fsa = parseFloat(this.getAttribute("fs")); const fsp = parseFloat(this.getAttribute("fp")); let fs = 0;
    if (!isNaN(fsp)) fs = Math.min(w, h) * (fsp / 100); else if (!isNaN(fsa)) fs = fsa;
    if (fs) this.gb.style.setProperty("--gf", fs + "px");
    this.sp = { sc: new Sp(1, 150, 6), sy: new Sp(3, 400, 32), sb: new Sp(10, 400, 32), sa: new Sp(.12, 400, 32), rb: new Sp(.7, 90, 4), an: new Sp(Math.PI / 3, 260, 26) };
    const tt = this.getAttribute("tt"); this.gb.style.setProperty("--gtint", tt || "transparent");
    this.det();
    if (!this.gb.classList.contains("fb")) this.uf(false);
    this.hov(); this.pr(); this.go();
  }
  det() {
    if (this.getAttribute("ff") === "true") { this.gb.classList.add("fb"); if (this.sv) this.sv.remove(); return; }
    const ch = !!window.chrome; const t = document.createElement("div"); t.style.backdropFilter = "url(#x)";
    if (ch && t.style.backdropFilter.includes("url")) this.gb.classList.add("uc");
    else { this.gb.classList.add("fb"); if (this.sv) this.sv.remove(); }
  }
  uf(us = true) {
    const sf = SFEQ[this.cfg.su] || SFEQ.cs;
    const p1 = this.d1(this.cfg.gt, this.cfg.bw, sf, this.cfg.ri);
    this.cfg.md = Math.max(...p1.map(Math.abs));
    const d2 = this.d2(this.cfg.w, this.cfg.h, this.cfg.r, this.cfg.bw, this.cfg.md || 1, p1);
    const sp = this.sh(this.cfg.w, this.cfg.h, this.cfg.r, this.cfg.bw);
    const du = this.idu(d2); const su = this.idu(sp);
    this.shadowRoot.getElementById("di").setAttribute("href", du);
    this.shadowRoot.getElementById("si").setAttribute("href", su);
    if (us) this.shadowRoot.getElementById("dp").setAttribute("scale", String(this.cfg.md * this.cfg.rs));
    this.shadowRoot.getElementById("sa").setAttribute("slope", String(this.cfg.so));
    this.shadowRoot.getElementById("fb").setAttribute("stdDeviation", String(this.cfg.bl * .1));
  }
  al(ts) {
    if (!this.lt) this.lt = ts;
    const dt = Math.min((ts - this.lt) / 1000, .05); this.lt = ts;
    if (this.cfg.ps) { this.sp.sc.t = .97; this.sp.sy.t = 6; this.sp.sb.t = 14; this.sp.sa.t = .2; this.sp.rb.t = 1.4; this.sp.an.t = -Math.PI * 4 / 3; }
    else if (this.cfg.hv) { this.sp.sc.t = 1.03; this.sp.sy.t = 10; this.sp.sb.t = 18; this.sp.sa.t = .18; this.sp.rb.t = .95; this.sp.an.t = -Math.PI / 3; }
    else { this.sp.sc.t = 1; this.sp.sy.t = 3; this.sp.sb.t = 10; this.sp.sa.t = .12; this.sp.rb.t = .7; this.sp.an.t = Math.PI / 3; }
    const ss = Object.values(this.sp); let rm = dt; while (rm > 0) { const sd = Math.min(rm, 1 / 120); for (const s of ss) s.u(sd); rm -= sd; }
    const sc = this.sp.sc.v; const sy = this.sp.sy.v; const sb = this.sp.sb.v; const sa = this.sp.sa.v; const rb = this.sp.rb.v;
    let an = this.sp.an.v % (Math.PI * 2); if (an > Math.PI) an -= Math.PI * 2; if (an < -Math.PI) an += Math.PI * 2;
    const rs = Math.round(sc * 1e4) / 1e4;
    if (rs !== 1 || this._ls !== undefined) { this.gb.style.transform = rs === 1 ? "" : "scale(" + rs + ")"; } this._ls = rs;
    const sv = Math.round(sy * 10) / 10 + "px " + Math.round(sb * 10) / 10 + "px rgba(0,0,0," + (Math.round(sa * 1e3) / 1e3) + ")";
    if (sv !== this._lsh) { this.gb.style.boxShadow = sv; this._lsh = sv; }
    if (!this.gb.classList.contains("fb")) {
      const ns = this.cfg.rs * rb; const nf = this.cfg.md * ns;
      if (Math.abs(nf - (this._lf ?? -1)) > .4) { const dm = this.shadowRoot.getElementById("dp"); if (dm) dm.setAttribute("scale", String(nf)); this._lf = nf; }
      const ad = Math.abs(an - (this._la ?? Math.PI / 3));
      if (ad > .07) { const spd = this.sh(this.cfg.w, this.cfg.h, this.cfg.r, this.cfg.bw, an); this.shadowRoot.getElementById("si").setAttribute("href", this.idu(spd)); this._la = an; }
    }
    const st = ss.every(s => s.done());
    if (st && this.sp.an.v > Math.PI * 2) { const nm = this.sp.an.v % (Math.PI * 2); this.sp.an.v = nm; this.sp.an.t = nm; }
    if (!st) this.af = requestAnimationFrame(t => this.al(t)); else this.af = 0;
  }
  go() { if (!this.af) { this.lt = 0; this._lf = null; this._la = null; this._ls = undefined; this._lsh = undefined; this.af = requestAnimationFrame(t => this.al(t)); } }
  hov() { this.gb.addEventListener("mouseenter", () => { this.cfg.hv = true; this.go(); }); this.gb.addEventListener("mouseleave", () => { this.cfg.hv = false; this.go(); }); }
  pr() { this.gb.addEventListener("mousedown", () => { this.cfg.ps = true; this.go(); }); window.addEventListener("mouseup", () => { if (this.cfg.ps) { this.cfg.ps = false; this.go(); } }); }
  d1(gt, bw, sf, ri, n = 96) {
    const et = 1 / ri; const rr = (nx, ny) => { const d = ny; const k = 1 - et * et * (1 - d * d); if (k < 0) return null; const ks = Math.sqrt(k); return [-(et * d + ks) * nx, et - (et * d + ks) * ny]; };
    const o = []; for (let i = 0; i < n; i++) { const x = i / n; const y = sf(x); const dx = x < 1 ? .0001 : -.0001; const y2 = sf(Math.max(0, Math.min(1, x + dx))); const dv = (y2 - y) / dx; const mg = Math.sqrt(dv * dv + 1); const nr = [-dv / mg, -1 / mg]; const rf = rr(nr[0], nr[1]); if (!rf) o.push(0); else { const rh = y * bw + gt; o.push(rf[0] * (rh / rf[1])); } } return o;
  }
  d2(cw, ch, rad, bw, md, pm) {
    const id = new ImageData(cw, ch); for (let i = 0; i < id.data.length; i += 4) { id.data[i] = 128; id.data[i + 1] = 128; id.data[i + 2] = 0; id.data[i + 3] = 255; }
    const r2 = rad * rad; const rp2 = (rad + 1) * (rad + 1); const rb2 = Math.max(0, (rad - bw) * (rad - bw)); const wb = cw - rad * 2; const hb = ch - rad * 2;
    for (let y1 = 0; y1 < ch; y1++) for (let x1 = 0; x1 < cw; x1++) {
      const ix = (y1 * cw + x1) * 4;
      const ls = x1 < rad; const rs = x1 >= cw - rad; const ts = y1 < rad; const bs = y1 >= ch - rad;
      const xx = ls ? x1 - rad : rs ? x1 - rad - wb : 0; const yy = ts ? y1 - rad : bs ? y1 - rad - hb : 0;
      const dc = xx * xx + yy * yy;
      if (dc <= rp2 && dc >= rb2) {
        const op = dc < r2 ? 1 : 1 - (Math.sqrt(dc) - Math.sqrt(r2)) / (Math.sqrt(rp2) - Math.sqrt(r2));
        const df = Math.sqrt(dc); const ds = rad - df;
        const co = df > 0 ? xx / df : 0; const si = df > 0 ? yy / df : 0;
        const br = Math.max(0, Math.min(1, ds / bw)); const bi = Math.floor(br * pm.length);
        const di = pm[Math.max(0, Math.min(bi, pm.length - 1))] || 0;
        const dX = md > 0 ? (-co * di) / md : 0; const dY = md > 0 ? (-si * di) / md : 0;
        id.data[ix] = Math.max(0, Math.min(255, 128 + dX * 127 * op));
        id.data[ix + 1] = Math.max(0, Math.min(255, 128 + dY * 127 * op));
        id.data[ix + 2] = 0; id.data[ix + 3] = 255;
      }
    }
    return id;
  }
  sh(cw, ch, rad, bw, ang = Math.PI / 3) {
    const id = new ImageData(cw, ch);
    const sv = [Math.cos(ang), Math.sin(ang)]; const th = 1.5;
    const r2 = rad * rad; const rp2 = (rad + 1) * (rad + 1); const rt2 = Math.max(0, (rad - th) * (rad - th));
    const wb = cw - rad * 2; const hb = ch - rad * 2;
    for (let y1 = 0; y1 < ch; y1++) for (let x1 = 0; x1 < cw; x1++) {
      const ix = (y1 * cw + x1) * 4;
      const ls = x1 < rad; const rs = x1 >= cw - rad; const ts = y1 < rad; const bs = y1 >= ch - rad;
      const xx = ls ? x1 - rad : rs ? x1 - rad - wb : 0; const yy = ts ? y1 - rad : bs ? y1 - rad - hb : 0;
      const dc = xx * xx + yy * yy;
      if (dc <= rp2 && dc >= rt2) {
        const df = Math.sqrt(dc); const ds = rad - df;
        const op = dc < r2 ? 1 : 1 - (df - Math.sqrt(r2)) / (Math.sqrt(rp2) - Math.sqrt(r2));
        const co = df > 0 ? xx / df : 0; const si = df > 0 ? -yy / df : 0;
        const dp = Math.abs(co * sv[0] + si * sv[1]);
        const er = Math.max(0, Math.min(1, ds / th));
        const ff = Math.sqrt(1 - (1 - er) * (1 - er));
        const cf = dp * ff; const col = Math.min(255, 255 * cf);
        const fo = Math.min(255, col * cf * op);
        id.data[ix] = col; id.data[ix + 1] = col; id.data[ix + 2] = col; id.data[ix + 3] = fo;
      }
    }
    return id;
  }
  idu(im) {
    const cv = document.createElement("canvas"); cv.width = im.width; cv.height = im.height;
    const cx = cv.getContext("2d"); cx.putImageData(im, 0, 0);
    return cv.toDataURL();
  }
}
customElements.define("lb-btn", LB);

function $(id) { return document.getElementById(id); }
function ico(n) { return icons[n] || ""; }
function fmt(n) { return Number(n || 0).toLocaleString("ru-RU"); }

function initials(name) {
  const s = String(name || "?").trim();
  const m = s.match(/\p{L}/gu);
  return (m && m[0] ? m[0] : s[0] || "?").toUpperCase();
}

function paint() {
  document.querySelectorAll("[data-ico]").forEach(el => { el.innerHTML = ico(el.getAttribute("data-ico")); });
}

function hex(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return Array.from(a, x => x.toString(16).padStart(2, "0")).join("");
}

async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, "0")).join("");
}

async function uni(s) {
  const h = await sha(s);
  return Number(BigInt("0x" + h.slice(0, 16))) / 18446744073709551616;
}

async function api(path, method, data) {
  const opt = { method: method || "GET", headers: {}, signal: AbortSignal.timeout(10000) };
  if (data !== undefined) {
    opt.headers["Content-Type"] = "application/json";
    opt.body = JSON.stringify(data);
  }
  let r = null;
  try { r = await fetch(path, opt); } catch { throw new Error("Сервер не ответил. Попробуй ещё раз."); }
  let j = null;
  try { j = await r.json(); } catch { j = null; }
  if (!j) throw new Error("Сервер ответил непонятно (" + r.status + ")");
  if (j.ok === false) {
    const e = new Error(j.error || "Ошибка");
    e.data = j;
    throw e;
  }
  if (!r.ok) throw new Error(j.error || "Ошибка " + r.status);
  return j;
}

function toast(msg, err) {
  const box = $("toasts");
  const t = document.createElement("div");
  t.className = "toast" + (err ? " err" : "");
  t.textContent = msg;
  box.appendChild(t);
  while (box.children.length > 3) box.removeChild(box.firstChild);
  setTimeout(() => {
    t.classList.add("out");
    setTimeout(() => t.remove(), 350);
  }, 3400);
}

function openm(id) { $(id).hidden = false; }
function closem(id) { $(id).hidden = true; }

function showfatal(msg, raw) {
  cancelAnimationFrame(mraf);
  $("load").hidden = true;
  $("fataltext").textContent = msg || "Казино не загрузилось";
  $("fatalraw").textContent = raw || "";
  $("fatal").hidden = false;
}

function mshape(kind, t) {
  const c = Math.cos(t);
  const s = Math.sin(t);
  if (kind === "burst") {
    const r = 34 * (1 - 0.42 * Math.pow(Math.abs(Math.sin(2 * t)), 0.8));
    return [r * c, r * s];
  }
  if (kind === "cookie9") {
    const r = 30 * (1 + 0.1 * Math.cos(9 * t));
    return [r * c, r * s];
  }
  if (kind === "sunny") {
    const r = 30 * (1 + 0.12 * Math.cos(8 * t));
    return [r * c, r * s];
  }
  if (kind === "cookie4") {
    const r = 30 * (1 + 0.11 * Math.cos(4 * t));
    return [r * c, r * s];
  }
  return [34 * c, 24 * s];
}

function subv(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
function nrmv(a) {
  const l = Math.hypot(a[0], a[1]) || 1;
  return [a[0] / l, a[1] / l];
}

function rpoly(pts, r) {
  let d = "";
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const u1 = nrmv(subv(pts[(i + n - 1) % n], p));
    const u2 = nrmv(subv(pts[(i + 1) % n], p));
    const a = [p[0] + u1[0] * r, p[1] + u1[1] * r];
    const b = [p[0] + u2[0] * r, p[1] + u2[1] * r];
    d += (i ? " L " : "M ") + a[0].toFixed(2) + " " + a[1].toFixed(2) + " Q " + p[0].toFixed(2) + " " + p[1].toFixed(2) + " " + b[0].toFixed(2) + " " + b[1].toFixed(2);
  }
  return d + " Z";
}

function rpill() {
  const w = 37;
  const h = 20;
  return "M " + (-w + h) + " " + (-h) + " H " + (w - h) + " A " + h + " " + h + " 0 0 1 " + (w - h) + " " + h + " H " + (-w + h) + " A " + h + " " + h + " 0 0 1 " + (-w + h) + " " + (-h) + " Z";
}

function rpent() {
  const pts = [];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + i * 2 * Math.PI / 5;
    pts.push([33 * Math.cos(a), 33 * Math.sin(a)]);
  }
  return rpoly(pts, 11);
}

function mpts(kind) {
  let d = null;
  if (kind === "pill") d = rpill();
  if (kind === "pent") d = rpent();
  if (d) {
    const t = $("mtmp");
    t.setAttribute("d", d);
    const L = t.getTotalLength();
    const a = [];
    for (let i = 0; i < 96; i++) {
      const p = t.getPointAtLength(i / 96 * L);
      a.push([p.x, p.y]);
    }
    return a;
  }
  const a = [];
  for (let i = 0; i < 96; i++) a.push(mshape(kind, i / 96 * Math.PI * 2));
  return a;
}

function mpath(a, b, k) {
  let d = "";
  for (let i = 0; i < 96; i++) {
    const x = a[i][0] + (b[i][0] - a[i][0]) * k;
    const y = a[i][1] + (b[i][1] - a[i][1]) * k;
    d += (i ? "L" : "M") + (50 + x).toFixed(2) + " " + (50 + y).toFixed(2);
  }
  return d + "Z";
}

function mease(x) {
  const c = 1.15;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
}

function mloop(ts) {
  if (!mprev) mprev = ts;
  const dt = (ts - mprev) / 1000;
  mprev = ts;
  mang = (mang + dt * 95) % 360;
  if (!mphase) mphase = ts;
  let k = (ts - mphase) / 760;
  if (k >= 1) {
    midx = (midx + 1) % msets.length;
    mphase = ts;
    k = 0;
  }
  const e = k < 0.82 ? mease(k / 0.82) : 1;
  const p = $("mpath");
  if (p) {
    p.setAttribute("d", mpath(msets[midx], msets[(midx + 1) % msets.length], e));
    p.setAttribute("transform", "rotate(" + mang.toFixed(1) + " 50 50)");
  }
  mraf = requestAnimationFrame(mloop);
}

function morphgo() {
  msets = mnames.map(mpts);
  const p = $("mpath");
  if (calm) {
    if (p) p.setAttribute("d", mpath(msets[6], msets[6], 0));
    return;
  }
  cancelAnimationFrame(mraf);
  mprev = 0;
  mphase = 0;
  midx = 0;
  mang = 0;
  mraf = requestAnimationFrame(mloop);
}

function prefsload() {
  const num = (v, d, lo, hi) => {
    const n = Number(localStorage.getItem(v));
    return Number.isFinite(n) && n >= lo && n <= hi ? n : d;
  };
  return {
    sp: num("mrspeed", 100, 25, 200),
    pr: num("mrspring", 50, 0, 100),
    z: num("mrzoom", 100, 90, 115),
    ink: localStorage.getItem("mrink") !== "0"
  };
}

function prefsapply(p) {
  document.documentElement.style.setProperty("--anim", String(100 / p.sp));
  document.documentElement.style.setProperty("--pour", "cubic-bezier(.3," + (1 + p.pr / 40).toFixed(2) + ",.5,1)");
  document.body.style.zoom = String(p.z / 100);
  document.body.dataset.ink = p.ink ? "1" : "0";
  if (p.ink) inkstart();
  else inkstop();
  $("speed").value = String(p.sp);
  $("spring").value = String(p.pr);
  $("zoom").value = String(p.z);
  $("speedv").textContent = p.sp + "%";
  $("springv").textContent = p.pr + "%";
  $("zoomv").textContent = p.z + "%";
  $("inkt").setAttribute("aria-pressed", p.ink ? "true" : "false");
}

function playEnter(scope) {
  if (calm) return;
  scope.querySelectorAll(".card").forEach((el, i) => {
    el.classList.remove("enter");
    void el.offsetWidth;
    el.style.animationDelay = (i * 80) + "ms";
    el.classList.add("enter");
  });
}

function otext(m) {
  const k = String(m);
  if (texts[k]) return texts[k];
  if (m <= 0) return texts["0"];
  if (m < 1) return texts["0.5"];
  if (m < 1.2) return texts["0.7"];
  if (m < 1.5) return texts["1.2"];
  if (m < 2) return texts["1.5"];
  if (m < 2.5) return texts["2"];
  return texts["2.5"];
}

function smult(u) {
  if (u < 0.10) return 0;
  if (u < 0.25) return 0.5;
  if (u < 0.40) return 0.7;
  if (u < 0.77) return 1;
  if (u < 0.92) return 1.2;
  if (u < 0.985) return 1.5;
  if (u < 0.995) return 2;
  return 2.5;
}

function cpoint(u, v) {
  if (u < 0.25) return Math.round((0.4 + 0.59 * v) * 100) / 100;
  if (u < 0.61) return 1;
  if (u < 0.97) return Math.round((1.01 + 0.59 * v) * 100) / 100;
  if (u < 0.99) return Math.round((1.61 + 0.79 * v) * 100) / 100;
  return Math.round((2.41 + 1.19 * v) * 100) / 100;
}

function avaColor(name) {
  let h = 0;
  const s = String(name || "x");
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return "hsl(" + (h % 360) + " 45% 35%)";
}

function renderava(host, ini, url) {
  host.innerHTML = "";
  if (url) {
    const img = document.createElement("img");
    img.src = url;
    img.alt = "";
    host.appendChild(img);
    host.style.background = "";
  } else {
    const span = document.createElement("span");
    span.textContent = ini;
    host.appendChild(span);
    host.style.background = avaColor(ini);
  }
}

function renderbal() {
  const m = st.me;
  if (!m) return;
  const v = m.bal == null ? "—" : fmt(m.bal);
  $("bal").textContent = m.bal == null ? "0" : fmt(m.bal);
  $("wbal").textContent = v;
  $("pmargy").textContent = v;
  const q = m.queued || 0;
  $("wqrow").hidden = q <= 0;
  $("wqueue").textContent = fmt(q);
}

function shift(bet, win) {
  if (st.me && st.me.bal != null) st.me.bal = st.me.bal - (bet || 0) + (win || 0);
  renderbal();
}

function betvalid(bet) {
  if (!st.me) return false;
  if (st.me.maxbet == null) {
    toast("Лимит ставки неизвестен", true);
    return false;
  }
  if (!Number.isInteger(bet) || bet < st.me.minbet || bet > st.me.maxbet) {
    toast("Ставка от " + st.me.minbet + " до " + st.me.maxbet, true);
    return false;
  }
  if (st.me.bal != null && bet > st.me.bal) {
    toast("Не хватает Margy Coins на аккаунте", true);
    return false;
  }
  return true;
}

function needuser() {
  if (st.me && st.me.user) return true;
  toast("Сначала войди через Margy ID", true);
  openm("walletm");
  return false;
}

function wrender() {
  const m = st.me;
  if (!m) return;
  $("wlogin").hidden = Boolean(m.user);
  renderbal();
}

function renderme() {
  const m = st.me;
  if (!m) return;
  $("loginbtn").hidden = Boolean(m.user);
  $("pbtn").hidden = !m.user;
  if (m.user) {
    $("pnick").textContent = m.user.nick;
    $("pid").textContent = "ID " + m.user.id;
    const ini = initials(m.user.nick);
    renderava($("pava"), ini, m.user.avatar);
    renderava($("pavaBig"), ini, m.user.avatar);
  }
  if (m.maxbet != null) {
    $("sbet").max = String(m.maxbet);
    $("mbet").max = String(m.maxbet);
    $("cbet").max = String(m.maxbet);
  }
  wrender();
}

async function refresh() {
  st.me = await api("/api/me");
  renderme();
}

async function wrefresh() {
  if (!st.me) {
    try { await refresh(); } catch (e) { toast(e.message, true); return; }
  }
  try {
    const b = await api("/api/app/budget");
    st.me.maxbet = b.maxbet;
    st.me.minbet = b.minbet;
    if (st.me.user) {
      const c = await api("/api/coins/balance");
      st.me.bal = c.bal;
      st.me.queued = c.queued || 0;
    }
    renderme();
  } catch (e) {
    if (e.data && e.data.fatal) { showfatal(e.message, e.data.raw); return; }
    toast(e.message, true);
  }
}

async function invload() {
  try {
    const r = await api("/api/inv");
    const list = $("invlist");
    list.innerHTML = "";
    if (!r.items || r.items.length === 0) {
      const p = document.createElement("p");
      p.className = "msg";
      p.textContent = "Пока пусто.";
      list.appendChild(p);
    } else {
      r.items.forEach(x => {
        const row = document.createElement("div");
        row.className = "invrow";
        const left = document.createElement("span");
        left.textContent = x.item;
        const right = document.createElement("b");
        right.textContent = new Date(x.t).toLocaleDateString("ru-RU");
        row.appendChild(left);
        row.appendChild(right);
        list.appendChild(row);
      });
    }
    return r;
  } catch (e) {
    toast(e.message, true);
    return null;
  }
}

async function sellcheck() {
  if (!st.me || !st.me.user) return;
  const r = await invload();
  if (!r) return;
  if (r.sellopen && localStorage.getItem("mrsellseen") !== "1") {
    localStorage.setItem("mrsellseen", "1");
    toast("Продажа подарков открыта");
  }
}

function sgrid(armed) {
  const g = $("sgrid");
  g.innerHTML = "";
  for (let i = 0; i < 36; i++) {
    const c = document.createElement("button");
    c.type = "button";
    c.className = "cell";
    c.disabled = !armed;
    c.innerHTML = ico("drop");
    c.setAttribute("aria-label", "Карточка " + (i + 1));
    c.addEventListener("click", () => spin(i));
    g.appendChild(c);
  }
}

function sreset() {
  st.sopen = false;
  st.sround = null;
  sgrid(false);
  $("sdeal").disabled = false;
  $("sres").hidden = true;
  $("smsg").textContent = "Поставь ставку и раздай. Коммит покажем до выбора.";
  localStorage.removeItem("mrslots");
}

async function deal() {
  if (!needuser()) return;
  const bet = parseInt($("sbet").value, 10);
  if (!betvalid(bet)) return;
  $("sdeal").disabled = true;
  try {
    const r = await api("/api/games/slots", "POST", { action: "commit" });
    st.sround = r.round;
    st.scommit = r.commit;
    st.sbet = bet;
    st.sclient = hex(16);
    st.sopen = true;
    $("scommit").textContent = r.commit;
    $("sseed").textContent = "—";
    $("sclient").textContent = st.sclient;
    $("svres").textContent = "";
    $("sres").hidden = true;
    $("smsg").textContent = "Выбери карточку. Ставка " + bet + " спишется с Margy ID при выборе.";
    sgrid(true);
    localStorage.setItem("mrslots", JSON.stringify({ round: st.sround, commit: st.scommit, client: st.sclient, bet }));
  } catch (e) {
    if (e.data && e.data.fatal) { showfatal(e.message, e.data.raw); return; }
    toast(e.message, true);
    $("sdeal").disabled = false;
  }
}

async function spin(i) {
  if (!st.sopen) return;
  st.sopen = false;
  document.querySelectorAll("#sgrid .cell").forEach(c => { c.disabled = true; });
  try {
    const r = await api("/api/games/slots", "POST", { action: "spin", round: st.sround, bet: st.sbet, client: st.sclient, pick: i });
    await sreveal(r);
  } catch (e) {
    if (e.data && e.data.fatal) { showfatal(e.message, e.data.raw); return; }
    toast(e.message, true);
    sreset();
  }
}

async function sreveal(r) {
  const vals = [];
  for (let i = 0; i < 36; i++) {
    const u = await uni(r.seed + ":" + r.client + ":" + i);
    vals.push(smult(u));
  }
  const cells = document.querySelectorAll("#sgrid .cell");
  cells.forEach((c, i) => {
    const m = vals[i];
    c.disabled = true;
    c.classList.add("open");
    c.classList.add(m === 0 ? "zero" : m < 1 ? "mid" : m === 1 ? "base" : m < 2 ? "good" : "big");
    if (i === r.pick) c.classList.add("hit");
    c.textContent = m + "x";
  });
  st.slast = r;
  $("sseed").textContent = r.seed;
  $("srmult").textContent = r.mult + "x";
  $("srtext").textContent = otext(r.mult);
  $("srwin").textContent = (r.win > 0 ? "+" + fmt(r.win) : "0") + " коинов";
  $("sres").hidden = false;
  $("smsg").textContent = "Раунд закрыт. Сид раскрыт.";
  shift(r.bet, r.win);
  $("sdeal").disabled = false;
  localStorage.removeItem("mrslots");
}

async function sver() {
  const r = st.slast;
  if (!r) { toast("Сначала сыграй раунд", true); return; }
  $("svres").textContent = "Считаем...";
  const h = await sha(r.seed);
  if (h !== st.scommit) {
    $("svres").textContent = "Коммит не совпал. Пиши в поддержку. Не поможем.";
    return;
  }
  const u = await uni(r.seed + ":" + r.client + ":" + r.pick);
  const m = smult(u);
  $("svres").textContent = m === r.mult ? "Совпало. Мы не жульничали. В этот раз." : "Не совпало. Это тревожно.";
}

function mgrid(armed) {
  const g = $("mgrid");
  g.innerHTML = "";
  for (let i = 0; i < 16; i++) {
    const c = document.createElement("button");
    c.type = "button";
    c.className = "mcell";
    c.disabled = !armed;
    c.innerHTML = ico("drop");
    c.setAttribute("aria-label", "Клетка " + (i + 1));
    c.addEventListener("click", () => mclick(i));
    g.appendChild(c);
  }
}

function mstats() {
  $("mmult").textContent = st.mmult.toFixed(2) + "x";
  $("mstep").textContent = String(st.mstep);
  $("mmines").textContent = String(st.mmines);
}

function mreset() {
  st.mlive = false;
  st.mround = null;
  st.mrev = [];
  st.mstep = 0;
  st.mmult = 1;
  st.mmines = 4;
  mgrid(false);
  mstats();
  $("mcash").disabled = true;
  $("mstart").disabled = false;
  $("mres").hidden = true;
  $("mmsg").textContent = "Начни раунд. Первый безопасный клик даёт 1.33x.";
  localStorage.removeItem("mrmines");
}

async function mstart() {
  if (!needuser()) return;
  const bet = parseInt($("mbet").value, 10);
  if (!betvalid(bet)) return;
  $("mstart").disabled = true;
  try {
    const c = await api("/api/games/mines/start", "POST", { action: "commit" });
    st.mround = c.round;
    st.mcommit = c.commit;
    st.mclient = hex(16);
    st.mbet = bet;
    const r = await api("/api/games/mines/start", "POST", { action: "start", round: c.round, bet, client: st.mclient });
    st.mlive = true;
    st.mrev = [];
    st.mstep = 0;
    st.mmult = 1;
    st.mmines = 4;
    st.mlast = null;
    $("mcommit").textContent = c.commit;
    $("mseed").textContent = "—";
    $("mclient").textContent = st.mclient;
    $("mvres").textContent = "";
    $("mres").hidden = true;
    mgrid(true);
    mstats();
    $("mcash").disabled = false;
    $("mmsg").textContent = "Все клетки закрыты. Первый безопасный клик даёт 1.33x.";
    shift(r.bet, 0);
    localStorage.setItem("mrmines", JSON.stringify({ round: st.mround, commit: st.mcommit, client: st.mclient, bet }));
  } catch (e) {
    if (e.data && e.data.fatal) { showfatal(e.message, e.data.raw); return; }
    if (e.data && e.data.round) mresume(e.data.round);
    else toast(e.message, true);
  } finally {
    $("mstart").disabled = st.mlive;
  }
}

async function mclick(i) {
  if (!st.mlive) return;
  try {
    const r = await api("/api/games/mines/click", "POST", { action: "click", round: st.mround, cell: i });
    if (r.over) { mfin(r); return; }
    st.mrev = r.revealed;
    st.mstep = r.step;
    st.mmult = r.mult;
    st.mmines = r.mines;
    const cells = document.querySelectorAll("#mgrid .mcell");
    cells[i].classList.add("safe");
    cells[i].innerHTML = ico("check");
    cells[i].disabled = true;
    mstats();
    $("mmsg").textContent = r.auto ? "Все безопасные клетки открыты. Автовыигрыш." : "Безопасно. Множитель " + r.mult.toFixed(2) + "x. Дальше мин больше.";
  } catch (e) { toast(e.message, true); }
}

function mfin(r) {
  st.mlive = false;
  st.mlast = r;
  const cells = document.querySelectorAll("#mgrid .mcell");
  cells.forEach((c, i) => {
    c.disabled = true;
    if (r.layout && r.layout.includes(i)) {
      c.classList.add("boom");
      c.innerHTML = ico("bomb");
    } else if (r.revealed && r.revealed.includes(i)) {
      c.classList.add("safe");
      c.innerHTML = ico("check");
    } else {
      c.classList.add("dim");
      c.innerHTML = ico("circ");
    }
  });
  const mult = r.mult || 0;
  $("mrmult").textContent = mult + "x";
  $("mrtext").textContent = otext(mult);
  $("mrwin").textContent = (r.win > 0 ? "+" + fmt(r.win) : "0") + " коинов";
  $("mres").hidden = false;
  $("mseed").textContent = r.seed;
  $("mmsg").textContent = r.won ? "Забрал. Мины раскрыты." : "Мина. Сид раскрыт.";
  $("mcash").disabled = true;
  $("mstart").disabled = false;
  st.mmult = mult;
  st.mstep = r.step || st.mstep;
  st.mmines = r.mines || st.mmines;
  mstats();
  if (r.won) shift(0, r.win);
  localStorage.removeItem("mrmines");
}

async function mcash() {
  if (!st.mlive) return;
  $("mcash").disabled = true;
  try {
    const r = await api("/api/games/mines/click", "POST", { action: "cash", round: st.mround });
    mfin(r);
  } catch (e) {
    toast(e.message, true);
    $("mcash").disabled = false;
  }
}

async function mresume(round) {
  try {
    const saved = JSON.parse(localStorage.getItem("mrmines") || "{}");
    const r = await api("/api/games/mines/click", "POST", { action: "state", round });
    st.mround = round;
    st.mcommit = r.commit || saved.commit || "";
    st.mclient = r.client || saved.client || "";
    st.mbet = r.bet || saved.bet || 10;
    $("mcommit").textContent = st.mcommit || "—";
    $("mclient").textContent = st.mclient || "—";
    if (r.over) { st.mlive = false; mfin(r); return; }
    if (r.st === "new") { mreset(); return; }
    st.mlive = true;
    st.mrev = r.revealed || [];
    st.mstep = r.step;
    st.mmult = r.mult;
    st.mmines = r.mines;
    mgrid(true);
    const cells = document.querySelectorAll("#mgrid .mcell");
    st.mrev.forEach(i => {
      cells[i].classList.add("safe");
      cells[i].innerHTML = ico("check");
      cells[i].disabled = true;
    });
    mstats();
    $("mcash").disabled = false;
    $("mstart").disabled = true;
    $("mres").hidden = true;
    $("mseed").textContent = "—";
    $("mmsg").textContent = "Раунд продолжается. Забирай или рискуй.";
    localStorage.setItem("mrmines", JSON.stringify({ round: st.mround, commit: st.mcommit, client: st.mclient, bet: st.mbet }));
  } catch (e) { mreset(); }
}

async function mlayout(seed, client, clicks) {
  const cells = [];
  for (let i = 0; i < 16; i++) cells.push({ i, h: await sha(seed + ":" + client + ":o:" + i) });
  cells.sort((a, b) => a.h < b.h ? -1 : a.h > b.h ? 1 : 0);
  let mines = cells.slice(0, 4).map(x => x.i);
  const revealed = [];
  for (let s = 0; s < clicks.length; s++) {
    const cell = clicks[s];
    if (mines.includes(cell)) break;
    revealed.push(cell);
    const step = s + 1;
    const cands = [];
    for (let i = 0; i < 16; i++) {
      if (!revealed.includes(i) && !mines.includes(i)) cands.push({ i, h: await sha(seed + ":" + client + ":a:" + step + ":" + i) });
    }
    if (cands.length > 0) {
      cands.sort((a, b) => a.h < b.h ? -1 : a.h > b.h ? 1 : 0);
      mines = mines.concat([cands[0].i]);
    }
  }
  return { mines, safe: revealed.length };
}

async function mver() {
  const r = st.mlast;
  if (!r) { toast("Сначала сыграй раунд", true); return; }
  $("mvres").textContent = "Считаем...";
  const h = await sha(r.seed);
  if (h !== st.mcommit) {
    $("mvres").textContent = "Коммит не совпал. Это тревожно.";
    return;
  }
  const rep = await mlayout(r.seed, r.client, r.clicks || []);
  const a = rep.mines.slice().sort((x, y) => x - y).join(",");
  const b = (r.layout || []).slice().sort((x, y) => x - y).join(",");
  const steps = [1.33, 1.2, 1.1, 1.08, 1.05, 1.03];
  let mult = 1;
  for (let i = 0; i < rep.safe; i++) mult = Math.round(mult * (i < steps.length ? steps[i] : 1.02) * 10000) / 10000;
  const win = r.won ? Math.floor(st.mbet * mult) : 0;
  $("mvres").textContent = (a === b && win === r.win) ? "Совпало. Мины честно стояли там." : "Не совпало. Пиши в поддержку. Не поможем.";
}

function cnum(m, cls) {
  const el = $("cnum");
  el.textContent = m.toFixed(2) + "x";
  el.className = "bignum" + (cls ? " " + cls : "");
}

function creset() {
  st.clive = false;
  cancelAnimationFrame(st.craf);
  clearInterval(st.cpoll);
  cnum(0, "");
  $("ccash").disabled = true;
  $("cstart").disabled = false;
  $("cres").hidden = true;
  $("cmsg").textContent = "Поставь ставку и стартуй.";
  localStorage.removeItem("mrcrash");
}

async function cstart() {
  if (!needuser()) return;
  const bet = parseInt($("cbet").value, 10);
  if (!betvalid(bet)) return;
  $("cstart").disabled = true;
  try {
    const c = await api("/api/games/crash", "POST", { action: "commit" });
    st.cround = c.round;
    st.ccommit = c.commit;
    st.cclient = hex(16);
    st.cbet = bet;
    const r = await api("/api/games/crash", "POST", { action: "start", round: c.round, bet, client: st.cclient });
    $("ccommit").textContent = c.commit;
    $("cclient").textContent = st.cclient;
    $("cvres").textContent = "";
    $("cres").hidden = true;
    localStorage.setItem("mrcrash", JSON.stringify({ round: st.cround, commit: st.ccommit, client: st.cclient, bet }));
    if (r.over) { cfin(r); return; }
    st.clive = true;
    st.ct0 = r.t0;
    st.coff = r.now - Date.now();
    st.crate = r.rate;
    st.ccap = r.cap;
    $("ccash").disabled = false;
    $("cmsg").textContent = "Раунд идёт с нуля. Жми Забрать, пока не поздно.";
    shift(r.bet, 0);
    cloop();
    st.cpoll = setInterval(cpoll, 900);
  } catch (e) {
    if (e.data && e.data.fatal) { showfatal(e.message, e.data.raw); return; }
    if (e.data && e.data.round) cresume(e.data.round);
    else {
      toast(e.message, true);
      $("cstart").disabled = false;
    }
  }
}

function cloop() {
  if (!st.clive) return;
  const t = (Date.now() + st.coff - st.ct0) / 1000;
  const m = Math.min(st.ccap, st.crate * t);
  cnum(m, "up");
  st.craf = requestAnimationFrame(cloop);
}

async function cpoll() {
  if (!st.clive) return;
  try {
    const r = await api("/api/games/crash", "POST", { action: "status", round: st.cround });
    if (r.over) cfin(r);
  } catch (e) { }
}

async function ccash() {
  if (!st.clive) return;
  $("ccash").disabled = true;
  try {
    const r = await api("/api/games/crash", "POST", { action: "cash", round: st.cround });
    cfin(r);
  } catch (e) {
    toast(e.message, true);
    if (st.clive) $("ccash").disabled = false;
  }
}

function cfin(r) {
  st.clive = false;
  cancelAnimationFrame(st.craf);
  clearInterval(st.cpoll);
  st.clast = r;
  $("ccash").disabled = true;
  $("cstart").disabled = false;
  $("cseed").textContent = r.seed;
  const crash = r.crash != null ? r.crash : r.mult;
  cnum(r.won ? r.mult : crash, r.won ? "won" : "lost");
  $("crmult").textContent = (r.won ? r.mult : crash) + "x";
  $("crtext").textContent = otext(r.won ? r.mult : 0);
  $("crwin").textContent = (r.win > 0 ? "+" + fmt(r.win) : "0") + " коинов";
  $("cres").hidden = false;
  if (r.won && r.mult === 1) $("cmsg").textContent = "Возврат ставки. Ровно 1x.";
  else if (r.won) $("cmsg").textContent = "Забрал на " + r.mult + "x. Краш был на " + crash + "x.";
  else $("cmsg").textContent = "Краш на " + crash + "x. Сид раскрыт.";
  shift(r.bet || 0, r.win || 0);
  localStorage.removeItem("mrcrash");
}

async function cresume(round) {
  try {
    const saved = JSON.parse(localStorage.getItem("mrcrash") || "{}");
    const r = await api("/api/games/crash", "POST", { action: "status", round });
    st.cround = round;
    st.ccommit = r.commit || saved.commit || "";
    st.cclient = r.client || saved.client || "";
    st.cbet = r.bet || saved.bet || 10;
    $("ccommit").textContent = st.ccommit || "—";
    $("cclient").textContent = st.cclient || "—";
    if (r.over) { cfin(r); return; }
    if (r.st === "new") { creset(); return; }
    st.clive = true;
    st.ct0 = r.t0;
    st.coff = 0;
    st.crate = r.rate;
    st.ccap = r.cap;
    $("ccash").disabled = false;
    $("cstart").disabled = true;
    $("cres").hidden = true;
    $("cseed").textContent = "—";
    $("cmsg").textContent = "Раунд продолжается. Жми Забрать.";
    cloop();
    st.cpoll = setInterval(cpoll, 900);
    localStorage.setItem("mrcrash", JSON.stringify({ round: st.cround, commit: st.ccommit, client: st.cclient, bet: st.cbet }));
  } catch (e) { creset(); }
}

async function cver() {
  const r = st.clast;
  if (!r) { toast("Сначала сыграй раунд", true); return; }
  $("cvres").textContent = "Считаем...";
  const h = await sha(r.seed);
  if (h !== st.ccommit) {
    $("cvres").textContent = "Коммит не совпал. Это тревожно.";
    return;
  }
  const u = await uni(r.seed + ":" + r.client + ":c");
  const v = await uni(r.seed + ":" + r.client + ":v");
  const p = cpoint(u, v);
  $("cvres").textContent = p === r.crash ? "Совпало. Краш был предрешён честно." : "Не совпало. Пиши в поддержку. Не поможем.";
}

async function dout() {
  try {
    await api("/api/me", "POST", { action: "logout" });
    sreset();
    mreset();
    creset();
    closem("profilem");
    await refresh();
    toast("Вышел.");
  } catch (e) { toast(e.message, true); }
}

function showtab(name) {
  st.tab = name;
  ["slots", "mines", "crash", "krunk"].forEach(t => { $(t).hidden = t !== name; });
  document.querySelectorAll("#nav .tab").forEach(el => {
    el.classList.toggle("on", el.getAttribute("data-tab") === name);
  });
  inktabs(false);
  playEnter($(name));
  if (name === "krunk" && st.me) kload();
}

async function kload() {
  try {
    const r = await api("/api/krunk/event");
    st.kev = r;
    krender();
  } catch (e) { toast(e.message, true); }
}

function ktick() {
  if (!st.kev || !st.kev.event) return;
  const ev = st.kev.event;
  const now = Date.now();
  if (ev.st === "done") {
    $("kstart").textContent = "—";
    $("ktimer").textContent = "Закрыт";
    return;
  }
  if (now < (ev.starts || 0)) {
    const left = Math.floor((ev.starts - now) / 1000);
    const d = Math.floor(left / 86400);
    const h = Math.floor((left % 86400) / 3600);
    const m = Math.floor((left % 3600) / 60);
    $("kstart").textContent = (d > 0 ? d + "д " : "") + h + "ч " + m + "м";
    $("ktimer").textContent = "—";
    return;
  }
  $("kstart").textContent = "Открыт";
  const left = ev.ends - now;
  if (left <= 0) { $("ktimer").textContent = "Время вышло"; return; }
  const s = Math.floor(left / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  $("ktimer").textContent = (d > 0 ? d + "д " : "") + h + "ч " + m + "м " + sec + "с";
}

function krender() {
  const r = st.kev;
  if (!r || !st.me) return;
  const ev = r.event;
  const user = st.me.user;
  $("klogin").hidden = Boolean(user);
  $("kklogin").hidden = Boolean(r.krunk) || !user;
  $("kmark").hidden = !r.krunk;
  $("kadmin").hidden = !r.admin;
  if (!ev) {
    $("kmsg").hidden = false;
    $("kbody").hidden = true;
    $("kmsg").textContent = r.admin ? "Ивента нет. Создай его в панели ниже." : "Ивента пока нет. Админ добавит.";
    return;
  }
  $("kmsg").hidden = true;
  $("kbody").hidden = false;
  $("ktitle").textContent = ev.title;
  $("kdesc").textContent = ev.desc || "";
  $("kprize").textContent = ev.prize;
  if (ev.photo) {
    $("kphoto").src = ev.photo;
    $("kphoto").hidden = false;
  } else {
    $("kphoto").hidden = true;
  }
  $("kpot").textContent = fmt(r.pot);
  $("kmy").textContent = fmt(r.my);
  if (r.leader) {
    $("kleader").hidden = false;
    $("kleaderv").textContent = r.leader.nick + " — " + fmt(r.leader.total);
  } else {
    $("kleader").hidden = true;
  }
  const board = $("kboard");
  board.innerHTML = "";
  (r.board || []).forEach((x, i) => {
    const row = document.createElement("div");
    row.className = "brow";
    const left = document.createElement("span");
    left.textContent = (i + 1) + ". " + x.nick;
    const right = document.createElement("b");
    right.textContent = fmt(x.total);
    row.appendChild(left);
    row.appendChild(right);
    board.appendChild(row);
  });
  const now = Date.now();
  const open = ev.st === "open" && now >= (ev.starts || 0) && now < ev.ends;
  $("kbetbtn").disabled = !open || !user;
  $("kbet").disabled = !open || !user;
  if (ev.st === "done") {
    $("kmsg").hidden = false;
    $("kmsg").textContent = ev.winner ? "Ивент закрыт. Подарок забрал " + ev.winner.nick + "." : "Ивент закрыт. Ставок не было.";
  } else if (now < (ev.starts || 0)) {
    $("kmsg").hidden = false;
    $("kmsg").textContent = "Ивент ещё не открыт. Ставки начнутся после старта.";
  } else if (!open) {
    $("kmsg").hidden = false;
    $("kmsg").textContent = "Приём ставок закрыт. Ждём завершения.";
  }
  if (r.admin) {
    $("katitle").value = ev.title || "";
    $("kaprize").value = ev.prize || "";
    $("kadesc").value = ev.desc || "";
    $("kaphoto").value = ev.photo || "";
    $("kabank").value = ev.bankto || "";
    $("kfinish").disabled = ev.st === "done" || now < ev.ends;
  }
  ktick();
}

async function kbet() {
  if (!needuser()) return;
  const amount = parseInt($("kbet").value, 10);
  const min = st.kev ? st.kev.krmin : 5;
  if (!Number.isInteger(amount) || amount < min) {
    toast("Минимальная ставка: " + min, true);
    return;
  }
  if (!st.kkey) st.kkey = hex(8);
  $("kbetbtn").disabled = true;
  try {
    const r = await api("/api/krunk/bet", "POST", { amount, idem: st.kkey });
    st.kkey = null;
    toast("Ставка принята: " + fmt(amount));
    shift(r.bet || amount, 0);
    await kload();
  } catch (e) {
    toast(e.message, true);
    $("kbetbtn").disabled = false;
  }
}

async function ksave() {
  const ends = new Date($("kaends").value).getTime();
  const starts = $("kastarts").value ? new Date($("kastarts").value).getTime() : Date.now();
  if (!Number.isFinite(ends)) {
    toast("Укажи дедлайн", true);
    return;
  }
  $("ksave").disabled = true;
  try {
    await api("/api/krunk/event", "POST", { action: "save", title: $("katitle").value, prize: $("kaprize").value, desc: $("kadesc").value, starts, ends, photo: $("kaphoto").value, bankto: $("kabank").value, pay: "bot" });
    toast("Ивент сохранён");
    await kload();
  } catch (e) { toast(e.message, true); }
  finally { $("ksave").disabled = false; }
}

async function kpic() {
  $("kpicbtn").disabled = true;
  try {
    await api("/api/krunk/event", "POST", { action: "photo", photo: $("kaphoto").value });
    toast("Фото обновлено");
    await kload();
  } catch (e) { toast(e.message, true); }
  finally { $("kpicbtn").disabled = false; }
}

async function ksell() {
  $("ksell").disabled = true;
  try {
    await api("/api/krunk/event", "POST", { action: "sellopen" });
    toast("Продажа открыта");
  } catch (e) { toast(e.message, true); }
  finally { $("ksell").disabled = false; }
}

async function kfinish() {
  if (!window.confirm("Завершить ивент и выбрать победителя?")) return;
  $("kfinish").disabled = true;
  try {
    const r = await api("/api/krunk/finish", "POST", {});
    toast(r.winner ? "Подарок забрал " + r.winner.nick + "." : "Ивент закрыт. Ставок не было.");
    await kload();
  } catch (e) {
    toast(e.message, true);
    await kload();
  }
}

async function kmark() {
  $("kmark").disabled = true;
  try {
    await api("/api/krunk/event", "POST", { action: "mark" });
    toast("Записано в профиль Margy ID");
  } catch (e) { toast(e.message, true); }
  finally { $("kmark").disabled = false; }
}

function authchk() {
  const q = new URLSearchParams(location.search);
  const code = q.get("code") || q.get("mauth") || "";
  if (code && code !== "1" && code !== "true") {
    const state = q.get("state") || "";
    location.replace("/api/auth/callback?code=" + encodeURIComponent(code) + "&state=" + encodeURIComponent(state));
    return true;
  }
  if (q.get("err")) {
    toast("Вход не удался: " + q.get("err"), true);
    history.replaceState(null, "", location.pathname);
  }
  return false;
}

async function resume() {
  const ms = localStorage.getItem("mrmines");
  if (ms) {
    try {
      const o = JSON.parse(ms);
      if (o.round) await mresume(o.round);
    } catch (e) { mreset(); }
  }
  const cs = localStorage.getItem("mrcrash");
  if (cs) {
    try {
      const o = JSON.parse(cs);
      if (o.round) await cresume(o.round);
    } catch (e) { creset(); }
  }
  const ss = localStorage.getItem("mrslots");
  if (ss) {
    try {
      const o = JSON.parse(ss);
      if (o.round && st.me && st.me.user) {
        st.sround = o.round;
        st.scommit = o.commit;
        st.sclient = o.client;
        st.sbet = o.bet;
        st.sopen = true;
        $("scommit").textContent = o.commit;
        $("sclient").textContent = o.client;
        $("sbet").value = String(o.bet);
        sgrid(true);
        $("smsg").textContent = "Выбери карточку. Ставка " + o.bet + " спишется с Margy ID при выборе.";
        $("sdeal").disabled = true;
      } else {
        localStorage.removeItem("mrslots");
      }
    } catch (e) { localStorage.removeItem("mrslots"); }
  }
}

async function loadseq() {
  let i = 0;
  const t = setInterval(() => {
    i = Math.min(i + 1, phrases.length - 2);
    $("loadtext").textContent = phrases[i];
  }, 900);
  const started = Date.now();
  let okload = true;
  try { await refresh(); } catch (e) {
    okload = false;
    clearInterval(t);
    if (e.data && e.data.fatal) { showfatal(e.message, e.data.raw); return; }
    toast(e.message, true);
  }
  if (okload) {
    await resume();
    if (st.kpage) await kload();
    await sellcheck();
  }
  const wait = Math.max(0, 2200 - (Date.now() - started));
  await new Promise(r => setTimeout(r, wait));
  clearInterval(t);
  $("loadtext").textContent = phrases[phrases.length - 1];
  await new Promise(r => setTimeout(r, 650));
  $("load").classList.add("out");
  setTimeout(() => {
    $("load").hidden = true;
    playEnter(document);
    inktabs(true);
  }, 400);
}

function bindall() {
  const logo = $("logo");
  logo.addEventListener("error", () => { logo.hidden = true; });
  if (logo.complete && logo.naturalWidth === 0) logo.hidden = true;
  $("fatalbtn").addEventListener("click", () => { location.reload(); });
  $("balchip").addEventListener("click", () => { openm("walletm"); wrefresh(); });
  $("setbtn").addEventListener("click", () => openm("setm"));
  $("polbtn").addEventListener("click", () => openm("policym"));
  $("pbtn").addEventListener("click", () => { openm("profilem"); wrefresh(); });
  $("invopen").addEventListener("click", () => { closem("profilem"); openm("invm"); invload(); });
  $("pclose").addEventListener("click", () => closem("profilem"));
  $("invclose").addEventListener("click", () => closem("invm"));
  $("prefresh").addEventListener("click", wrefresh);
  $("pout").addEventListener("click", dout);
  $("wclose").addEventListener("click", () => closem("walletm"));
  $("setclose").addEventListener("click", () => closem("setm"));
  $("polx").addEventListener("click", () => closem("policym"));
  document.querySelectorAll(".veil").forEach(v => {
    v.addEventListener("click", e => { if (e.target === v) v.hidden = true; });
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") document.querySelectorAll(".veil").forEach(v => { v.hidden = true; });
  });
  $("loginbtn").addEventListener("click", () => { location.href = "/api/auth/login?app=main"; });
  $("wlogin").addEventListener("click", () => { location.href = "/api/auth/login?app=main"; });
  $("klogin").addEventListener("click", () => { location.href = "/api/auth/login?app=main"; });
  $("kklogin").addEventListener("click", () => { location.href = "/api/auth/login?app=krunk"; });
  document.querySelectorAll("#nav .tab").forEach(el => {
    el.addEventListener("click", e => {
      const t = el.getAttribute("data-tab");
      if (t === "krunk") {
        if (st.kpage) e.preventDefault();
        return;
      }
      if (st.kpage) {
        e.preventDefault();
        location.href = t === "slots" ? "/" : "/?tab=" + t;
        return;
      }
      showtab(t);
    });
  });
  document.querySelectorAll(".qbtn").forEach(b => {
    b.addEventListener("click", () => {
      const id = b.getAttribute("data-bet");
      const v = b.getAttribute("data-val");
      if (v === "max") {
        if (!st.me || st.me.maxbet == null) {
          toast("Лимит ставки неизвестен", true);
          return;
        }
        $(id).value = String(st.me.maxbet);
        return;
      }
      $(id).value = v;
    });
  });
  $("speed").addEventListener("input", () => {
    const p = prefsload();
    p.sp = Number($("speed").value);
    localStorage.setItem("mrspeed", String(p.sp));
    prefsapply(p);
  });
  $("spring").addEventListener("input", () => {
    const p = prefsload();
    p.pr = Number($("spring").value);
    localStorage.setItem("mrspring", String(p.pr));
    prefsapply(p);
  });
  $("zoom").addEventListener("input", () => {
    const p = prefsload();
    p.z = Number($("zoom").value);
    localStorage.setItem("mrzoom", String(p.z));
    prefsapply(p);
  });
  $("inkt").addEventListener("click", () => {
    const p = prefsload();
    p.ink = !p.ink;
    localStorage.setItem("mrink", p.ink ? "1" : "0");
    prefsapply(p);
  });
  $("sdeal").addEventListener("click", deal);
  $("sagain").addEventListener("click", sreset);
  $("sverify").addEventListener("click", sver);
  $("mstart").addEventListener("click", mstart);
  $("mcash").addEventListener("click", mcash);
  $("mverify").addEventListener("click", mver);
  $("cstart").addEventListener("click", cstart);
  $("ccash").addEventListener("click", ccash);
  $("cverify").addEventListener("click", cver);
  $("wrefresh").addEventListener("click", wrefresh);
  $("kbetbtn").addEventListener("click", kbet);
  $("ksave").addEventListener("click", ksave);
  $("kpicbtn").addEventListener("click", kpic);
  $("ksell").addEventListener("click", ksell);
  $("kfinish").addEventListener("click", kfinish);
  $("kmark").addEventListener("click", kmark);
}

function init() {
  setTimeout(() => {
    if (!$("load").hidden && $("fatal").hidden) {
      $("load").classList.add("out");
      setTimeout(() => {
        $("load").hidden = true;
        playEnter(document);
      }, 400);
    }
  }, 12000);
  paint();
  prefsapply(prefsload());
  morphgo();
  if (authchk()) return;
  bindall();
  sgrid(false);
  mgrid(false);
  cnum(0, "");
  if (st.kpage) {
    showtab("krunk");
  } else {
    const q = new URLSearchParams(location.search);
    const t = q.get("tab");
    showtab(["slots", "mines", "crash"].includes(t) ? t : "slots");
  }
  setInterval(() => { if (st.tab === "krunk") ktick(); }, 1000);
  loadseq();
}

init()
