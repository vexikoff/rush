const gx = [];
let ga = 0;
let gd = false;
const gc = { page: "#1d241d", body: "#121612", rim: "#4da64c" };
let gi = false;

const gv = "attribute vec2 ap;varying vec2 uv;void main(){uv=ap*0.5+0.5;gl_Position=vec4(ap,0.0,1.0);}";

const gf = "precision mediump float;varying vec2 uv;uniform sampler2D tx;uniform sampler2D dp;uniform vec2 wh;uniform float mx;uniform float bo;uniform float op;uniform float la;void main(){vec2 dm=texture2D(dp,uv).rg-0.5;vec2 off=dm*mx*bo;vec2 suv=clamp(uv+off/wh,0.0,1.0);vec3 base=texture2D(tx,suv).rgb;float lum=dot(base,vec3(0.299,0.587,0.114));vec3 sat=mix(vec3(lum),base,1.25);vec2 n=normalize(dm+vec2(0.0001));float mg=length(dm)*2.0;vec3 ld=normalize(vec3(cos(la),sin(la),1.0));float nz=sqrt(max(0.0,1.0-dot(n,n)));vec3 n3=normalize(vec3(n,nz));float sp=pow(max(dot(n3,ld),0.0),24.0)*smoothstep(0.15,1.0,mg);vec3 col=mix(sat,vec3(1.0),sp*op);gl_FragColor=vec4(col,1.0);}";

const crm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const cl = (x, a, b) => Math.max(a, Math.min(b, x));

class spr {
  constructor(v, k, d) {
    this.v = this.t = v;
    this.x = 0;
    this.k = k;
    this.d = d;
  }
  u(s) {
    this.x += ((this.t - this.v) * this.k - this.x * this.d) * s;
    this.v += this.x * s;
  }
  ok() {
    return Math.abs(this.t - this.v) < 0.0001 && Math.abs(this.x) < 0.001;
  }
  sn() {
    this.v = this.t;
    this.x = 0;
  }
}

const sq = {
  cs: (x) => Math.pow(1 - Math.pow(1 - x, 4), 1 / 4)
};

function gsh(c, ty, src) {
  const s = c.createShader(ty);
  c.shaderSource(s, src);
  c.compileShader(s);
  return s;
}

function gpr(c) {
  const p = c.createProgram();
  const v = gsh(c, c.VERTEX_SHADER, gv);
  const f = gsh(c, c.FRAGMENT_SHADER, gf);
  c.attachShader(p, v);
  c.attachShader(p, f);
  c.linkProgram(p);
  c.deleteShader(v);
  c.deleteShader(f);
  return p;
}

function gtx(c) {
  const t = c.createTexture();
  c.bindTexture(c.TEXTURE_2D, t);
  c.texParameteri(c.TEXTURE_2D, c.TEXTURE_WRAP_S, c.CLAMP_TO_EDGE);
  c.texParameteri(c.TEXTURE_2D, c.TEXTURE_WRAP_T, c.CLAMP_TO_EDGE);
  c.texParameteri(c.TEXTURE_2D, c.TEXTURE_MIN_FILTER, c.LINEAR);
  c.texParameteri(c.TEXTURE_2D, c.TEXTURE_MAG_FILTER, c.LINEAR);
  return t;
}

function gm() {
  if (!gx.length) return;
  gd = true;
  gr();
}

function gr() {
  if (!ga && !crm) ga = requestAnimationFrame(glp);
}

function glp(ts) {
  const dt = Math.min(0.05, (ts - (glp.lt || ts)) / 1000);
  glp.lt = ts;
  const was = gd;
  let busy = false;
  for (const el of gx) {
    el.st(dt);
    if (was) el.od = true;
    if (el.p.fl.v !== el.flp) {
      el.od = true;
      el.flp = el.p.fl.v;
    }
    el.rn();
    if (!el.p.sc.ok() || !el.p.fl.ok() || !el.p.rb.ok() || !el.p.an.ok()) busy = true;
  }
  gd = false;
  if (busy || was) ga = requestAnimationFrame(glp);
  else {
    ga = 0;
    glp.lt = 0;
  }
}

class gs {
  constructor(b) {
    this.b = b;
    this.i = false;
    this.h = false;
    this.r = false;
    this.od = true;
    this.flp = -1;
    this.ini();
  }
  ini() {
    const wr = document.createElement("span");
    wr.className = "glx";
    while (this.b.firstChild) wr.appendChild(this.b.firstChild);
    const cv = document.createElement("canvas");
    cv.className = "glc";
    this.b.appendChild(cv);
    this.b.appendChild(wr);
    this.cv = cv;
    this.wr = wr;
    this.c = cv.getContext("webgl", { alpha: true, premultipliedAlpha: false, antialias: false, depth: false });
    if (!this.c) return;
    this.gl = this.c;
    this.pg = gpr(this.c);
    this.bf = this.c.createBuffer();
    this.c.bindBuffer(this.c.ARRAY_BUFFER, this.bf);
    this.c.bufferData(this.c.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), this.c.STATIC_DRAW);
    this.ap = this.c.getAttribLocation(this.pg, "ap");
    this.utx = this.c.getUniformLocation(this.pg, "tx");
    this.udp = this.c.getUniformLocation(this.pg, "dp");
    this.uwh = this.c.getUniformLocation(this.pg, "wh");
    this.umd = this.c.getUniformLocation(this.pg, "mx");
    this.ubo = this.c.getUniformLocation(this.pg, "bo");
    this.uop = this.c.getUniformLocation(this.pg, "op");
    this.ula = this.c.getUniformLocation(this.pg, "la");
    this.t1 = gtx(this.c);
    this.t2 = gtx(this.c);
    this.oc = document.createElement("canvas");
    this.octx = this.oc.getContext("2d");
    this.p = {
      sc: new spr(1, 150, 6),
      fl: new spr(0, 220, 18),
      rb: new spr(0.7, 90, 4),
      an: new spr(Math.PI / 3, 260, 26)
    };
    this.sz();
    this.hv();
    this.pr();
    if (window.ResizeObserver) {
      this.z = new ResizeObserver(() => this.rs());
      this.z.observe(this.b);
    }
    this.i = true;
    if (crm) {
      this.p.sc.sn();
      this.p.fl.sn();
      this.p.rb.sn();
      this.p.an.sn();
      this.flp = this.p.fl.v;
      this.rn();
      return;
    }
    gr();
  }
  sz() {
    const bb = this.b.getBoundingClientRect();
    const cs = getComputedStyle(this.b);
    const br = cs.borderRadius || "0px";
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.max(1, Math.round(bb.width));
    const bh = Math.max(1, Math.round(bb.height));
    const rd = br.includes("%") ? Math.min(bw, bh) / 2 : (parseFloat(br) || 0);
    this.rect = { x: bb.left, y: bb.top, w: bw, h: bh };
    this.cw = Math.round(bw * dpr);
    this.ch = Math.round(bh * dpr);
    this.dpr = dpr;
    this.rd = Math.round(rd * dpr);
    this.bz = Math.max(3, Math.round(Math.min(bw, bh) * 0.14 * dpr));
    this.th = Math.max(6, Math.round(Math.min(bw, bh) * 0.5 * dpr));
    this.sc = Math.max(4, Math.round(Math.min(bw, bh) * 0.5 * dpr));
    this.cv.width = this.cw;
    this.cv.height = this.ch;
    this.oc.width = this.cw;
    this.oc.height = this.ch;
    if (this.gl) this.mk();
    this.od = true;
  }
  rs() {
    if (!this.i) return;
    this.sz();
    gm();
  }
  mk() {
    const pm = this.d1(this.th, this.bz, sq.cs, 1.5);
    let mx = 0;
    for (const v of pm) mx = Math.max(mx, Math.abs(v));
    this.mx = mx || 1;
    const id = this.d2(this.cw, this.ch, this.rd, this.bz, this.mx, pm);
    this.gl.bindTexture(this.gl.TEXTURE_2D, this.t2);
    this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, id);
  }
  st(dt) {
    if (this.r) {
      this.p.sc.t = 0.97;
      this.p.fl.t = 1;
      this.p.rb.t = 1.4;
      this.p.an.t = -Math.PI * 4 / 3;
    } else if (this.h) {
      this.p.sc.t = 1.03;
      this.p.fl.t = 1;
      this.p.rb.t = 0.95;
      this.p.an.t = -Math.PI / 3;
    } else {
      this.p.sc.t = 1;
      this.p.fl.t = 0;
      this.p.rb.t = 0.7;
      this.p.an.t = Math.PI / 3;
    }
    const ss = [this.p.sc, this.p.fl, this.p.rb, this.p.an];
    let rm = dt;
    while (rm > 0) {
      const sd = Math.min(rm, 1 / 120);
      for (const s of ss) s.u(sd);
      rm -= sd;
    }
    let an = this.p.an.v % (Math.PI * 2);
    if (an > Math.PI) an -= Math.PI * 2;
    if (an < -Math.PI) an += Math.PI * 2;
    this.anv = an;
    const sc = Math.round(this.p.sc.v * 10000) / 10000;
    this.b.style.transform = sc === 1 ? "" : "scale(" + sc + ")";
  }
  bo() {
    const x = this.octx;
    const d = this.dpr;
    const r = this.rect;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, this.cw, this.ch);
    x.fillStyle = gc.page;
    x.fillRect(0, 0, this.cw, this.ch);
    x.setTransform(d, 0, 0, d, -r.x * d, -r.y * d);
    if (window.ikpath) {
      x.fillStyle = gc.body;
      x.fill(new Path2D(window.ikpath));
    }
    const fl = cl(this.p.fl.v, 0, 1);
    if (fl > 0.001) {
      x.fillStyle = gc.rim;
      x.fillRect(r.x, r.y + r.h * (1 - fl), r.w, r.h * fl);
    }
  }
  rn() {
    if (!this.gl) return;
    if (this.od) {
      this.bo();
      this.gl.bindTexture(this.gl.TEXTURE_2D, this.t1);
      this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, this.oc);
      this.od = false;
    }
    const c = this.gl;
    const dn = typeof window.gsdn === "number" ? window.gsdn : 0.5;
    c.viewport(0, 0, this.cw, this.ch);
    c.clearColor(0, 0, 0, 0);
    c.clear(c.COLOR_BUFFER_BIT);
    c.useProgram(this.pg);
    c.bindBuffer(c.ARRAY_BUFFER, this.bf);
    c.enableVertexAttribArray(this.ap);
    c.vertexAttribPointer(this.ap, 2, c.FLOAT, false, 0, 0);
    c.activeTexture(c.TEXTURE0);
    c.bindTexture(c.TEXTURE_2D, this.t1);
    c.uniform1i(this.utx, 0);
    c.activeTexture(c.TEXTURE1);
    c.bindTexture(c.TEXTURE_2D, this.t2);
    c.uniform1i(this.udp, 1);
    c.uniform2f(this.uwh, this.cw, this.ch);
    c.uniform1f(this.umd, this.mx);
    c.uniform1f(this.ubo, this.sc * this.p.rb.v * (0.6 + dn * 0.9));
    c.uniform1f(this.uop, 0.55);
    c.uniform1f(this.ula, this.anv === undefined ? Math.PI / 3 : this.anv);
    c.drawArrays(c.TRIANGLE_STRIP, 0, 4);
  }
  hv() {
    this.b.addEventListener("mouseenter", () => {
      this.h = true;
      gr();
    });
    this.b.addEventListener("mouseleave", () => {
      this.h = false;
      gr();
    });
  }
  pr() {
    this.b.addEventListener("pointerdown", () => {
      this.r = true;
      gr();
    });
    window.addEventListener("pointerup", () => {
      if (this.r) {
        this.r = false;
        gr();
      }
    });
  }
  d1(th, bz, sf, ix, n) {
    n = n || 96;
    const et = 1 / ix;
    const rr = (nx, ny) => {
      const d = ny;
      const k = 1 - et * et * (1 - d * d);
      if (k < 0) return null;
      const ks = Math.sqrt(k);
      return [-(et * d + ks) * nx, et - (et * d + ks) * ny];
    };
    const o = [];
    for (let i = 0; i < n; i++) {
      const x = i / n;
      const y = sf(x);
      const dx = x < 1 ? 0.0001 : -0.0001;
      const y2 = sf(Math.max(0, Math.min(1, x + dx)));
      const dv = (y2 - y) / dx;
      const mg = Math.sqrt(dv * dv + 1);
      const nr = [-dv / mg, -1 / mg];
      const rf = rr(nr[0], nr[1]);
      if (!rf) o.push(0);
      else {
        const rh = y * bz + th;
        o.push(rf[0] * (rh / rf[1]));
      }
    }
    return o;
  }
  d2(cw, ch, rd, bz, mx, pm) {
    const id = new ImageData(cw, ch);
    for (let i = 0; i < id.data.length; i += 4) {
      id.data[i] = 128;
      id.data[i + 1] = 128;
      id.data[i + 2] = 0;
      id.data[i + 3] = 255;
    }
    const r2 = rd * rd;
    const rp2 = (rd + 1) * (rd + 1);
    const rb2 = Math.max(0, (rd - bz) * (rd - bz));
    const wb = cw - rd * 2;
    const hb = ch - rd * 2;
    for (let y1 = 0; y1 < ch; y1++) {
      for (let x1 = 0; x1 < cw; x1++) {
        const ix = (y1 * cw + x1) * 4;
        const ls = x1 < rd;
        const rs = x1 >= cw - rd;
        const ts = y1 < rd;
        const bs = y1 >= ch - rd;
        const xx = ls ? x1 - rd : rs ? x1 - rd - wb : 0;
        const yy = ts ? y1 - rd : bs ? y1 - rd - hb : 0;
        const dc = xx * xx + yy * yy;
        if (dc <= rp2 && dc >= rb2) {
          const op = dc < r2 ? 1 : 1 - (Math.sqrt(dc) - Math.sqrt(r2)) / (Math.sqrt(rp2) - Math.sqrt(r2));
          const df = Math.sqrt(dc);
          const ds = rd - df;
          const co = df > 0 ? xx / df : 0;
          const si = df > 0 ? yy / df : 0;
          const br = Math.max(0, Math.min(1, ds / bz));
          const bi = Math.floor(br * pm.length);
          const di = pm[Math.max(0, Math.min(bi, pm.length - 1))] || 0;
          const ddx = mx > 0 ? (-co * di) / mx : 0;
          const ddy = mx > 0 ? (-si * di) / mx : 0;
          id.data[ix] = Math.max(0, Math.min(255, 128 + ddx * 127 * op));
          id.data[ix + 1] = Math.max(0, Math.min(255, 128 + ddy * 127 * op));
          id.data[ix + 2] = 0;
          id.data[ix + 3] = 255;
        }
      }
    }
    return id;
  }
}

window.gs = {
  init() {
    if (gi) return;
    gi = true;
    const cs = getComputedStyle(document.documentElement);
    const gv2 = (n, d) => {
      const v = cs.getPropertyValue(n).trim();
      return v || d;
    };
    gc.page = gv2("--page", "#1d241d");
    gc.body = gv2("--body", "#121612");
    gc.rim = gv2("--rim", "#4da64c");
    const ids = ["balchip", "setbtn", "pbtn", "loginbtn"];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el && !el.dataset.gs) {
        el.dataset.gs = "1";
        gx.push(new gs(el));
      }
    }
    gm();
  },
  mark() {
    gm();
  },
  dense(v) {
    window.gsdn = cl(v / 100, 0, 1);
    if (gi) gm();
  }
};
