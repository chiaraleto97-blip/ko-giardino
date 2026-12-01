/* Kō – ponte personale con Google (gratuito, tramite il TUO Apps Script):
   • importa automaticamente gli eventi di Google Calendar
   • salva i dati dell'app in un file sul TUO Google Drive, così li ritrovi su ogni dispositivo
   • (ponte versione 2) promemoria: gli impegni con orario arrivano sul calendario «Kō» con la notifica del telefono
   Nessun dato passa da altri server: solo il tuo browser e il tuo account Google. */
'use strict';

const PONTE_ULTIMO = 3; // versione del codice in ponte-apps-script.gs
async function codicePonte(key) {
  const r = await fetch('ponte-apps-script.gs', { cache: 'no-cache' });
  return (await r.text()).replace('INCOLLA-QUI-LA-CHIAVE-CHE-VEDI-NELL-APP', key);
}

/* ───────── più ponti: uno per ogni account Google ───────── */
const PKEY = 'ko-ponte';
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), b => b.toString(36).padStart(2, '0')).join('').slice(0, 28);
let PONTE = (() => {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(PKEY) || '{}'); } catch (e) { }
  if (!Array.isArray(p.ponti)) {
    const old = p; p = { ponti: [] };
    if (old.url) p.ponti.push({ id: 'p1', nome: 'Account principale', url: old.url, key: old.key, cal: old.cal !== false, drive: old.drive !== false });
  }
  return p;
})();
const savePonte = () => localStorage.setItem(PKEY, JSON.stringify(PONTE));
const pontiOk = () => PONTE.ponti.filter(p => p.tipo === 'google' || (p.url && p.key));
const ponteOn = () => pontiOk().length > 0;
const driveP = () => pontiOk().find(p => p.drive);
const STATO = { cal: '', drive: '', prom: '', busy: false };
const hhmm = () => toHM(nowMin());

async function ponte(azione, extra = {}, p = driveP() || pontiOk()[0], keep = false) {
  if (!p) throw new Error('Ponte non configurato');
  if (p.tipo === 'google') return gAzione(azione, extra, p);
  const body = JSON.stringify({ k: p.key, azione, ...extra });
  const r = await fetch(p.url, { method: 'POST', body, keepalive: keep && body.length < 60000 });
  let j; try { j = await r.json(); } catch (e) { throw new Error(`«${p.nome}»: nessuna risposta valida (indirizzo sbagliato o accesso non “Chiunque”)`); }
  if (!j.ok) throw new Error(`«${p.nome}»: ${j.errore || 'errore del ponte'}`);
  if (j.versione && p.ver !== j.versione) { p.ver = j.versione; savePonte(); }
  return j;
}
const vecchioPonte = e => /Azione sconosciuta/.test(e?.message || '');
const ponteDaAggiornare = () => pontiOk().filter(p => (p.ver || 1) < PONTE_ULTIMO);

/* ───────── Google Calendar ───────── */
const GUESS = { salute: ['medico', 'dentista', 'palestra', 'yoga', 'corsa', 'visita', 'fisioterap', 'piscina', 'pilates', 'analisi'], lavoro: ['riunione', 'collegio', 'consiglio', 'scuola', 'lezione', 'scrutin', 'colloqui', 'dipartimento', 'lavoro', 'call', 'meet', 'classe'], relazioni: ['cena', 'compleanno', 'amici', 'famiglia', 'pranzo', 'festa', 'matrimonio'], studio: ['corso', 'webinar', 'formazione', 'esame', 'master', 'studio'], casa: ['spesa', 'idraulico', 'bollett', 'pulizie', 'banca', 'posta', 'auto', 'meccanico'], svago: ['concerto', 'cinema', 'teatro', 'mostra', 'viaggio'], crescita: ['meditazion', 'lettura', 'diario', 'ritiro'] };
function guessCat(title) {
  const t = norm(title), tag = t.match(/#([a-z0-9_-]+)/);
  if (tag) { const c = findCat(tag[1]); if (c) return c.id; }
  for (const [cat, words] of Object.entries(GUESS)) if (S.cats.some(c => c.id === cat) && words.some(w => t.includes(w))) return cat;
  return null;
}
/* id stabile per gli eventi: uguale su tutti i dispositivi */
function hashStr(s) { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); }
/* lo stesso impegno può arrivare da più calendari (es. un invito: è nel calendario della scuola, nel tuo
   e in quello di chi l'ha creato) o da più collegamenti allo stesso account: si mostra una volta sola.
   Uguale = stesso titolo, stesso giorno, stesso orario. */
const gNorm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const gChiave = t => gNorm(t.title) + '|' + t.date + '|' + (t.start || 'tutto');
function dedupeGcal() {
  const score = t => (t.done ? 4 : 0) + (t.typeSet ? 2 : 0) + (t.notes ? 1 : 0);
  const meglio = (t, o) => !o || score(t) > score(o) || (score(t) === score(o) && String(t.gid) < String(o.gid));
  const best = new Map(), bestK = new Map();
  S.tasks.forEach(t => { if (t.ext === 'gcal' && t.gid) { const o = best.get(t.gid); if (!o || score(t) > score(o)) best.set(t.gid, t); } });
  S.tasks = S.tasks.filter(t => !(t.ext === 'gcal' && t.gid) || best.get(t.gid) === t);
  S.tasks.forEach(t => { if (t.ext === 'gcal') { const k = gChiave(t); if (meglio(t, bestK.get(k))) bestK.set(k, t); } });
  S.tasks = S.tasks.filter(t => t.ext !== 'gcal' || bestK.get(gChiave(t)) === t);
}
/* calendari da importare.
   • I calendari delle classi di Classroom non si importano mai (il loro codice contiene «classroom», es. c_classroom…@group.calendar.google.com).
   • Per la proprietaria dell'app restano accesi solo i tre calendari scelti (scritti come impronte, non come indirizzi:
     il codice è pubblico); gli altri restano spenti finché non li accende in Impostazioni.
   • Per chiunque altro colleghi i propri calendari: tutti accesi tranne Classroom. */
const CAL_SCELTI = new Set(['kt9te9lolh', '1933wfd6hd7', '27mj5gdsxhx']);
const CAL_REGOLA = 3;                                   // alzare per riapplicare la scelta una volta su tutti i dispositivi
const calScelto = id => CAL_SCELTI.has(hashStr(String(id || '').trim().toLowerCase()));
const calMio = c => calScelto(c.id) || calScelto(c.nome) || (S.settings.calExtra || []).includes(String(c.id || '').toLowerCase());   // anche per nome: il calendario principale si chiama come l'indirizzo
const isClassroomId = id => /classroom/i.test(String(id || ''));
const calClassroom = c => isClassroomId(c.id || c.cal);
function regolaCalendari(cals) {
  const off = S.gOff = S.gOff || {}, visti = new Set(S.gSeen || []), primaVolta = (S.settings.calPreset || 0) < CAL_REGOLA;
  const mia = cals.some(calMio);          // sono i calendari della proprietaria?
  let cambiato = false;
  const metti = (id, spento) => { if (!!off[id] !== spento) { if (spento) off[id] = true; else delete off[id]; cambiato = true; } };
  cals.forEach(c => {
    if (calClassroom(c)) metti(c.id, true);
    else if (mia) { if (calMio(c)) { if (primaVolta || !visti.has(c.id)) metti(c.id, false); } else if (primaVolta || !visti.has(c.id)) metti(c.id, true); }
    visti.add(c.id);
  });
  S.gSeen = [...visti];
  if (primaVolta) { S.settings.calPreset = CAL_REGOLA; cambiato = true; }
  return cambiato;
}
async function syncCalendar(manual = false) {
  const list = pontiOk().filter(p => p.cal);
  if (!list.length || STATO.busy) return;
  STATO.busy = true; refreshPonteStatus();
  const from = addDays(today(), -14), to = addDays(today(), 90), escludi = Object.keys(S.gOff || {});
  const aggiungi = S.settings.calExtra || [];
  const res = await Promise.allSettled(list.map(p => ponte('eventi', { da: from, a: to, escludi, aggiungi }, p)));
  const okP = [], evs = [], cals = [], errs = [];
  res.forEach((r, i) => {
    const p = list[i];
    if (r.status === 'fulfilled') { okP.push(p.id); (r.value.calendari || []).forEach(c => { if (c.nome !== 'Kō') cals.push({ ...c, pid: p.id, acc: p.nome }); }); (r.value.eventi || []).forEach(e => evs.push({ ...e, pid: p.id })); }
    else errs.push(r.reason.message);
  });
  let n = 0;
  if (okP.length) {
    const seenCal = new Set(), koCal = new Set(cals.filter(c => c.nome === 'Kō').map(c => c.id));
    const regole = regolaCalendari(cals);
    S.gCals = [...(S.gCals || []).filter(c => c.pid && !okP.includes(c.pid)), ...cals].filter(c => { if (calClassroom(c) || seenCal.has(c.id)) return false; seenCal.add(c.id); return true; });
    const off = S.gOff || {}, seen = new Set();
    const fin = evs.filter(e => { if (off[e.cal] || koCal.has(e.cal) || isClassroomId(e.cal)) return false; const k = e.cal + '|' + e.id + '|' + e.inizio; if (seen.has(k)) return false; seen.add(k); return true; });
    n = fin.length;
    mergeEvents(fin, from, to, okP);
    S.tasks = S.tasks.filter(t => !(t.ext === 'gcal' && (isClassroomId(t.cal) || (S.gOff || {})[t.cal])));
    if (regole) save(); else localStorage.setItem(KEY, JSON.stringify(S));
    if (canRender()) render();
  }
  STATO.cal = (okP.length ? `aggiornato alle ${hhmm()} · ${n} eventi` : '') + (errs.length ? ` ⚠ ${errs.join(' · ')}` : '');
  if (manual) toast(errs.length ? '⚠ ' + esc(errs.join(' · ')) : `Calendari sincronizzati: ${n} eventi`);
  STATO.busy = false; refreshPonteStatus();
}
const canRender = () => !DR && !FOCUS && $('#modal').classList.contains('hidden') && !document.activeElement?.matches?.('input,textarea');
function mergeEvents(list, from, to, okP) {
  const old = new Map(S.tasks.filter(t => t.ext === 'gcal').map(t => [t.gid, t]));
  const hidden = new Set(S.gHidden || []), hiddenK = new Set(S.gHiddenK || []), map = S.gMap || {};
  S.tasks = S.tasks.filter(t => !(t.ext === 'gcal' && t.date >= from && t.date <= to && (!t.pid || okP.includes(t.pid))));
  for (const ev of list) {
    const [sd, st] = ev.inizio.split('T'), [ed, et] = ev.fine.split('T');
    let days = [];
    if (ev.tuttoIlGiorno) { let d = sd; while (d < ed && days.length < 31) { days.push(d); d = addDays(d, 1); } if (!days.length) days = [sd]; }
    else days = [sd];
    for (const ds of days) {
      if (ds < from || ds > to) continue;
      const gid = ev.cal + '|' + ev.id + '|' + ds; if (hidden.has(gid) || hiddenK.has(gNorm(ev.titolo) + '|' + ds + '|' + (ev.tuttoIlGiorno ? 'tutto' : st))) continue;
      const o = old.get(gid);
      let start = null, dur = null;
      if (!ev.tuttoIlGiorno) { start = st; const a = toMin(st), b = ed === sd ? toMin(et) : 1440; dur = Math.max(5, Math.min(1440 - a, b - a)); }
      S.tasks.push({
        ...newTask({}), id: o?.id || 'g' + hashStr(gid), ext: 'gcal', gid, pid: ev.pid, cal: ev.cal, title: ev.titolo, date: ds, start, dur,
        type: o?.typeSet ? o.type : (map[ev.cal] || guessCat(ev.titolo) || S.settings.gDefault || 'altro'), typeSet: !!o?.typeSet,
        prio: o?.prio || 2, energy: o?.energy || 'normale', notes: o?.notes || '', done: !!o?.done, doneAt: o?.doneAt || null,
        place: ev.luogo || '', gdesc: ev.descrizione || '', created: o?.created || Date.now()
      });
    }
  }
  dedupeGcal();
}

/* ───────── unione dei dati tra dispositivi (a tre vie: base comune, questo dispositivo, Drive) ─────────
   Se modifichi cose diverse su telefono e PC, si tengono entrambe. Se cambi la stessa cosa,
   vince la modifica più recente. Niente va perso per un salvataggio "sopra" l'altro. */
const J = x => JSON.stringify(x);
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const isIdArr = x => Array.isArray(x) && x.length > 0 && x.every(e => isObj(e) && e.id != null);
const isPrimArr = x => Array.isArray(x) && x.every(e => e === null || typeof e !== 'object');
function mergeVal(b, l, r, lNewer) {
  if (J(l) === J(r)) return l;
  if (b !== undefined) { if (J(l) === J(b)) return r; if (J(r) === J(b)) return l; }
  if (l === undefined) return r; if (r === undefined) return l;
  if (Array.isArray(l) && Array.isArray(r) && (isIdArr(l) || isIdArr(r)) && [...l, ...r].every(e => isObj(e) && e.id != null)) return mergeById(Array.isArray(b) ? b : [], l, r, lNewer);
  if (isPrimArr(l) && isPrimArr(r)) return [...new Set([...l, ...r])];
  if (isObj(l) && isObj(r)) return mergeObj(isObj(b) ? b : undefined, l, r, lNewer);
  return lNewer ? l : r;
}
function mergeObj(b, l, r, lNewer) {
  const o = {};
  new Set([...Object.keys(l), ...Object.keys(r)]).forEach(k => {
    const inL = k in l, inR = k in r, bv = b ? b[k] : undefined;
    if (inL && inR) { o[k] = mergeVal(bv, l[k], r[k], lNewer); return; }
    const v = inL ? l[k] : r[k];
    if (b && k in b && J(v) === J(bv)) return;   // cancellato dall'altra parte e non toccato qui
    o[k] = v;
  });
  return o;
}
function mergeById(b, l, r, lNewer) {
  const B = new Map(b.map(x => [x.id, x])), L = new Map(l.map(x => [x.id, x])), R = new Map(r.map(x => [x.id, x]));
  const out = [];
  [...new Set([...l.map(x => x.id), ...r.map(x => x.id)])].forEach(id => {
    const lx = L.get(id), rx = R.get(id), bx = B.get(id);
    if (lx && rx) { out.push(mergeVal(bx, lx, rx, lNewer)); return; }
    const v = lx || rx;
    if (bx && J(v) === J(bx)) return;              // eliminato dall'altra parte
    out.push(v);
  });
  return out;
}
const BKEY = 'ko-base';
const loadBase = () => { try { return JSON.parse(localStorage.getItem(BKEY) || 'null'); } catch (e) { return null; } };
const saveBase = txt => { try { localStorage.setItem(BKEY, typeof txt === 'string' ? txt : J(txt)); } catch (e) { localStorage.removeItem(BKEY); } };
function useState(d) { const def = defaults(); S = { ...def, ...d, settings: { ...def.settings, ...d.settings } }; }
function applyMerge(remote) {
  const base = loadBase(), lNewer = (S.updatedAt || 0) >= (remote.updatedAt || 0);
  useState(mergeVal(base || undefined, JSON.parse(J(S)), remote, lNewer));
  dedupeGcal();
  S.updatedAt = Math.max(Date.now(), (remote.updatedAt || 0) + 1);
  saveBase(remote);
  localStorage.setItem(KEY, J(S));
  if (canRender()) render();
}

/* ───────── salvataggio su Google Drive (un solo account: quello con 💾) ───────── */
let pushTimer = null, pulling = false, CODA = Promise.resolve();
const inCoda = fn => (CODA = CODA.then(fn, fn));
function schedulePush() {
  if (!driveP() || pulling) return;
  clearTimeout(pushTimer); STATO.drive = 'modifiche da salvare…'; refreshPonteStatus();
  pushTimer = setTimeout(() => { pushTimer = null; inCoda(() => pushRemote()); }, 2500);
  schedulePromemoria();
}
async function pushRemote(keep = false) {
  const p = driveP(); if (!p) return;
  try {
    for (let i = 0; i < 4; i++) {
      const base = loadBase(), txt = J(S);
      let j;
      try { j = await ponte('salvaSe', { dati: S, atteso: base ? base.updatedAt || 0 : -1 }, p, keep); }
      catch (e) {
        if (!vecchioPonte(e)) throw e;
        // ponte versione 1: prima leggo, unisco, poi salvo
        const d = (await ponte('carica', {}, p)).dati;
        if (d && Array.isArray(d.tasks) && (!base || d.updatedAt !== base.updatedAt)) { applyMerge(d); continue; }
        await ponte('salva', { dati: S }, p); j = { ok: true };
      }
      if (j.conflitto) { if (j.dati && Array.isArray(j.dati.tasks)) { applyMerge(j.dati); continue; } }
      saveBase(txt); STATO.drive = `salvato alle ${hhmm()}`; break;
    }
  } catch (e) { STATO.drive = '⚠ non salvato: ' + e.message; }
  refreshPonteStatus();
}
async function pullRemote() {
  const p = driveP(); if (!p) return;
  try {
    const d = (await ponte('carica', {}, p)).dati, has = d && Array.isArray(d.tasks);
    if (PONTE.fresh) {
      let useRemote = has;
      if (has && S.tasks.length) useRemote = confirm('Su Google Drive ci sono già dati di Kō.\n\nOK = usa quelli di Drive (consigliato)\nAnnulla = sostituiscili con quelli di questo dispositivo');
      PONTE.fresh = false; savePonte();
      if (useRemote) { pulling = true; useState(d); localStorage.setItem(KEY, J(S)); saveBase(d); pulling = false; STATO.drive = `dati presi da Drive alle ${hhmm()}`; if (canRender()) render(); }
      else { if (has) saveBase(d); else localStorage.removeItem(BKEY); S.updatedAt = Date.now(); await pushRemote(); }
      return;
    }
    if (!has) { await pushRemote(); return; }
    const base = loadBase();
    if (base && d.updatedAt === base.updatedAt) {                // su Drive non è cambiato niente
      if ((S.updatedAt || 0) !== base.updatedAt) await pushRemote(); else STATO.drive = `in sintonia (${hhmm()})`;
    } else if (base && (S.updatedAt || 0) === base.updatedAt) {  // qui non è cambiato niente: prendo Drive
      pulling = true; useState(d); localStorage.setItem(KEY, J(S)); saveBase(d); pulling = false;
      STATO.drive = `aggiornato da Drive alle ${hhmm()}`; if (canRender()) render();
    } else { applyMerge(d); await pushRemote(); STATO.drive = `unito con Drive alle ${hhmm()}`; }
  } catch (e) { STATO.drive = '⚠ ' + e.message; }
  refreshPonteStatus();
}
async function syncAll(manual) { await inCoda(pullRemote); await syncCalendar(manual); inviaPromemoria(); }

/* uscendo dall'app (o cambiando app sul telefono) salvo subito le ultime modifiche */
function salvaInUscita() {
  if (!pushTimer || !driveP()) return;
  clearTimeout(pushTimer); pushTimer = null;
  inCoda(() => pushRemote(true));
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') salvaInUscita(); });
window.addEventListener('pagehide', salvaInUscita);

/* ───────── promemoria: impegni con orario → calendario «Kō» (notifiche del telefono) ───────── */
const PKEY_PROM = 'ko-prom-inviati';
let promTimer = null;
const promP = () => driveP() || pontiOk()[0];
function vociPromemoria() {
  const t0 = today(), now = nowMin(), min = +(S.settings.remind ?? 10), voci = [];
  for (let i = 0; i <= 21; i++) {
    const ds = addDays(t0, i);
    itemsOn(ds).forEach(o => {
      const t = o.t; if (o.done || t.ext || !t.start || t.inbox) return;
      if (ds === t0 && toMin(t.start) + (t.dur || 30) < now) return;
      const a = toMin(t.start), b = Math.min(a + (t.dur || 30), 1439);
      voci.push({ id: isRec(t) ? t.id + '_' + ds : t.id, titolo: t.title, inizio: `${ds}T${t.start}`, fine: `${ds}T${toHM(b)}`, minuti: min });
    });
  }
  return voci;
}
function schedulePromemoria() { clearTimeout(promTimer); promTimer = setTimeout(inviaPromemoria, 8000); }
async function inviaPromemoria(forza = false) {
  const p = promP(); if (!p || S.settings.remindOn === false) return;
  if ((p.ver || 1) < PONTE_ULTIMO && !forza) { STATO.prom = 'serve il ponte aggiornato'; return; }
  const voci = vociPromemoria(), firma = J(voci) + today();
  if (!forza && localStorage.getItem(PKEY_PROM) === firma) return;
  try {
    const j = await ponte('promemoria', { voci, da: today(), a: addDays(today(), 22) }, p);
    localStorage.setItem(PKEY_PROM, firma); STATO.prom = `${voci.length} promemoria attivi · ${hhmm()}`;
    if (forza) toast(`Promemoria inviati al calendario «Kō»: ${voci.length}`);
  } catch (e) { STATO.prom = e.permesso ? 'tocca «Consenti» nelle impostazioni' : vecchioPonte(e) ? 'serve il ponte aggiornato' : '⚠ ' + e.message; if (forza && !e.permesso) toast('⚠ ' + esc(STATO.prom)); if (forza && e.permesso) gPermessoPromemoria(); }
  refreshPonteStatus();
}
async function spegniPromemoria() {
  const p = promP(); if (!p) return;
  try { await ponte('promemoria', { voci: [], da: today(), a: addDays(today(), 22) }, p); localStorage.removeItem(PKEY_PROM); } catch (e) { }
}

/* ───────── link per collegare un altro dispositivo ───────── */
const b64u = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); };
const linkCollega = () => location.origin + location.pathname + '#collega=' + b64u(J({ ponti: pontiOk().filter(p => p.tipo !== 'google').map(({ id, nome, url, key, cal, drive, ver }) => ({ id, nome, url, key, cal, drive, ver })) }));
// il link di collegamento AGGIUNGE i ponti a quelli già presenti (stesso id o stesso indirizzo = aggiornato), non li sostituisce
function unisciPonti(nuovi) {
  const out = PONTE.ponti.slice();
  nuovi.forEach(n => {
    const i = out.findIndex(p => p.id === n.id || (n.url && p.url === n.url));
    if (i >= 0) { out[i] = { ...out[i], ...n }; return; }
    if (n.drive && out.some(p => p.drive)) n = { ...n, drive: false }; // un solo account salva i dati
    out.push(n);
  });
  PONTE.ponti = out;
}
function collegaDaTesto(txt) {
  txt = (txt || '').trim(); if (!txt) return false;
  const code = txt.includes('#collega=') ? txt.split('#collega=')[1] : txt;
  try {
    const d = JSON.parse(unb64u(code.replace(/\s/g, '')));
    if (!Array.isArray(d.ponti) || !d.ponti.length) throw new Error();
    unisciPonti(d.ponti); PONTE.fresh = true; savePonte();
    STATO.cal = ''; STATO.drive = ''; render();
    koSay('Collegamento attivo! Leggo i calendari: ci vuole qualche secondo…', 'saluta');
    syncAll(true);
    return true;
  } catch (e) { toast('⚠ Questo non sembra il link di collegamento di Kō'); return false; }
}
async function incollaLink() {
  let t = '';
  try { t = await navigator.clipboard.readText(); } catch (e) { }
  if (!t || !t.includes('collega=')) t = prompt('Incolla qui il link di collegamento di Kō:') || '';
  if (t) collegaDaTesto(t);
}
(function importaLink() {
  const m = location.hash.match(/^#collega=(.+)$/); if (!m) return;
  try {
    const d = JSON.parse(unb64u(m[1]));
    if (Array.isArray(d.ponti) && d.ponti.length) { unisciPonti(d.ponti); PONTE.fresh = true; savePonte(); setTimeout(() => koSay('Collegamento attivo! Leggo i calendari: ci vuole qualche secondo…', 'saluta'), 600); }
  } catch (e) { setTimeout(() => toast('⚠ Link di collegamento non valido'), 600); }
  history.replaceState(null, '', location.pathname + location.search);
})();

/* ───────── impostazioni ───────── */
function refreshPonteStatus() {
  const el = document.getElementById('ponteStato');
  if (el) el.innerHTML = ponteStatusHTML();
  const chip = document.getElementById('calChip');
  if (chip) chip.textContent = ponteOn() ? (gServeAccesso().length ? '🔑 Riconnetti Google' : STATO.busy ? '↻ sincronizzo…' : (STATO.cal.includes('⚠') ? '⚠ Calendar' : '↻ ' + (STATO.cal.match(/\d\d:\d\d/)?.[0] || 'Calendar'))) : '';
}
const ponteStatusHTML = () => ponteOn() ? `<div class="small">📅 <b>${esc(STATO.cal || 'in attesa')}</b></div><div class="small">💾 <b>${esc(driveP() ? (STATO.drive || 'in attesa') : 'nessun account scelto per i dati')}</b></div>${S.settings.remindOn !== false ? `<div class="small">🔔 <b>${esc(STATO.prom || 'in attesa')}</b></div>` : ''}` : '<div class="small muted">Nessun account collegato.</div>';
const gRowHTML = p => `<div class="ponte-row g-row" data-pid="${esc(p.id)}"><span class="g-acc"><b>G</b> ${esc(p.email)}${gValid(p.email) ? '' : ' <span class="chip warn">da ricollegare</span>'}</span>
  <span class="p-opts"><label title="Importa i calendari di questo account"><input type="checkbox" class="p-cal" ${p.cal !== false ? 'checked' : ''}> 📅</label><label title="Salva i dati di Kō sul Drive di questo account"><input type="radio" name="pdrive" class="p-drive" ${p.drive ? 'checked' : ''}> 💾</label><button type="button" class="btn sm ghost danger p-del" title="Scollega">✕</button></span></div>`;
const ponteRowHTML = p => p.tipo === 'google' ? gRowHTML(p) : `<div class="ponte-row" data-pid="${esc(p.id)}">
  <input type="text" class="p-nome" value="${esc(p.nome || '')}" placeholder="Nome (es. Scuola)">
  <input type="text" class="p-url" value="${esc(p.url || '')}" placeholder="URL app web …/exec">
  <input type="password" class="p-key" value="${esc(p.key || '')}" title="Chiave segreta" autocomplete="off">
  <span class="p-opts"><label title="Importa i calendari di questo account"><input type="checkbox" class="p-cal" ${p.cal !== false ? 'checked' : ''}> 📅</label><label title="Salva i dati di Kō sul Drive di questo account"><input type="radio" name="pdrive" class="p-drive" ${p.drive ? 'checked' : ''}> 💾</label>
  <button type="button" class="btn sm p-copy" title="Copia il codice del ponte con questa chiave">📋</button><button type="button" class="btn sm ghost danger p-del" title="Rimuovi">✕</button></span></div>`;
function ponteSettingsHTML() {
  if (!gOn() && !PONTE.ponti.length) { PONTE.ponti.push({ id: 'p' + uid(), nome: '', url: '', key: newKey(), cal: true, drive: true }); savePonte(); }
  const gAcc = PONTE.ponti.filter(p => p.tipo === 'google'), manuali = PONTE.ponti.filter(p => p.tipo !== 'google');
  const cals = (S.gCals || []).filter(c => !calClassroom(c)), off = S.gOff || {}, vecchi = ponteDaAggiornare();
  return `<div class="set-sec"><h4>Google Calendar e Drive</h4>
    ${vecchi.length ? `<div class="banner" style="margin:6px 0 10px">${icon('germoglio')}<div style="flex:1"><b>Aggiorna il ponte</b> di ${vecchi.map(p => '«' + esc(p.nome) + '»').join(', ')}: salvataggio più sicuro, calendari più veloci, promemoria.
      <ol class="small" style="padding-left:18px;margin:6px 0 0;line-height:1.6"><li>📋 copia il codice della riga qui sotto</li><li>su <a href="https://script.google.com/home" target="_blank" rel="noopener">script.google.com</a> apri il progetto del ponte e incollalo al posto del vecchio → 💾 Salva</li><li><b>Esegui il deployment → Gestisci deployment → ✏ → Versione: Nuova versione → Esegui il deployment</b> (l’indirizzo non cambia)</li><li>qui: ↻ Sincronizza</li></ol></div></div>` : ''}
    ${gOn() ? `<div class="g-box">${gAcc.length ? '' : '<div class="small" style="margin-bottom:8px">Accedi con il tuo account Google: Kō legge i tuoi calendari e salva i dati sul tuo Drive. Puoi aggiungere più account (es. personale e scuola).</div>'}
      <button type="button" class="btn g-btn" id="gLogin"><span class="g-logo">G</span> ${gAcc.length ? 'Aggiungi un altro account Google' : 'Accedi con Google'}</button>${gServeAccesso().length ? ' <button type="button" class="btn sm moss" id="gRic">🔑 Riconnetti</button>' : ''}</div>` : ''}
    <div class="small muted" style="margin:8px 0">📅 = importa i calendari · 💾 = salva qui i dati di Kō.</div>
    <div id="pList">${(gOn() ? gAcc : PONTE.ponti).map(ponteRowHTML).join('')}</div>
    ${gOn() ? `<details style="margin-top:6px" ${manuali.length && !gAcc.length ? 'open' : ''}><summary style="cursor:pointer" class="small"><b>Metodo avanzato: ponte Apps Script</b> (${manuali.length})</summary><div id="pList2">${manuali.map(ponteRowHTML).join('')}</div>` : ''}
    <div class="quick" style="margin-bottom:8px"><input type="text" id="pPaste" placeholder="Incolla qui il link di collegamento…" style="flex:1;min-width:200px"><button type="button" class="btn sm moss" id="pPasteGo">Collega</button></div>
    <div class="quick"><button type="button" class="btn sm" id="pAdd">＋ Ponte</button>${manuali.some(p => p.url && p.key) ? '<button type="button" class="btn sm" id="pLink">🔗 Link per il telefono</button>' : ''}</div>
    ${gOn() ? '</details>' : ''}
    <div class="quick"><button type="button" class="btn sm" id="pSync">↻ Sincronizza</button></div>
    <div id="ponteStato" style="margin-top:6px">${ponteStatusHTML()}</div>
    <div class="sub">🔔 Promemoria sul telefono</div>
    <div class="quick"><label><input type="checkbox" id="pRemOn" ${S.settings.remindOn !== false ? 'checked' : ''}> gli impegni con orario vanno nel calendario «Kō», con notifica</label>
      <select id="pRemMin">${[0, 5, 10, 15, 30, 60].map(m => `<option value="${m}" ${+(S.settings.remind ?? 10) === m ? 'selected' : ''}>${m ? m + ' min prima' : 'all’inizio'}</option>`).join('')}</select>
      <button type="button" class="btn sm" id="pRemGo">Invia ora</button></div>
    ${promP()?.tipo === 'google' && !gConPromemoria(promP().email) ? '<div class="quick"><button type="button" class="btn sm moss" id="gProm">🔔 Consenti a Kō di creare il calendario dei promemoria</button></div>' : ''}
    <div class="small muted">Sul telefono, nell’app Google Calendar, tieni attivo il calendario «Kō».</div>
    ${gOn() ? '<div class="small muted" style="margin-top:4px"><a href="privacy.html" target="_blank" rel="noopener">Privacy: cosa fa Kō con il tuo account Google</a></div>' : ''}
    <details style="margin-top:8px"><summary style="cursor:pointer;font-weight:700" class="small">Come si crea un ponte (metodo avanzato)</summary>
      <ol class="small" style="padding-left:20px;line-height:1.7"><li>📋 copia il codice (ha già la chiave)</li><li><a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a> con l’account giusto → incolla → salva</li><li>Esegui il deployment → App web · Esegui come: Me · Accesso: Chiunque → autorizza</li><li>Incolla qui l’URL …/exec</li></ol></details>
    ${(() => { const mia = cals.some(calMio), tieni = c => calMio(c) || !off[c.id], principali = mia ? cals.filter(tieni) : cals, altri = mia ? cals.filter(c => !tieni(c)) : [], riga = c => `<div class="cal-row"><label><input type="checkbox" data-gon="${esc(c.id)}" ${off[c.id] ? '' : 'checked'}> <span class="dot" style="--c:${esc(c.colore || '#999')}"></span> ${esc(c.nome)} <span class="muted small">${esc(c.acc || '')}</span></label><select data-gmap="${esc(c.id)}"><option value="">tipologia: dal titolo</option>${S.cats.map(k => `<option value="${k.id}" ${(S.gMap || {})[c.id] === k.id ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select></div>`;
      return `<div class="sub">Calendari da importare</div><div class="quick" style="margin-bottom:6px"><input type="text" id="pCalAdd" placeholder="Aggiungi un calendario: indirizzo, es. calendario@scuola.it" style="flex:1;min-width:220px"><button type="button" class="btn sm" id="pCalAddGo">＋ Aggiungi</button></div>${(S.settings.calExtra || []).length ? `<div class="small muted" style="margin-bottom:6px">Aggiunti per indirizzo: ${(S.settings.calExtra || []).map(x => `<span class="chip">${esc(x)} <button type="button" class="btn sm ghost" data-caldel="${esc(x)}" title="Togli">✕</button></span>`).join(' ')}</div>` : ''}` + (cals.length ? `<div class="cal-list">${principali.map(riga).join('')}</div>` : '') +
        (altri.length ? `<details class="small" style="margin-top:6px"><summary style="cursor:pointer">Altri calendari (${altri.length}), non importati: spunta quello che vuoi e premi Salva</summary><div class="cal-list">${altri.map(riga).join('')}</div></details>` : '') +
        (cals.length ? '<div class="small muted">Meno calendari scegli, più veloce è l’aggiornamento.</div>' : ''); })()}
    <label class="small" style="display:flex;gap:6px;align-items:center;margin-top:8px">Se non riconosco la tipologia: <select id="pDef">${S.cats.map(c => `<option value="${c.id}" ${(S.settings.gDefault || 'altro') === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
  </div>`;
}
function readPonti(sh) {
  const sig = p => p ? (p.tipo === 'google' ? 'g:' + p.email : p.url + '|' + p.key) : '', before = sig(driveP()), old = new Map(PONTE.ponti.map(p => [p.id, p]));
  PONTE.ponti = [...sh.querySelectorAll('.ponte-row')].map(r => r.classList.contains('g-row') ? { ...old.get(r.dataset.pid), cal: r.querySelector('.p-cal').checked, drive: r.querySelector('.p-drive').checked } : ({ id: r.dataset.pid, nome: r.querySelector('.p-nome').value.trim() || 'Account', url: r.querySelector('.p-url').value.trim(), key: r.querySelector('.p-key').value.trim(), cal: r.querySelector('.p-cal').checked, drive: r.querySelector('.p-drive').checked, ver: old.get(r.dataset.pid)?.ver }));
  if (driveP() && sig(driveP()) !== before) { PONTE.fresh = true; localStorage.removeItem(BKEY); }
  savePonte();
}
function wirePonteSettings(sh) {
  const list = sh.querySelector('#pList'), list2 = sh.querySelector('#pList2') || list;
  sh.querySelector('#gLogin')?.addEventListener('click', () => { readPonti(sh); gAccedi(); });
  sh.querySelector('#gRic')?.addEventListener('click', () => { closeModal(); gRiconnetti(); });
  sh.querySelector('#gProm')?.addEventListener('click', () => { readPonti(sh); gPermessoPromemoria(); });
  sh.querySelector('#pAdd').onclick = () => { list2.insertAdjacentHTML('beforeend', ponteRowHTML({ id: 'p' + uid(), nome: '', url: '', key: newKey(), cal: true, drive: !list.querySelector('.p-drive:checked') })); };
  sh.addEventListener('click', async e => {
    const row = e.target.closest('.ponte-row'); if (!row) return;
    if (e.target.closest('.p-del')) {
      if (row.classList.contains('g-row')) { const p = PONTE.ponti.find(x => x.id === row.dataset.pid); if (p && confirm(`Scollegare ${p.email} da Kō?`)) { gEsci(p); row.remove(); } return; }
      if (confirm('Rimuovere questo account da Kō? (Il ponte resta su Google.)')) row.remove();
    }
    if (e.target.closest('.p-copy')) {
      let code; try { code = await codicePonte(row.querySelector('.p-key').value.trim()); } catch (er) { toast('⚠ Non riesco a leggere il codice del ponte (sei offline?)'); return; }
      try { await navigator.clipboard.writeText(code); toast('Codice copiato: incollalo su script.google.com'); } catch (er) { openModalCode(code); }
    }
  });
  sh.querySelector('#pSync').onclick = () => { readPonti(sh); syncAll(true); };
  const calAdd = () => {
    const v = sh.querySelector('#pCalAdd').value.trim().toLowerCase(); if (!v) return;
    if (!/^[^\s@]+@[^\s@]+$/.test(v)) { toast('⚠ Scrivi l’indirizzo del calendario, es. calendario@scuola.it'); return; }
    S.settings.calExtra = [...new Set([...(S.settings.calExtra || []), v])]; delete (S.gOff || {})[v]; save();
    toast('Calendario aggiunto: lo leggo alla prossima sincronizzazione'); readPonti(sh); closeModal(); syncAll(true);
  };
  sh.querySelector('#pCalAddGo').onclick = calAdd;
  sh.querySelector('#pCalAdd').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); calAdd(); } });
  sh.addEventListener('click', e => { const b = e.target.closest('[data-caldel]'); if (!b) return; S.settings.calExtra = (S.settings.calExtra || []).filter(x => x !== b.dataset.caldel); (S.gOff = S.gOff || {})[b.dataset.caldel] = true; save(); b.closest('.chip').remove(); });
  sh.querySelector('#pPasteGo').onclick = () => { if (collegaDaTesto(sh.querySelector('#pPaste').value)) closeModal(); };
  sh.querySelector('#pRemGo').onclick = () => { readPonti(sh); S.settings.remindOn = true; sh.querySelector('#pRemOn').checked = true; S.settings.remind = +sh.querySelector('#pRemMin').value; inviaPromemoria(true); };
  sh.querySelector('#pLink')?.addEventListener('click', async () => {
    readPonti(sh); const l = linkCollega();
    try { await navigator.clipboard.writeText(l); toast('Link copiato: aprilo sul telefono (è personale, non condividerlo)', null, null, 7000); } catch (er) { prompt('Apri questo link sul telefono:', l); }
  });
}
function readPonteSettings(sh) {
  if (!sh.querySelector('#pList')) return;
  const was = J(pontiOk().map(p => ({ ...p, ver: undefined })));
  readPonti(sh);
  S.settings.gDefault = sh.querySelector('#pDef').value;
  const remWas = S.settings.remindOn !== false, remMinWas = S.settings.remind;
  S.settings.remindOn = sh.querySelector('#pRemOn').checked; S.settings.remind = +sh.querySelector('#pRemMin').value;
  if (remWas && !S.settings.remindOn) spegniPromemoria();
  else if (S.settings.remindOn && (!remWas || remMinWas !== S.settings.remind)) setTimeout(() => inviaPromemoria(), 500);
  S.gMap = S.gMap || {}; sh.querySelectorAll('[data-gmap]').forEach(s => { if (s.value) S.gMap[s.dataset.gmap] = s.value; else delete S.gMap[s.dataset.gmap]; });
  const offBefore = J(S.gOff || {});
  S.gOff = {}; sh.querySelectorAll('[data-gon]').forEach(c => { if (!c.checked) S.gOff[c.dataset.gon] = true; });
  (S.gSeen || []).forEach(id => { if (isClassroomId(id)) S.gOff[id] = true; });
  S.tasks.forEach(t => { if (t.ext === 'gcal' && !t.typeSet) t.type = S.gMap[t.cal] || guessCat(t.title) || S.settings.gDefault || 'altro'; });
  if ((was !== J(pontiOk().map(p => ({ ...p, ver: undefined }))) || offBefore !== J(S.gOff)) && ponteOn()) setTimeout(() => syncAll(true), 300);
}
function openModalCode(code) {
  const w = window.open('', '_blank');
  if (w) { w.document.write(`<pre style="white-space:pre-wrap;font:13px monospace;padding:16px">${esc(code)}</pre>`); w.document.close(); }
}

/* ───────── «Condividi → Kō» e scorciatoie dell'icona ───────── */
function riceviCondivisione() {
  const q = new URLSearchParams(location.search);
  const testo = [q.get('title'), q.get('text'), q.get('url')].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  const azione = q.get('azione');
  if (!testo && !azione) return;
  history.replaceState(history.state, '', location.pathname);
  if (testo) { captureItems(testo.slice(0, 400), false); koSay('Ricevuto! È tra gli sparsi, da smistare.', 'gru'); return; }
  if (azione === 'annota') setTimeout(() => capIn.focus(), 300);
  if (azione === 'detta') setTimeout(() => { startVoice(); if (!REC) toast('Tocca 🎙 per dettare'); }, 400);
  if (azione === 'sparsi') go('sparsi', false);
  if (azione === 'oggi') go('oggi', false);
  if (azione === 'giornata') go('oggi:giornata', false);
}

/* ───────── avvio dell'app ───────── */
document.body.insertAdjacentHTML('afterbegin', ART_DEFS);
applyTheme();
history.replaceState({ v: UI.view }, '', location.pathname + location.search);
{ const n = S.tasks.length; dedupeGcal(); if (S.tasks.length !== n) save(); }   // toglie subito i doppioni già salvati, senza aspettare i calendari
render(); showInstallBtn();
probeArt(() => { if (Object.keys(ART_IMG).length) render(); });
riceviCondivisione();
if (ponteOn()) syncAll(!!PONTE.fresh);
setInterval(() => { if (ponteOn() && document.visibilityState === 'visible') syncAll(false); }, 3 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ponteOn()) syncAll(false); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
