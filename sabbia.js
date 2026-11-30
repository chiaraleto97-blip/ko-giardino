/* Kō – giardino di sabbia (karesansui): si tracciano con il dito i solchi del rastrello.
   La sabbia è una mappa di altezze disegnata su un canvas 2D; WebGL la illumina come un rilievo vero
   (solchi, ombre, brillii, pietre con il muschio). Tutto locale, nessuna libreria. */
'use strict';

let ZEN = null;
const ZB = 118;                                  // livello della sabbia piatta (0-255)
const ZEN_LUCI = {
  mattino: { L: [-0.52, -0.62, 0.62], sun: [0.98, 0.94, 0.86], amb: [0.56, 0.57, 0.62], sand: [0.94, 0.9, 0.82], night: 0 },
  tramonto: { L: [0.8, -0.42, 0.34], sun: [1.16, 0.88, 0.66], amb: [0.47, 0.43, 0.5], sand: [0.94, 0.875, 0.79], night: 0.2 },
  luna: { L: [-0.3, -0.72, 0.6], sun: [0.66, 0.71, 0.82], amb: [0.2, 0.22, 0.29], sand: [0.86, 0.86, 0.86], night: 1 }
};
const ZEN_ORDINE = ['mattino', 'tramonto', 'luna'];
const ZEN_TOOLS = {                               // denti, distanza tra i denti (px), profondità
  r5: { tines: 5, per: 7.5, amp: 19 },
  r3: { tines: 3, per: 10, amp: 22 },
  stick: { tines: 1, per: 9, amp: 26 }
};
const ZIC = {
  r5: '<svg viewBox="0 0 32 32"><path d="M5 11h22M8 11v12M12.5 11v12M16 11v12M19.5 11v12M24 11v12M16 11V3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  r3: '<svg viewBox="0 0 32 32"><path d="M8 11h16M9 11v12M16 11v12M23 11v12M16 11V3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  stick: '<svg viewBox="0 0 32 32"><path d="M9 26L24 5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="8" cy="27.5" r="2" fill="currentColor"/></svg>',
  pietra: '<svg viewBox="0 0 32 32"><ellipse cx="16" cy="18" rx="11" ry="7.5" fill="currentColor"/><path d="M9 15c3-3 9-4 13-1" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  liscia: '<svg viewBox="0 0 32 32"><path d="M4 10c4-3 8 3 12 0s8 3 12 0M4 17c4-3 8 3 12 0s8 3 12 0M4 24c4-3 8 3 12 0s8 3 12 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  mattino: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="6" fill="currentColor"/><path d="M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M6.8 25.2l2.8-2.8M22.4 9.6l2.8-2.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  tramonto: '<svg viewBox="0 0 32 32"><path d="M8 21a8 8 0 0 1 16 0z" fill="currentColor"/><path d="M3 24h26M16 6v4M7 10l2.5 2.5M25 10l-2.5 2.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  luna: '<svg viewBox="0 0 32 32"><path d="M21 5a11 11 0 1 0 6 18A9 9 0 0 1 21 5z" fill="currentColor"/></svg>',
  suono: '<svg viewBox="0 0 32 32"><path d="M5 12h5l7-6v20l-7-6H5z" fill="currentColor"/><path d="M21 11c2 2.5 2 7.5 0 10M24.5 8c4 4.5 4 11.5 0 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  muto: '<svg viewBox="0 0 32 32"><path d="M5 12h5l7-6v20l-7-6H5z" fill="currentColor"/><path d="M21 12l7 8M28 12l-7 8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'
};

/* ───────── shader ───────── */
const ZEN_VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const ZEN_FS = `precision highp float;
varying vec2 v;
uniform sampler2D uT; uniform vec2 uTex; uniform vec3 uL, uSun, uAmb, uSand; uniform float uKh, uKs, uNight;
float hs(vec2 p){ vec4 t=texture2D(uT,p); return t.r*uKh + smoothstep(.6,.85,t.g)*max(t.r-.46,0.)*uKs; }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
void main(){
  float m=texture2D(uT,v).g;
  float h0=hs(v);
  float hx1=hs(v+vec2(uTex.x,0.)), hx0=hs(v-vec2(uTex.x,0.)), hy1=hs(v+vec2(0.,uTex.y)), hy0=hs(v-vec2(0.,uTex.y));
  vec3 n=normalize(vec3((hx0-hx1)*.5,(hy0-hy1)*.5,1.));
  float stone=smoothstep(.6,.85,m), moss=smoothstep(.18,.34,m)*(1.-stone);
  vec2 sp=gl_FragCoord.xy;
  float g=hash(floor(sp)), g2=hash(floor(sp)+17.3);
  vec3 L=normalize(uL);
  vec3 nn=normalize(n+vec3((g-.5)*.22,(g2-.5)*.22,0.)*(1.-stone*.75));
  float dif=max(dot(nn,L),0.);
  vec2 d=normalize(L.xy); float tA=L.z/length(L.xy); float sh=1.;
  for(int i=1;i<=14;i++){ float dist=float(i)*1.7; float hq=hs(v+d*dist*uTex); sh=min(sh,1.-clamp((hq-(h0+dist*tA))*.45,0.,1.)); }
  sh=mix(.32,1.,sh);
  float lap=(hx1+hx0+hy1+hy0)*.25-h0; float ao=1.-clamp(lap*.38,0.,.32);
  float big=vn(v*7.)*.6+vn(v*23.)*.4;
  vec3 sand=uSand*(.93+.07*big)*(.9+.1*g);
  vec3 stc=vec3(.53,.51,.48)*(.72+.38*vn(v*55.+3.))*(.92+.08*g);
  stc=mix(stc,vec3(.36,.41,.33),smoothstep(.55,.8,vn(v*26.))*.35);
  vec3 msc=vec3(.31,.39,.2)*(.6+.5*g2)*(.85+.3*vn(v*90.));
  vec3 col=mix(mix(sand,stc,stone),msc,moss);
  vec3 lit=col*(uAmb*ao+uSun*dif*sh);
  float spark=step(.9962,hash(floor(sp*.7)))*(1.-stone)*(1.-moss)*smoothstep(.55,.9,dif)*sh;
  lit+=uSun*spark*.6;
  vec3 r=reflect(-L,nn); lit+=uSun*pow(max(r.z,0.),22.)*.2*stone*sh;
  vec2 c=v-.5; lit*=1.-(.26+uNight*.3)*dot(c,c)*2.2;
  gl_FragColor=vec4(lit,1.);
}`;

/* ───────── pennelli: profilo del rastrello e pietre ───────── */
function zenStamp(tool, hs) {
  const T = ZEN_TOOLS[tool], per = T.per * hs, W = Math.ceil(T.tines * per), L = Math.max(4, Math.round(4 * hs)), pad = Math.ceil(per * 0.35);
  const c = document.createElement('canvas'); c.width = L; c.height = W + 2 * pad;
  const x = c.getContext('2d'), im = x.createImageData(L, W + 2 * pad), D = im.data;
  for (let j = 0; j < W + 2 * pad; j++) {
    const yy = j - pad, u = yy / per;
    let val = ZB - T.amp * Math.cos(2 * Math.PI * (u - 0.5));
    if (yy < 0 || yy > W) val = ZB + T.amp * (1 - Math.min(1, Math.abs(yy < 0 ? yy : yy - W) / pad)) * 0.7; // sabbia spinta ai lati
    const e = yy < 0 ? 1 - (-yy / pad) : yy > W ? 1 - (yy - W) / pad : 1;
    const aA = Math.max(0, Math.min(1, e)) ** 1.5;
    for (let i = 0; i < L; i++) {
      const a = aA * Math.sin(Math.PI * (i + 0.5) / L), k = (j * L + i) * 4;
      D[k] = D[k + 1] = D[k + 2] = Math.max(0, Math.min(255, val)); D[k + 3] = a * 255;
    }
  }
  x.putImageData(im, 0, 0);
  return { c, W, L, half: (W + 2 * pad) / 2, per };
}
function zenRng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function zenStone(x, y, r, seed) {
  const rnd = zenRng(seed), pad = r * 0.75, S = Math.ceil(2 * (r + pad)), cx = S / 2, cy = S / 2;
  const hc = document.createElement('canvas'), mc = document.createElement('canvas'); hc.width = hc.height = mc.width = mc.height = S;
  const h = hc.getContext('2d'), m = mc.getContext('2d');
  h.globalCompositeOperation = m.globalCompositeOperation = 'lighten';
  const rot = rnd() * Math.PI, sx = 0.78 + rnd() * 0.22;
  const dome = pk => { const st = []; for (let k = 0; k <= 12; k++) { const o = k / 12 * 0.97; st.push([o, ZB + 3 + (pk - ZB - 3) * Math.sqrt(1 - (o / 0.97) ** 2)]); } st.push([1, -1]); return st; };
  for (let b = 0; b < 4; b++) {
    const a = rnd() * Math.PI * 2, dd = b ? rnd() * r * 0.35 : 0, br = b ? r * (0.45 + rnd() * 0.3) : r, pk = b ? 200 + rnd() * 30 : 232 + rnd() * 20;
    const bx = cx + Math.cos(a) * dd, by = cy + Math.sin(a) * dd * sx;
    for (const [ctx, stops] of [[h, dome(pk)], [m, [[0, 255], [0.88, 255], [0.97, 0], [1, -1]]]]) {
      ctx.save(); ctx.translate(bx, by); ctx.rotate(rot); ctx.scale(1, sx);
      const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, br);
      stops.forEach(([o, v]) => gr.addColorStop(o, v < 0 ? 'rgba(0,0,0,0)' : `rgb(${v | 0},${v | 0},${v | 0})`));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, br, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }
  const mossDir = rnd() * Math.PI * 2;
  for (let k = 0; k < 320; k++) {
    const a = rnd() * Math.PI * 2; if (Math.cos(a - mossDir) < 0.1 && rnd() < 0.85) continue;
    const rr = r * (0.86 + rnd() * rnd() * 0.32), dr = r * (0.018 + rnd() * 0.035), px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * (0.85 + sx * 0.15);
    const v = ZB + 8 + rnd() * 12;
    h.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`; h.beginPath(); h.arc(px, py, dr, 0, Math.PI * 2); h.fill();
    m.fillStyle = 'rgb(92,92,92)'; m.beginPath(); m.arc(px, py, dr * 1.15, 0, Math.PI * 2); m.fill();
  }
  return { x, y, r, S, hc, mc, seed };
}

/* ───────── il giardino ───────── */
function openZen() {
  if (ZEN) return;
  const el = document.createElement('div'); el.className = 'zen';
  el.innerHTML = `<div class="zen-sand"><canvas class="zen-gl"></canvas><div class="zen-edge"></div></div>
    <button class="zen-x" aria-label="Chiudi">✕</button>
    <div class="zen-cap"><b>Traccia con il dito</b><span>respira piano</span></div>
    <div class="zen-bar wood" role="toolbar">
      ${['r5', 'r3', 'stick', 'pietra'].map(t => `<button data-zt="${t}" class="${t === 'r5' ? 'on' : ''}" aria-label="${{ r5: 'Rastrello largo', r3: 'Rastrello', stick: 'Bastoncino', pietra: 'Pietra' }[t]}">${ZIC[t]}</button>`).join('')}
      <span class="zen-sep"></span>
      <button data-za="liscia" aria-label="Liscia la sabbia">${ZIC.liscia}</button>
      <button data-za="luce" aria-label="Luce"></button>
      <button data-za="suono" aria-label="Suono"></button>
    </div>`;
  document.body.appendChild(el); document.body.classList.add('zen-open');
  const cv = el.querySelector('.zen-gl');
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false });
  if (!gl) { el.remove(); document.body.classList.remove('zen-open'); toast('Questo browser non riesce a disegnare la sabbia (WebGL non disponibile).'); return; }
  const ora = new Date().getHours() + new Date().getMinutes() / 60;
  const luce = ora >= 20 || ora < 6.5 ? 'luna' : ora >= 17 ? 'tramonto' : 'mattino';
  ZEN = { el, cv, gl, tool: 'r5', ptr: new Map(), anims: [], stones: [], luce, L: JSON.parse(JSON.stringify(ZEN_LUCI[luce])), Lfrom: null, Lt: 1, need: true, raf: 0, timers: [], sound: S.settings.sound !== false, snd: null };
  history.pushState({ v: UI.view, zen: 1 }, '', location.pathname);
  zenGLInit(); zenBuild(true); zenBar(); zenWire();
  ZEN.raf = requestAnimationFrame(zenFrame);
  if (ZEN.sound) zenSoundOn();
  zenLeaves();
  ZEN.timers.push(setTimeout(() => ZEN?.el.querySelector('.zen-cap')?.classList.add('fade'), 4200));
}
function closeZen(fromPop) {
  if (!ZEN) return;
  const z = ZEN; ZEN = null;
  cancelAnimationFrame(z.raf); z.timers.forEach(t => { clearTimeout(t); clearInterval(t); });
  zenSoundOff(z); window.removeEventListener('resize', z.onResize);
  z.el.classList.add('closing'); document.body.classList.remove('zen-open');
  setTimeout(() => { z.gl.getExtension('WEBGL_lose_context')?.loseContext(); z.el.remove(); }, 380);
  if (!fromPop && history.state?.zen) history.back();
}
function zenGLInit() {
  const gl = ZEN.gl, sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, ZEN_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, ZEN_FS)); gl.linkProgram(pr); gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
  ZEN.u = {}; ['uT', 'uTex', 'uL', 'uSun', 'uAmb', 'uSand', 'uKh', 'uKs', 'uNight'].forEach(n => ZEN.u[n] = gl.getUniformLocation(pr, n));
}
/* costruisce sabbia e pietre (all'apertura e quando cambia la misura dello schermo) */
function zenBuild(first) {
  const z = ZEN, r = z.cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  const W = Math.max(50, Math.round(r.width)), H = Math.max(50, Math.round(r.height));
  const gd = Math.min(dpr, 1.75), hs = Math.min(dpr, 1.5);
  z.cv.width = Math.round(W * gd); z.cv.height = Math.round(H * gd);
  z.css = { W, H }; z.hs = hs; z.hw = Math.round(W * hs); z.hh = Math.round(H * hs);
  z.h = document.createElement('canvas'); z.h.width = z.hw; z.h.height = z.hh; z.hx = z.h.getContext('2d', { willReadFrequently: true });
  z.m = document.createElement('canvas'); z.m.width = z.hw; z.m.height = z.hh; z.mx = z.m.getContext('2d', { willReadFrequently: true });
  z.mx.fillStyle = '#000'; z.mx.fillRect(0, 0, z.hw, z.hh);
  z.stamps = { r5: zenStamp('r5', hs), r3: zenStamp('r3', hs), stick: zenStamp('stick', hs) };
  zenLines(0, 0, z.hw, z.hh);
  // pietre: quelle di prima (in proporzione) o una composizione iniziale
  const old = z.stones.map(s => ({ fx: s.fx, fy: s.fy, fr: s.fr, seed: s.seed }));
  z.stones = [];
  const mn = Math.min(W, H) * hs, land = W > H;
  const base = old.length ? old : (land
    ? [{ fx: .24, fy: .38, fr: .085 }, { fx: .63, fy: .63, fr: .06 }, { fx: .83, fy: .3, fr: .045 }]
    : [{ fx: .3, fy: .27, fr: .1 }, { fx: .7, fy: .53, fr: .075 }, { fx: .36, fy: .78, fr: .055 }]).map((s, i) => ({ ...s, seed: s.seed || 1000 + i * 77 + Math.floor(Math.random() * 999) }));
  base.forEach((s, i) => zenAddStone(s.fx * z.hw, s.fy * z.hh, s.fr * mn, s.seed, first ? 500 + i * 900 : 0));
  z.full = true; z.need = true;
  if (first) z.onResize = () => { clearTimeout(z.rt); z.rt = setTimeout(() => { if (ZEN === z) zenBuild(false); }, 260); }, window.addEventListener('resize', z.onResize);
}
/* righe parallele leggermente ondulate (il disegno classico) */
function zenLines(x0, y0, x1, y1) {
  const z = ZEN; x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(z.hw, Math.ceil(x1)); y1 = Math.min(z.hh, Math.ceil(y1));
  const w = x1 - x0, h = y1 - y0; if (w <= 0 || h <= 0) return;
  const T = ZEN_TOOLS.r5, per = T.per * z.hs, amp = 5 * z.hs, lam = 170 * z.hs, im = z.hx.createImageData(w, h), D = im.data;
  for (let x = 0; x < w; x++) {
    const off = amp * Math.sin((x + x0) / lam * 2 * Math.PI) + amp * 0.5 * Math.sin((x + x0) / (lam * 2.7));
    for (let y = 0; y < h; y++) {
      const val = ZB - T.amp * Math.cos(2 * Math.PI * ((y + y0 + off) / per - 0.5)), k = (y * w + x) * 4;
      D[k] = D[k + 1] = D[k + 2] = val; D[k + 3] = 255;
    }
  }
  z.hx.putImageData(im, x0, y0);
  zenStonesIn(x0, y0, x1, y1);
  zenDirty(x0, y0, x1, y1);
}
function zenDirty(x0, y0, x1, y1) {
  const z = ZEN, d = z.dirty;
  z.dirty = d ? [Math.min(d[0], x0), Math.min(d[1], y0), Math.max(d[2], x1), Math.max(d[3], y1)] : [x0, y0, x1, y1];
  z.need = true;
}
function zenStonesIn(x0, y0, x1, y1) {
  const z = ZEN; z.hx.globalCompositeOperation = 'lighten';
  z.stones.forEach(s => { if (s.x + s.S / 2 > x0 && s.x - s.S / 2 < x1 && s.y + s.S / 2 > y0 && s.y - s.S / 2 < y1) z.hx.drawImage(s.hc, s.x - s.S / 2, s.y - s.S / 2); });
  z.hx.globalCompositeOperation = 'source-over';
}
function zenStampAt(st, x, y, ang, alpha) {
  const z = ZEN, c = Math.cos(ang), s = Math.sin(ang);
  z.hx.globalAlpha = alpha; z.hx.setTransform(c, s, -s, c, x, y);
  z.hx.drawImage(st.c, -st.L / 2, -st.half);
  z.hx.setTransform(1, 0, 0, 1, 0, 0); z.hx.globalAlpha = 1;
  const R = st.half + st.L;
  zenDirty(x - R, y - R, x + R, y + R);
}
function zenAddStone(x, y, r, seed, delay = 0) {
  const z = ZEN, s = zenStone(x, y, r, seed);
  s.fx = x / z.hw; s.fy = y / z.hh; s.fr = r / (Math.min(z.css.W, z.css.H) * z.hs);
  z.stones.push(s);
  const rings = () => {
    z.mx.globalCompositeOperation = 'lighten'; z.mx.drawImage(s.mc, x - s.S / 2, y - s.S / 2); z.mx.globalCompositeOperation = 'source-over';
    const st = z.stamps.r5, n = r > 40 * z.hs ? 2 : 1;
    for (let k = 0; k < n; k++) z.anims.push(zenRingAnim(s, r * 1.02 + st.W / 2 + st.per * 0.3 + k * st.W, 520 + k * 260, k * 160));
  };
  if (delay) z.anims.push(zenWait(delay, () => { zenStonesIn(x - s.S, y - s.S, x + s.S, y + s.S); zenDirty(x - s.S, y - s.S, x + s.S, y + s.S); rings(); }));
  else { zenStonesIn(x - s.S, y - s.S, x + s.S, y + s.S); zenDirty(x - s.S, y - s.S, x + s.S, y + s.S); rings(); }
  return s;
}
function zenWait(ms, fn) { const t0 = performance.now(); return now => { if (now - t0 < ms) return true; fn(); return false; }; }
function zenRingAnim(s, R, dur, delay) {
  const z = ZEN, st = z.stamps.r5, t0 = performance.now() + delay, a0 = Math.random() * Math.PI * 2, step = 1.4 * z.hs / R;
  let a = a0;
  return now => {
    if (!ZEN || !z.stones.includes(s)) return false;
    if (now < t0) return true;
    const t = Math.min(1, (now - t0) / dur), end = a0 + (Math.PI * 2 + 0.25) * (1 - (1 - t) ** 2);
    for (; a < end; a += step) zenStampAt(st, s.x + Math.cos(a) * R, s.y + Math.sin(a) * R, a + Math.PI / 2, 0.7);
    if (t >= 1) { zenStonesIn(s.x - R - st.W, s.y - R - st.W, s.x + R + st.W, s.y + R + st.W); return false; }
    return true;
  };
}
/* togliere una pietra: si rifà la sabbia lì sotto */
function zenRemoveStone(s) {
  const z = ZEN, R = s.S / 2 + z.stamps.r5.W * 3.4;
  z.stones = z.stones.filter(x => x !== s);
  z.mx.fillStyle = '#000'; z.mx.fillRect(s.x - s.S / 2, s.y - s.S / 2, s.S, s.S);
  z.mx.globalCompositeOperation = 'lighten'; z.stones.forEach(o => z.mx.drawImage(o.mc, o.x - o.S / 2, o.y - o.S / 2)); z.mx.globalCompositeOperation = 'source-over';
  zenLines(s.x - R, s.y - R, s.x + R, s.y + R);
}
/* liscia: un'onda che ripassa le righe dall'alto in basso, poi i cerchi attorno alle pietre */
function zenSmooth() {
  const z = ZEN, band = Math.ceil(z.hh / 38); let y = 0;
  z.anims = z.anims.filter(a => !a.ring);
  const an = () => { if (ZEN !== z) return false; zenLines(0, y, z.hw, y + band); y += band; if (y < z.hh) return true; z.stones.forEach((s, i) => { const st = z.stamps.r5, n = s.r > 40 * z.hs ? 2 : 1; for (let k = 0; k < n; k++) z.anims.push(zenRingAnim(s, s.r * 1.02 + st.W / 2 + st.per * 0.3 + k * st.W, 520 + k * 260, i * 300 + k * 160)); }); return false; };
  z.anims.push(an); zenSound('swish');
}

/* ───────── disegno ───────── */
function zenUpload() {
  const z = ZEN, gl = z.gl;
  let x0, y0, x1, y1;
  if (z.full) { x0 = 0; y0 = 0; x1 = z.hw; y1 = z.hh; } else if (z.dirty) [x0, y0, x1, y1] = z.dirty; else return;
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(z.hw, Math.ceil(x1)); y1 = Math.min(z.hh, Math.ceil(y1));
  const w = x1 - x0, h = y1 - y0; z.dirty = null;
  if (w <= 0 || h <= 0) { z.full = false; return; }
  const Hd = z.hx.getImageData(x0, y0, w, h).data, Md = z.mx.getImageData(x0, y0, w, h).data, n = w * h * 4;
  if (!z.buf || z.buf.length < n) z.buf = new Uint8Array(n);
  const B = z.buf;
  for (let i = 0; i < n; i += 4) { B[i] = Hd[i]; B[i + 1] = Md[i]; B[i + 2] = 0; B[i + 3] = 255; }
  if (z.full) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, B.subarray(0, n)); z.full = false; }
  else gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, B.subarray(0, n));
}
function zenFrame(now) {
  const z = ZEN; if (!z) return;
  const cur = z.anims; z.anims = []; const keep = cur.filter(a => a(now)); z.anims = keep.concat(z.anims);
  if (z.Lfrom) {   // passaggio morbido da una luce all'altra
    const t = Math.min(1, (now - z.Lt) / 1400), e = t * t * (3 - 2 * t), A = z.Lfrom, Bt = ZEN_LUCI[z.luce];
    const mix = (a, b) => a.map((v, i) => v + (b[i] - v) * e);
    z.L = { L: mix(A.L, Bt.L), sun: mix(A.sun, Bt.sun), amb: mix(A.amb, Bt.amb), sand: mix(A.sand, Bt.sand), night: A.night + (Bt.night - A.night) * e };
    if (t >= 1) z.Lfrom = null; z.need = true;
  }
  if (z.need) {
    z.need = false; zenUpload();
    const gl = z.gl, u = z.u, Lc = z.L;
    gl.viewport(0, 0, z.cv.width, z.cv.height);
    gl.uniform1i(u.uT, 0); gl.uniform2f(u.uTex, 1 / z.hw, 1 / z.hh);
    gl.uniform3fv(u.uL, Lc.L); gl.uniform3fv(u.uSun, Lc.sun); gl.uniform3fv(u.uAmb, Lc.amb); gl.uniform3fv(u.uSand, Lc.sand);
    gl.uniform1f(u.uKh, 15 * z.hs / 1.5); gl.uniform1f(u.uKs, 70 * z.hs / 1.5); gl.uniform1f(u.uNight, Lc.night);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    z.el.dataset.luce = z.luce;
  }
  z.raf = requestAnimationFrame(zenFrame);
}

/* ───────── dita sulla sabbia ───────── */
function zenWire() {
  const z = ZEN, cv = z.cv;
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * z.hs, (e.clientY - r.top) * z.hs]; };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); cv.setPointerCapture?.(e.pointerId);
    z.el.querySelector('.zen-cap')?.classList.add('fade');
    const [x, y] = pos(e);
    if (z.tool === 'pietra') {
      const hit = z.stones.find(s => Math.hypot(s.x - x, s.y - y) < s.r * 1.1);
      if (hit) { zenRemoveStone(hit); zenSound('sand'); return; }
      if (z.stones.length >= 9) { toast('Il giardino ha già nove pietre: toccane una per toglierla.'); return; }
      const mn = Math.min(z.css.W, z.css.H) * z.hs;
      zenAddStone(x, y, mn * (0.045 + Math.random() * 0.05), Math.floor(Math.random() * 1e6));
      zenSound('stone'); navigator.vibrate?.(12);
      return;
    }
    z.ptr.set(e.pointerId, { x, y, mx: x, my: y, ang: null, t: performance.now(), sp: 0 });
  });
  cv.addEventListener('pointermove', e => {
    const p = z.ptr.get(e.pointerId); if (!p) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of (evs.length ? evs : [e])) zenRake(p, ...pos(ev));
  });
  const end = e => { z.ptr.delete(e.pointerId); if (!z.ptr.size) zenRakeSound(0); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('lostpointercapture', end);
  z.el.querySelector('.zen-x').onclick = () => closeZen();
  z.el.querySelector('.zen-bar').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.zt) { z.tool = b.dataset.zt; z.el.querySelectorAll('[data-zt]').forEach(x => x.classList.toggle('on', x === b)); return; }
    const a = b.dataset.za;
    if (a === 'liscia') zenSmooth();
    if (a === 'luce') { z.Lfrom = JSON.parse(JSON.stringify(z.L)); z.luce = ZEN_ORDINE[(ZEN_ORDINE.indexOf(z.luce) + 1) % 3]; z.Lt = performance.now(); zenBar(); }
    if (a === 'suono') { z.sound = !z.sound; if (z.sound) zenSoundOn(); else zenSoundOff(z); zenBar(); }
  });
}
function zenRake(p, x, y) {
  const z = ZEN, st = z.stamps[z.tool]; if (!st) return;
  const mx = (p.x + x) / 2, my = (p.y + y) / 2, d = Math.hypot(mx - p.mx, my - p.my);
  const now = performance.now(), dt = Math.max(1, now - p.t); p.sp = p.sp * 0.8 + (Math.hypot(x - p.x, y - p.y) / z.hs / dt) * 0.2; p.t = now;
  if (d >= 0.6) {
    const n = Math.max(1, Math.ceil(d / (1.3 * z.hs)));
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t;
      const bx = u * u * p.mx + 2 * u * t * p.x + t * t * mx, by = u * u * p.my + 2 * u * t * p.y + t * t * my;
      const dx = 2 * u * (p.x - p.mx) + 2 * t * (mx - p.x), dy = 2 * u * (p.y - p.my) + 2 * t * (my - p.y);
      if (dx * dx + dy * dy < 1e-6) continue;
      let a = Math.atan2(dy, dx);
      if (p.ang == null) p.ang = a;
      let df = a - p.ang; df = Math.atan2(Math.sin(df), Math.cos(df)); p.ang += df * 0.45;
      zenStampAt(st, bx, by, p.ang, 0.8);
    }
    zenStonesIn(Math.min(p.mx, mx) - st.half * 2, Math.min(p.my, my) - st.half * 2, Math.max(p.mx, mx) + st.half * 2, Math.max(p.my, my) + st.half * 2);
    p.mx = mx; p.my = my;
  }
  p.x = x; p.y = y;
  zenRakeSound(Math.min(0.16, p.sp * 0.11));
}
function zenBar() {
  const z = ZEN; if (!z) return;
  z.el.querySelector('[data-za="luce"]').innerHTML = ZIC[z.luce];
  z.el.querySelector('[data-za="suono"]').innerHTML = z.sound ? ZIC.suono : ZIC.muto;
}

/* ───────── suoni: sabbia che fruscia, vento, il bambù dello shishi-odoshi ───────── */
function zenSoundOn() {
  const z = ZEN, ac = audio(); if (!z || !ac || z.snd) return;
  const len = ac.sampleRate * 2, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); let l = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; l = (l + 0.04 * w) / 1.04; d[i] = w * 0.5 + l * 2.5; }
  const mk = (type, f, q, g0) => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = Math.random(); const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = g0; s.connect(fl); fl.connect(g); g.connect(ac.destination); s.start(); return { s, g, fl }; };
  z.snd = { ac, rake: mk('bandpass', 1700, 0.55, 0), wind: mk('lowpass', 320, 0.3, 0) };
  z.snd.wind.g.gain.setTargetAtTime(0.06, ac.currentTime, 1.5);
  const knockLoop = () => { if (ZEN !== z || !z.snd) return; zenSound('bambu'); z.knock = setTimeout(knockLoop, 24000 + Math.random() * 16000); };
  z.knock = setTimeout(knockLoop, 9000); z.timers.push(z.knock);
}
function zenSoundOff(z) {
  if (!z?.snd) return;
  const { ac, rake, wind } = z.snd; clearTimeout(z.knock);
  [rake, wind].forEach(n => { n.g.gain.setTargetAtTime(0, ac.currentTime, 0.15); setTimeout(() => { try { n.s.stop(); } catch (e) { } }, 600); });
  z.snd = null;
}
function zenRakeSound(v) { const s = ZEN?.snd; if (!s) return; s.rake.g.gain.setTargetAtTime(v, s.ac.currentTime, v ? 0.04 : 0.12); s.rake.fl.frequency.setTargetAtTime(1300 + v * 5000, s.ac.currentTime, 0.1); }
function zenSound(kind) {
  const z = ZEN; if (!z?.sound) return;
  if (kind === 'stone') { bowl(196, 0.07, 0, 4.5); return; }
  const ac = z.snd?.ac || audio(); if (!ac) return; const t = ac.currentTime;
  if (kind === 'bambu') {
    [[560, 0.2, 0], [410, 0.14, 0.035]].forEach(([f, v, dl]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, t + dl); o.frequency.exponentialRampToValueAtTime(f * 0.72, t + dl + 0.16); g.gain.setValueAtTime(0.0001, t + dl); g.gain.exponentialRampToValueAtTime(v, t + dl + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, t + dl + 0.28); o.connect(g); g.connect(ac.destination); o.start(t + dl); o.stop(t + dl + 0.3); });
    return;
  }
  if ((kind === 'swish' || kind === 'sand') && z.snd) { const g = z.snd.rake.g.gain; g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(kind === 'swish' ? 0.12 : 0.08, t + 0.15); g.linearRampToValueAtTime(0, t + (kind === 'swish' ? 1.4 : 0.5)); }
}

/* foglie e petali che cadono ogni tanto */
function zenLeaves() {
  const z = ZEN;
  const one = () => {
    if (ZEN !== z) return;
    const p = document.createElement('div'); p.className = 'zen-leaf';
    p.style.left = (5 + Math.random() * 80) + '%';
    p.style.setProperty('--dx', (Math.random() * 40 - 10) + 'vw'); p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg'); p.style.setProperty('--d', (13 + Math.random() * 8) + 's');
    p.innerHTML = PETAL[Math.floor(Math.random() * PETAL.length)];
    z.el.appendChild(p); setTimeout(() => p.remove(), 22000);
    z.timers.push(setTimeout(one, 5000 + Math.random() * 7000));
  };
  z.timers.push(setTimeout(one, 2200));
}
