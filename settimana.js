/* Kō – la settimana come «sentiero di pietre».
   Ogni giorno è un sasso; intorno, un cerchio con gli impegni colorati per tipologia (dall'inizio alla fine della giornata attiva).
   Oggi è il sasso illuminato con Kō sopra. Tocchi un sasso e si apre la sua giornata.
   La griglia oraria con trascinamento e il tempo per tipologia sono nella sottopagina «Ore e orari». */
function sassoAnello(ds) {
  const s = S.settings, a0 = toMin(s.dayStart), a1 = toMin(s.dayEnd), span = Math.max(60, a1 - a0);
  const R = 46, cx = 52, cy = 48, ang = m => (Math.max(0, Math.min(span, m - a0)) / span) * (Math.PI * 2 * 0.94) - Math.PI / 2;
  let g = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" class="sa-base"/>`;
  itemsOn(ds).filter(o => o.t.start).forEach(o => {
    const m1 = toMin(o.t.start), m2 = m1 + Math.max(o.t.dur || 15, 15);
    if (m2 <= a0 || m1 >= a1) return;
    const t1 = ang(m1), t2 = ang(m2 - 6), large = t2 - t1 > Math.PI ? 1 : 0, P = t => `${(cx + R * Math.cos(t)).toFixed(1)} ${(cy + R * Math.sin(t)).toFixed(1)}`;
    g += `<path d="M${P(t1)}A${R} ${R} 0 ${large} 1 ${P(Math.max(t2, t1 + .05))}" stroke="${catOf(o.t.type).color}" class="sa-ev${o.done ? ' f' : ''}"/>`;
  });
  return `<svg class="sa-anello" viewBox="0 0 104 96" aria-hidden="true">${g}</svg>`;
}
function settSentieroHTML(dates) {
  const t0 = today();
  /* posizioni: in verticale sul telefono, in orizzontale sul computer */
  const HM = 7 * 104 + 30, HD = 340;
  const pm = dates.map((d, i) => [i % 2 ? 70 : 29, 62 + i * 104]), pd = dates.map((d, i) => [7.5 + i * 14.2, i % 2 ? 222 : 112]);
  const via = (pts) => 'M' + pts.map(([x, y], i) => i ? `C${pts[i - 1][0]} ${(pts[i - 1][1] + y) / 2} ${x} ${(pts[i - 1][1] + y) / 2} ${x} ${y}` : `${x} ${y}`).join(' ');
  const viaD = 'M' + pd.map(([x, y], i) => i ? `C${(pd[i - 1][0] + x) / 2} ${pd[i - 1][1]} ${(pd[i - 1][0] + x) / 2} ${y} ${x} ${y}` : `${x} ${y}`).join(' ');
  const sentiero = (d, cls, vb) => `<svg class="sent-via ${cls}" viewBox="${vb}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" class="v1"/><path d="${d}" class="v2"/></svg>`;
  const sassi = dates.map((ds, i) => {
    const it = itemsOn(ds), n = it.length, fatti = it.filter(o => o.done).length, oggi = ds === t0, passato = ds < t0;
    const nota = !n ? 'giorno libero 🍃' : oggi ? `${fatti} di ${n} fatti` : passato && fatti === n ? `${n} fatti ✓` : `${n} ${n === 1 ? 'impegno' : 'impegni'}`;
    const d = parseD(ds), lato = i % 2 ? 'dx' : 'sx';
    return `<button class="sasso-g${oggi ? ' oggi' : ''}${passato ? ' passato' : ''}${n ? '' : ' vuoto'} ${lato}" data-act="week-day" data-ds="${ds}" style="--xm:${pm[i][0]}%;--ym:${pm[i][1]}px;--xd:${pd[i][0]}%;--yd:${pd[i][1]}px" aria-label="${fmtLong(ds)}: ${nota}">
      ${sassoAnello(ds)}<span class="sa-pietra"></span>${oggi ? `<span class="sa-ko">${pic('ko-medita')}</span>` : ''}
      <span class="sa-tx"><small>${GG[d.getDay()].slice(0, 3)}</small><b>${d.getDate()}</b></span><span class="sa-nota">${nota}</span></button>`;
  }).join('');
  return `<div class="sent" style="--hm:${HM}px;--hd:${HD}px">${sentiero(via(pm), 'mob', `0 0 100 ${HM}`)}${sentiero(viaD, 'desk', `0 0 100 ${HD}`)}${sassi}</div>`;
}

/* ───── la settimana: tre modi ─────
   • Agenda: un foglietto per giorno con i suoi impegni (ora e titolo), tocchi un impegno e si apre la scheda; ＋ aggiunge in quel giorno.
   • Orari: la griglia oraria, dove si trascinano gli impegni.
   • Sentiero: la vista zen, un sasso per giorno. */
const WK_KEY = 'ko-settimana-modo';
try { UI.wkMode = localStorage.getItem(WK_KEY) || 'agenda'; } catch (e) { UI.wkMode = 'agenda'; }
function settAgendaHTML(dates) {
  const t0 = today();
  return `<div class="agenda7">${dates.map(ds => {
    const it = itemsOn(ds), d = parseD(ds), oggi = ds === t0;
    return `<div class="ag-g${oggi ? ' oggi' : ''}${ds < t0 ? ' passato' : ''}">
      <button class="ag-h" data-act="week-day" data-ds="${ds}" aria-label="Apri ${fmtLong(ds)}"><small>${GGs[d.getDay()]}</small><b>${d.getDate()}</b>${oggi ? '<i>oggi</i>' : ''}</button>
      <div class="ag-l">${it.length ? it.map(o => `<button class="ag-i${o.done ? ' done' : ''}" data-open="${o.t.id}" data-ds="${ds}" style="--c:${catOf(o.t.type).color}"><span class="h">${o.t.start || ''}</span><b>${esc(o.t.title)}</b>${isRec(o.t) ? '<span class="r" title="si ripete">↻</span>' : ''}</button>`).join('') : '<span class="ag-vuoto">libero 🍃</span>'}</div>
      <button class="ag-piu" data-act="new" data-ds="${ds}" aria-label="Aggiungi il ${fmtLong(ds)}">＋</button></div>`;
  }).join('')}</div>`;
}
function settOrariHTML(dates) {
  const sp = sparsi().sort(spSort);
  return `<div class="grid-wk">
    <div class="card side solo-desk"><h3>${icon('gru')}Sparsi <span class="badge">${sp.length}</span></h3>
      <div class="dropsp" data-dropsparsi="1">${sp.length ? sp.map(t => spItemHTML(t, true)).join('') : '<div class="empty">Nessuno sparso 🎉</div>'}</div></div>
    <div class="card" style="padding:10px">${gridHTML(dates, 44)}</div></div>`;
}
VIEWS.settimana = function () {
  const w = UI.week, dates = range(0, 7).map(i => addDays(w, i)), end = dates[6], t0 = today();
  const a = parseD(w), b = parseD(end), sp = sparsi().length, modo = ['agenda', 'orari', 'sentiero'].includes(UI.wkMode) ? UI.wkMode : 'agenda';
  const quando = a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${MMs[b.getMonth()]}` : `${a.getDate()} ${MMs[a.getMonth()]} – ${b.getDate()} ${MMs[b.getMonth()]}`;
  const corpo = modo === 'orari' ? settOrariHTML(dates) : modo === 'sentiero' ? settSentieroHTML(dates) : settAgendaHTML(dates);
  main.innerHTML = `<div class="pagehead sett-head"><h2>Settimana <small>${quando}</small></h2><span class="sp"></span>
      <button class="btn sm" data-act="week-prev" aria-label="Settimana prima">‹</button>${w !== mondayOf(t0) ? '<button class="btn sm" data-act="week-today">Questa</button>' : ''}<button class="btn sm" data-act="week-next" aria-label="Settimana dopo">›</button>
      <button class="btn pri sm" data-act="organize" data-scope="week">✨ Organizza</button></div>
    <div class="sett-modi"><span class="seg-tog">${[['agenda', 'Agenda'], ['orari', 'Orari'], ['sentiero', 'Sentiero']].map(([k, l]) => `<button data-act="wk-mode" data-v="${k}" class="${modo === k ? 'on' : ''}">${l}</button>`).join('')}</span></div>
    ${corpo}
    ${modo === 'orari' ? '' : `<div class="tiles sett-tiles">${tileHTML('sparsi', pic('icona-gru'), 'Sparsi', sp ? `${sp} da pianificare` : 'mente libera')}${tileHTML('crescita:equilibrio', pic('ko-pietre'), 'Equilibrio', 'ore per tipologia')}</div>`}`;
};
