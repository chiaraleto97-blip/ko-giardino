/* Kō – organizzazione giornaliera, settimanale, annuale + crescita personale.
   Dati salvati solo in questo browser (localStorage). Gemini opzionale, con la tua chiave gratuita. */
'use strict';

/* ───────── utilità ───────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return iso(d); };
const today = () => iso(new Date());
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const toMin = t => { if (!t) return null; const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const toHM = m => `${pad(Math.floor(m / 60) % 24)}:${pad(Math.round(m % 60))}`;
const fmtDur = m => { m = Math.round(m || 0); if (m < 60) return `${m} min`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h}h ${pad(r)}` : `${h}h`; };
const mondayOf = s => { const d = parseD(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); };
const daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const range = (a, b) => { const r = []; for (let i = a; i < b; i++) r.push(i); return r; };
const snap15 = m => Math.round(m / 15) * 15;
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const GG = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const GGs = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const MM = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const MMs = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const fmtLong = ds => { const d = parseD(ds); return `${GG[d.getDay()]} ${d.getDate()} ${MM[d.getMonth()]}`; };
const fmtShort = ds => {
  const t0 = today();
  if (ds === t0) return 'oggi';
  if (ds === addDays(t0, 1)) return 'domani';
  if (ds === addDays(t0, -1)) return 'ieri';
  const d = parseD(ds); return `${GGs[d.getDay()]} ${d.getDate()} ${MMs[d.getMonth()]}`;
};
const PRIO = { 1: 'Alta', 2: 'Media', 3: 'Bassa' };
const ENERGIA = { alto: 'Alta concentrazione', normale: 'Normale', leggero: 'Leggero / routine' };
const REP = { no: 'Non si ripete', daily: 'Ogni giorno', weekdays: 'Giorni feriali (lun–ven)', weekly: 'Ogni settimana', monthly: 'Ogni mese' };

/* ───────── dati ───────── */
const KEY = 'ko-dati-v1';
const DEF_CATS = [
  { id: 'lavoro', name: 'Lavoro / Scuola', color: '#b8553e', icon: 'lanterna', target: 0 },
  { id: 'studio', name: 'Studio e formazione', color: '#4f5d75', icon: 'pennello', target: 3 },
  { id: 'crescita', name: 'Crescita personale', color: '#7d7a72', icon: 'sassi', target: 3 },
  { id: 'salute', name: 'Salute e movimento', color: '#5b7f4f', icon: 'foglia', target: 3 },
  { id: 'relazioni', name: 'Famiglia e relazioni', color: '#c99a4a', icon: 'tazza', target: 5 },
  { id: 'casa', name: 'Casa e commissioni', color: '#8b6a4b', icon: 'casa', target: 0 },
  { id: 'svago', name: 'Svago e creatività', color: '#c98a9b', icon: 'gru', target: 3 },
  { id: 'altro', name: 'Altro', color: '#7fb3c4', icon: 'goccia', target: 0 }
];
function defaults() {
  return {
    v: 1, tasks: [], cats: DEF_CATS.map(c => ({ ...c })), goals: [], habits: [], journal: {}, vision: { word: '', why: '' }, chat: [], gHidden: [], gMap: {}, gCals: [], updatedAt: 0,
    settings: { dayStart: '07:30', dayEnd: '21:30', sleepStart: '23:00', sleepEnd: '07:00', peak: 'mattina', lunchOn: true, lunchStart: '13:00', lunchEnd: '14:00', buffer: 10, maxHours: 8, apiKey: '', model: 'gemini-flash-latest', sound: true, gDefault: 'altro', remindOn: true, remind: 10 }
  };
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.tasks)) { const def = defaults(); return { ...def, ...d, settings: { ...def.settings, ...d.settings } }; }
  } catch (e) { /* dati non leggibili: si riparte */ }
  return defaults();
}
let S = load();
function save() { S.updatedAt = Date.now(); if (typeof schedulePush === 'function') schedulePush(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('⚠ Non riesco a salvare: spazio del browser esaurito?'); } }

const UI = { view: 'oggi', date: today(), week: mondayOf(today()), year: new Date().getFullYear(), pie: 'orologio', spMode: 'lista', spCat: '', spPrio: '', tipShift: 0, busy: false };
try { Object.assign(UI, JSON.parse(sessionStorage.getItem('bussola-ui') || '{}')); } catch (e) { }
const saveUI = () => sessionStorage.setItem('bussola-ui', JSON.stringify({ view: UI.view, pie: UI.pie, spMode: UI.spMode }));

const catOf = id => S.cats.find(c => c.id === id) || S.cats.find(c => c.id === 'altro') || S.cats[0];
const taskById = id => S.tasks.find(t => t.id === id);
const isRec = t => t.rep && t.rep !== 'no';
const fixedT = t => isRec(t) || t.ext === 'gcal';
const catIcon = id => catOf(id).icon || 'foglia';

/* ricorrenze: le occorrenze sono virtuali, il "fatto" si salva per data */
function occursOn(t, ds) {
  if (!isRec(t)) return t.date === ds;
  if (!t.date || ds < t.date) return false;
  if (t.until && ds > t.until) return false;
  if (t.skip && t.skip.includes(ds)) return false;
  const d = parseD(ds), w = d.getDay();
  switch (t.rep) {
    case 'daily': return true;
    case 'weekdays': return w >= 1 && w <= 5;
    case 'weekly': return w === parseD(t.date).getDay();
    case 'monthly': return d.getDate() === parseD(t.date).getDate();
  }
  return false;
}
const isDone = (t, ds) => isRec(t) ? (t.doneDates || []).includes(ds) : !!t.done;
function setDone(t, ds, v) {
  if (isRec(t)) { t.doneDates = (t.doneDates || []).filter(x => x !== ds); if (v) t.doneDates.push(ds); }
  else { t.done = v; t.doneAt = v ? Date.now() : null; }
}
function itemsOn(ds) {
  return S.tasks.filter(t => occursOn(t, ds)).map(t => ({ t, ds, done: isDone(t, ds) }))
    .sort((a, b) => (a.t.start ? toMin(a.t.start) : 9999) - (b.t.start ? toMin(b.t.start) : 9999) || a.t.prio - b.t.prio);
}
const sparsi = () => S.tasks.filter(t => !t.date && !t.done);
const daSmistare = () => S.tasks.filter(t => t.inbox && !t.done);
const smistato = t => { if (t) { delete t.inbox; delete t.hint; } };
const arretrati = () => { const t0 = today(); return S.tasks.filter(t => !isRec(t) && !t.ext && !t.done && t.date && t.date < t0); };
function minutesByCat(dates) {
  const m = {};
  dates.forEach(ds => itemsOn(ds).forEach(o => { m[o.t.type] = (m[o.t.type] || 0) + (o.t.dur || 0); }));
  return m;
}

/* ───────── inserimento rapido: interpreta il testo ───────── */
const WD = { domenica: 0, lunedi: 1, martedi: 2, mercoledi: 3, giovedi: 4, venerdi: 5, sabato: 6 };
const D_RE = '(oggi|domani|dopodomani|luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica|\\d{1,2}[\\/-]\\d{1,2}(?:[\\/-]\\d{2,4})?|\\d{1,2}\\s(?:' + MM.join('|') + ')(?:\\s\\d{4})?)';
function nextWeekday(w) { const d = new Date(); d.setDate(d.getDate() + (w - d.getDay() + 7) % 7); return iso(d); }
function dateFromDM(dd, mm, yy) {
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  const y = yy ? (+yy < 100 ? 2000 + +yy : +yy) : new Date().getFullYear();
  let s = iso(new Date(y, mm - 1, dd));
  if (!yy && s < today()) s = iso(new Date(y + 1, mm - 1, dd));
  return s;
}
function toDate(x) {
  x = norm(x).trim(); let m;
  if ((m = x.match(/^(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?$/))) return dateFromDM(+m[1], +m[2], m[3]);
  if ((m = x.match(/^(\d{1,2})\s([a-z]+)(?:\s(\d{4}))?$/))) { const i = MM.indexOf(m[2]); if (i >= 0) return dateFromDM(+m[1], i + 1, m[3]); }
  if (x === 'oggi') return today();
  if (x === 'domani') return addDays(today(), 1);
  if (x === 'dopodomani') return addDays(today(), 2);
  if (x in WD) return nextWeekday(WD[x]);
  return null;
}
function findCat(w) {
  w = norm(w); if (!w) return null;
  return S.cats.find(c => norm(c.id).startsWith(w)) || S.cats.find(c => norm(c.name).split(/[^a-z0-9]+/).some(p => p && p.startsWith(w)));
}
function parseQuick(txt) {
  const r = {}; let s = ' ' + txt.trim() + ' ';
  const cut = (re, fn) => { s = s.replace(re, (...a) => fn(...a) === false ? a[0] : ' '); };
  const okT = (h, m) => +h < 24 && +(m || 0) < 60;
  cut(/\s#([\p{L}\d_-]+)/gu, (m, w) => { const c = findCat(w); if (!c) return false; r.type = c.id; });
  cut(/\s!(alta|urgente|importante|media|normale|bassa|!+)?(?=\s)/gi, (m, w) => { w = (w || '').toLowerCase(); r.prio = /media|normale/.test(w) ? 2 : /bassa/.test(w) ? 3 : 1; });
  cut(new RegExp('\\s(?:entro|scade|scadenza)\\s(?:il\\s|di\\s)?' + D_RE + '(?=\\s)', 'gi'), (m, x) => { const d = toDate(x); if (!d) return false; r.deadline = d; });
  cut(/\sogni\sgiorno(?=\s)/gi, () => { r.rep = 'daily'; });
  cut(/\s(?:nei\s|i\s)?(?:giorni\s)?feriali(?=\s)/gi, () => { r.rep = 'weekdays'; });
  cut(/\sogni\s(luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica)(?=\s)/gi, (m, x) => { r.rep = 'weekly'; r.date = toDate(x); });
  cut(/\s(?:la\s)?(?:settimana\sprossima|prossima\ssettimana)(?=\s)/gi, () => { if (r.date) return false; r.date = mondayOf(addDays(today(), 7)); });
  cut(new RegExp('\\s(?:il\\s|di\\s|lo\\s)?' + D_RE + '(?=\\s)', 'gi'), (m, x) => { if (r.date) return false; const d = toDate(x); if (!d) return false; r.date = d; });
  // fasce orarie: "dalle 15 alle 17", "15:00-16:30"
  cut(/\sdalle\s(\d{1,2})(?:[:.](\d{2}))?\s(?:alle|a)\s(\d{1,2})(?:[:.](\d{2}))?(?=\s)/gi, (m, h1, m1, h2, m2) => {
    if (!okT(h1, m1) || !okT(h2, m2)) return false; const a = h1 * 60 + +(m1 || 0), b = h2 * 60 + +(m2 || 0); if (b <= a) return false; r.start = toHM(a); r.dur = b - a; });
  cut(/\s(\d{1,2})[:.](\d{2})\s?[-–]\s?(\d{1,2})[:.](\d{2})(?=\s)/g, (m, h1, m1, h2, m2) => {
    if (!okT(h1, m1) || !okT(h2, m2)) return false; const a = h1 * 60 + +m1, b = h2 * 60 + +m2; if (b <= a) return false; r.start = toHM(a); r.dur = b - a; });
  // durate
  cut(/\s(\d+)\s?h\s?(\d{1,2})\s?(?:m|min)?(?=\s)/gi, (m, h, mm) => { r.dur = +h * 60 + +mm; });
  cut(/\s(\d+(?:[.,]\d+)?)\s?(?:h|ora|ore)(?=\s)/gi, (m, h) => { r.dur = Math.round(parseFloat(h.replace(',', '.')) * 60); });
  cut(/\s(\d+)\s?(?:m|min|minuti|')(?=\s)/gi, (m, mm) => { r.dur = +mm; });
  cut(/\smezz'?ora(?=\s)/gi, () => { r.dur = 30; });
  cut(/\sun'?ora(?=\s)/gi, () => { r.dur = 60; });
  // orari
  cut(/\s(?:alle\s|ore\s|h\s?)?(\d{1,2})[:.](\d{2})(?=\s)/gi, (m, h, mm) => { if (r.start || !okT(h, mm)) return false; r.start = `${pad(h)}:${mm}`; });
  cut(/\s(?:alle|ore|all')\s?(\d{1,2})(?=\s)/gi, (m, h) => { if (r.start || !okT(h)) return false; r.start = `${pad(h)}:00`; });
  let title = s.replace(/\s+/g, ' ').trim().replace(/^(di|il|la|lo|alle|per)\s/i, '');
  if (!title) title = txt.trim();
  r.title = title.charAt(0).toUpperCase() + title.slice(1);
  if (r.rep && !r.date) r.date = today();
  if (r.start && !r.date) r.date = today();
  return r;
}
function newTask(p) {
  return { id: uid(), title: '', date: null, start: null, dur: 60, type: 'altro', prio: 2, energy: 'normale', deadline: null, rep: 'no', until: null, notes: '', done: false, created: Date.now(), ...p };
}

/* ───────── spazi liberi e pianificatore locale ───────── */
function busyIntervals(ds, excludeId) {
  return itemsOn(ds).filter(o => o.t.start && o.t.id !== excludeId).map(o => [toMin(o.t.start), toMin(o.t.start) + (o.t.dur || 30)]);
}
function freeSlots(busy, from, to) {
  const b = busy.slice().sort((x, y) => x[0] - y[0]); const out = []; let cur = from;
  for (const [a, e] of b) { if (e <= cur) continue; if (a > cur) out.push([cur, Math.min(a, to)]); cur = Math.max(cur, e); if (cur >= to) break; }
  if (cur < to) out.push([cur, to]);
  return out.filter(x => x[1] > x[0]);
}
function findSlot(slots, dur, win) {
  for (const [a, b] of slots) {
    const lo = win ? Math.max(a, win[0]) : a, hi = win ? Math.min(b, win[1]) : b;
    const st = Math.ceil(lo / 15) * 15;
    if (st + dur <= hi) return st;
  }
  return null;
}
function peakWindow() {
  const s = S.settings, w = { mattina: [480, 720], pomeriggio: [870, 1080], sera: [1080, 1320] }[s.peak] || [480, 720];
  return [Math.max(w[0], toMin(s.dayStart)), Math.min(w[1], toMin(s.dayEnd))];
}
function dayBusyForPlan(ds) {
  const s = S.settings, b = busyIntervals(ds);
  if (s.lunchOn) b.push([toMin(s.lunchStart), toMin(s.lunchEnd)]);
  return b;
}
function planCandidates(startDs, days, includeOverdue, onlyIds) {
  const t0 = today(), last = days[days.length - 1];
  return S.tasks.filter(t => !isRec(t) && !t.ext && !t.done && (onlyIds ? onlyIds.includes(t.id) : (
    !t.date || (!t.start && t.date >= startDs && t.date <= last) || (includeOverdue && t.date < t0))));
}
function planLocal(startDs, horizon, includeOverdue = true, onlyIds = null) {
  const s = S.settings, t0 = today();
  if (startDs < t0) startDs = t0;
  const days = range(0, horizon).map(i => addDays(startDs, i));
  const score = t => {
    let sc = (4 - t.prio) * 10;
    if (t.deadline) { const dd = daysBetween(t0, t.deadline); sc += dd < 0 ? 40 : Math.max(0, 14 - dd) * 3; }
    if (t.date && t.date < t0) sc += 8;
    if (t.energy === 'alto') sc += 2;
    return sc;
  };
  const cands = planCandidates(startDs, days, includeOverdue, onlyIds).sort((a, b) => score(b) - score(a));
  const busy = {}, load = {};
  days.forEach(ds => { busy[ds] = dayBusyForPlan(ds); load[ds] = itemsOn(ds).filter(o => o.t.start).reduce((a, o) => a + (o.t.dur || 30), 0); });
  const pk = peakWindow(), props = [], unplaced = [];
  for (const t of cands) {
    const dur = t.dur || 30;
    let allowed = (t.date && t.date >= startDs && !t.start) ? [t.date].filter(d => days.includes(d)) : days.slice();
    if (!allowed.length) allowed = days.slice();
    let late = false;
    if (t.deadline) { const ok = allowed.filter(d => d <= t.deadline); if (ok.length) allowed = ok; else late = true; }
    if (t.prio === 3 && !t.deadline && allowed.length > 1) allowed = allowed.slice().sort((a, b) => load[a] - load[b] || a.localeCompare(b));
    const wantPeak = t.prio === 1 || t.energy === 'alto', avoidPeak = t.energy === 'leggero';
    let best = null;
    for (const pass of [0, 1]) {
      for (const ds of allowed) {
        if (pass === 0 && load[ds] + dur > s.maxHours * 60) continue;
        let from = toMin(s.dayStart); if (ds === t0) from = Math.max(from, Math.ceil((nowMin() + 10) / 15) * 15);
        const to = toMin(s.dayEnd);
        const slots = freeSlots(busy[ds].map(([a, e]) => [a - s.buffer, e + s.buffer]), from, to);
        let st = null, inPeak = false;
        if (wantPeak) { st = findSlot(slots, dur, pk); inPeak = st != null; }
        if (st == null && avoidPeak) st = findSlot(slots, dur, [pk[1], to]);
        if (st == null) st = findSlot(slots, dur, null);
        if (st != null) { best = { ds, st, inPeak, over: pass === 1 }; break; }
      }
      if (best) break;
    }
    if (!best) { unplaced.push({ t, why: `nessuno spazio libero di ${fmtDur(dur)} nel periodo scelto` }); continue; }
    busy[best.ds].push([best.st, best.st + dur]); load[best.ds] += dur;
    const why = [];
    if (t.date && t.date < t0) why.push('era rimasto indietro');
    if (best.inPeak) why.push(`richiede energia: nel tuo momento migliore (${s.peak})`);
    if (t.deadline) why.push(late ? `⚠ la scadenza (${fmtShort(t.deadline)}) cade prima del primo spazio libero` : `scade ${fmtShort(t.deadline)}: messo prima`);
    if (t.prio === 3 && !t.deadline) why.push('bassa priorità: nel giorno più leggero');
    if (avoidPeak) why.push('attività leggera: fuori dal picco di energia');
    if (best.over) why.push(`⚠ supera il tuo limite di ${s.maxHours}h quel giorno`);
    if (!why.length) why.push(t.prio === 1 ? 'priorità alta: il prima possibile' : 'primo spazio libero adatto');
    props.push({ id: t.id, ds: best.ds, start: toHM(best.st), why: why.join(' · ') });
  }
  const tips = [];
  days.forEach(ds => { if (load[ds] > s.maxHours * 60) tips.push(`${fmtShort(ds)}: ${fmtDur(load[ds])} pianificate, oltre il tuo limite di ${s.maxHours}h. Valuta di spostare qualcosa a bassa priorità.`); });
  if (unplaced.length) tips.push('Alcuni impegni non entrano: allunga il periodo, riduci le durate o chiediti se sono davvero necessari.');
  const free = days.filter(ds => load[ds] < 120);
  if (free.length && horizon > 2) tips.push(`${free.map(fmtShort).join(', ')}: giornat${free.length > 1 ? 'e leggere' : 'a leggera'}, perfett${free.length > 1 ? 'e' : 'a'} per recuperare o per qualcosa di “crescita personale”.`);
  return { props, unplaced, tips };
}
function overlapCheck(p) {
  const t = taskById(p.id); if (!t || !p.ds || !p.start) return false;
  const a = toMin(p.start), e = a + (t.dur || 30);
  return busyIntervals(p.ds, t.id).some(([x, y]) => a < y && e > x);
}

/* ───────── consigli personalizzati ───────── */
const TIPS = [
  ['Mangia il ranocchio', 'Fai per prima la cosa più impegnativa della giornata: tutto il resto sembrerà più leggero. (Brian Tracy)'],
  ['Regola dei 2 minuti', 'Se una cosa richiede meno di due minuti, falla subito invece di annotarla. (David Allen)'],
  ['Tecnica del pomodoro', '25 minuti di lavoro concentrato, 5 di pausa. Dopo quattro cicli, una pausa lunga. Il timer protegge l’attenzione.'],
  ['Blocchi di tempo', 'Dai a ogni impegno importante un orario nel calendario: ciò che non ha un posto tende a non accadere.'],
  ['Urgente o importante?', 'La crescita vive nel quadrante “importante ma non urgente”: proteggilo prima che lo occupino le urgenze.'],
  ['Legge di Parkinson', 'Il lavoro si espande fino a occupare il tempo disponibile: datti scadenze brevi e realistiche.'],
  ['Principio 80/20', 'Spesso il 20% delle attività produce l’80% dei risultati. Quali sono le tue tre attività che contano davvero?'],
  ['Revisione settimanale', 'Una volta a settimana svuota gli sparsi, guarda la settimana che arriva e scegli le priorità. Bastano 20 minuti.'],
  ['Intenzioni “se… allora”', '«Se sono le 7, allora indosso le scarpe da corsa.» Legare un’azione a un momento preciso ne aumenta molto la probabilità.'],
  ['Aggancia le abitudini', 'Lega una nuova abitudine a una che hai già: «dopo il caffè scrivo tre righe nel diario».'],
  ['Le tre priorità', 'Ogni mattina scegli al massimo tre cose che renderebbero la giornata riuscita. Il resto è un bonus.'],
  ['Lavoro profondo', 'Riserva blocchi di 60–90 minuti senza notifiche per ciò che richiede concentrazione. (Cal Newport)'],
  ['Margine tra impegni', 'Lascia 10–15 minuti tra un impegno e l’altro: gli imprevisti non diventeranno ritardi.'],
  ['Una cosa alla volta', 'Passare continuamente da un compito all’altro costa energia e attenzione. Chiudi le schede che non servono.'],
  ['Saper dire di no', 'Ogni sì è un no a qualcos’altro. Prima di accettare chiediti: cosa tolgo per farci spazio?'],
  ['Regola 1-3-5', 'Una giornata realistica: 1 cosa grande, 3 medie, 5 piccole.'],
  ['Raggruppa', 'Metti insieme le attività simili (email, telefonate, commissioni): cambiare contesto consuma energia.'],
  ['Gestisci l’energia, non solo il tempo', 'Le attività difficili nel tuo picco di energia, la routine nei momenti di calo.'],
  ['Gratitudine', 'Annotare ogni sera una cosa andata bene allena lo sguardo su ciò che funziona e aiuta a dormire meglio.'],
  ['Pausa attiva', 'Ogni ora alzati, cammina un minuto, bevi un bicchiere d’acqua. La mente ringrazia.'],
  ['Pianifica la sera prima', 'Cinque minuti la sera per guardare il domani fanno partire la giornata senza esitazioni.'],
  ['L’1% ogni giorno', 'Piccoli miglioramenti costanti, sommati, fanno una grande differenza in un anno. Conta la costanza, non l’intensità. (James Clear)'],
  ['Obiettivi SMART', 'Specifici, Misurabili, Raggiungibili, Rilevanti, con una scadenza. “Leggere di più” diventa “12 libri entro dicembre”.'],
  ['Pre-mortem', 'Prima di un progetto immagina che sia andato male: perché? Ora previeni quelle cause.'],
  ['Piccole ricompense', 'Chiudi un compito difficile con una piccola ricompensa: il cervello impara ad associare fatica e soddisfazione.'],
  ['Progetta l’ambiente', 'Rendi facili le buone abitudini (libro sul cuscino) e scomode quelle cattive (telefono in un’altra stanza).'],
  ['Spazio senza schermi', 'Scegli un momento della giornata senza schermi. La mente ha bisogno di vuoto per creare.'],
  ['Il sonno è produttività', 'Dormire bene non è tempo perso: è quando la memoria consolida ciò che hai imparato.'],
  ['Festeggia i progressi', 'Guarda a fine giornata i compiti spuntati: il senso di progresso è il motore più forte della motivazione.'],
  ['Svuota la mente', 'Annota qui ogni idea o impegno appena arriva: la mente è fatta per avere idee, non per conservarle.']
];
function tipOfDay() { const d = new Date(), doy = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); return TIPS[((doy + UI.tipShift) % TIPS.length + TIPS.length) % TIPS.length]; }

const INS_IC = { '⏪': 'orologio', '🧺': 'gru', '⚑': 'lanterna', '🔥': 'sassi', '☕': 'tazza', '⚖️': 'sassi', '📓': 'libro', '🗓️': 'montagna', '🏅': 'germoglio', '🌟': 'germoglio', '🌱': 'germoglio', '🎯': 'montagna' };
function insights() {
  const out = [], t0 = today(), s = S.settings;
  const arr = arretrati();
  if (arr.length) out.push({ ic: '⏪', tx: `Hai <b>${arr.length}</b> impegn${arr.length > 1 ? 'i rimasti' : 'o rimasto'} indietro. Riprogrammali invece di lasciarli pesare.`, act: 'organize', data: 'week', label: 'Riprogramma' });
  const sp = sparsi();
  if (sp.length >= 8) out.push({ ic: '🧺', tx: `Hai <b>${sp.length}</b> impegni sparsi. Prova la matrice urgente/importante per capire cosa fare, pianificare o lasciar andare.`, act: 'sp-matrix', label: 'Apri la matrice' });
  const soon = S.tasks.filter(t => !t.done && !isRec(t) && t.deadline && t.deadline >= t0 && t.deadline <= addDays(t0, 2) && !t.start);
  soon.forEach(t => out.push({ ic: '⚑', tx: `«${esc(t.title)}» scade ${fmtShort(t.deadline)} e non ha ancora un orario.`, act: 'plan-one', data: t.id, label: 'Trova un orario' }));
  for (let i = 0; i < 7; i++) {
    const ds = addDays(t0, i), m = itemsOn(ds).filter(o => o.t.start).reduce((a, o) => a + (o.t.dur || 0), 0);
    if (m > s.maxHours * 60) out.push({ ic: '🔥', tx: `${fmtShort(ds)} hai <b>${fmtDur(m)}</b> pianificate, oltre il tuo limite di ${s.maxHours}h. Sposta qualcosa a bassa priorità.`, act: 'goto-day', data: ds, label: 'Vedi il giorno' });
  }
  // ore di fila senza pause oggi
  const timed = itemsOn(t0).filter(o => o.t.start).map(o => [toMin(o.t.start), toMin(o.t.start) + (o.t.dur || 0)]).sort((a, b) => a[0] - b[0]);
  let runStart = null, runEnd = null;
  for (const [a, e] of timed) {
    if (runEnd != null && a - runEnd <= 5) runEnd = Math.max(runEnd, e); else { runStart = a; runEnd = e; }
    if (runEnd - runStart >= 180) { out.push({ ic: '☕', tx: `Oggi hai ${fmtDur(runEnd - runStart)} di fila dalle ${toHM(runStart)}: inserisci almeno una pausa di 10 minuti.` }); break; }
  }
  // equilibrio della settimana
  const wk = range(0, 7).map(i => addDays(mondayOf(t0), i)), mins = minutesByCat(wk);
  const lacking = S.cats.filter(c => c.target > 0 && (mins[c.id] || 0) < c.target * 30);
  if (lacking.length) {
    const c = lacking[0];
    out.push({ ic: '⚖️', tx: `Questa settimana hai dedicato <b>${fmtDur(mins[c.id] || 0)}</b> a «${esc(c.name)}» (il tuo obiettivo: ${c.target}h). Ritaglia un momento.`, act: 'new-cat', data: c.id, label: 'Aggiungi un impegno' });
  }
  const h = new Date().getHours();
  if (h >= 19 && !S.journal[t0]) out.push({ ic: '📓', tx: 'Chiudi la giornata con il diario: due minuti per guardare cosa è andato bene e cosa ti porti a domani.', act: 'goto-journal', label: 'Scrivi' });
  if (new Date().getDay() === 0) out.push({ ic: '🗓️', tx: 'È domenica: momento perfetto per la revisione settimanale. Svuota gli sparsi e organizza la settimana che arriva.', act: 'organize-next-week', label: 'Organizza la settimana' });
  S.habits.forEach(hb => { const st = streak(hb); if (st >= 7) out.push({ ic: '🏅', tx: `«${esc(hb.name)}»: ${st} giorni di fila. Ottimo lavoro, continua!` }); });
  const y = addDays(t0, -1), yi = itemsOn(y);
  if (yi.length >= 3) { const d = yi.filter(o => o.done).length; out.push({ ic: d / yi.length >= .7 ? '🌟' : '🌱', tx: `Ieri hai completato ${d} impegni su ${yi.length}.` + (d / yi.length < .5 ? ' Forse la giornata era troppo piena: pianifica un po’ meno, ma con più margine.' : ' Bel ritmo!') }); }
  if (!S.goals.length) out.push({ ic: '🎯', tx: 'Non hai ancora obiettivi per quest’anno. Scegline 2 o 3: danno una direzione a tutti gli impegni.', act: 'goto-anno', label: 'Imposta gli obiettivi' });
  return out;
}

/* ───────── Gemini ───────── */
async function gemini(contents, { json = false, system = '', temperature = 0.6 } = {}) {
  const key = (S.settings.apiKey || '').trim();
  if (!key) throw new Error('Manca la chiave API di Gemini: inseriscila in Impostazioni ⚙️.');
  const model = (S.settings.model || 'gemini-flash-latest').replace(/^models\//, '');
  const body = { contents, generationConfig: { temperature } };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  if (json) body.generationConfig.responseMimeType = 'application/json';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = j.error?.message || `errore ${r.status}`;
    if (r.status === 404) throw new Error(`Il modello «${model}» non è disponibile. In Impostazioni premi “Carica modelli” e scegline un altro. (${msg})`);
    if (r.status === 429) throw new Error('Hai superato il limite gratuito di richieste per ora: riprova tra qualche minuto.');
    throw new Error(msg);
  }
  const txt = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
  if (!txt) throw new Error('Gemini non ha restituito testo (forse la risposta è stata bloccata).');
  return txt;
}
async function listModels() {
  const key = (S.settings.apiKey || '').trim(); if (!key) throw new Error('Inserisci prima la chiave.');
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } });
  const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status);
  return (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini/.test(m.name) && !/embedding|image|tts|audio/.test(m.name)).map(m => m.name.replace('models/', ''));
}
const parseJSON = txt => { try { return JSON.parse(txt); } catch (e) { const m = txt.match(/\{[\s\S]*\}/); return m ? JSON.parse(m[0]) : null; } };
function taskLine(t, o) {
  const c = catOf(t.type);
  return `${t.start ? `${t.start}-${toHM(toMin(t.start) + (t.dur || 0))} ` : ''}${t.title} [${c.name}, priorità ${PRIO[t.prio].toLowerCase()}${t.dur ? ', ' + fmtDur(t.dur) : ''}${t.deadline ? ', scade ' + t.deadline : ''}${isRec(t) ? ', ricorrente' : ''}${o && o.done ? ', FATTO' : ''}]`;
}
function snapshot() {
  const t0 = today(), s = S.settings, L = [];
  L.push(`Oggi è ${fmtLong(t0)} ${t0}, ore ${toHM(nowMin())}.`);
  L.push(`Giornata attiva ${s.dayStart}-${s.dayEnd}, sonno ${s.sleepStart}-${s.sleepEnd}, picco di energia: ${s.peak}, pausa pranzo ${s.lunchOn ? s.lunchStart + '-' + s.lunchEnd : 'no'}, massimo ${s.maxHours}h di impegni al giorno.`);
  L.push('\nCALENDARIO PROSSIMI 7 GIORNI:');
  for (let i = 0; i < 7; i++) { const ds = addDays(t0, i), it = itemsOn(ds); L.push(`- ${fmtLong(ds)} (${ds}): ${it.length ? it.map(o => taskLine(o.t, o)).join('; ') : 'nessun impegno'}`); }
  const sp = sparsi(); L.push(`\nIMPEGNI SPARSI (senza data): ${sp.length ? sp.map(t => taskLine(t)).join('; ') : 'nessuno'}`);
  const ar = arretrati(); if (ar.length) L.push(`ARRETRATI non fatti: ${ar.map(t => `${t.title} (era il ${t.date})`).join('; ')}`);
  const wk = range(0, 7).map(i => addDays(mondayOf(t0), i)), mins = minutesByCat(wk);
  L.push(`\nORE PER TIPOLOGIA QUESTA SETTIMANA: ${S.cats.map(c => `${c.name} ${fmtDur(mins[c.id] || 0)}${c.target ? ` (obiettivo ${c.target}h)` : ''}`).join('; ')}`);
  if (S.vision.word) L.push(`PAROLA DELL’ANNO: ${S.vision.word}${S.vision.why ? ' — ' + S.vision.why : ''}`);
  if (S.goals.length) L.push(`OBIETTIVI DELL’ANNO: ${S.goals.map(g => `${g.text} (${catOf(g.area).name}, ${g.progress || 0}%${g.next ? ', prossimo passo: ' + g.next : ''})`).join('; ')}`);
  if (S.habits.length) L.push(`ABITUDINI: ${S.habits.map(h => `${h.name} (serie di ${streak(h)} giorni)`).join('; ')}`);
  const j = Object.keys(S.journal).sort().slice(-5);
  if (j.length) L.push(`DIARIO RECENTE: ${j.map(d => { const e = S.journal[d]; return `${d}: umore ${e.mood || '?'}/5${e.bene ? ', bene: ' + e.bene : ''}${e.imparato ? ', imparato: ' + e.imparato : ''}${e.domani ? ', domani: ' + e.domani : ''}`; }).join(' | ')}`);
  return L.join('\n');
}
const COACH_SYS = `Sei «Kō», un coach italiano di organizzazione del tempo e di sviluppo personale. Dai del tu. Sei concreto, caldo e mai giudicante.
Rispondi in italiano, in modo conciso (massimo 200 parole, salvo richiesta diversa), con elenchi puntati quando proponi azioni.
Basati sui dati reali dell'utente qui sotto; non inventare impegni che non esistono. Quando proponi impegni nuovi, scrivili come elenco puntato che inizia con un titolo breve, così l'utente può aggiungerli all'app con un clic.
Rispetta il riposo e l'equilibrio: non riempire ogni minuto.`;

async function planGemini(startDs, horizon, includeOverdue) {
  const s = S.settings, t0 = today();
  if (startDs < t0) startDs = t0;
  const days = range(0, horizon).map(i => addDays(startDs, i));
  const cands = planCandidates(startDs, days, includeOverdue);
  if (!cands.length) return { props: [], unplaced: [], tips: ['Non ci sono impegni da collocare nel periodo scelto.'] };
  const fixed = days.map(ds => `${ds} (${GG[parseD(ds).getDay()]}): ` + (busyIntervals(ds).length ? itemsOn(ds).filter(o => o.t.start).map(o => taskLine(o.t)).join('; ') : 'libero')).join('\n');
  const list = cands.map(t => `id=${t.id} | ${t.title} | ${catOf(t.type).name} | priorità ${PRIO[t.prio]} | durata ${t.dur || 30} min | impegno mentale ${ENERGIA[t.energy || 'normale']}${t.deadline ? ' | scadenza ' + t.deadline : ''}${t.date ? (t.date < t0 ? ' | ARRETRATO del ' + t.date : ' | giorno già scelto ' + t.date + ' (manca solo l’ora)') : ''}${t.notes ? ' | note: ' + t.notes.slice(0, 120) : ''}`).join('\n');
  const prompt = `Organizza gli impegni dell'utente nel periodo ${days[0]} – ${days[days.length - 1]}. Adesso sono le ${toHM(nowMin())} del ${t0}: oggi non usare orari già passati.
Giornata attiva ${s.dayStart}-${s.dayEnd}. Picco di energia: ${s.peak}. ${s.lunchOn ? `Pausa pranzo da non occupare: ${s.lunchStart}-${s.lunchEnd}.` : ''} Lascia almeno ${s.buffer} minuti tra un impegno e l'altro. Massimo ${s.maxHours} ore di impegni al giorno.

CALENDARIO FISSO (non spostare, non sovrapporre):
${fixed}

IMPEGNI DA COLLOCARE:
${list}

Regole: nessuna sovrapposizione né con il calendario fisso né tra le tue proposte; rispetta le scadenze; attività ad alta concentrazione e alta priorità nel picco di energia; attività leggere nei momenti di calo; bilancia il carico tra i giorni; se un impegno ha già il giorno scelto, metti solo l'ora in quel giorno; se qualcosa non entra mettilo in "non_collocati".
Rispondi SOLO con JSON: {"proposte":[{"id":"...","data":"YYYY-MM-DD","ora":"HH:MM","motivo":"breve, in italiano"}],"non_collocati":[{"id":"...","motivo":"..."}],"consigli":["2-4 consigli brevi e personali per vivere meglio questo periodo"]}`;
  const txt = await gemini([{ role: 'user', parts: [{ text: prompt }] }], { json: true, temperature: 0.3, system: 'Sei un assistente di pianificazione preciso. Rispondi solo con JSON valido.' });
  const j = parseJSON(txt) || {};
  const ids = new Set(cands.map(t => t.id));
  const props = (j.proposte || []).filter(p => ids.has(p.id) && /^\d{4}-\d{2}-\d{2}$/.test(p.data) && /^\d{1,2}:\d{2}$/.test(p.ora))
    .map(p => ({ id: p.id, ds: p.data, start: p.ora.padStart(5, '0'), why: '✨ ' + (p.motivo || '') }));
  const placed = new Set(props.map(p => p.id));
  const unplaced = (j.non_collocati || []).filter(u => ids.has(u.id) && !placed.has(u.id)).map(u => ({ t: taskById(u.id), why: u.motivo || '' }));
  cands.forEach(t => { if (!placed.has(t.id) && !unplaced.some(u => u.t.id === t.id)) unplaced.push({ t, why: 'non incluso nella proposta' }); });
  return { props, unplaced, tips: (j.consigli || []).map(String) };
}

/* ───────── interfaccia: generale ───────── */
const main = $('#main');
const NAV = [['oggi', 'foglia', 'Oggi'], ['settimana', 'sassi', 'Settimana'], ['mese', 'enso', 'Mese'], ['anno', 'montagna', 'Anno'], ['sparsi', 'gru', 'Sparsi'], ['crescita', 'libro', 'Riflessioni']];
function renderNav() {
  const n = sparsi().length, cur = UI.view === 'coach' ? 'crescita' : UI.view.split(':')[0];
  $('#nav').innerHTML = NAV.map(([v, i, l]) => `<button data-view="${v}" class="${cur === v ? 'on' : ''}">${icon(i)}<span>${l}</span>${v === 'sparsi' && n ? `<span class="badge">${n}</span>` : ''}</button>`).join('');
}
const VIEWS = {};
function render() { (VIEWS[UI.view] || VIEWS.oggi)(); renderNav(); saveUI(); const b = $('#brandKo'); if (b && !b.innerHTML) b.innerHTML = ko('medita'); if (typeof refreshPonteStatus === 'function') refreshPonteStatus(); }
function go(view, push = true) {
  if (push && view !== UI.view) history.pushState({ v: view }, '', location.pathname);
  UI.view = view; render(); window.scrollTo({ top: 0 });
}
/* il tasto «indietro» del telefono torna alla pagina precedente dell'app */
window.addEventListener('popstate', e => {
  if (typeof ZEN !== 'undefined' && ZEN) { closeZen(true); return; }
  if (typeof ADD !== 'undefined' && ADD) { closeAggiungi(true); return; }
  if (!$('#modal').classList.contains('hidden')) closeModal();
  if (typeof FOCUS !== 'undefined' && FOCUS) closeFocus();
  UI.view = e.state?.v || 'oggi'; render(); window.scrollTo({ top: 0 });
});
/* tema: giorno, notte o automatico (segue il telefono) */
const THEME_KEY = 'ko-tema';
const getTheme = () => { try { return localStorage.getItem(THEME_KEY) || 'auto'; } catch (e) { return 'auto'; } };
const DARK_MQ = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const t = getTheme(), night = t === 'notte' || (t === 'auto' && DARK_MQ.matches);
  document.documentElement.dataset.theme = night ? 'notte' : 'giorno';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', night ? '#1f1b17' : '#7a5b40');
}
DARK_MQ.addEventListener?.('change', applyTheme);

let toastTimer;
function toast(msg, label, fn, ms = 4500) {
  const el = $('#toast'); clearTimeout(toastTimer);
  el.innerHTML = `<span>${msg}</span>${label ? `<button>${label}</button>` : ''}`;
  el.classList.remove('hidden');
  if (label) el.querySelector('button').onclick = () => { el.classList.add('hidden'); fn(); };
  toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
}
let UNDO = null;
function snapshotUndo() { UNDO = JSON.stringify(S.tasks); }
function undo() { if (UNDO) { S.tasks = JSON.parse(UNDO); UNDO = null; save(); render(); toast('Annullato'); } }

function openModal(html, wide = false) {
  const m = $('#modal'), sh = $('#sheet');
  sh.className = 'sheet' + (wide ? ' wide' : ''); sh.innerHTML = html; m.classList.remove('hidden');
  const f = sh.querySelector('[autofocus]'); if (f) setTimeout(() => f.focus(), 30);
  return sh;
}
function closeModal() { $('#modal').classList.add('hidden'); $('#sheet').innerHTML = ''; }
$('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') closeModal(); });

/* elementi riutilizzabili */
function hintText(h) {
  if (!h) return '';
  const p = [];
  if (h.date) p.push(fmtShort(h.date) + (h.start ? ' ' + h.start : ''));
  else if (h.start) p.push(h.start);
  if (h.type) p.push(catOf(h.type).name);
  if (h.prio) p.push('priorità ' + PRIO[h.prio].toLowerCase());
  if (h.dur) p.push(fmtDur(h.dur));
  if (h.deadline) p.push('entro ' + fmtShort(h.deadline));
  if (h.rep) p.push(REP[h.rep].toLowerCase());
  return p.join(' · ');
}
function metaHTML(t, o = {}) {
  const c = catOf(t.type);
  if (t.inbox) { const ht = hintText(t.hint); return `<div class="meta"><span class="chip inbox-chip">🧺 da smistare</span>${ht ? `<span class="chip">💡 ${esc(ht)}</span>` : ''}${t.voice ? '<span class="chip">🎙 dettato</span>' : ''}</div>`; }
  return `<div class="meta">${t.prio === 1 ? '<span class="prio p1">Alta</span>' : ''}${t.dur ? `<span class="chip">⏱ ${fmtDur(t.dur)}</span>` : ''}${t.deadline ? `<span class="chip ${!t.done && t.deadline <= addDays(today(), 1) ? 'warn' : ''}">⚑ entro ${fmtShort(t.deadline)}</span>` : ''}${isRec(t) ? '<span class="chip" title="' + REP[t.rep] + '">↻</span>' : ''}${o.date && t.date ? `<span class="chip">📅 ${fmtShort(t.date)}${t.start ? ' ' + t.start : ''}</span>` : ''}${t.ext ? '<span class="chip" title="Da Google Calendar">📅</span>' : ''}${t.place ? `<span class="chip">📍 ${esc(t.place)}</span>` : ''}</div>`;
}
function rowHTML(o, opts = {}) {
  const t = o.t, c = catOf(t.type);
  const tm = t.start ? `${t.start}–${toHM(toMin(t.start) + (t.dur || 0))}` : (opts.tm || 'in giornata');
  return `<div class="row ${o.done ? 'done' : ''}" style="--c:${c.color}">
    <input type="checkbox" class="chk" data-id="${t.id}" data-ds="${o.ds || ''}" ${o.done ? 'checked' : ''} aria-label="Segna come fatto">
    <span class="tm">${tm}</span>
    <div class="tt" data-open="${t.id}" data-ds="${o.ds || ''}"><b>${esc(t.title)}</b>${metaHTML(t)}</div>${opts.actions || ''}${o.done || opts.noFocus ? '' : `<button class="btn sm ghost focus-b" data-act="focus" data-id="${t.id}" title="Momento di concentrazione (timer)">◯</button>`}${icon(catIcon(t.type))}</div>`;
}
function spItemHTML(t, compact) {
  const c = catOf(t.type);
  return `<div class="sp-item" style="--c:${c.color}" data-drag="${t.id}" data-open="${t.id}" title="Trascina nel calendario oppure clicca per modificare">
    <span class="handle" aria-hidden="true">⠿</span>
    <div class="tt"><b>${esc(t.title)}</b>${metaHTML(t, { date: true })}
    ${compact ? '' : t.inbox ? `<div class="acts" style="margin-top:6px">${hintText(t.hint) ? `<button class="btn sm moss" data-act="use-hint" data-id="${t.id}">✓ Usa il suggerimento</button>` : ''}<button class="btn sm" data-act="triage" data-id="${t.id}">Smista</button><button class="btn sm ghost" data-act="done-one" data-id="${t.id}" title="Fatto">✓</button><button class="btn sm ghost danger" data-act="del" data-id="${t.id}" title="Elimina">🗑</button></div>` : `<div class="acts" style="margin-top:6px"><button class="btn sm" data-act="plan-one" data-id="${t.id}">📅 Trova un orario</button><button class="btn sm" data-act="set-today" data-id="${t.id}">Oggi</button><button class="btn sm" data-act="set-tomorrow" data-id="${t.id}">Domani</button><button class="btn sm ghost" data-act="done-one" data-id="${t.id}" title="Fatto">✓</button><button class="btn sm ghost danger" data-act="del" data-id="${t.id}" title="Elimina">🗑</button></div>`}</div>${t.inbox ? icon('gru') : icon(catIcon(t.type))}</div>`;
}
function loadBar(mins) {
  const max = S.settings.maxHours * 60, p = Math.min(100, mins / max * 100);
  const col = mins > max ? '#e0533d' : mins > max * .8 ? '#e8a33d' : 'var(--accent)';
  return `<div class="lbar"><span style="width:${p}%;background:${col}"></span></div>`;
}

/* ───────── settogramma della giornata ───────── */
function arcPath(cx, cy, m1, m2, ro, ri) {
  m2 = Math.min(m2, m1 + 1439.5);
  const ang = m => m / 1440 * 2 * Math.PI - Math.PI / 2, P = (a, r) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const a1 = ang(m1), a2 = ang(m2), large = (m2 - m1) > 720 ? 1 : 0;
  const [x1, y1] = P(a1, ro), [x2, y2] = P(a2, ro), [x3, y3] = P(a2, ri), [x4, y4] = P(a1, ri);
  const f = n => n.toFixed(2);
  return `M${f(x1)} ${f(y1)}A${ro} ${ro} 0 ${large} 1 ${f(x2)} ${f(y2)}L${f(x3)} ${f(y3)}A${ri} ${ri} 0 ${large} 0 ${f(x4)} ${f(y4)}Z`;
}
function settogramma(ds) {
  const s = S.settings, items = itemsOn(ds), cx = 160, cy = 160, R = 132, r = 64;
  const ss = toMin(s.sleepStart), se = toMin(s.sleepEnd), ds0 = toMin(s.dayStart), de = toMin(s.dayEnd);
  let svg = `<svg viewBox="0 0 320 320" role="img" aria-label="Settogramma della giornata">`;
  if (UI.pie === 'orologio') {
    svg += `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="var(--soft)" stroke-width="${R - r}"/>`;
    const sleep = ss > se ? [[ss, 1440], [0, se]] : [[ss, se]];
    sleep.forEach(([a, b]) => { if (b > a) svg += `<path d="${arcPath(cx, cy, a, b, R, r)}" fill="var(--line)" opacity=".9"><title>Sonno ${toHM(a)}–${toHM(b)}</title></path>`; });
    svg += `<path d="${arcPath(cx, cy, ds0, de, R + 5, R + 2)}" fill="var(--accent)" opacity=".5"><title>Giornata attiva ${s.dayStart}–${s.dayEnd}</title></path>`;
    if (s.lunchOn) svg += `<path d="${arcPath(cx, cy, toMin(s.lunchStart), toMin(s.lunchEnd), R, r)}" fill="var(--muted)" opacity=".15"><title>Pausa pranzo</title></path>`;
    items.filter(o => o.t.start).forEach(o => {
      const a = toMin(o.t.start), b = a + Math.max(o.t.dur || 15, 6), c = catOf(o.t.type);
      svg += `<path class="seg" data-open="${o.t.id}" data-ds="${ds}" d="${arcPath(cx, cy, a + 1, Math.min(b, 1440) - 1, R, r)}" fill="${c.color}" opacity="${o.done ? .4 : .95}" stroke="var(--card)" stroke-width="1"><title>${esc(o.t.title)} · ${o.t.start}–${toHM(b)} · ${esc(c.name)}${o.done ? ' · fatto' : ''}</title></path>`;
    });
    for (let h = 0; h < 24; h++) {
      const a = h / 24 * 2 * Math.PI - Math.PI / 2, big = h % 3 === 0;
      const x1 = cx + (R + 7) * Math.cos(a), y1 = cy + (R + 7) * Math.sin(a), x2 = cx + (R + (big ? 13 : 10)) * Math.cos(a), y2 = cy + (R + (big ? 13 : 10)) * Math.sin(a);
      svg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--muted)" stroke-width="${big ? 1.6 : .8}"/>`;
      if (big) svg += `<text x="${(cx + (R + 22) * Math.cos(a)).toFixed(1)}" y="${(cy + (R + 22) * Math.sin(a) + 4).toFixed(1)}" text-anchor="middle" font-size="11" fill="var(--muted)">${h}</text>`;
    }
    if (ds === today()) {
      const a = nowMin() / 1440 * 2 * Math.PI - Math.PI / 2;
      svg += `<line x1="${cx + (r - 6) * Math.cos(a)}" y1="${cy + (r - 6) * Math.sin(a)}" x2="${cx + (R + 4) * Math.cos(a)}" y2="${cy + (R + 4) * Math.sin(a)}" stroke="#e0533d" stroke-width="2.5" stroke-linecap="round"/><circle cx="${cx + (R + 4) * Math.cos(a)}" cy="${cy + (R + 4) * Math.sin(a)}" r="4" fill="#e0533d"/>`;
    }
    const planned = items.filter(o => o.t.start).reduce((a, o) => a + Math.max(0, Math.min(toMin(o.t.start) + (o.t.dur || 0), de) - Math.max(toMin(o.t.start), ds0)), 0);
    const free = Math.max(0, de - ds0 - planned - (s.lunchOn ? toMin(s.lunchEnd) - toMin(s.lunchStart) : 0));
    svg += `<text x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="22" font-weight="800" fill="var(--ink)">${fmtDur(planned)}</text><text x="${cx}" y="${cy + 10}" text-anchor="middle" font-size="11" fill="var(--muted)">pianificate</text><text x="${cx}" y="${cy + 28}" text-anchor="middle" font-size="11" fill="var(--accent)">${fmtDur(free)} libere</text>`;
  } else {
    const m = minutesByCat([ds]); const awake = (de - ds0) - (s.lunchOn ? toMin(s.lunchEnd) - toMin(s.lunchStart) : 0);
    const used = Object.values(m).reduce((a, b) => a + b, 0), free = Math.max(0, awake - used), tot = Math.max(used + free, 1);
    let acc = 0; const segs = S.cats.filter(c => m[c.id]).map(c => ({ c, v: m[c.id] }));
    if (free) segs.push({ c: { id: '_free', name: 'Tempo libero', color: 'var(--soft)' }, v: free });
    segs.forEach(sg => { const a = acc / tot * 1440, b = (acc + sg.v) / tot * 1440; acc += sg.v; svg += `<path d="${arcPath(cx, cy, a, b, R, r - 20)}" fill="${sg.c.color}" stroke="var(--card)" stroke-width="2"><title>${esc(sg.c.name)}: ${fmtDur(sg.v)} (${Math.round(sg.v / tot * 100)}%)</title></path>`;
      if (sg.v / tot > .07) { const mid = (a + b) / 2 / 1440 * 2 * Math.PI - Math.PI / 2, rr = (R + r - 20) / 2; svg += `<text x="${(cx + rr * Math.cos(mid)).toFixed(1)}" y="${(cy + rr * Math.sin(mid) + 4).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="${sg.c.id === '_free' ? 'var(--muted)' : '#fff'}">${Math.round(sg.v / tot * 100)}%</text>`; } });
    svg += `<text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="12" fill="var(--muted)">per tipologia</text>`;
  }
  svg += '</svg>';
  const m = minutesByCat([ds]), tot = Object.values(m).reduce((a, b) => a + b, 0) || 1;
  const leg = S.cats.filter(c => m[c.id]).sort((a, b) => m[b.id] - m[a.id]).map(c => `<div class="li"><span class="dot" style="--c:${c.color}"></span><span class="n">${esc(c.name)}</span><span class="v">${fmtDur(m[c.id])} · ${Math.round(m[c.id] / tot * 100)}%</span></div>`).join('');
  const nd = items.filter(o => o.done).length;
  return `<div class="pie-wrap">${svg}<div class="legend">${leg || '<div class="muted small">Nessun impegno con durata in questa giornata.</div>'}
    ${items.length ? `<div style="margin-top:8px"><div class="small muted" style="margin-bottom:4px">Completati ${nd} su ${items.length}</div><div class="progress"><span style="width:${nd / items.length * 100}%"></span></div></div>` : ''}</div></div>`;
}

/* ───────── griglia oraria (giorno e settimana) ───────── */
function layoutLanes(items) {
  items.sort((a, b) => a.s - b.s || b.e - a.e);
  let cl = [], end = -1; const groups = [];
  for (const it of items) { if (cl.length && it.s >= end) { groups.push(cl); cl = []; end = -1; } cl.push(it); end = Math.max(end, it.e); }
  if (cl.length) groups.push(cl);
  for (const g of groups) { const lanes = []; for (const it of g) { let i = lanes.findIndex(e => e <= it.s); if (i < 0) { i = lanes.length; lanes.push(0); } lanes[i] = it.e; it.lane = i; } g.forEach(it => it.lanes = lanes.length); }
}
function gridHTML(dates, H) {
  const s = S.settings; let gs = Math.floor(toMin(s.dayStart) / 60), ge = Math.ceil(toMin(s.dayEnd) / 60);
  const per = dates.map(ds => itemsOn(ds));
  per.forEach(l => l.forEach(o => { if (o.t.start) { const a = toMin(o.t.start); gs = Math.min(gs, Math.floor(a / 60)); ge = Math.max(ge, Math.ceil((a + (o.t.dur || 30)) / 60)); } }));
  gs = Math.max(0, gs); ge = Math.min(24, ge);
  const t0 = today(), n = dates.length, nm = nowMin(), HT = (ge - gs) * H;
  let h = `<div class="gwrap"><div class="g" style="grid-template-columns:44px repeat(${n},minmax(${n > 1 ? 92 : 180}px,1fr))"><div class="gc0"></div>`;
  dates.forEach((ds, i) => {
    const d = parseD(ds), mins = per[i].reduce((a, o) => a + (o.t.dur || 0), 0);
    h += `<div class="ghd ${ds === t0 ? 'today' : ''}" data-dropdate="${ds}"><a data-act="goto-day" data-ds="${ds}" title="Apri il giorno">${GGs[d.getDay()]} <b>${d.getDate()}</b></a><span class="ld">${mins ? fmtDur(mins) : ''}</span>${loadBar(mins)}</div>`;
  });
  h += `<div class="gc0">senza<br>orario</div>`;
  dates.forEach((ds, i) => { h += `<div class="gun" data-dropdate="${ds}">${per[i].filter(o => !o.t.start).map(o => `<div class="uchip ${o.done ? 'done' : ''}" style="--c:${catOf(o.t.type).color}" ${fixedT(o.t) ? '' : `data-drag="${o.t.id}"`} data-open="${o.t.id}" data-ds="${ds}" title="${esc(o.t.title)}">${o.t.prio === 1 ? '<span class="pdot"></span>' : ''}${esc(o.t.title)}</div>`).join('')}</div>`; });
  h += `<div class="gtimes" style="height:${HT}px">${range(gs, ge).map(x => `<span style="top:${(x - gs) * H}px">${pad(x)}:00</span>`).join('')}</div>`;
  dates.forEach((ds, i) => {
    const timed = per[i].filter(o => o.t.start).map(o => ({ o, s: toMin(o.t.start), e: toMin(o.t.start) + (o.t.dur || 30) }));
    layoutLanes(timed);
    h += `<div class="gcol ${ds === t0 ? 'today' : ''}" data-date="${ds}" data-gs="${gs}" data-h="${H}" style="height:${HT}px;background-size:100% ${H}px">`;
    if (s.lunchOn) { const a = Math.max(toMin(s.lunchStart), gs * 60), b = Math.min(toMin(s.lunchEnd), ge * 60); if (b > a) h += `<div class="lunch" style="top:${(a - gs * 60) / 60 * H}px;height:${(b - a) / 60 * H}px" title="Pausa pranzo"></div>`; }
    timed.forEach(b => {
      const t = b.o.t, c = catOf(t.type), rec = isRec(t), top = (b.s - gs * 60) / 60 * H, ht = Math.max(18, (b.e - b.s) / 60 * H - 2);
      h += `<div class="blk ${b.o.done ? 'done' : ''} ${fixedT(t) ? 'rec' : ''}" ${fixedT(t) ? '' : `data-drag="${t.id}"`} data-open="${t.id}" data-ds="${ds}" style="--c:${c.color};top:${top}px;height:${ht}px;left:calc(${b.lane}/${b.lanes}*100% + 2px);width:calc(100%/${b.lanes} - 4px)" title="${esc(t.title)} · ${t.start}–${toHM(b.e)} · ${esc(c.name)} · priorità ${PRIO[t.prio].toLowerCase()}${t.ext ? ' · da Google Calendar' : rec ? ' · ricorrente (si modifica dalla scheda)' : ' · trascina per spostare'}"><div class="bt">${t.prio === 1 ? '<span class="pdot"></span>' : ''}${esc(t.title)}</div>${ht > 32 ? `<div class="bm">${t.start}–${toHM(b.e)}${rec ? ' ↻' : ''}</div>` : ''}</div>`;
    });
    if (ds === t0 && nm >= gs * 60 && nm <= ge * 60) h += `<div class="now" style="top:${(nm - gs * 60) / 60 * H}px"></div>`;
    h += '</div>';
  });
  return h + '</div></div>';
}

/* ───────── vista OGGI ───────── */
VIEWS.oggi = function () {
  const ds = UI.date, t0 = today(), items = itemsOn(ds);
  const over = ds === t0 ? arretrati() : [];
  const focus = S.journal[addDays(ds, -1)]?.domani;
  const sp = sparsi();
  const tip = tipOfDay();
  const nd = items.filter(o => o.done).length, lv = items.length ? nd / items.length : 0;
  const planned = items.filter(o => o.t.start).reduce((a, o) => a + (o.t.dur || 0), 0);
  main.innerHTML = `
  ${heroHTML({
    art: lantern(lv), cls: 'hero-oggi',
    title: ds === t0 ? 'Oggi' : `<span style="text-transform:capitalize">${GG[parseD(ds).getDay()]}</span>`,
    sub: `<span style="text-transform:capitalize">${fmtLong(ds)}</span>${items.length ? ` · ${nd} di ${items.length}` : ''}`,
    acts: `<button class="btn sm" data-act="day-prev" aria-label="Giorno precedente">‹</button>${ds !== t0 ? '<button class="btn sm" data-act="day-today">Oggi</button>' : ''}<button class="btn sm" data-act="day-next" aria-label="Giorno successivo">›</button>
      <input type="date" value="${ds}" data-act-change="pick-day" class="btn sm hide-m" aria-label="Scegli il giorno">
      <button class="chip" id="calChip" data-act="sync" title="Sincronizza con Google Calendar"></button>
      <button class="btn pri" data-act="organize" data-scope="day">✨ Organizza</button>`
  })}
  ${!S.tasks.length ? onboardHTML() : ''}
  ${typeof ponteOn === 'function' && !ponteOn() && !localStorage.getItem('ko-no-link') ? `<div class="banner">${icon('montagna')}<div style="flex:1">Collega i tuoi calendari Google</div>${gOn() ? '<button class="btn sm g-btn" data-act="g-login"><span class="g-logo">G</span> Accedi</button>' : '<button class="btn sm moss" data-act="paste-link">Incolla il link</button>'}<button class="btn sm ghost" data-act="no-link" title="Non mostrare più">✕</button></div>` : ''}
  ${typeof gServeAccesso === 'function' && gServeAccesso().length ? `<div class="banner">${icon('chochin')}<div style="flex:1">Google chiede di ricollegarti per aggiornare i calendari</div><button class="btn sm g-btn" data-act="g-ric"><span class="g-logo">G</span> Riconnetti</button></div>` : ''}
  ${daSmistare().length ? `<div class="banner">${icon('gru')}<div style="flex:1">Hai <b>${daSmistare().length}</b> impegn${daSmistare().length > 1 ? 'i' : 'o'} da smistare tra gli sparsi.</div><button class="btn sm moss" data-act="triage">Smista ora</button></div>` : ''}
  ${focus ? `<div class="banner">${ko('saluta')}<div>Il proposito che hai scritto ieri sera: <b>«${esc(focus)}»</b></div></div>` : ''}
  <div class="card agenda">
    ${items.length ? items.map(o => rowHTML(o)).join('') : `<div class="empty-art">${pic('ko-dorme')}<div>Giornata libera</div></div>`}
    ${over.length ? `<div class="sub">⏪ Rimasti indietro (${over.length})</div>${over.map(t => rowHTML({ t, ds: t.date, done: false }, { tm: fmtShort(t.date), actions: `<button class="btn sm" data-act="set-today" data-id="${t.id}">Oggi</button><button class="btn sm ghost" data-act="to-sparsi" data-id="${t.id}" title="Togli la data">↩ sparsi</button>` })).join('')}` : ''}
    <div class="agenda-f"><button class="btn sm" data-act="new" data-ds="${ds}">＋ Nuovo</button></div>
    <div class="tracker">${ensoRing(lv, `<b>${nd}/${items.length}</b><span class="small muted">completati</span>`)}${weekStrip()}</div>
  </div>
  <div class="tiles">
    ${tileHTML('oggi:giornata', pic('icona-enso'), 'La giornata', planned ? fmtDur(planned) + ' pianificate' : '24 ore')}
    ${tileHTML('oggi:linea', pic('icona-sassi'), 'Linea del tempo', 'trascina e sposta')}
    ${tileHTML('sparsi', pic('icona-gru'), 'Sparsi', sp.length ? `${sp.length} da pianificare` : 'mente libera')}
    ${tileHTML('', pic('ko-cuscino'), 'Concentrazione', 'un respiro, poi via', 'focus-free')}
    ${SABBIA_TILE()}
  </div>`;
};
VIEWS['oggi:giornata'] = function () {
  const ds = UI.date;
  main.innerHTML = `${backHTML('oggi', 'Oggi')}
  <div class="pagehead"><h2>La giornata <small style="text-transform:capitalize">${fmtShort(ds)}</small></h2><span class="sp"></span><span class="seg-tog"><button data-act="pie" data-v="orologio" class="${UI.pie === 'orologio' ? 'on' : ''}">24 ore</button><button data-act="pie" data-v="tipologie" class="${UI.pie === 'tipologie' ? 'on' : ''}">Tipologie</button></span></div>
  <div class="card pie-card big-pie">${settogramma(ds)}</div>`;
};
VIEWS['oggi:linea'] = function () {
  const ds = UI.date, sp = sparsi().sort(spSort);
  main.innerHTML = `${backHTML('oggi', 'Oggi')}
  <div class="pagehead"><button class="btn sm" data-act="day-prev">‹</button><h2>Linea del tempo <small style="text-transform:capitalize">${fmtShort(ds)}</small></h2><button class="btn sm" data-act="day-next">›</button><span class="sp"></span><button class="btn pri" data-act="organize" data-scope="day">✨ Organizza</button></div>
  <div class="grid-wk">
    <div class="card side"><h3>${icon('gru')}Sparsi <span class="badge">${sp.length}</span></h3>
      <div class="dropsp" data-dropsparsi="1">${sp.length ? sp.map(t => spItemHTML(t, true)).join('') : '<div class="empty">Mente libera 🌿</div>'}</div></div>
    <div class="card">${gridHTML([ds], 52)}</div>
  </div>`;
};
/* ───────── pezzi della nuova grafica: intestazioni illustrate, tessere, ritorno ───────── */
function heroHTML({ art, title, sub = '', acts = '', cls = '' }) {
  return `<section class="hero ${cls}"><div class="art">${art}</div><div class="hx"><h2>${title}</h2>${sub ? `<div class="sub1">${sub}</div>` : ''}${acts ? `<div class="acts">${acts}</div>` : ''}</div></section>`;
}
const tileHTML = (view, art, title, note = '', act = '') => `<button class="tile" ${act ? `data-act="${act}"` : `data-view="${view}"`}><span class="ta">${art}</span><b>${title}</b>${note ? `<small>${note}</small>` : ''}</button>`;
const backHTML = (view, label) => `<button class="back" data-view="${view}">‹ ${label}</button>`;
function onboardHTML() {
  return `<div class="card onboard" style="margin-bottom:16px"><div class="ob">${ko('saluta')}<div><h3 style="font-size:22px;margin-bottom:6px;font-weight:500">Ti do il benvenuto nel tuo giardino</h3>
  <div>Scrivi o 🎙 detta ciò che ti viene in mente: finisce negli <b>Sparsi</b>, poi lo smisti con calma.</div>
  <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-act="load-sample">Prova con degli esempi</button><button class="btn" data-act="${typeof gOn === 'function' && gOn() ? 'g-login' : 'settings'}">📅 Collega Calendar</button><button class="btn ghost" data-act="help">Come si scrive?</button></div></div></div></div>`;
}
function spScore(t) { let sc = (4 - t.prio) * 10; if (t.deadline) sc += Math.max(0, 20 - daysBetween(today(), t.deadline)) * 2; return sc; }
const spSort = (a, b) => spScore(b) - spScore(a) || a.created - b.created;

/* ───────── vista SETTIMANA ───────── */
VIEWS.settimana = function () {
  const w = UI.week, dates = range(0, 7).map(i => addDays(w, i)), end = dates[6], t0 = today();
  const sp = sparsi().sort(spSort), mins = minutesByCat(dates), tot = Object.values(mins).reduce((a, b) => a + b, 0);
  const a = parseD(w), b = parseD(end);
  const title = a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${MM[b.getMonth()]} ${b.getFullYear()}` : `${a.getDate()} ${MMs[a.getMonth()]} – ${b.getDate()} ${MMs[b.getMonth()]} ${b.getFullYear()}`;
  main.innerHTML = `
  ${heroHTML({
    art: pic('scena-percorso'), cls: 'wide hero-banner', title: 'Settimana', sub: title,
    acts: `<button class="btn sm" data-act="week-prev">‹</button>${w !== mondayOf(t0) ? '<button class="btn sm" data-act="week-today">Questa</button>' : ''}<button class="btn sm" data-act="week-next">›</button><button class="btn pri" data-act="organize" data-scope="week">✨ Organizza</button>`
  })}
  <div class="grid-wk">
    <div class="card side"><h3>${icon('gru')}Sparsi <span class="badge">${sp.length}</span></h3>
      <div class="dropsp" data-dropsparsi="1">${sp.length ? sp.map(t => spItemHTML(t, true)).join('') : '<div class="empty">Nessuno sparso 🎉</div>'}</div>
      </div>
    <div class="card" style="padding:10px">${gridHTML(dates, 44)}</div>
  </div>
  <div class="grid2" style="grid-template-columns:1fr">
    <div class="card"><h3>${icon('sassi')}Tempo per tipologia</h3>${S.cats.filter(c => mins[c.id] || c.target).map(c => balRow(c, mins[c.id] || 0, false)).join('') || '<div class="empty">Nessun impegno questa settimana.</div>'}
      <div class="small muted">Totale: <b>${fmtDur(tot)}</b></div></div>
  </div>`;
};
function balRow(c, m, editable) {
  const tgt = (c.target || 0) * 60, max = Math.max(tgt, m, 60) * 1.15;
  return `<div class="bal"><span style="display:flex;gap:6px;align-items:center"><span class="dot" style="--c:${c.color}"></span>${esc(c.name)}</span>
    <div class="track" style="--c:${c.color}"><span style="width:${m / max * 100}%"></span>${tgt ? `<i style="left:${tgt / max * 100}%" title="Obiettivo ${c.target}h"></i>` : ''}</div>
    ${editable ? `<span><input type="number" min="0" step="0.5" value="${c.target || 0}" data-cat-target="${c.id}" title="Obiettivo ore a settimana"> h</span>` : `<span class="muted">${fmtDur(m)}</span>`}</div>`;
}

/* ───────── vista MESE ───────── */
const SABBIA_TILE = (sub = 'traccia con il dito, respira') => `<button class="tile wide-tile" data-act="sand"><span class="wt-img" style="background-image:url('${ART_IMG.sabbia || ART_IMG['scena-giardino']}')"></span><span class="wt-ko">${pic('ko-rastrello')}</span><span class="wt-tx"><b>Giardino di sabbia</b><small>${sub}</small></span></button>`;
VIEWS.mese = function () {
  const t0 = today(), m0 = UI.month || t0.slice(0, 7), [y, m] = m0.split('-').map(Number);
  const first = new Date(y, m - 1, 1), off = (first.getDay() + 6) % 7, nd = new Date(y, m, 0).getDate();
  const sel = UI.mdate && UI.mdate.startsWith(m0) ? UI.mdate : (t0.startsWith(m0) ? t0 : iso(first));
  const max = S.settings.maxHours * 60, dl = {};
  S.tasks.forEach(t => { if (t.deadline && !t.done && t.deadline.startsWith(m0)) (dl[t.deadline] = dl[t.deadline] || []).push(t); });
  let cells = '', tot = 0, tmin = 0, fatti = 0;
  for (let i = 0; i < off; i++) cells += '<div class="mc out" aria-hidden="true"></div>';
  for (let d = 1; d <= nd; d++) {
    const ds = iso(new Date(y, m - 1, d)), it = itemsOn(ds), mins = it.reduce((a, o) => a + (o.t.dur || 0), 0), wd = new Date(y, m - 1, d).getDay();
    tot += it.length; tmin += mins; fatti += it.filter(o => o.done).length;
    const chips = it.slice(0, 3).map(o => `<span class="mchip ${o.done ? 'done' : ''}" style="--c:${catOf(o.t.type).color}">${o.t.start ? `<i>${o.t.start}</i> ` : ''}${esc(o.t.title)}</span>`).join('') + (it.length > 3 ? `<span class="mmore">+${it.length - 3}</span>` : '');
    const dots = it.slice(0, 6).map(o => `<i class="${o.done ? 'done' : ''}" style="--c:${catOf(o.t.type).color}"></i>`).join('');
    cells += `<button class="mc ${ds === t0 ? 'today' : ''} ${ds === sel ? 'sel' : ''} ${wd === 0 || wd === 6 ? 'we' : ''} ${ds < t0 ? 'past' : ''}" data-act="mpick" data-ds="${ds}" data-dropdate="${ds}" title="${fmtLong(ds)}: ${it.length} impegni${mins ? ', ' + fmtDur(mins) : ''}">
      <span class="mn">${d}</span>${dl[ds] ? `<span class="mflag" title="Scadenze: ${esc(dl[ds].map(t => t.title).join(', '))}">⚑</span>` : ''}
      <span class="mchips">${chips}</span><span class="mdots">${dots}</span>${mins ? `<span class="mload" style="--p:${Math.min(100, mins / max * 100).toFixed(0)}%;--lc:${mins > max ? 'var(--rust)' : 'var(--accent)'}"></span>` : ''}</button>`;
  }
  const rest = (7 - (off + nd) % 7) % 7;
  for (let i = 0; i < rest; i++) cells += '<div class="mc out" aria-hidden="true"></div>';
  const selItems = itemsOn(sel), sp = sparsi().sort(spSort);
  const prev = iso(new Date(y, m - 2, 1)).slice(0, 7), next = iso(new Date(y, m, 1)).slice(0, 7);
  main.innerHTML = `
  ${heroHTML({
    art: pic('scena-giardino'), cls: 'wide hero-mese', title: `<span style="text-transform:capitalize">${MM[m - 1]}</span> ${y}`,
    sub: tot ? `${tot} impegn${tot === 1 ? 'o' : 'i'} · ${fmtDur(tmin)}${fatti ? ` · ${fatti} fatti` : ''}` : 'un mese tutto da scrivere',
    acts: `<button class="btn sm" data-act="month-go" data-m="${prev}" aria-label="Mese precedente">‹</button>${m0 !== t0.slice(0, 7) ? '<button class="btn sm" data-act="month-go" data-m="">Oggi</button>' : ''}<button class="btn sm" data-act="month-go" data-m="${next}" aria-label="Mese successivo">›</button>`
  })}
  <div class="mese-wrap">
    <div class="card month-card">
      <div class="mgrid2">${['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'].map(x => `<div class="mwd">${x}</div>`).join('')}${cells}</div>
    </div>
    <div class="stack">
      <div class="card mday-card"><h3>${icon(catIcon(selItems[0]?.t.type || 'crescita'))}<span style="text-transform:capitalize">${fmtShort(sel)}</span><span class="sp"></span><button class="btn sm" data-act="goto-day" data-ds="${sel}">Apri</button><button class="btn sm" data-act="new" data-ds="${sel}" aria-label="Nuovo impegno">＋</button></h3>
        ${selItems.length ? selItems.map(o => rowHTML(o, { noFocus: true })).join('') : `<div class="empty-art small-art">${pic('ko-dorme')}<div>Giornata libera</div></div>`}
        ${(dl[sel] || []).map(t => `<div class="mdl" data-open="${t.id}">⚑ scade: <b>${esc(t.title)}</b></div>`).join('')}</div>
      ${sp.length ? `<div class="card side"><h3>${icon('gru')}Sparsi <span class="badge">${sp.length}</span></h3><div class="small muted" style="margin:-6px 0 8px">trascinali su un giorno</div>
        <div class="dropsp" data-dropsparsi="1">${sp.slice(0, 6).map(t => spItemHTML(t, true)).join('')}${sp.length > 6 ? `<div class="small muted">…e altri ${sp.length - 6}</div>` : ''}</div></div>` : ''}
    </div>
  </div>`;
};

/* ───────── vista ANNO ───────── */
VIEWS.anno = function () {
  const y = UI.year, t0 = today(), max = S.settings.maxHours * 60;
  let months = '';
  for (let m = 0; m < 12; m++) {
    const first = new Date(y, m, 1), off = (first.getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
    let cells = ['L', 'M', 'M', 'G', 'V', 'S', 'D'].map(x => `<div class="wd">${x}</div>`).join('') + '<div></div>'.repeat(off), mt = 0, mc = 0;
    for (let d = 1; d <= nd; d++) {
      const ds = iso(new Date(y, m, d)), it = itemsOn(ds), mins = it.reduce((a, o) => a + (o.t.dur || 0), 0); mt += mins; mc += it.length;
      const pct = mins ? Math.min(85, 12 + mins / max * 73) : 0, wd = new Date(y, m, d).getDay();
      cells += `<div class="mday ${ds === t0 ? 'today' : ''} ${it.some(o => o.t.prio === 1 && !o.done) ? 'hp' : ''} ${wd === 0 || wd === 6 ? 'we' : ''}" data-act="goto-day" data-ds="${ds}" style="${pct ? `background:color-mix(in srgb,var(--accent) ${pct}%,var(--card));${pct > 45 ? 'color:var(--accent-ink);' : ''}` : ''}" title="${fmtLong(ds)}: ${it.length} impegni${mins ? ', ' + fmtDur(mins) : ''}">${d}</div>`;
    }
    months += `<div class="month"><h4 data-act="month-go" data-m="${y}-${pad(m + 1)}" style="cursor:pointer" title="Apri il mese">${MM[m]} <span>${mc ? `${mc} imp. · ${fmtDur(mt)}` : ''}</span></h4><div class="mgrid">${cells}</div></div>`;
  }
  const goals = S.goals.filter(g => (g.year || y) === y);
  const avg = goals.length ? Math.round(goals.reduce((a, g) => a + (g.progress || 0), 0) / goals.length) : 0;
  main.innerHTML = `
  ${heroHTML({
    art: bonsai(Math.min(4, Math.floor(avg / 20))), title: `Anno ${y}`,
    sub: S.vision.word ? `«${esc(S.vision.word)}»` : 'il bonsai cresce con i tuoi obiettivi',
    acts: `<button class="btn sm" data-act="year-prev">‹</button><button class="btn sm" data-act="year-next">›</button>`
  })}
  <div class="grid2">
    <div class="card vision"><div class="small muted">La mia parola dell’anno</div>
      <input class="word" data-vision="word" value="${esc(S.vision.word)}" placeholder="es. EQUILIBRIO" maxlength="30">
      <textarea data-vision="why" rows="2" placeholder="Perché è importante per me? Cosa voglio che cambi entro dicembre?">${esc(S.vision.why)}</textarea>
</div>
    <div class="card"><h3>${icon('montagna')}Obiettivi ${y}<span class="sp"></span>${goals.length ? `<span class="small muted">media ${avg}%</span>` : ''}</h3>
      ${goals.map(goalHTML).join('') || '<div class="empty">Scegli 2–3 obiettivi importanti per quest’anno, in aree diverse della tua vita.</div>'}
      <form data-form="goal-add" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><input type="text" name="text" placeholder="Nuovo obiettivo (specifico e misurabile)" style="flex:1;min-width:180px" required>
      <select name="area">${S.cats.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><button class="btn pri">Aggiungi</button></form></div>
  </div>
  <div class="card" style="margin-bottom:14px"><h3>Calendario dell’anno</h3><div class="months">${months}</div></div>`;
};
function goalHTML(g) {
  const c = catOf(g.area);
  return `<div class="goal" style="--c:${c.color}"><div class="gt"><b>${esc(g.text)}</b><span class="chip"><span class="dot"></span>${esc(c.name)}</span><button class="btn sm ghost danger" data-act="goal-del" data-id="${g.id}" title="Elimina obiettivo">✕</button></div>
    <div style="display:flex;gap:8px;align-items:center"><input type="range" min="0" max="100" step="5" value="${g.progress || 0}" data-goal-prog="${g.id}"><b style="width:42px;text-align:right">${g.progress || 0}%</b></div>
    <div style="display:flex;gap:6px;margin-top:4px"><input type="text" value="${esc(g.next || '')}" data-goal-next="${g.id}" placeholder="Il prossimo piccolo passo…" style="flex:1;min-width:0"><button class="btn sm" data-act="goal-step" data-id="${g.id}" title="Crea un impegno sparso con il prossimo passo">→ sparsi</button>${S.settings.apiKey ? `<button class="btn sm" data-act="goal-ai" data-id="${g.id}" title="Gemini scompone l’obiettivo in passi">✨</button>` : ''}</div></div>`;
}

/* ───────── vista SPARSI ───────── */
VIEWS.sparsi = function () {
  let sp = sparsi().sort(spSort);
  if (UI.spCat) sp = sp.filter(t => t.type === UI.spCat);
  if (UI.spPrio) sp = sp.filter(t => String(t.prio) === UI.spPrio);
  const doneRecent = S.tasks.filter(t => t.done && !t.date && t.doneAt && Date.now() - t.doneAt < 7 * 864e5);
  let body;
  if (UI.spMode === 'matrice') {
    const t0 = today(), urg = t => t.deadline && daysBetween(t0, t.deadline) <= 3, imp = t => t.prio <= 2;
    const Q = [['q1', 'Fai subito', 'Importante e urgente', t => imp(t) && urg(t)], ['q2', 'Pianifica', 'Importante, non urgente: qui si cresce', t => imp(t) && !urg(t)], ['q3', 'Sbriga in fretta o delega', 'Urgente, poco importante', t => !imp(t) && urg(t)], ['q4', 'Rimanda o lascia andare', 'Né urgente né importante', t => !imp(t) && !urg(t)]];
    body = `<div class="matrix">${Q.map(([c, h, p, f]) => { const l = sp.filter(f); return `<div class="quad ${c}"><h4>${h} <span class="muted small">(${l.length})</span></h4><p>${p}</p>${l.map(t => spItemHTML(t, true)).join('') || '<div class="small muted">—</div>'}</div>`; }).join('')}</div>`;
  } else {
    const inb = sp.filter(t => t.inbox).sort((a, b) => a.created - b.created), rest = sp.filter(t => !t.inbox);
    body = (inb.length ? `<div class="sub" style="margin-top:0">Da smistare (${inb.length})</div>${inb.map(t => spItemHTML(t, false)).join('')}<div class="sub">Smistati, senza giorno (${rest.length})</div>` : '') +
      (rest.length ? `<div class="dropsp" data-dropsparsi="1">${rest.map(t => spItemHTML(t, false)).join('')}</div>` : (inb.length ? '<div class="empty">Ancora niente.</div>' : `<div class="empty">Nessun impegno sparso${UI.spCat || UI.spPrio ? ' con questi filtri' : ''}. Mente libera! 🌿</div>`));
  }
  main.innerHTML = `
  ${heroHTML({
    art: pic('ko-osserva'), title: 'Sparsi',
    sub: `${sparsi().length} da pianificare${daSmistare().length ? ` · ${daSmistare().length} da smistare` : ''}`,
    acts: `<button class="btn" data-act="voice" title="Detta uno o più impegni">🎙 Detta</button>${daSmistare().length ? `<button class="btn moss" data-act="triage">🧺 Smista (${daSmistare().length})</button>` : ''}<button class="btn pri" data-act="organize" data-scope="all">✨ Organizza</button>`
  })}
  <div class="bar">
    <span class="seg-tog"><button data-act="sp-mode" data-v="lista" class="${UI.spMode === 'lista' ? 'on' : ''}">Elenco</button><button data-act="sp-mode" data-v="matrice" class="${UI.spMode === 'matrice' ? 'on' : ''}">Urgente / importante</button></span>
    <select data-act-change="sp-cat" class="btn sm hide-m"><option value="">Tutte le tipologie</option>${S.cats.map(c => `<option value="${c.id}" ${UI.spCat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    <select data-act-change="sp-prio" class="btn sm hide-m"><option value="">Tutte le priorità</option>${[1, 2, 3].map(p => `<option value="${p}" ${UI.spPrio === String(p) ? 'selected' : ''}>${PRIO[p]}</option>`).join('')}</select></div>
  <div class="card">${body}</div>
  ${doneRecent.length ? `<div class="card" style="margin-top:14px"><h3>✓ Fatti di recente</h3>${doneRecent.map(t => rowHTML({ t, ds: '', done: true }, { tm: '✓' })).join('')}</div>` : ''}`;
};

/* ───────── vista CRESCITA ───────── */
function streak(h) {
  let d = today(), n = 0; if (!h.log?.[d]) d = addDays(d, -1);
  while (h.log?.[d]) { n++; d = addDays(d, -1); }
  return n;
}
VIEWS.crescita = function () {
  const t0 = today(), ins = insights(), g = gardenStats(), j = S.journal[t0];
  const hOggi = S.habits.filter(h => h.log?.[t0]).length;
  main.innerHTML = `
  ${heroHTML({ art: pic('bonsai-4'), cls: 'wide', title: 'Riflessioni', sub: 'il tuo giardino interiore' })}
  <div class="tiles big">
    ${SABBIA_TILE('il rastrello, la sabbia, il silenzio')}
    ${tileHTML('crescita:giardino', bonsai(g.bonsai), 'Il giardino', `${g.total} compiti fatti`)}
    ${tileHTML('crescita:diario', pic('ko-crea'), 'Diario', j ? 'scritto oggi ✓' : 'due minuti, stasera')}
    ${tileHTML('crescita:abitudini', pic('ko-annaffia'), 'Abitudini', S.habits.length ? `${hOggi} di ${S.habits.length} oggi` : 'piccole e costanti')}
    ${tileHTML('crescita:consigli', pic('icona-chochin'), 'Consigli', ins.length ? `${Math.min(ins.length, 4)} per te` : 'tutto in equilibrio')}
    ${tileHTML('crescita:equilibrio', pic('ko-pietre'), 'Equilibrio', 'la tua settimana')}
    ${tileHTML('coach', pic('ko-legge'), 'Coach', 'parla con Kō')}
  </div>`;
};
VIEWS['crescita:giardino'] = function () {
  const g = gardenStats();
  main.innerHTML = `${backHTML('crescita', 'Riflessioni')}
  ${heroHTML({ art: bonsai(g.bonsai), title: 'Il tuo giardino', sub: BONSAI[g.bonsai][2] })}
  <div class="card">${gardenHTML()}</div>`;
};
VIEWS['crescita:diario'] = function () {
  const t0 = today(), jd = UI.jdate || t0, j = S.journal[jd] || {};
  const moods = ['😞', '😕', '😐', '🙂', '😄'];
  const past = Object.keys(S.journal).sort().reverse().filter(d => d !== jd).slice(0, 8);
  main.innerHTML = `${backHTML('crescita', 'Riflessioni')}
  ${heroHTML({ art: pic('ko-crea'), title: 'Diario della sera', sub: jd === t0 ? 'come è andata oggi?' : `<span style="text-transform:capitalize">${fmtLong(jd)}</span>`, acts: `<input type="date" value="${jd}" data-act-change="jdate" class="btn sm">` })}
  <div class="card" id="journal">
    <form data-form="journal">
      <div class="moods big">${moods.map((m, i) => `<button type="button" data-mood="${i + 1}" class="${j.mood === i + 1 ? 'on' : ''}">${m}</button>`).join('')}</div>
      <label class="f">Una cosa andata bene<textarea name="bene" rows="2">${esc(j.bene || '')}</textarea></label>
      <label class="f">Cosa ho imparato<textarea name="imparato" rows="2">${esc(j.imparato || '')}</textarea></label>
      <label class="f">Domani mi concentro su…<input type="text" name="domani" value="${esc(j.domani || '')}"></label>
      <div class="mf"><span class="sp"></span><button class="btn pri">Salva la pagina</button></div>
    </form>
    ${past.length ? `<div class="sub">Pagine precedenti</div>${past.map(d => { const e = S.journal[d]; return `<div class="jpast" data-act="jopen" data-ds="${d}">${moods[(e.mood || 3) - 1]} <b>${fmtShort(d)}</b> ${esc((e.bene || e.imparato || '').slice(0, 80))}</div>`; }).join('')}` : ''}
  </div>`;
};
VIEWS['crescita:abitudini'] = function () {
  const t0 = today(), last7 = range(0, 7).map(i => addDays(t0, i - 6));
  main.innerHTML = `${backHTML('crescita', 'Riflessioni')}
  ${heroHTML({ art: pic('ko-annaffia'), title: 'Abitudini', sub: 'goccia dopo goccia' })}
  <div class="card">
    ${S.habits.map(h => `<div class="habit"><span class="hn">${esc(h.name)}</span>${last7.map(d => `<button class="hd ${h.log?.[d] ? 'on' : ''}" data-act="habit" data-id="${h.id}" data-ds="${d}" title="${fmtLong(d)}">${GGs[parseD(d).getDay()].slice(0, 2)}</button>`).join('')}<span class="streak">${streak(h) ? '🔥' + streak(h) : ''}</span><button class="btn sm ghost danger" data-act="habit-del" data-id="${h.id}" title="Elimina">✕</button></div>`).join('') || '<div class="empty">Bere acqua, 10 minuti di lettura, una camminata…</div>'}
    <form data-form="habit-add" style="display:flex;gap:6px;margin-top:12px"><input type="text" name="name" placeholder="Nuova abitudine" style="flex:1" required><button class="btn pri">Aggiungi</button></form>
  </div>`;
};
VIEWS['crescita:consigli'] = function () {
  const ins = insights(), tip = tipOfDay();
  main.innerHTML = `${backHTML('crescita', 'Riflessioni')}
  ${heroHTML({ art: pic('icona-chochin'), title: 'Consigli', sub: 'una luce sul cammino' })}
  <div class="card tip" style="margin-bottom:16px"><div class="tn">${esc(tip[0])}</div><div class="tb">${esc(tip[1])}</div><div style="margin-top:10px"><button class="btn sm" data-act="tip-next">Un altro</button></div></div>
  <div class="card">${ins.length ? ins.slice(0, 5).map(i => `<div class="ins">${icon(INS_IC[i.ic] || 'foglia')}<div class="tx">${i.tx}</div>${i.act ? `<button class="btn sm" data-act="${i.act}" data-id="${i.data || ''}" data-ds="${i.data || ''}" data-scope="${i.data || ''}">${i.label}</button>` : ''}</div>`).join('') : '<div class="empty">Tutto in equilibrio. Continua così! 🌿</div>'}</div>`;
};
VIEWS['crescita:equilibrio'] = function () {
  const wk = range(0, 7).map(i => addDays(mondayOf(today()), i)), mins = minutesByCat(wk);
  main.innerHTML = `${backHTML('crescita', 'Riflessioni')}
  ${heroHTML({ art: pic('ko-pietre'), title: 'Equilibrio', sub: 'ore della settimana e ore che vorresti' })}
  <div class="card">${S.cats.map(c => balRow(c, mins[c.id] || 0, true)).join('')}</div>`;
};

/* ───────── vista COACH (Gemini) ───────── */
const QUICKS = ['Analizza la mia settimana: è equilibrata? Cosa cambieresti?', 'Ho troppe cose da fare: aiutami a scegliere le 3 priorità di oggi.', 'Dammi un consiglio di crescita personale basato sui miei obiettivi e sul mio diario.', 'Aiutami a trasformare un mio obiettivo dell’anno in piccoli passi settimanali.', 'Come posso ritagliare più tempo per me questa settimana?'];
function md(s) {
  let h = esc(s);
  h = h.replace(/^#{1,4}\s*(.*)$/gm, '<h4>$1</h4>');
  h = h.replace(/(?:^|\n)((?:[ \t]*[-*•][ \t]+.*(?:\n|$))+)/g, (m, b) => '\n<ul>' + b.trim().split('\n').map(l => '<li>' + l.replace(/^\s*[-*•]\s+/, '') + '</li>').join('') + '</ul>\n');
  h = h.replace(/(?:^|\n)((?:[ \t]*\d+[.)][ \t]+.*(?:\n|$))+)/g, (m, b) => '\n<ol>' + b.trim().split('\n').map(l => '<li>' + l.replace(/^\s*\d+[.)]\s+/, '') + '</li>').join('') + '</ol>\n');
  h = h.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*(\S[^*\n]*?)\*/g, '$1<i>$2</i>');
  return h.trim().replace(/\n*(<\/?(?:ul|ol|h4)>)\n*/g, '$1').replace(/\n/g, '<br>');
}
function listItems(text) {
  return text.split('\n').map(l => l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/)).filter(Boolean).map(m => m[1].replace(/\*\*/g, '').replace(/\*/g, '').trim()).filter(x => x.length > 2);
}
VIEWS.coach = function () {
  const has = !!S.settings.apiKey;
  main.innerHTML = `
  ${backHTML('crescita', 'Riflessioni')}
  ${heroHTML({ art: pic('ko-legge'), title: 'Coach', sub: 'Kō ti ascolta · con Gemini', acts: `${S.chat.length ? '<button class="btn sm" data-act="chat-clear">Nuova conversazione</button>' : ''}<button class="btn sm" data-act="settings">Impostazioni IA</button>` })}
  ${has ? '' : `<div class="card onboard" style="margin-bottom:14px"><h3>Collega Gemini (gratis)</h3>
    <ol style="margin:4px 0 10px;padding-left:20px"><li>Vai su <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> con il tuo account Google.</li><li>Premi <b>Create API key</b> (il livello gratuito basta).</li><li>Incolla la chiave in <b>Impostazioni ⚙️ → Gemini</b>.</li></ol>
    <div class="small muted">La chiave resta sul tuo dispositivo (e nel tuo Drive, se hai collegato il ponte). Quando usi il coach, il riepilogo dei tuoi impegni viene inviato a Google per generare la risposta. Senza chiave, Kō funziona lo stesso con i suggerimenti interni.</div>
    <div style="margin-top:10px"><button class="btn pri" data-act="settings">Apri le impostazioni</button></div></div>`}
  <div class="card">
    <div class="chat" id="chat">${S.chat.length ? S.chat.map(msgHTML).join('') : `<div class="empty">Chiedimi come organizzare la settimana, come scegliere le priorità o come avvicinarti ai tuoi obiettivi.<br>Conosco i tuoi impegni, obiettivi, abitudini e diario.</div>`}</div>
    <div class="quicks">${QUICKS.map(q => `<button class="chip" data-act="chat-quick" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <form class="chat-in" data-form="chat"><textarea name="q" rows="2" placeholder="Scrivi al coach… (Invio per inviare, Maiusc+Invio per andare a capo)" ${has ? '' : 'disabled'}></textarea><button class="btn pri" ${has ? '' : 'disabled'}>Invia</button></form>
  </div>`;
  const c = $('#chat'); c.scrollTop = c.scrollHeight;
};
function msgHTML(m, i) {
  if (m.role === 'user') return `<div class="msg user">${esc(m.text)}</div>`;
  if (m.role === 'wait') return `<div class="msg model"><span class="dots">Sto pensando</span></div>`;
  if (m.role === 'err') return `<div class="msg model" style="color:#b42318">⚠ ${esc(m.text)}</div>`;
  const li = listItems(m.text);
  return `<div class="msg model">${ko('medita')}<div>${md(m.text)}${li.length ? `<div class="mact"><button class="btn sm" data-act="chat-extract" data-i="${i}">➕ Aggiungi i punti agli sparsi</button></div>` : ''}</div></div>`;
}
async function sendChat(q) {
  q = q.trim(); if (!q || UI.busy) return;
  S.chat.push({ role: 'user', text: q }); S.chat = S.chat.slice(-30); save();
  UI.busy = true; const c = $('#chat');
  if (c) { c.innerHTML = S.chat.map(msgHTML).join('') + msgHTML({ role: 'wait' }); c.scrollTop = c.scrollHeight; }
  try {
    const hist = S.chat.filter(m => m.role === 'user' || m.role === 'model').slice(-12).map(m => ({ role: m.role, parts: [{ text: m.text }] }));
    const txt = await gemini(hist, { system: COACH_SYS + '\n\nDATI DELL’UTENTE:\n' + snapshot() });
    S.chat.push({ role: 'model', text: txt });
  } catch (e) { S.chat.push({ role: 'err', text: e.message }); }
  UI.busy = false; save();
  if (UI.view === 'coach') VIEWS.coach();
}

/* ───────── scheda impegno ───────── */
function openEditor(id, ds, preset) {
  const ex = id && taskById(id);
  const t = ex ? JSON.parse(JSON.stringify(ex)) : newTask(preset || {});
  const occ = ex && isRec(ex) && ds;
  const t0 = today();
  const sh = openModal(`<form class="ed" id="ed">
    <div class="mh">${icon(catIcon(t.type), 'ic ed-art')}<h3>${ex ? 'Modifica impegno' : 'Nuovo impegno'}</h3><button type="button" class="btn ghost" data-act="close" aria-label="Chiudi">✕</button></div>
    <input name="title" class="big" placeholder="Cosa devi fare?" value="${esc(t.title)}" required autofocus>
    <div class="f2">
      <label>Tipologia<select name="type">${S.cats.map(c => `<option value="${c.id}" ${c.id === t.type ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <div class="lab">Priorità<div class="seg" data-seg="prio">${[1, 2, 3].map(p => `<button type="button" class="p${p} ${t.prio == p ? 'on' : ''}" data-v="${p}">${PRIO[p]}</button>`).join('')}</div></div>
    </div>
    <div class="f3">
      <label>Giorno<input type="date" name="date" value="${t.date || ''}"></label>
      <label>Ora di inizio<input type="time" name="start" value="${t.start || ''}" step="300"></label>
      <label>Durata (minuti)<input type="number" name="dur" min="5" step="5" value="${t.dur || ''}"></label>
    </div>
    <div class="quick">Durata: ${[15, 30, 45, 60, 90, 120, 180, 240].map(m => `<button type="button" class="chip" data-dur="${m}">${fmtDur(m)}</button>`).join('')}</div>
    <div class="quick">Riprogramma: <button type="button" class="chip" data-setdate="${t0}">Oggi</button><button type="button" class="chip" data-setdate="${addDays(t0, 1)}">Domani</button><button type="button" class="chip" data-setdate="${addDays(t0, 2)}">Dopodomani</button><button type="button" class="chip" data-setdate="${mondayOf(addDays(t0, 7))}">Lunedì prossimo</button><button type="button" class="chip" data-setdate="${addDays(t.date || t0, 7)}">+1 settimana</button><button type="button" class="chip" data-setdate="">↩ Togli data (sparsi)</button></div>
    <div class="f3">
      <label>Scadenza (facoltativa)<input type="date" name="deadline" value="${t.deadline || ''}"></label>
      <label>Impegno mentale<select name="energy">${Object.entries(ENERGIA).map(([k, v]) => `<option value="${k}" ${t.energy === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>Ripetizione<select name="rep">${Object.entries(REP).map(([k, v]) => `<option value="${k}" ${t.rep === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    </div>
    <div class="f3" id="untilRow" ${isRec(t) ? '' : 'style="display:none"'}><label>Ripeti fino al (facoltativo)<input type="date" name="until" value="${t.until || ''}"></label></div>
    <label style="margin-top:10px">Note<textarea name="notes" rows="3" placeholder="Dettagli, link, cosa preparare…">${esc(t.notes || '')}</textarea></label>
    ${occ ? `<div class="occ">↻ Occorrenza di <b>${fmtLong(ds)}</b>: <button type="button" class="btn sm" data-act="occ-done">${isDone(ex, ds) ? 'Segna da fare' : 'Segna fatto'}</button><button type="button" class="btn sm" data-act="occ-skip">Salta solo questa volta</button><span class="small muted">Le modifiche qui sotto valgono per tutta la serie.</span></div>` : ''}
    ${S.settings.apiKey ? `<div class="quick" style="margin-top:12px"><button type="button" class="btn sm" data-act="ed-split">✨ Scomponi in piccoli passi (Gemini)</button><span id="splitMsg"></span></div>` : ''}
    <div class="mf">${ex ? '<button type="button" class="btn danger" data-act="ed-del">🗑 Elimina</button>' : ''}${ex && !isRec(ex) ? `<button type="button" class="btn" data-act="ed-dup">⧉ Duplica</button>` : ''}${ex ? '<button type="button" class="btn" data-act="ed-focus">◯ Concentrati</button>' : ''}<span class="sp"></span><button type="button" class="btn" data-act="close">Annulla</button><button class="btn pri">Salva</button></div>
  </form>`);
  const f = sh.querySelector('#ed');
  let prio = t.prio;
  if (ex && ex.ext) {
    ['title', 'date', 'start', 'dur', 'rep', 'until'].forEach(n => { if (f.elements[n]) f.elements[n].disabled = true; });
    sh.querySelectorAll('[data-setdate],[data-dur]').forEach(b => b.disabled = true);
    sh.querySelector('.mh').insertAdjacentHTML('afterend', `<div class="banner small">📅 Evento di Google Calendar: giorno e orario si cambiano lì. Qui puoi spuntarlo, cambiarne tipologia, priorità e note.${ex.gdesc ? `<br><span class="muted">${esc(ex.gdesc)}</span>` : ''}</div>`);
  }
  sh.querySelector('[data-act="ed-focus"]')?.addEventListener('click', () => { closeModal(); openFocus(ex.id); });
  sh.querySelectorAll('[data-seg="prio"] button').forEach(b => b.onclick = () => { prio = +b.dataset.v; sh.querySelectorAll('[data-seg="prio"] button').forEach(x => x.classList.toggle('on', x === b)); });
  sh.querySelectorAll('[data-dur]').forEach(b => b.onclick = () => { f.dur.value = b.dataset.dur; });
  sh.querySelectorAll('[data-setdate]').forEach(b => b.onclick = () => { f.date.value = b.dataset.setdate; if (!b.dataset.setdate) f.start.value = ''; });
  f.rep.onchange = () => { $('#untilRow').style.display = f.rep.value === 'no' ? 'none' : ''; };
  const read = () => {
    const o = { ...t, title: f.elements.title.value.trim(), type: f.type.value, prio, date: f.date.value || null, start: f.start.value || null, dur: +f.dur.value || null, deadline: f.deadline.value || null, energy: f.energy.value, rep: f.rep.value, until: f.rep.value !== 'no' ? (f.until.value || null) : null, notes: f.notes.value.trim() };
    if (o.start && !o.date) o.date = today();
    if (isRec(o) && !o.date) o.date = today();
    return o;
  };
  f.onsubmit = e => {
    e.preventDefault(); const o = read(); if (!o.title) return;
    if (ex && ex.ext && o.type !== ex.type) o.typeSet = true;
    snapshotUndo();
    smistato(o); if (ex) { Object.assign(ex, o); smistato(ex); } else S.tasks.push(o);
    save(); closeModal(); render();
    toast(ex ? 'Impegno aggiornato' : (o.date ? `Aggiunto: ${fmtShort(o.date)}${o.start ? ' alle ' + o.start : ''}` : 'Aggiunto agli sparsi'), 'Annulla', undo);
  };
  sh.querySelector('[data-act="ed-del"]')?.addEventListener('click', () => {
    if (ex.ext) { if (!confirm('Nascondere questo evento in Kō? Resta comunque su Google Calendar.')) return; S.gHidden = [...(S.gHidden || []), ex.gid]; if (typeof gChiave === 'function') S.gHiddenK = [...(S.gHiddenK || []), gChiave(ex)]; }
    else if (isRec(ex) && !confirm('È un impegno ricorrente: eliminare tutta la serie?')) return;
    snapshotUndo(); S.tasks = S.tasks.filter(x => x.id !== ex.id); save(); closeModal(); render(); toast('Impegno eliminato', 'Annulla', undo);
  });
  sh.querySelector('[data-act="ed-dup"]')?.addEventListener('click', () => { const o = read(); snapshotUndo(); S.tasks.push({ ...o, id: uid(), done: false, created: Date.now() }); save(); closeModal(); render(); toast('Duplicato', 'Annulla', undo); });
  sh.querySelector('[data-act="occ-done"]')?.addEventListener('click', () => { setDone(ex, ds, !isDone(ex, ds)); save(); closeModal(); render(); });
  sh.querySelector('[data-act="occ-skip"]')?.addEventListener('click', () => { snapshotUndo(); ex.skip = [...(ex.skip || []), ds]; save(); closeModal(); render(); toast(`Saltato ${fmtShort(ds)}`, 'Annulla', undo); });
  sh.querySelector('[data-act="ed-split"]')?.addEventListener('click', async ev => {
    const o = read(); if (!o.title) return; const msg = $('#splitMsg'); ev.target.disabled = true; msg.innerHTML = '<span class="dots small">Scompongo</span>';
    try {
      const txt = await gemini([{ role: 'user', parts: [{ text: `Scomponi questo impegno in 3-7 passi concreti, piccoli e ordinati, ciascuno con una durata realistica in minuti (tra 10 e 90).\nImpegno: ${o.title}\nNote: ${o.notes || '-'}\nRispondi solo con JSON: {"passi":[{"titolo":"...","minuti":30}]}` }] }], { json: true, temperature: 0.4 });
      const steps = (parseJSON(txt)?.passi || []).filter(s => s.titolo);
      if (!steps.length) throw new Error('Nessun passo ricevuto');
      snapshotUndo();
      if (!ex) S.tasks.push(o);
      steps.forEach((s, i) => S.tasks.push(newTask({ title: `${i + 1}. ${s.titolo}`, type: o.type, prio: o.prio, dur: Math.max(10, Math.min(240, +s.minuti || 30)), deadline: o.deadline, energy: o.energy, notes: `Passo di: ${o.title}` })));
      save(); closeModal(); render(); toast(`Creati ${steps.length} passi negli sparsi`, 'Annulla', undo);
    } catch (e) { msg.textContent = '⚠ ' + e.message; ev.target.disabled = false; }
  });
}

/* ───────── proposta di organizzazione ───────── */
function openOrganizer(scope) {
  const t0 = today();
  let start = scope === 'day' ? UI.date : scope === 'week' ? UI.week : scope === 'next-week' ? mondayOf(addDays(t0, 7)) : t0;
  if (start < t0) start = t0;
  const hz = scope === 'day' ? 1 : scope === 'week' ? Math.max(1, daysBetween(start, addDays(UI.week, 7))) : scope === 'next-week' ? 7 : 7;
  const has = !!S.settings.apiKey;
  const sh = openModal(`<div class="mh"><h3>✨ Proposta di organizzazione</h3><button class="btn ghost" data-act="close">✕</button></div>
    <div class="org-opts">
      <label>Dal <input type="date" id="oz-s" value="${start}" min="${t0}"></label>
      <label>per <select id="oz-h">${[[1, '1 giorno'], [3, '3 giorni'], [5, '5 giorni'], [7, '7 giorni'], [14, '14 giorni'], [30, '30 giorni']].map(([v, l]) => `<option value="${v}" ${v === hz ? 'selected' : ''}>${l}</option>`).join('')}${[1, 3, 5, 7, 14, 30].includes(hz) ? '' : `<option value="${hz}" selected>${hz} giorni</option>`}</select></label>
      <label><input type="checkbox" id="oz-o" checked> includi i rimasti indietro</label>
      <span class="seg-tog" id="oz-e"><button class="on" data-v="local">Suggerimenti interni</button><button data-v="ai" ${has ? '' : 'title="Inserisci la chiave Gemini nelle impostazioni"'}>✨ Gemini</button></span>
      <button class="btn pri" id="oz-go">Genera proposta</button>
    </div>
    <div id="oz-out" style="margin-top:12px"></div>`, true);
  let engine = 'local';
  sh.querySelectorAll('#oz-e button').forEach(b => b.onclick = () => {
    if (b.dataset.v === 'ai' && !S.settings.apiKey) { toast('Per usare Gemini inserisci la chiave in Impostazioni', 'Apri', openSettings); return; }
    engine = b.dataset.v; sh.querySelectorAll('#oz-e button').forEach(x => x.classList.toggle('on', x === b)); run();
  });
  const out = $('#oz-out', sh);
  async function run() {
    const s = $('#oz-s', sh).value || t0, h = +$('#oz-h', sh).value, o = $('#oz-o', sh).checked;
    out.innerHTML = '<div class="empty dots">Sto cercando gli spazi migliori</div>';
    let res;
    try { res = engine === 'ai' ? await planGemini(s, h, o) : planLocal(s, h, o); }
    catch (e) { out.innerHTML = `<div class="banner">⚠ ${esc(e.message)} <button class="btn sm" id="oz-fb">Usa i suggerimenti interni</button></div>`; $('#oz-fb', sh).onclick = () => { engine = 'local'; sh.querySelectorAll('#oz-e button').forEach(x => x.classList.toggle('on', x.dataset.v === 'local')); run(); }; return; }
    showResult(res);
  }
  function showResult(res) {
    const { props, unplaced, tips } = res;
    if (!props.length && !unplaced.length) { out.innerHTML = `<div class="empty">Non c’è nulla da organizzare in questo periodo: nessuno sparso, nessun impegno senza orario${$('#oz-o', sh).checked ? ', nessun arretrato' : ''}. 🌿</div>${tips.length ? tipsHTML(tips) : ''}`; return; }
    props.sort((a, b) => (a.ds + a.start).localeCompare(b.ds + b.start));
    out.innerHTML = `
      ${props.map((p, i) => { const t = taskById(p.id), c = catOf(t.type), bad = overlapCheck(p); return `<div class="prop ${bad ? 'bad' : ''}" data-i="${i}"><input type="checkbox" class="chk" style="--c:${c.color}" checked><div><b>${esc(t.title)}</b>${metaHTML(t)}</div><input type="date" class="pd" value="${p.ds}"><input type="time" class="pt" value="${p.start}" step="300"><div class="why">${esc(p.why)}${bad ? '<br><b style="color:#b42318">⚠ si sovrappone a un impegno esistente</b>' : ''}</div></div>`; }).join('')}
      ${unplaced.length ? `<div class="sub">Non collocati (${unplaced.length})</div>${unplaced.map(u => `<div class="small" style="padding:4px 0">• <b>${esc(u.t.title)}</b> — <span class="muted">${esc(u.why)}</span></div>`).join('')}` : ''}
      ${tips.length ? tipsHTML(tips) : ''}
      <div class="mf"><span class="sp"></span><button class="btn" data-act="close">Chiudi</button>${props.length ? `<button class="btn pri" id="oz-apply">Applica le proposte selezionate</button>` : ''}</div>`;
    $('#oz-apply', sh)?.addEventListener('click', () => {
      snapshotUndo(); let n = 0;
      out.querySelectorAll('.prop').forEach(r => {
        if (!r.querySelector('.chk').checked) return;
        const p = props[+r.dataset.i], t = taskById(p.id), d = r.querySelector('.pd').value, tm = r.querySelector('.pt').value;
        if (t && d) { smistato(t); t.date = d; t.start = tm || null; n++; }
      });
      save(); closeModal(); render(); toast(`Pianificati ${n} impegni`, 'Annulla', undo, 7000);
    });
  }
  const tipsHTML = tips => `<div class="sub">Consigli</div>${tips.map(x => `<div class="ins"><span class="ic">💡</span><div class="tx">${esc(x)}</div></div>`).join('')}`;
  $('#oz-go', sh).onclick = run;
  run();
}
function planOne(id) {
  const t = taskById(id); if (!t) return;
  const res = planLocal(today(), 14, true, [id]);
  if (!res.props.length) { toast('Nessuno spazio libero adatto nei prossimi 14 giorni'); return; }
  const p = res.props[0]; snapshotUndo(); smistato(t); t.date = p.ds; t.start = p.start; save(); render();
  toast(`«${esc(t.title)}» → ${fmtShort(p.ds)} alle ${p.start}`, 'Annulla', undo, 7000);
}

/* ───────── impostazioni ───────── */
function openSettings() {
  const s = S.settings;
  const sh = openModal(`<div class="mh"><h3>⚙️ Impostazioni</h3><button class="btn ghost" data-act="close">✕</button></div>
  <form id="setf">
    <h4>La tua giornata</h4>
    <div class="set-grid">
      <label>Inizio giornata attiva<input type="time" name="dayStart" value="${s.dayStart}"></label>
      <label>Fine giornata attiva<input type="time" name="dayEnd" value="${s.dayEnd}"></label>
      <label>Vado a dormire<input type="time" name="sleepStart" value="${s.sleepStart}"></label>
      <label>Mi sveglio<input type="time" name="sleepEnd" value="${s.sleepEnd}"></label>
      <label>Picco di energia<select name="peak">${['mattina', 'pomeriggio', 'sera'].map(p => `<option ${s.peak === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
      <label>Margine tra impegni (min)<input type="number" name="buffer" min="0" max="60" step="5" value="${s.buffer}"></label>
      <label>Massimo ore di impegni al giorno<input type="number" name="maxHours" min="1" max="16" step="0.5" value="${s.maxHours}"></label>
      <label><span><input type="checkbox" name="lunchOn" ${s.lunchOn ? 'checked' : ''}> Pausa pranzo</span><span style="display:flex;gap:4px"><input type="time" name="lunchStart" value="${s.lunchStart}" style="flex:1"><input type="time" name="lunchEnd" value="${s.lunchEnd}" style="flex:1"></span></label>
      <label><span><input type="checkbox" name="sound" ${s.sound !== false ? 'checked' : ''}> Suoni gentili</span><span class="small">campana al completamento</span></label>
    </div>
    <div class="set-sec"><h4>Aspetto</h4><span class="seg-tog">${[['auto', '◐ Automatico'], ['giorno', '☀ Giorno'], ['notte', '☾ Notte']].map(([v, l]) => `<button type="button" data-act="theme" data-v="${v}" class="${getTheme() === v ? 'on' : ''}">${l}</button>`).join('')}</span><div class="small muted" style="margin-top:4px">Automatico segue il tema del telefono o del computer.</div></div>
    <div class="set-sec"><h4>Sul telefono</h4><div class="small muted" style="margin-bottom:4px">Dopo l’installazione: dal tasto <b>Condividi</b> di qualsiasi app scegli <b>Kō</b> e il testo finisce negli sparsi. Tenendo premuta l’icona trovi <b>Annota</b> e <b>Detta a voce</b>.</div><div class="small muted">Android (Chrome): menu ⋮ → <b>Installa app</b>. iPhone (Safari): <b>Condividi</b> → <b>Aggiungi alla schermata Home</b>.</div>${INSTALL.ev ? '<button type="button" class="btn sm" data-act="install" style="margin-top:6px">📲 Installa ora</button>' : ''}</div>
    ${ponteSettingsHTML()}
    <div class="set-sec"><h4>Tipologie</h4><div class="small muted" style="margin-bottom:6px">Colore · nome · icona · ore a settimana che vorresti dedicarci</div>
      <div id="cats">${S.cats.map(catEdHTML).join('')}</div>
      <button type="button" class="btn sm" id="catAdd">＋ Nuova tipologia</button></div>
    <div class="set-sec"><h4>Gemini (facoltativo, gratuito)</h4>
      <div class="small muted" style="margin-bottom:6px">Crea la chiave su <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a>. Resta salvata solo in questo browser.</div>
      <div class="set-grid"><label style="grid-column:span 2">Chiave API<input type="password" name="apiKey" value="${esc(s.apiKey)}" placeholder="AIza…" autocomplete="off"></label>
      <label>Modello<input type="text" name="model" value="${esc(s.model)}" list="models"><datalist id="models"></datalist></label></div>
      <div class="quick"><button type="button" class="btn sm" id="mLoad">Carica modelli</button><button type="button" class="btn sm" id="mTest">Prova la connessione</button><span id="mMsg" class="small"></span></div></div>
    <div class="set-sec"><h4>I tuoi dati</h4><div class="small muted" style="margin-bottom:6px">Tutto è salvato in questo browser. Fai ogni tanto un backup, o usalo per spostare i dati su un altro dispositivo.</div>
      <div class="quick"><button type="button" class="btn sm" id="dExp">⬇ Esporta backup</button><label class="btn sm" style="cursor:pointer">⬆ Importa backup<input type="file" id="dImp" accept=".json,application/json" hidden></label><button type="button" class="btn sm" id="dSample">Aggiungi esempi</button><button type="button" class="btn sm danger" id="dReset">Cancella tutto</button></div></div>
    <div class="mf"><span class="sp"></span><button type="button" class="btn" data-act="close">Annulla</button><button class="btn pri">Salva</button></div>
  </form>`, true);
  const f = $('#setf', sh);
  wirePonteSettings(sh);
  $('#catAdd', sh).onclick = () => $('#cats', sh).insertAdjacentHTML('beforeend', catEdHTML({ id: 'c' + uid(), name: '', color: '#' + Math.floor(Math.random() * 0xaaaaaa + 0x222222).toString(16).padStart(6, '0'), target: 0 }));
  $('#cats', sh).addEventListener('click', e => { const b = e.target.closest('[data-catdel]'); if (b) b.closest('.cat-ed').remove(); });
  const msg = $('#mMsg', sh);
  $('#mLoad', sh).onclick = async () => { S.settings.apiKey = f.apiKey.value.trim(); msg.textContent = '…'; try { const l = await listModels(); $('#models', sh).innerHTML = l.map(m => `<option value="${m}">`).join(''); msg.textContent = `${l.length} modelli disponibili: clicca nel campo Modello per sceglierne uno.`; } catch (e) { msg.textContent = '⚠ ' + e.message; } };
  $('#mTest', sh).onclick = async () => { S.settings.apiKey = f.apiKey.value.trim(); S.settings.model = f.model.value.trim(); msg.textContent = '…'; try { const r = await gemini([{ role: 'user', parts: [{ text: 'Rispondi solo: «Collegamento riuscito!»' }] }]); msg.textContent = '✅ ' + r.trim().slice(0, 60); } catch (e) { msg.textContent = '⚠ ' + e.message; } };
  $('#dExp', sh).onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })); a.download = `bussola-backup-${today()}.json`; a.click(); };
  $('#dImp', sh).onchange = async e => { const file = e.target.files[0]; if (!file) return; try { const d = JSON.parse(await file.text()); if (!Array.isArray(d.tasks)) throw 0; if (!confirm('Sostituire tutti i dati attuali con quelli del backup?')) return; const def = defaults(); S = { ...def, ...d, settings: { ...def.settings, ...d.settings } }; save(); closeModal(); render(); toast('Backup importato'); } catch (er) { toast('⚠ File non valido'); } };
  $('#dSample', sh).onclick = () => { loadSample(); closeModal(); };
  $('#dReset', sh).onclick = () => { if (!confirm('Cancellare davvero tutti gli impegni, obiettivi, abitudini e diario? (Fai prima un backup se vuoi conservarli)')) return; const k = S.settings.apiKey; S = defaults(); S.settings.apiKey = k; save(); closeModal(); render(); toast('Dati cancellati'); };
  f.onsubmit = e => {
    e.preventDefault();
    ['dayStart', 'dayEnd', 'sleepStart', 'sleepEnd', 'peak', 'lunchStart', 'lunchEnd'].forEach(k => { if (f[k].value) s[k] = f[k].value; });
    s.buffer = +f.buffer.value || 0; s.maxHours = +f.maxHours.value || 8; s.lunchOn = f.lunchOn.checked; s.apiKey = f.apiKey.value.trim(); s.model = f.model.value.trim() || 'gemini-flash-latest';
    if (toMin(s.dayEnd) <= toMin(s.dayStart)) { toast('⚠ La fine della giornata deve venire dopo l’inizio'); return; }
    const cats = $$('.cat-ed', sh).map(r => ({ id: r.dataset.id, color: r.querySelector('[type=color]').value, name: r.querySelector('[type=text]').value.trim(), icon: r.querySelector('.cat-icon').value, target: +r.querySelector('[type=number]').value || 0 })).filter(c => c.name);
    if (!cats.some(c => c.id === 'altro')) cats.push(DEF_CATS.find(c => c.id === 'altro'));
    const ids = new Set(cats.map(c => c.id)); S.tasks.forEach(t => { if (!ids.has(t.type)) t.type = 'altro'; });
    s.sound = f.sound.checked;
    S.cats = cats; readPonteSettings(sh); save(); closeModal(); render(); toast('Impostazioni salvate');
  };
}
const catEdHTML = c => `<div class="cat-ed" data-id="${c.id}"><input type="color" value="${c.color}"><input type="text" value="${esc(c.name)}" placeholder="Nome tipologia"><select class="cat-icon">${Object.keys(ICON_SVG).filter(k => !['enso', 'orologio'].includes(k)).map(k => `<option ${(c.icon || 'foglia') === k ? 'selected' : ''}>${k}</option>`).join('')}</select><input type="number" min="0" step="0.5" value="${c.target || 0}" title="Ore a settimana"><button type="button" class="btn sm ghost danger" data-catdel title="Elimina" ${c.id === 'altro' ? 'disabled' : ''}>✕</button></div>`;

function loadSample() {
  const t0 = today(), d = n => addDays(t0, n), mon = mondayOf(t0);
  const L = [
    { title: 'Lezioni a scuola', type: 'lavoro', prio: 1, dur: 300, date: mon, start: '08:00', rep: 'weekdays', energy: 'alto' },
    { title: 'Riunione di dipartimento', type: 'lavoro', prio: 1, dur: 90, date: d(1), start: '15:00' },
    { title: 'Cena con amici', type: 'relazioni', prio: 2, dur: 150, date: d(3), start: '20:00' },
    { title: 'Preparare la lezione di musica', type: 'lavoro', prio: 1, dur: 90, energy: 'alto', deadline: d(2) },
    { title: 'Correggere le verifiche', type: 'lavoro', prio: 1, dur: 120, energy: 'alto', deadline: d(4) },
    { title: 'Chiamare il dentista', type: 'salute', prio: 2, dur: 15, energy: 'leggero' },
    { title: 'Corsa al parco', type: 'salute', prio: 2, dur: 45 },
    { title: 'Leggere 20 pagine', type: 'crescita', prio: 3, dur: 30, energy: 'leggero' },
    { title: 'Spesa settimanale', type: 'casa', prio: 2, dur: 60, energy: 'leggero' },
    { title: 'Corso online di fotografia', type: 'studio', prio: 3, dur: 60 },
    { title: 'Telefonare alla nonna', type: 'relazioni', prio: 2, dur: 20, energy: 'leggero' }
  ];
  snapshotUndo(); L.forEach(x => S.tasks.push(newTask(x)));
  if (!S.habits.length) S.habits.push({ id: uid(), name: 'Bere 8 bicchieri d’acqua', log: {} }, { id: uid(), name: '10 minuti di lettura', log: {} });
  if (!S.goals.length) S.goals.push({ id: uid(), year: new Date().getFullYear(), text: 'Correre una 10 km entro giugno', area: 'salute', progress: 20, next: 'Uscire a correre 2 volte questa settimana' });
  save(); render(); toast('Esempi caricati: prova ✨ Organizza', 'Annulla', undo, 7000);
}

/* ───────── trascinamento (mouse e touch) ───────── */
let DR = null, justDragged = false;
document.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  const el = e.target.closest('[data-drag]');
  if (!el || e.target.closest('input,button,select,textarea,a')) return;
  if (e.pointerType === 'touch' && el.classList.contains('sp-item') && !e.target.closest('.handle')) return;
  const r = el.getBoundingClientRect(), t = taskById(el.dataset.drag);
  DR = { el, id: el.dataset.drag, x0: e.clientX, y0: e.clientY, offY: el.classList.contains('blk') ? Math.min(e.clientY - r.top, r.height) : 8, w: r.width, h: Math.min(r.height, 70), started: false, dur: t?.dur || 30, target: null, ind: null };
});
document.addEventListener('pointermove', e => {
  if (!DR) return;
  if (!DR.started) {
    if (Math.hypot(e.clientX - DR.x0, e.clientY - DR.y0) < 7) return;
    DR.started = true;
    const g = DR.el.cloneNode(true); g.classList.add('drag-ghost'); g.style.width = Math.min(DR.w, 230) + 'px'; g.style.height = DR.h + 'px'; g.style.margin = 0;
    document.body.appendChild(g); DR.ghost = g; document.body.classList.add('dragging');
  }
  e.preventDefault();
  DR.ghost.style.transform = `translate(${e.clientX - 16}px,${e.clientY - Math.min(DR.offY, DR.h - 6)}px)`;
  if (e.clientY > innerHeight - 50) scrollBy(0, 14); else if (e.clientY < 90) scrollBy(0, -14);
  setTarget(dropTargetAt(e.clientX, e.clientY));
}, { passive: false });
function dropTargetAt(x, y) {
  if (DR.ghost) DR.ghost.style.display = 'none';
  const el = document.elementFromPoint(x, y);
  if (DR.ghost) DR.ghost.style.display = '';
  if (!el) return null;
  const col = el.closest('.gcol');
  if (col) {
    const r = col.getBoundingClientRect(), H = +col.dataset.h, gs = +col.dataset.gs;
    let m = snap15(gs * 60 + (y - DR.offY - r.top) / H * 60); m = Math.max(0, Math.min(1440 - DR.dur, m));
    return { kind: 'time', ds: col.dataset.date, start: m, el: col, key: col.dataset.date + m };
  }
  const dd = el.closest('[data-dropdate]'); if (dd) return { kind: 'date', ds: dd.dataset.dropdate, el: dd, key: 'd' + dd.dataset.dropdate };
  const sp = el.closest('[data-dropsparsi]'); if (sp) return { kind: 'sparsi', el: sp, key: 'sp' };
  return null;
}
function setTarget(tg) {
  if (DR.target && tg && DR.target.key === tg.key) return;
  if (DR.ind) { DR.ind.remove(); DR.ind = null; }
  $$('.drop-hover').forEach(x => x.classList.remove('drop-hover'));
  DR.target = tg; if (!tg) return;
  if (tg.kind === 'time') {
    const H = +tg.el.dataset.h, gs = +tg.el.dataset.gs, d = document.createElement('div');
    d.className = 'drop-ind'; d.style.top = (tg.start - gs * 60) / 60 * H + 'px'; d.style.height = Math.max(18, DR.dur / 60 * H) + 'px'; d.textContent = `${toHM(tg.start)}–${toHM(tg.start + DR.dur)}`;
    tg.el.appendChild(d); DR.ind = d;
  } else tg.el.classList.add('drop-hover');
}
function endDrag(apply) {
  const d = DR; DR = null; if (!d || !d.started) return;
  d.ghost?.remove(); d.ind?.remove(); document.body.classList.remove('dragging'); $$('.drop-hover').forEach(x => x.classList.remove('drop-hover'));
  justDragged = true; setTimeout(() => justDragged = false, 60);
  const tg = d.target, t = taskById(d.id); if (!apply || !tg || !t || fixedT(t)) return;
  snapshotUndo();
  if (tg.kind !== 'sparsi') smistato(t);
  if (tg.kind === 'time') { t.date = tg.ds; t.start = toHM(tg.start); toast(`Spostato a ${fmtShort(tg.ds)} alle ${t.start}`, 'Annulla', undo); }
  else if (tg.kind === 'date') { t.date = tg.ds; t.start = null; toast(`Spostato a ${fmtShort(tg.ds)} (senza orario)`, 'Annulla', undo); }
  else { t.date = null; t.start = null; toast('Rimesso tra gli sparsi', 'Annulla', undo); }
  save(); render();
}
document.addEventListener('pointerup', () => endDrag(true));
document.addEventListener('pointercancel', () => endDrag(false));

/* ───────── eventi ───────── */
document.addEventListener('click', e => {
  if (justDragged) { e.stopPropagation(); e.preventDefault(); return; }
  const nav = e.target.closest('[data-view]'); if (nav) { go(nav.dataset.view); return; }
  const a = e.target.closest('[data-act]');
  if (a && !a.matches('input,select')) { act(a.dataset.act, a, e); return; }
  if (e.target.closest('.chk')) return;
  const o = e.target.closest('[data-open]'); if (o) { openEditor(o.dataset.open, o.dataset.ds || null); return; }
  const col = e.target.closest('.gcol');
  if (col && !e.target.closest('.blk')) {
    const r = col.getBoundingClientRect(), m = Math.floor((+col.dataset.gs * 60 + (e.clientY - r.top) / +col.dataset.h * 60) / 30) * 30;
    openAggiungi({ date: col.dataset.date, start: toHM(m) });
  }
}, true);
function act(name, el, e) {
  const id = el.dataset.id, t0 = today();
  switch (name) {
    case 'close': closeModal(); break;
    case 'settings': openSettings(); break;
    case 'cap-full': { const v = $('#capIn').value.trim(); openEditor(null, null, v ? cleanParsed(parseQuick(v)) : {}); $('#capIn').value = ''; preview(); break; }
    case 'new': openAggiungi(el.dataset.ds ? { date: el.dataset.ds } : {}); break;
    case 'new-cat': openAggiungi({ type: id }); break;
    case 'add-page': { const v = $('#capIn').value.trim(); $('#capIn').value = ''; preview(); openAggiungi(v ? { title: v } : {}); break; }
    case 'day-prev': UI.date = addDays(UI.date, -1); render(); break;
    case 'day-next': UI.date = addDays(UI.date, 1); render(); break;
    case 'day-today': UI.date = t0; render(); break;
    case 'week-prev': UI.week = addDays(UI.week, -7); render(); break;
    case 'week-next': UI.week = addDays(UI.week, 7); render(); break;
    case 'week-today': UI.week = mondayOf(t0); render(); break;
    case 'year-prev': UI.year--; render(); break;
    case 'year-next': UI.year++; render(); break;
    case 'month-go': UI.month = el.dataset.m || t0.slice(0, 7); UI.mdate = null; if (UI.view === 'mese') render(); else go('mese'); break;
    case 'mpick': UI.mdate = el.dataset.ds; render(); if (innerWidth < 861) setTimeout(() => $('.mday-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); break;
    case 'sand': openZen(); break;
    case 'goto-day': UI.date = el.dataset.ds || t0; UI.week = mondayOf(UI.date); go('oggi'); break;
    case 'goto-sparsi': go('sparsi'); break;
    case 'goto-anno': go('anno'); break;
    case 'goto-coach': go('coach'); break;
    case 'goto-journal': UI.jdate = t0; go('crescita:diario'); break;
    case 'focus-free': openFocus(null); break;
    case 'theme': try { localStorage.setItem(THEME_KEY, el.dataset.v); } catch (er) { } applyTheme(); $$('[data-act=theme]').forEach(b => b.classList.toggle('on', b === el)); break;
    case 'sp-matrix': UI.spMode = 'matrice'; go('sparsi'); break;
    case 'pie': UI.pie = el.dataset.v; render(); break;
    case 'sp-mode': UI.spMode = el.dataset.v; render(); break;
    case 'tip-next': UI.tipShift++; render(); break;
    case 'organize': openOrganizer(el.dataset.scope || 'week'); break;
    case 'organize-next-week': openOrganizer('next-week'); break;
    case 'plan-one': planOne(id); break;
    case 'set-today': case 'set-tomorrow': { const t = taskById(id); if (!t) break; snapshotUndo(); smistato(t); t.date = name === 'set-today' ? t0 : addDays(t0, 1); save(); render(); toast(`«${esc(t.title)}» → ${fmtShort(t.date)}${t.start ? ' alle ' + t.start : ''}`, 'Annulla', undo); break; }
    case 'to-sparsi': { const t = taskById(id); if (!t) break; snapshotUndo(); t.date = null; t.start = null; save(); render(); toast('Rimesso tra gli sparsi', 'Annulla', undo); break; }
    case 'done-one': { const t = taskById(id); if (!t) break; snapshotUndo(); const before = gardenStats(), rect = el.getBoundingClientRect(); setDone(t, null, true); save(); render(); reward(before, rect); break; }
    case 'focus': openFocus(id); break;
    case 'voice': startVoice(); break;
    case 'help': openModal(`<div class="mh"><h3>Come si scrive</h3><button class="btn ghost" data-act="close">✕</button></div><div class="quick" style="font-size:14px;line-height:2"><span class="chip">domani</span><span class="chip">venerdì</span><span class="chip">12/12</span><span class="chip">15:30</span><span class="chip">dalle 15 alle 17</span><span class="chip">45m</span><span class="chip">1h30</span><span class="chip">#salute</span><span class="chip">!alta</span><span class="chip">entro venerdì</span><span class="chip">ogni lunedì</span></div><p class="hint">A voce: separa più impegni con «e poi».</p>`); break;
    case 'install': installApp(); break;
    case 'paste-link': incollaLink(); break;
    case 'no-link': localStorage.setItem('ko-no-link', '1'); render(); break;
    case 'triage': openTriage(id || null); break;
    case 'use-hint': { const t = taskById(id); if (!t) break; snapshotUndo(); applyHint(t); save(); render(); toast(`«${esc(t.title)}» smistato${t.date ? ' → ' + fmtShort(t.date) + (t.start ? ' ' + t.start : '') : ''}`, 'Annulla', undo); break; }
    case 'sync': if (ponteOn() && gServeAccesso().length) gRiconnetti(); else if (ponteOn()) syncAll(true); else if (gOn()) gAccedi(); else openSettings(); break;
    case 'g-login': gAccedi(); break;
    case 'g-ric': gRiconnetti(); break;
    case 'del': { snapshotUndo(); S.tasks = S.tasks.filter(x => x.id !== id); save(); render(); toast('Eliminato', 'Annulla', undo); break; }
    case 'load-sample': loadSample(); break;
    case 'habit': { const h = S.habits.find(x => x.id === id); if (!h) break; h.log = h.log || {}; const r = el.getBoundingClientRect(); if (h.log[el.dataset.ds]) delete h.log[el.dataset.ds]; else { h.log[el.dataset.ds] = 1; burstAt(r.left + r.width / 2, r.top + r.height / 2, 6); bowl(659.25, .1); } save(); render(); break; }
    case 'habit-del': if (confirm('Eliminare questa abitudine?')) { S.habits = S.habits.filter(x => x.id !== id); save(); render(); } break;
    case 'goal-del': if (confirm('Eliminare questo obiettivo?')) { S.goals = S.goals.filter(x => x.id !== id); save(); render(); } break;
    case 'goal-step': { const g = S.goals.find(x => x.id === id); if (!g || !g.next) { toast('Scrivi prima il prossimo passo'); break; } snapshotUndo(); S.tasks.push(newTask({ title: g.next, type: g.area, prio: 2, dur: 45, notes: `Verso l’obiettivo: ${g.text}` })); g.next = ''; save(); render(); toast('Passo aggiunto agli sparsi', 'Annulla', undo); break; }
    case 'goal-ai': goalAI(id, el); break;
    case 'jopen': UI.jdate = el.dataset.ds; render(); break;
    case 'chat-quick': if (!S.settings.apiKey) { openSettings(); break; } sendChat(el.dataset.q); break;
    case 'chat-clear': S.chat = []; save(); render(); break;
    case 'chat-extract': { const m = S.chat[+el.dataset.i]; if (!m) break; const items = listItems(m.text); openExtract(items); break; }
  }
}
function cleanParsed(p) { const o = {}; Object.entries(p).forEach(([k, v]) => { if (v != null) o[k] = v; }); return o; }
document.addEventListener('change', e => {
  const el = e.target;
  if (el.classList.contains('chk') && el.dataset.id) {
    const t = taskById(el.dataset.id); if (!t) return;
    const before = gardenStats(), rect = el.getBoundingClientRect();
    setDone(t, el.dataset.ds || t.date, el.checked); save(); render();
    if (el.checked) { reward(before, rect); $$(`.chk[data-id="${t.id}"]`).forEach(c => c.closest('.row')?.classList.add('just-done')); }
    return;
  }
  const a = el.dataset.actChange;
  if (a === 'pick-day' && el.value) { UI.date = el.value; render(); }
  if (a === 'sp-cat') { UI.spCat = el.value; render(); }
  if (a === 'sp-prio') { UI.spPrio = el.value; render(); }
  if (a === 'jdate' && el.value) { UI.jdate = el.value; render(); }
  if (el.dataset.catTarget) { const c = S.cats.find(x => x.id === el.dataset.catTarget); if (c) { c.target = +el.value || 0; save(); render(); } }
  if (el.dataset.goalProg) { const g = S.goals.find(x => x.id === el.dataset.goalProg); if (g) { g.progress = +el.value; save(); if (g.progress === 100) celebrateOverlay('Obiettivo raggiunto', esc(g.text), 'Fermati un momento a celebrarlo: hai trasformato un’intenzione in realtà.', pic('ko-gioia')); render(); } }
  if (el.dataset.goalNext) { const g = S.goals.find(x => x.id === el.dataset.goalNext); if (g) { g.next = el.value.trim(); save(); } }
  if (el.dataset.vision) { S.vision[el.dataset.vision] = el.value.trim(); save(); }
});
document.addEventListener('input', e => { const el = e.target; if (el.dataset.goalProg) el.nextElementSibling.textContent = el.value + '%'; });
document.addEventListener('submit', e => {
  const f = e.target, k = f.dataset.form; if (!k) return; e.preventDefault();
  if (k === 'goal-add') { S.goals.push({ id: uid(), year: UI.year, text: f.text.value.trim(), area: f.area.value, progress: 0, next: '' }); save(); render(); }
  if (k === 'habit-add') { S.habits.push({ id: uid(), name: f.elements.name.value.trim(), log: {} }); save(); render(); }
  if (k === 'journal') {
    const ds = UI.jdate || today(), mood = +(f.querySelector('.moods .on')?.dataset.mood || 0) || undefined;
    S.journal[ds] = { mood, bene: f.bene.value.trim(), imparato: f.imparato.value.trim(), domani: f.domani.value.trim() };
    save(); render(); chimeSoft(); koSay(S.journal[ds].domani ? 'Pagina scritta. Domattina ti ricorderò il tuo proposito.' : 'Pagina scritta. Buon riposo.', 'dorme');
  }
  if (k === 'chat') { const q = f.q.value; f.q.value = ''; sendChat(q); }
});
document.addEventListener('click', e => { const b = e.target.closest('.moods button'); if (b) { b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#modal').classList.contains('hidden')) closeModal();
  if (e.target.matches('.chat-in textarea') && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.form.requestSubmit(); }
  if (e.key === 'n' && !e.ctrlKey && !e.metaKey && !e.target.matches('input,textarea,select') && $('#modal').classList.contains('hidden')) { e.preventDefault(); $('#capIn').focus(); }
});

function openExtract(items) {
  if (!items.length) return;
  const sh = openModal(`<div class="mh"><h3>➕ Aggiungi agli sparsi</h3><button class="btn ghost" data-act="close">✕</button></div>
    <div class="small muted">Scegli quali punti trasformare in impegni (potrai poi dare priorità e orario).</div>
    ${items.map((x, i) => `<label style="display:flex;gap:8px;align-items:flex-start;padding:6px 0;border-bottom:1px solid var(--line)"><input type="checkbox" class="chk" data-x="${i}" checked><span>${esc(x)}</span></label>`).join('')}
    <div class="mf"><label class="small">Tipologia <select id="exCat">${S.cats.map(c => `<option value="${c.id}" ${c.id === 'crescita' ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><span class="sp"></span><button class="btn" data-act="close">Annulla</button><button class="btn pri" id="exGo">Aggiungi</button></div>`);
  $('#exGo', sh).onclick = () => {
    snapshotUndo(); let n = 0; const cat = $('#exCat', sh).value;
    sh.querySelectorAll('[data-x]').forEach(c => { if (c.checked) { const txt = items[+c.dataset.x]; const p = parseQuick(txt.split(/[:–—]/)[0].slice(0, 90)); S.tasks.push(newTask({ ...cleanParsed(p), type: p.type || cat, dur: p.dur || 30, notes: txt })); n++; } });
    save(); closeModal(); render(); toast(`${n} impegni aggiunti agli sparsi`, 'Annulla', undo);
  };
}
async function goalAI(id, btn) {
  const g = S.goals.find(x => x.id === id); if (!g) return;
  btn.disabled = true; btn.textContent = '…';
  try {
    const txt = await gemini([{ role: 'user', parts: [{ text: `Obiettivo annuale: «${g.text}» (area: ${catOf(g.area).name}, progresso attuale ${g.progress || 0}%). Oggi è ${today()}.\nProponi 4-6 passi concreti e piccoli per le prossime settimane (ognuno fattibile in una sessione di 15-90 minuti).\nRispondi solo con JSON: {"passi":[{"titolo":"...","minuti":30}],"incoraggiamento":"una frase"}` }] }], { json: true, temperature: 0.5 });
    const j = parseJSON(txt) || {}, steps = (j.passi || []).filter(s => s.titolo);
    if (!steps.length) throw new Error('Nessun passo ricevuto');
    snapshotUndo();
    steps.forEach(s => S.tasks.push(newTask({ title: s.titolo, type: g.area, prio: 2, dur: Math.max(10, Math.min(180, +s.minuti || 30)), notes: `Verso l’obiettivo: ${g.text}` })));
    save(); render(); toast(`${steps.length} passi negli sparsi. ${esc(j.incoraggiamento || '')}`, 'Annulla', undo, 8000);
  } catch (e) { toast('⚠ ' + esc(e.message)); btn.disabled = false; btn.textContent = '✨'; }
}

/* ───────── barra di inserimento rapido ───────── */
const capIn = $('#capIn');
function preview() {
  const v = capIn.value.trim(), box = $('#capPreview');
  if (!v) { box.innerHTML = ''; return; }
  const p = parseQuick(v), c = p.type ? catOf(p.type) : null;
  box.innerHTML = `<span class="chip"><b>${esc(p.title)}</b></span>` +
    '<span class="chip">🧺 va negli sparsi</span>' + (p.date ? `<span class="chip">💡 ${fmtShort(p.date)}</span>` : '') +
    (p.start ? `<span class="chip">🕒 ${p.start}</span>` : '') + (p.dur ? `<span class="chip">⏱ ${fmtDur(p.dur)}</span>` : '') +
    (c ? `<span class="chip" style="--c:${c.color}"><span class="dot"></span>${esc(c.name)}</span>` : '') + (p.prio ? `<span class="prio p${p.prio}">${PRIO[p.prio]}</span>` : '') +
    (p.deadline ? `<span class="chip">⚑ entro ${fmtShort(p.deadline)}</span>` : '') + (p.rep ? `<span class="chip">↻ ${REP[p.rep].toLowerCase()}</span>` : '');
}
capIn.addEventListener('input', preview);
/* tutto ciò che si annota (scritto o dettato) finisce negli Sparsi "da smistare";
   giorno, ora, tipologia… riconosciuti nel testo restano come suggerimento da confermare */
function captureItems(text, voice) {
  const parts = text.split(voice ? /\s*(?:\be poi\b|\bpoi ancora\b|\bpunto e a capo\b|\bpunto\b|\ba capo\b|\bnuovo impegno\b|\baltro impegno\b|[;\n])\s*/i : /\s*[;\n]\s*/).map(x => x.trim()).filter(x => x.length > 1);
  if (!parts.length) return [];
  snapshotUndo();
  const added = parts.map(x => {
    const p = cleanParsed(parseQuick(x)), title = p.title; delete p.title;
    const t = newTask({ title, dur: p.dur || (p.start ? 60 : 30), inbox: true, hint: Object.keys(p).length ? p : null, voice: !!voice });
    S.tasks.push(t); return t;
  });
  save(); chimeSoft(); render();
  toast(added.length > 1 ? `${added.length} impegni negli sparsi, da smistare 🌱` : `«${esc(added[0].title)}» negli sparsi, da smistare 🌱`, 'Smista', () => openTriage(added[0].id), 6000);
  return added;
}
function applyHint(t) {
  const h = t.hint || {};
  ['date', 'start', 'dur', 'type', 'prio', 'deadline', 'rep'].forEach(k => { if (h[k] != null) t[k] = h[k]; });
  if (t.start && !t.date) t.date = today();
  if (isRec(t) && !t.date) t.date = today();
  smistato(t);
}
$('#capture').addEventListener('submit', e => {
  e.preventDefault(); e.stopPropagation();
  const v = capIn.value.trim(); if (!v) return;
  captureItems(v, false); capIn.value = ''; preview();
});

/* ───────── dettatura a voce (gratuita, riconoscimento del browser) ───────── */
let REC = null;
function startVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const btn = $('#micBtn');
  if (!SR) { toast('Questo browser non riconosce la voce: usa Chrome, oppure il microfono della tastiera del telefono.'); capIn.focus(); return; }
  if (REC) { REC.stop(); return; }
  const r = new SR(); REC = r;
  r.lang = 'it-IT'; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
  let finalText = '', silence;
  const base = capIn.value.trim();
  const stopSoon = () => { clearTimeout(silence); silence = setTimeout(() => r.stop(), 2600); };
  r.onstart = () => { btn?.classList.add('on'); document.body.classList.add('listening'); capIn.placeholder = 'Ti ascolto… separa più impegni dicendo «e poi» o «punto»'; bowl(784, .05, 0, .8); stopSoon(); };
  r.onresult = ev => {
    let interim = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) { const tr = ev.results[i][0].transcript; if (ev.results[i].isFinal) finalText += ' ' + tr; else interim += tr; }
    capIn.value = (base + ' ' + finalText + ' ' + interim).replace(/\s+/g, ' ').trim(); preview(); stopSoon();
  };
  r.onerror = ev => { if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') toast('Consenti l’uso del microfono al browser per dettare.'); else if (ev.error !== 'no-speech' && ev.error !== 'aborted') toast('Dettatura interrotta: ' + ev.error); };
  r.onend = () => {
    clearTimeout(silence); REC = null; btn?.classList.remove('on'); document.body.classList.remove('listening');
    capIn.placeholder = 'Annota un pensiero, un impegno… es. «dentista venerdì 15:30 45m #salute !alta»';
    const txt = (base + ' ' + finalText).trim();
    if (txt) { captureItems(txt, true); capIn.value = ''; preview(); }
  };
  try { r.start(); } catch (e) { REC = null; toast('Non riesco ad avviare il microfono.'); }
}

/* ───────── smistamento rapido, uno alla volta ───────── */
function openTriage(startId) {
  let list = daSmistare().sort((a, b) => a.created - b.created);
  if (!list.length) { toast('Niente da smistare: mente sgombra 🌿'); return; }
  if (startId) { const i = list.findIndex(t => t.id === startId); if (i > 0) list = [...list.slice(i), ...list.slice(0, i)]; }
  let idx = 0, done = 0;
  snapshotUndo();
  const t0 = today();
  const dayChips = [['', 'Senza giorno'], [t0, 'Oggi'], [addDays(t0, 1), 'Domani']].concat(range(2, 7).map(i => { const d = addDays(t0, i); return [d, GG[parseD(d).getDay()].replace(/^./, c => c.toUpperCase()) + ' ' + parseD(d).getDate()]; }));
  const sh = openModal('<div id="tri"></div>');
  function show() {
    const t = list[idx];
    if (!t) { closeModal(); render(); if (done) { chimeBig(); koSay(done > 1 ? `${done} impegni smistati. Mente sgombra.` : 'Smistato. Mente sgombra.', 'gioia'); } return; }
    const h = t.hint || {}, sel = { date: h.date || '', start: h.start || '', type: h.type || (t.type !== 'altro' ? t.type : ''), prio: h.prio || t.prio || 2, dur: h.dur || t.dur || 30, deadline: h.deadline || t.deadline || '' };
    $('#tri', sh).innerHTML = `<div class="mh"><h3>🧺 Smista <small class="muted" style="font:500 14px var(--sans)">${idx + 1} di ${list.length}</small></h3><button class="btn ghost" data-act="close">✕</button></div>
      <input class="tri-title" value="${esc(t.title)}" style="width:100%;font:600 20px var(--serif);padding:10px 14px">
      ${t.voice ? '<div class="hint">🎙 dettato a voce: correggi il testo se serve</div>' : ''}
      ${hintText(h) ? `<div class="hint">💡 Ho capito: <b>${esc(hintText(h))}</b> (già selezionato qui sotto)</div>` : ''}
      <div class="sub">Quando?</div><div class="quick tri-days">${dayChips.map(([d, l]) => `<button type="button" class="chip ${sel.date === d ? 'on' : ''}" data-d="${d}">${l}</button>`).join('')}<input type="date" class="tri-date" value="${sel.date && !dayChips.some(c => c[0] === sel.date) ? sel.date : ''}"><input type="time" class="tri-time" value="${sel.start}" step="300" title="Ora (facoltativa)"></div>
      <div class="sub">Tipologia</div><div class="quick tri-cats">${S.cats.map(c => `<button type="button" class="chip ${sel.type === c.id ? 'on' : ''}" data-c="${c.id}" style="--c:${c.color}">${icon(c.icon || 'foglia', 'ic ic-xs')}${esc(c.name)}</button>`).join('')}</div>
      <div class="sub">Priorità e durata</div><div class="quick"><span class="seg tri-prio" style="min-width:240px">${[1, 2, 3].map(p => `<button type="button" class="p${p} ${sel.prio == p ? 'on' : ''}" data-p="${p}">${PRIO[p]}</button>`).join('')}</span>
        <span class="tri-durs">${[15, 30, 45, 60, 90, 120, 180].map(m => `<button type="button" class="chip ${sel.dur == m ? 'on' : ''}" data-m="${m}">${fmtDur(m)}</button>`).join('')}</span></div>
      <div class="sub">Scadenza (facoltativa)</div><input type="date" class="tri-dl" value="${sel.deadline}">
      <div class="mf"><button class="btn danger" data-tri="del">🗑 Elimina</button><button class="btn ghost" data-tri="skip">Salta</button><button class="btn" data-tri="edit">Scheda completa</button><span class="sp"></span><button class="btn pri" data-tri="ok">Smista ${idx + 1 < list.length ? '→' : '✓'}</button></div>`;
    const root = $('#tri', sh), one = (selAll, btn) => { root.querySelectorAll(selAll).forEach(b => b.classList.toggle('on', b === btn)); };
    root.querySelectorAll('.tri-days .chip').forEach(b => b.onclick = () => { sel.date = b.dataset.d; root.querySelector('.tri-date').value = ''; one('.tri-days .chip', b); if (!sel.date) { sel.start = ''; root.querySelector('.tri-time').value = ''; } });
    root.querySelector('.tri-date').onchange = e => { sel.date = e.target.value; one('.tri-days .chip', null); };
    root.querySelector('.tri-time').onchange = e => { sel.start = e.target.value; if (sel.start && !sel.date) { sel.date = t0; one('.tri-days .chip', root.querySelector(`.tri-days [data-d="${t0}"]`)); } };
    root.querySelectorAll('.tri-cats .chip').forEach(b => b.onclick = () => { sel.type = b.dataset.c; one('.tri-cats .chip', b); });
    root.querySelectorAll('.tri-prio button').forEach(b => b.onclick = () => { sel.prio = +b.dataset.p; one('.tri-prio button', b); });
    root.querySelectorAll('.tri-durs .chip').forEach(b => b.onclick = () => { sel.dur = +b.dataset.m; one('.tri-durs .chip', b); });
    root.querySelector('.tri-dl').onchange = e => { sel.deadline = e.target.value; };
    root.querySelector('[data-tri="ok"]').onclick = () => {
      t.title = root.querySelector('.tri-title').value.trim() || t.title;
      t.date = sel.date || null; t.start = sel.date ? (sel.start || null) : null; t.type = sel.type || 'altro'; t.prio = sel.prio; t.dur = sel.dur; t.deadline = sel.deadline || null;
      if (h.rep && t.date) t.rep = h.rep;
      smistato(t); delete t.voice; save(); done++; idx++;
      const r = root.querySelector('[data-tri="ok"]').getBoundingClientRect(); burstAt(r.left + r.width / 2, r.top + r.height / 2, 6); chimeDone();
      show();
    };
    root.querySelector('[data-tri="skip"]').onclick = () => { idx++; show(); };
    root.querySelector('[data-tri="del"]').onclick = () => { S.tasks = S.tasks.filter(x => x.id !== t.id); save(); list.splice(idx, 1); show(); };
    root.querySelector('[data-tri="edit"]').onclick = () => { closeModal(); openEditor(t.id); };
    root.querySelector('.tri-title').focus();
  }
  show();
}

/* ───────── installazione sul telefono ───────── */
const INSTALL = { ev: null };
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function showInstallBtn() { const b = $('#installBtn'); if (b) b.classList.toggle('hidden', isStandalone() || !(INSTALL.ev || isIOS())); }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL.ev = e; showInstallBtn(); });
window.addEventListener('appinstalled', () => { INSTALL.ev = null; showInstallBtn(); koSay('Ora Kō vive anche sul tuo telefono.', 'gioia'); });
async function installApp() {
  if (INSTALL.ev) { INSTALL.ev.prompt(); await INSTALL.ev.userChoice; INSTALL.ev = null; showInstallBtn(); return; }
  openModal(`<div class="mh"><h3>📲 Installa Kō</h3><button class="btn ghost" data-act="close">✕</button></div>
    <ol style="font-size:16px;line-height:2;padding-left:22px;margin:0"><li>Apri questa pagina in <b>Safari</b></li><li>Tocca <b>Condividi</b> <span style="font-size:20px">⎋</span></li><li><b>Aggiungi alla schermata Home</b></li></ol>`);
}

/* ───────── avvio: vedi ponte.js ───────── */
setInterval(() => { if (UI.view === 'oggi' && !DR && $('#modal').classList.contains('hidden')) render(); }, 5 * 60 * 1000);
