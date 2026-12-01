/* Kō – «La giornata»: il quadrante delle 24 ore (settogramma).
   • Tocca un settore: al centro compare l'impegno, sotto la sua scheda (fatto, concentrati, apri).
   • Tocca uno spazio libero (tratteggiato): «Pianta qui» apre la pagina per aggiungere a quell'ora.
   • Impegni sovrapposti si dividono l'anello invece di coprirsi. */
const PIE = { cx: 180, cy: 180, R: 138, r: 76 };
function arcPath(cx, cy, m1, m2, ro, ri) {
  m2 = Math.min(m2, m1 + 1439.5);
  const ang = m => m / 1440 * 2 * Math.PI - Math.PI / 2, P = (a, r) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const a1 = ang(m1), a2 = ang(m2), large = (m2 - m1) > 720 ? 1 : 0;
  const [x1, y1] = P(a1, ro), [x2, y2] = P(a2, ro), [x3, y3] = P(a2, ri), [x4, y4] = P(a1, ri);
  const f = n => n.toFixed(2);
  return `M${f(x1)} ${f(y1)}A${ro} ${ro} 0 ${large} 1 ${f(x2)} ${f(y2)}L${f(x3)} ${f(y3)}A${ri} ${ri} 0 ${large} 0 ${f(x4)} ${f(y4)}Z`;
}
const pieAng = m => m / 1440 * 2 * Math.PI - Math.PI / 2;
const piePt = (m, rad) => [PIE.cx + rad * Math.cos(pieAng(m)), PIE.cy + rad * Math.sin(pieAng(m))];
const pieSel = ds => UI.pieSel && UI.pieSel.ds === ds ? UI.pieSel.k : null;
const pieFmt = (a, b) => `${toHM(a)}–${toHM(b)}`;

/* corsie: chi si sovrappone divide lo spessore dell'anello */
function pieCorsie(list) {
  const ev = list.map(o => { const a = toMin(o.t.start); return { o, a, b: Math.min(1440, a + Math.max(o.t.dur || 15, 10)) }; }).sort((x, y) => x.a - y.a || y.b - x.b);
  const out = []; let grp = [], fine = -1;
  const chiudi = () => {
    const corsie = [];
    grp.forEach(e => { let i = corsie.findIndex(end => end <= e.a); if (i < 0) { i = corsie.length; corsie.push(0); } corsie[i] = e.b; e.lane = i; });
    grp.forEach(e => { e.n = corsie.length; }); out.push(...grp); grp = [];
  };
  ev.forEach(e => { if (grp.length && e.a >= fine) chiudi(); grp.push(e); fine = Math.max(fine, e.b); });
  if (grp.length) chiudi();
  return out;
}
function pieLiberi(ev, s) {
  const busy = ev.map(e => [e.a, e.b]);
  if (s.lunchOn) busy.push([toMin(s.lunchStart), toMin(s.lunchEnd)]);
  return freeSlots(busy, toMin(s.dayStart), toMin(s.dayEnd)).filter(([a, b]) => b - a >= 15);
}
function refreshPie() { const el = document.querySelector('.big-pie'); if (el) el.innerHTML = settogramma(UI.date); else render(); }

function settogramma(ds) {
  const items = itemsOn(ds), sel = pieSel(ds);
  return UI.pie === 'tipologie' ? pieTipi(ds, items, sel) : pieOrologio(ds, items, sel);
}

/* ───── 24 ore ───── */
function pieOrologio(ds, items, sel) {
  const s = S.settings, { cx, cy, R, r } = PIE;
  const ss = toMin(s.sleepStart), se = toMin(s.sleepEnd), ds0 = toMin(s.dayStart), de = toMin(s.dayEnd);
  const ev = pieCorsie(items.filter(o => o.t.start)), liberi = pieLiberi(ev, s);
  const selEv = sel && sel.startsWith('t:') ? ev.find(e => e.o.t.id === sel.slice(2)) || null : null;
  const selFree = sel && sel.startsWith('f:') ? sel.slice(2).split('-').map(Number) : null;
  const qualcosa = !!(selEv || selFree);
  let g = `<circle cx="${cx}" cy="${cy}" r="${R + 34}" class="pq-bez"/>
    <circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" class="pq-ring" stroke-width="${R - r}"/>`;
  /* notte, con la luna */
  const notte = ss > se ? [[ss, 1440], [0, se]] : [[ss, se]];
  notte.forEach(([a, b]) => { if (b > a) g += `<path d="${arcPath(cx, cy, a, b, R, r)}" class="pq-notte"><title>Sonno ${toHM(a)}–${toHM(b % 1440)}</title></path>`; });
  const lungNotte = (se - ss + 1440) % 1440;
  if (lungNotte > 60) { const [x, y] = piePt((ss + lungNotte / 2) % 1440, (R + r) / 2); g += `<text x="${x.toFixed(1)}" y="${(y + 6).toFixed(1)}" class="pq-luna" text-anchor="middle">☾</text>`; }
  /* la giornata attiva: un filo dorato all'esterno, col sole all'alba */
  g += `<path d="${arcPath(cx, cy, ds0, de, R + 8, R + 4)}" class="pq-sole"/>`;
  { const [x, y] = piePt(ds0, R + 6); g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" class="pq-alba"/>`; }
  if (s.lunchOn) g += `<path d="${arcPath(cx, cy, toMin(s.lunchStart), toMin(s.lunchEnd), R, r)}" class="pq-pranzo"><title>Pausa pranzo</title></path>`;
  /* spazi liberi: si toccano per piantarci qualcosa */
  liberi.forEach(([a, b]) => {
    const on = selFree && selFree[0] === a;
    g += `<path class="pq-lib${on ? ' sel' : ''}" data-act="pie-sel" data-k="f:${a}-${b}" d="${arcPath(cx, cy, a + 2, b - 2, R - 3, r + 3)}"><title>Libero ${pieFmt(a, b)}</title></path>`;
  });
  /* impegni */
  ev.forEach(e => {
    const t = e.o.t, c = catOf(t.type), band = (R - r) / e.n, ro = R - e.lane * band, ri = ro - band, on = selEv === e;
    const mid = (e.a + e.b) / 2, sp = on ? 8 : 0, dx = Math.cos(pieAng(mid)) * sp, dy = Math.sin(pieAng(mid)) * sp;
    const pad = Math.min(1.5, (e.b - e.a) / 6);
    let inner = `<path d="${arcPath(cx, cy, e.a + pad, e.b - pad, ro - 1.5, ri + 1.5)}" fill="${c.color}" stroke="${c.color}" stroke-width="3" stroke-linejoin="round"/>`;
    const img = ART_IMG['icona-' + (c.icon || 'foglia')];
    const [ix, iy] = piePt(mid, (ro + ri) / 2), lato = Math.min(26, band - 10);
    if (img && e.b - e.a >= 45 && lato >= 16) inner += `<circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="${(lato / 2 + 3).toFixed(1)}" class="pq-ico-bg"/><image href="${img}" x="${(ix - lato / 2).toFixed(1)}" y="${(iy - lato / 2).toFixed(1)}" width="${lato}" height="${lato}" preserveAspectRatio="xMidYMid meet"/>`;
    if (e.o.done && e.b - e.a >= 30) { const [kx, ky] = piePt(e.a + Math.min(14, (e.b - e.a) / 2), ri + 9); inner += `<text x="${kx.toFixed(1)}" y="${(ky + 4).toFixed(1)}" class="pq-ok" text-anchor="middle">✓</text>`; }
    g += `<g class="pq-ev${on ? ' sel' : ''}${qualcosa && !on ? ' dim' : ''}${e.o.done ? ' done' : ''}" data-act="pie-sel" data-k="t:${t.id}" transform="translate(${dx.toFixed(1)} ${dy.toFixed(1)})"><title>${esc(t.title)} · ${pieFmt(e.a, e.b)}</title>${inner}</g>`;
  });
  /* ore */
  for (let h = 0; h < 24; h++) {
    const big = h % 6 === 0, mid3 = h % 3 === 0, [x1, y1] = piePt(h * 60, R + 13), [x2, y2] = piePt(h * 60, R + (big ? 21 : mid3 ? 19 : 16));
    g += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="pq-tick${mid3 ? ' m' : ''}"/>`;
    if (mid3) { const [tx, ty] = piePt(h * 60, R + (big ? 30 : 28)); g += `<text x="${tx.toFixed(1)}" y="${(ty + (big ? 5 : 4)).toFixed(1)}" text-anchor="middle" class="pq-h${big ? ' big' : ''}">${h}</text>`; }
  }
  /* adesso */
  if (ds === today()) {
    const n = nowMin(), [x1, y1] = piePt(n, r - 4), [x2, y2] = piePt(n, R + 10);
    g += `<g class="pq-ora"><line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/><circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="4.5"/></g>`;
  }
  /* centro */
  const planned = ev.reduce((a, e) => a + Math.max(0, Math.min(e.b, de) - Math.max(e.a, ds0)), 0);
  const free = liberi.reduce((a, [x, y]) => a + y - x, 0);
  let centro;
  if (selEv) { const t = selEv.o.t, c = catOf(t.type); centro = `${pic('icona-' + (c.icon || 'foglia'))}<b>${esc(t.title)}</b><span>${pieFmt(selEv.a, selEv.b)}</span>`; }
  else if (selFree) centro = `<b>Libero</b><span>${pieFmt(selFree[0], selFree[1])}</span><span class="lib">${fmtDur(selFree[1] - selFree[0])}</span>`;
  else centro = `<b class="big">${fmtDur(planned)}</b><span>pianificate</span><span class="lib">${fmtDur(free)} libere</span>`;
  const quadrante = `<div class="pq"><svg viewBox="-6 -6 372 372" role="img" aria-label="Le 24 ore della giornata">${g}</svg>
    <button class="pq-c${qualcosa ? ' on' : ''}" data-act="pie-sel" data-k="" aria-label="${qualcosa ? 'Togli la selezione' : 'Riepilogo'}">${centro}</button></div>`;
  return quadrante + pieScheda(ds, selEv && selEv.o, selFree) + pieAltro(pieElenco(ds, items, selEv && selEv.o.t.id) + pieTipiBarra(ds, items));
}
/* scheda sotto il quadrante */
function pieScheda(ds, o, libero) {
  if (libero) return `<div class="pq-det" style="--c:var(--moss)"><h3>Libero dalle ${toHM(libero[0])} alle ${toHM(libero[1] % 1440)}</h3>
    <div class="pq-meta">${fmtDur(libero[1] - libero[0])} di spazio</div>
    <div class="pq-btns"><button class="btn pri" data-act="pie-plant" data-ds="${ds}" data-start="${toHM(libero[0])}">🌱 Pianta qui</button></div></div>`;
  if (!o) return `<div class="pq-hint">Tocca un settore</div>`;
  const t = o.t, c = catOf(t.type), a = toMin(t.start), b = a + (t.dur || 0);
  return `<div class="pq-det" style="--c:${c.color}"><h3>${esc(t.title)}</h3>
    <div class="pq-meta"><span>🕒 ${t.start}–${toHM(b % 1440)} · ${fmtDur(t.dur || 0)}</span><span class="chip" style="--c:${c.color}"><span class="dot"></span>${esc(c.name)}</span>
      ${t.place ? `<span>📍 ${esc(t.place)}</span>` : ''}${t.ext === 'gcal' ? '<span>📅 Google Calendar</span>' : ''}${isRec(t) ? '<span>↻ si ripete</span>' : ''}${t.prio === 1 ? '<span>★ importante</span>' : ''}</div>
    ${t.notes ? `<div class="pq-note">${esc(t.notes).slice(0, 220)}</div>` : ''}
    <div class="pq-btns"><button class="btn ${o.done ? '' : 'moss'}" data-act="pie-done" data-id="${t.id}" data-ds="${ds}">${o.done ? '↺ Da fare' : '✓ Fatto'}</button>
      <button class="btn" data-act="focus" data-id="${t.id}">◯ Concentrati</button><button class="btn" data-act="pie-open" data-id="${t.id}" data-ds="${ds}">Apri</button></div></div>`;
}
/* sul telefono l'elenco e le tipologie stanno dietro un pulsante (poche scritte per schermata); sul computer si vedono sempre */
const pieAltro = html => `<button class="btn sm pq-mostra" data-act="pie-list">${UI.pieList ? 'Nascondi l\'elenco' : '☰ Elenco della giornata'}</button><div class="pq-altro${UI.pieList ? ' on' : ''}">${html}</div>`;
/* elenco della giornata, in ordine di orario: tocca per evidenziare nel quadrante */
function pieElenco(ds, items, selId) {
  if (!items.length) return `<div class="empty-art">${pic('ko-dorme')}Giornata libera</div>`;
  const riga = o => { const t = o.t, c = catOf(t.type);
    return `<button class="pq-it${t.id === selId ? ' on' : ''}${o.done ? ' done' : ''}" style="--c:${c.color}" data-act="${t.start ? 'pie-sel' : 'pie-open'}" data-k="t:${t.id}" data-id="${t.id}" data-ds="${ds}"><i></i><span class="h">${t.start || '—'}</span><b>${esc(t.title)}</b><small>${fmtDur(t.dur || 0)}</small></button>`; };
  const con = items.filter(o => o.t.start), senza = items.filter(o => !o.t.start);
  return `<div class="pq-list">${con.map(riga).join('')}${senza.length ? `<div class="pq-sub">Senza orario</div>${senza.map(riga).join('')}` : ''}</div>`;
}
function pieTipiBarra(ds, items) {
  const m = minutesByCat([ds]), tot = Object.values(m).reduce((a, b) => a + b, 0);
  if (!tot) return '';
  const cats = S.cats.filter(c => m[c.id]).sort((a, b) => m[b.id] - m[a.id]), nd = items.filter(o => o.done).length;
  return `<div class="pq-bar">${cats.map(c => `<span style="--c:${c.color};flex:${m[c.id]}" title="${esc(c.name)}"></span>`).join('')}</div>
    <div class="pq-leg">${cats.map(c => `<span style="--c:${c.color}">${esc(c.name)} · ${fmtDur(m[c.id])}</span>`).join('')}</div>
    <div class="pq-done"><span>Completati ${nd} su ${items.length}</span><div class="progress"><span style="width:${nd / items.length * 100}%"></span></div></div>`;
}

/* ───── per tipologia ───── */
function pieTipi(ds, items, sel) {
  const s = S.settings, { cx, cy, R, r } = PIE;
  const ds0 = toMin(s.dayStart), de = toMin(s.dayEnd), m = minutesByCat([ds]);
  const awake = (de - ds0) - (s.lunchOn ? toMin(s.lunchEnd) - toMin(s.lunchStart) : 0);
  const used = Object.values(m).reduce((a, b) => a + b, 0), free = Math.max(0, awake - used), tot = Math.max(used + free, 1);
  const segs = S.cats.filter(c => m[c.id]).sort((a, b) => m[b.id] - m[a.id]).map(c => ({ c, v: m[c.id] }));
  if (free) segs.push({ c: { id: '_free', name: 'Tempo libero', color: 'var(--soft)', icon: 'cielo' }, v: free });
  const selId = sel && sel.startsWith('c:') ? sel.slice(2) : null, selSeg = segs.find(x => x.c.id === selId);
  let g = `<circle cx="${cx}" cy="${cy}" r="${R + 34}" class="pq-bez"/>`, acc = 0;
  segs.forEach(sg => {
    const a = acc / tot * 1440, b = (acc + sg.v) / tot * 1440; acc += sg.v;
    const on = sg === selSeg, mid = (a + b) / 2, sp = on ? 9 : 0, dx = Math.cos(pieAng(mid)) * sp, dy = Math.sin(pieAng(mid)) * sp, pct = Math.round(sg.v / tot * 100);
    let inner = `<path d="${arcPath(cx, cy, a + 1.5, b - 1.5, R + 10, r - 14)}" fill="${sg.c.color}" stroke="${sg.c.color}" stroke-width="3" stroke-linejoin="round"/>`;
    if (b - a > 100) { const [x, y] = piePt(mid, (R + r - 4) / 2); inner += `<text x="${x.toFixed(1)}" y="${(y + 5).toFixed(1)}" text-anchor="middle" class="pq-pct${sg.c.id === '_free' ? ' free' : ''}">${pct}%</text>`; }
    g += `<g class="pq-ev${on ? ' sel' : ''}${selSeg && !on ? ' dim' : ''}" data-act="pie-sel" data-k="c:${sg.c.id}" transform="translate(${dx.toFixed(1)} ${dy.toFixed(1)})"><title>${esc(sg.c.name)}: ${fmtDur(sg.v)} (${pct}%)</title>${inner}</g>`;
  });
  const centro = selSeg ? `${pic('icona-' + (selSeg.c.icon || 'foglia'))}<b>${esc(selSeg.c.name)}</b><span>${fmtDur(selSeg.v)} · ${Math.round(selSeg.v / tot * 100)}%</span>`
    : `<b class="big">${fmtDur(used)}</b><span>di impegni</span><span class="lib">${fmtDur(free)} libere</span>`;
  const lista = selSeg && selSeg.c.id !== '_free' ? items.filter(o => o.t.type === selSeg.c.id)
    : null;
  const righe = lista ? pieElenco(ds, lista, null)
    : `<div class="pq-list">${segs.map(sg => `<button class="pq-it" style="--c:${sg.c.color}" data-act="pie-sel" data-k="c:${sg.c.id}"><i></i><b>${esc(sg.c.name)}</b><small>${fmtDur(sg.v)} · ${Math.round(sg.v / tot * 100)}%</small></button>`).join('')}</div>`;
  return `<div class="pq"><svg viewBox="-6 -6 372 372" role="img" aria-label="La giornata per tipologia">${g}</svg>
    <button class="pq-c${selSeg ? ' on' : ''}" data-act="pie-sel" data-k="">${centro}</button></div>
    ${selSeg ? '' : '<div class="pq-hint">Tocca una tipologia per vedere i suoi impegni</div>'}${righe}`;
}
