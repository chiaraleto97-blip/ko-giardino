/* Kō – pagina «Pianta una cosa nuova».
   Una domanda per pagina, un disegno grande e poche parole: cosa → quando → a che ora → quanto dura → di che tipo → fatto.
   Le risposte già note (scritte nel testo, es. «dentista venerdì 15:30», o arrivate da dove si è premuto) saltano la loro pagina. */
let ADD = null;
const ADD_ARTE = { cosa: 'ko-crea', quando: 'ko-osserva', ora: 'icona-chochin', durata: 'icona-tazza', tipo: 'icona-pennello', fine: 'ko-annaffia', ripeti: 'icona-enso' };
const ADD_ORDINE = ['cosa', 'quando', 'ora', 'durata', 'tipo', 'fine'];

function openAggiungi(preset = {}) {
  if (ADD) return;
  preset = cleanParsed(preset);
  const t = newTask({ ...preset, dur: preset.dur || null });
  const noti = new Set(Object.keys(preset));
  if (preset.title) { addLeggiTitolo(t, noti, preset.title); }
  const el = document.createElement('div');
  el.className = 'addpg'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Nuova cosa da fare');
  document.body.appendChild(el);
  ADD = { t, noti, el, storia: [], ritorno: false };
  history.pushState({ v: UI.view, add: 1 }, '', location.pathname);
  el.addEventListener('click', addClick);
  el.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeAggiungi(); return; }
    if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); el.querySelector('[data-a="avanti"]')?.click(); }
  });
  addVai(t.title ? addDopo('cosa') : 'cosa', false);
}
function closeAggiungi(daIndietro) {
  if (!ADD) return;
  const aggiornato = ADD.scheda && ADD.cambiato;
  ADD.el.remove(); ADD = null;
  if (!daIndietro && history.state?.add) history.back();
  if (aggiornato) { render(); toast('Impegno aggiornato', 'Annulla', undo); }
}
/* il titolo può contenere giorno, ora, durata, #tipologia, !priorità: si riconoscono e quelle pagine si saltano */
function addLeggiTitolo(t, noti, testo) {
  const p = cleanParsed(parseQuick(testo));
  t.title = p.title || testo.trim();
  ['date', 'start', 'dur', 'type', 'prio', 'deadline', 'rep', 'giorni'].forEach(k => { if (p[k] != null) { t[k] = p[k]; noti.add(k); } });
}
/* la prossima pagina da mostrare dopo «passo» */
function addDopo(passo) {
  const { t, noti } = ADD;
  if (ADD.scheda) return 'scheda';
  if (ADD.ritorno) return 'fine';
  for (const p of ADD_ORDINE.slice(ADD_ORDINE.indexOf(passo) + 1)) {
    if (p === 'quando' && noti.has('date')) continue;
    if (p === 'ora' && (noti.has('start') || !t.date)) continue;
    if (p === 'durata' && noti.has('dur')) continue;
    if (p === 'tipo' && noti.has('type')) continue;
    return p;
  }
  return 'fine';
}
function addVai(passo, ricorda = true) {
  if (ricorda && ADD.passo) ADD.storia.push(ADD.passo);
  if (passo === 'fine' && ADD.scheda) passo = 'scheda';
  /* nella scheda ogni modifica si salva subito */
  if (passo === 'scheda' && ADD.passo) { const t = ADD.t; if (t.start && !t.date) t.date = today(); if (t.date) smistato(t); ADD.cambiato = true; save(); render(); ADD.storia = []; }
  ADD.passo = passo;
  if (passo === 'fine') ADD.ritorno = false;
  const { t } = ADD, i = ADD_ORDINE.indexOf(passo), arte = passo === 'scheda' ? 'icona-' + (catOf(t.type).icon || 'foglia') : ADD_ARTE[passo];
  ADD.el.innerHTML = `<div class="add-top">
      <button class="btn ghost" data-a="indietro" aria-label="Indietro" ${ADD.storia.length ? '' : 'style="visibility:hidden"'}>‹</button>
      <div class="add-dots">${ADD.scheda ? '' : ADD_ORDINE.map((p, j) => `<i class="${j < i ? 'ok' : j === i ? 'on' : ''}"></i>`).join('')}</div>
      <button class="btn ghost" data-a="chiudi" aria-label="Chiudi">✕</button></div>
    <div class="add-body"><div class="add-art">${pic(arte)}</div>${ADD_PAGINE[passo](t)}</div>`;
  const f = ADD.el.querySelector('input:not([type=hidden])');
  if (f && passo === 'cosa') setTimeout(() => f.focus(), 60);
}
const addCh = (a, v, label, sub = '', on = false) => `<button class="${on ? 'on' : ''}" data-a="${a}" data-v="${esc(String(v))}"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
const ADD_PAGINE = {
  cosa: t => `<h2>Cosa vuoi piantare?</h2>
    <div class="add-in"><input id="addT" value="${esc(t.title || '')}" placeholder="es. dentista venerdì alle 15" enterkeyhint="next" autocomplete="off">
    <button class="btn mic" data-a="voce" title="Detta a voce" aria-label="Detta a voce">🎙</button></div>
    <button class="btn pri big" data-a="avanti">Avanti</button>`,
  quando: t => {
    const t0 = today();
    return `<h2>Quando?</h2>
    <div class="add-ch">${addCh('giorno', t0, 'Oggi', fmtLong(t0), t.date === t0)}${addCh('giorno', addDays(t0, 1), 'Domani', fmtLong(addDays(t0, 1)), t.date === addDays(t0, 1))}
      ${addCh('altro-giorno', '', 'Un altro giorno', '📅')}${addCh('vai', 'ripeti', 'Ogni settimana', '↻ sempre uguale', isRec(t))}</div>
    <div class="add-ch uno">${addCh('giorno', '', 'Non so ancora', 'va negli sparsi', ADD.noti.has('date') && !t.date)}</div>
    <div class="add-in add-x hidden" id="addDx"><input type="date" id="addD" value="${t.date && t.date > addDays(t0, 1) ? t.date : addDays(t0, 2)}" min="${t0}"><button class="btn pri" data-a="avanti">Avanti</button></div>`;
  },
  ora: t => {
    const liberi = addOrariLiberi(t.date, t.dur || 60);
    return `<h2>A che ora?</h2>
    <div class="add-in add-ora"><input type="time" id="addO" value="${t.start || ''}" step="300"><button class="btn pri" data-a="avanti">Avanti</button></div>
    ${liberi.length ? `<div class="add-lib"><small>libero alle</small>${liberi.map(h => `<button class="chip" data-a="ora" data-v="${h}">${h}</button>`).join('')}</div>` : ''}
    <div class="add-ch uno">${addCh('ora', '', 'Senza orario', 'quando capita, in giornata')}</div>`;
  },
  durata: t => `<h2>Quanto tempo?</h2>
    <div class="add-ch tre">${[[15, '15 min'], [30, '30 min'], [60, '1 ora'], [90, '1 ora e mezza'], [120, '2 ore'], [240, 'mezza giornata']].map(([m, l]) => addCh('dur', m, l, '', t.dur === m)).join('')}</div>
    <div class="add-in"><input type="number" id="addM" min="5" step="5" placeholder="altro: minuti" value="${t.dur && ![15, 30, 60, 90, 120, 240].includes(t.dur) ? t.dur : ''}"><button class="btn pri" data-a="avanti">Avanti</button></div>`,
  tipo: t => `<h2>Di che tipo?</h2>
    <div class="add-ch tipi">${S.cats.map(c => `<button class="${ADD.noti.has('type') && t.type === c.id ? 'on' : ''}" data-a="tipo" data-v="${c.id}" style="--c:${c.color}"><span class="add-ic">${pic('icona-' + (c.icon || 'foglia'))}</span><b>${esc(c.name)}</b></button>`).join('')}</div>`,
  fine: t => {
    const c = catOf(t.type);
    return `<h2 class="add-tit"><button data-a="cambia" data-v="cosa" title="Cambia il testo">${esc(t.title)}</button></h2>
    <div class="add-sum">
      <button class="chip" data-a="cambia" data-v="quando">📅 ${t.date ? (isRec(t) ? 'da ' : '') + fmtLong(t.date) : 'negli sparsi'}</button>
      ${t.date ? `<button class="chip" data-a="cambia" data-v="ora">🕒 ${t.start || 'senza orario'}</button>` : ''}
      <button class="chip" data-a="cambia" data-v="durata">⏱ ${fmtDur(t.dur || (t.start ? 60 : 30))}</button>
      <button class="chip" data-a="cambia" data-v="tipo" style="--c:${c.color}"><span class="dot"></span>${esc(c.name)}</button>
      <button class="chip ${t.prio === 1 ? 'on' : ''}" data-a="prio">${t.prio === 1 ? '★ importante' : '☆ importante?'}</button>
      <button class="chip ${isRec(t) ? '' : 'vuoto'}" data-a="cambia" data-v="ripeti">↻ ${isRec(t) ? repTesto(t) : 'si ripete?'}</button>
    </div>
    <button class="btn pri big" data-a="pianta">🌱 Pianta</button>
    <button class="btn ghost" data-a="dettagli">Più dettagli…</button>`;
  }
};
/* ripetizione: ogni settimana nei giorni scelti (anche più di uno), oppure ogni giorno, lun–ven, ogni mese */
ADD_PAGINE.ripeti = t => {
  const sel = new Set(t.rep === 'weekly' ? (t.giorni && t.giorni.length ? t.giorni : t.date ? [parseD(t.date).getDay()] : []) : []);
  ADD.gg = sel;
  return `<h2>Si ripete?</h2><div class="add-sub">ogni settimana, nei giorni</div>
    <div class="add-gg">${[1, 2, 3, 4, 5, 6, 0].map(g => `<button class="${sel.has(g) ? 'on' : ''}" data-a="gg" data-v="${g}">${GGs[g]}</button>`).join('')}</div>
    <button class="btn pri big" data-a="rep-ok">Fatto</button>
    <div class="add-ch">${[['no', 'Non si ripete'], ['daily', 'Ogni giorno'], ['weekdays', 'Lun – ven'], ['monthly', 'Ogni mese']].map(([k, l]) => addCh('rep', k, l, '', (t.rep || 'no') === k)).join('')}</div>`;
};
/* dopo la ripetizione: nella scheda si torna alla scheda, nel riepilogo al riepilogo, altrimenti si prosegue (ora, durata…) */
const addDopoRipeti = () => ADD.scheda ? 'scheda' : ADD.ritorno ? 'fine' : addDopo('quando');
/* qualche orario libero di quel giorno, tra le 8 e le 20 (e non già passato) */
function addOrariLiberi(ds, dur) {
  if (!ds || typeof busyIntervals !== 'function') return [];
  try {
    let da = 8 * 60;
    if (ds === today()) { const n = new Date(); da = Math.max(da, Math.ceil((n.getHours() * 60 + n.getMinutes() + 10) / 15) * 15); }
    const out = [];
    for (const [a, b] of freeSlots(busyIntervals(ds), da, 20 * 60)) {
      for (let m = Math.ceil(a / 15) * 15; m + Math.min(dur, 60) <= b && out.length < 4; m += 120) out.push(toHM(m));
      if (out.length >= 4) break;
    }
    return out;
  } catch (e) { return []; }
}
function addClick(e) {
  const b = e.target.closest('[data-a]'); if (!b || !ADD) return;
  if (typeof schedaClick === 'function' && schedaClick(b)) return;
  const { t, noti, el } = ADD, v = b.dataset.v, passo = ADD.passo;
  const avanti = () => addVai(addDopo(passo));
  switch (b.dataset.a) {
    case 'chiudi': closeAggiungi(); break;
    case 'indietro': { const p = ADD.storia.pop(); if (p) addVai(p, false); break; }
    case 'voce': addVoce(b); break;
    case 'avanti':
      if (passo === 'cosa') {
        const x = el.querySelector('#addT').value.trim();
        if (!x) { el.querySelector('#addT').focus(); el.querySelector('.add-in').classList.add('scuoti'); setTimeout(() => el.querySelector('.add-in')?.classList.remove('scuoti'), 500); return; }
        const prima = new Set(noti); addLeggiTitolo(t, noti, x);
        if (ADD.ritorno && [...noti].some(k => !prima.has(k))) ADD.ritorno = false;
      }
      if (passo === 'quando') { const d = el.querySelector('#addD').value; if (!d) return; t.date = d; noti.add('date'); }
      if (passo === 'ora') { const o = el.querySelector('#addO').value; t.start = o || null; noti.add('start'); }
      if (passo === 'durata') { const m = +el.querySelector('#addM').value; if (m) { t.dur = Math.max(5, Math.min(1440, m)); noti.add('dur'); } else if (!t.dur) return; }
      avanti(); break;
    case 'altro-giorno': el.querySelector('#addDx').classList.remove('hidden'); el.querySelector('#addD').focus(); try { el.querySelector('#addD').showPicker?.(); } catch (x) { } break;
    case 'giorno': t.date = v || null; noti.add('date'); if (!t.date) { t.start = null; } avanti(); break;
    case 'ora': t.start = v || null; noti.add('start'); avanti(); break;
    case 'dur': t.dur = +v; noti.add('dur'); avanti(); break;
    case 'tipo': t.type = v; noti.add('type'); avanti(); break;
    case 'cambia': ADD.ritorno = true; addVai(v); break;
    case 'vai': addVai(v); break;
    case 'gg': { const g = +v; if (ADD.gg.has(g)) ADD.gg.delete(g); else ADD.gg.add(g); b.classList.toggle('on', ADD.gg.has(g)); break; }
    case 'rep-ok': {
      if (!ADD.gg.size) { const r = el.querySelector('.add-gg'); r.classList.add('scuoti'); setTimeout(() => r.classList.remove('scuoti'), 500); return; }
      const gg = [...ADD.gg]; t.rep = 'weekly'; t.giorni = gg; t.date = primoGiorno(t.date && t.date >= today() ? t.date : (t.date || today()), gg);
      noti.add('date'); noti.add('rep'); addVai(addDopoRipeti()); break;
    }
    case 'rep': t.rep = v; delete t.giorni; if (v !== 'no' && !t.date) t.date = today(); if (v === 'no') t.until = null; noti.add('date'); noti.add('rep'); addVai(addDopoRipeti()); break;
    case 'prio': t.prio = t.prio === 1 ? 2 : 1; addVai(ADD.scheda ? 'scheda' : 'fine', false); break;
    case 'pianta': addPianta(); break;
    case 'dettagli': {
      const o = addPronto();
      ADD.el.remove(); ADD = null;
      if (history.state?.add) history.replaceState({ v: UI.view }, '', location.pathname);
      openEditor(null, null, o); break;
    }
  }
}
function addPronto() {
  const o = { ...ADD.t };
  if (!o.dur) o.dur = o.start ? 60 : 30;
  if (o.start && !o.date) o.date = today();
  if (isRec(o) && !o.date) o.date = today();
  return o;
}
function addPianta() {
  const o = addPronto();
  snapshotUndo(); smistato(o); S.tasks.push(o); save();
  closeAggiungi();
  if (typeof chimeSoft === 'function') chimeSoft();
  render();
  toast(o.date ? `🌱 ${esc(o.title)} · ${fmtShort(o.date)}${o.start ? ' alle ' + o.start : ''}` : `🌱 ${esc(o.title)} · negli sparsi`, 'Annulla', undo);
}
/* dettatura nella pagina (riconoscimento vocale del browser, gratuito) */
function addVoce(btn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Questo browser non riconosce la voce: usa il microfono della tastiera.'); return; }
  const r = new SR(); r.lang = 'it-IT'; r.interimResults = true;
  const inp = ADD.el.querySelector('#addT'); btn.classList.add('rec');
  r.onresult = e => { inp.value = [...e.results].map(x => x[0].transcript).join(' '); };
  r.onend = () => { btn.classList.remove('rec'); inp.focus(); };
  r.onerror = () => btn.classList.remove('rec');
  r.start();
}
