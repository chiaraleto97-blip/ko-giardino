/* Kō – ponte personale con Google (gratuito, tramite il TUO Apps Script):
   • importa automaticamente gli eventi di Google Calendar
   • salva i dati dell'app in un file sul TUO Google Drive, così li ritrovi su ogni dispositivo.
   Nessun dato passa da altri server: solo il tuo browser e il tuo account Google. */
'use strict';

const PONTE_CODICE = key => `// Kō – ponte personale (Google Calendar + salvataggio su Drive)
// Incolla tutto in un nuovo progetto su script.google.com, poi Esegui il deployment come "App web".
const CHIAVE = '${key}';          // la stessa chiave che vedi nell'app Kō: non condividerla
const FILE_DATI = 'Kō - dati.json'; // il file che conterrà i tuoi dati, nella radice del tuo Drive

function doPost(e) {
  let p = {};
  try { p = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, errore: 'Richiesta non valida' }); }
  if (p.k !== CHIAVE) return out_({ ok: false, errore: 'Chiave non valida' });
  try {
    if (p.azione === 'ping') return out_({ ok: true, ora: new Date().toISOString() });
    if (p.azione === 'eventi') return out_(Object.assign({ ok: true }, eventi_(p.da, p.a)));
    if (p.azione === 'carica') return out_({ ok: true, dati: carica_() });
    if (p.azione === 'salva') { salva_(p.dati); return out_({ ok: true, salvato: new Date().toISOString() }); }
    return out_({ ok: false, errore: 'Azione sconosciuta' });
  } catch (err) { return out_({ ok: false, errore: String(err) }); }
}
function doGet() { return out_({ ok: true, messaggio: 'Ponte di Kō attivo.' }); }

function eventi_(da, a) {
  const inizio = new Date(da + 'T00:00:00'), fine = new Date(a + 'T23:59:59');
  const cals = CalendarApp.getAllCalendars().filter(function (c) { return !c.isHidden(); });
  const calendari = [], eventi = [];
  cals.forEach(function (c) {
    const tz = c.getTimeZone() || Session.getScriptTimeZone();
    calendari.push({ id: c.getId(), nome: c.getName(), colore: c.getColor() });
    c.getEvents(inizio, fine).forEach(function (ev) {
      try { if (ev.getMyStatus && ev.getMyStatus() === CalendarApp.GuestStatus.NO) return; } catch (x) {}
      const tutto = ev.isAllDayEvent();
      const s = tutto ? ev.getAllDayStartDate() : ev.getStartTime();
      const f = tutto ? ev.getAllDayEndDate() : ev.getEndTime();
      eventi.push({
        id: ev.getId(), cal: c.getId(), titolo: ev.getTitle() || '(senza titolo)', tuttoIlGiorno: tutto,
        inizio: Utilities.formatDate(s, tz, "yyyy-MM-dd'T'HH:mm"), fine: Utilities.formatDate(f, tz, "yyyy-MM-dd'T'HH:mm"),
        luogo: ev.getLocation() || '', descrizione: (ev.getDescription() || '').slice(0, 500)
      });
    });
  });
  return { calendari: calendari, eventi: eventi };
}
function carica_() {
  const it = DriveApp.getFilesByName(FILE_DATI);
  return it.hasNext() ? JSON.parse(it.next().getBlob().getDataAsString()) : null;
}
function salva_(dati) {
  const testo = JSON.stringify(dati);
  const it = DriveApp.getFilesByName(FILE_DATI);
  if (it.hasNext()) it.next().setContent(testo); else DriveApp.createFile(FILE_DATI, testo, 'application/json');
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
`;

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
const pontiOk = () => PONTE.ponti.filter(p => p.url && p.key);
const ponteOn = () => pontiOk().length > 0;
const driveP = () => pontiOk().find(p => p.drive);
const STATO = { cal: '', drive: '', busy: false };
const hhmm = () => toHM(nowMin());

async function ponte(azione, extra = {}, p = driveP() || pontiOk()[0]) {
  if (!p) throw new Error('Ponte non configurato');
  const r = await fetch(p.url, { method: 'POST', body: JSON.stringify({ k: p.key, azione, ...extra }) });
  let j; try { j = await r.json(); } catch (e) { throw new Error(`«${p.nome}»: nessuna risposta valida (indirizzo sbagliato o accesso non “Chiunque”)`); }
  if (!j.ok) throw new Error(`«${p.nome}»: ${j.errore || 'errore del ponte'}`);
  return j;
}

/* ───────── Google Calendar ───────── */
const GUESS = { salute: ['medico', 'dentista', 'palestra', 'yoga', 'corsa', 'visita', 'fisioterap', 'piscina', 'pilates', 'analisi'], lavoro: ['riunione', 'collegio', 'consiglio', 'scuola', 'lezione', 'scrutin', 'colloqui', 'dipartimento', 'lavoro', 'call', 'meet', 'classe'], relazioni: ['cena', 'compleanno', 'amici', 'famiglia', 'pranzo', 'festa', 'matrimonio'], studio: ['corso', 'webinar', 'formazione', 'esame', 'master', 'studio'], casa: ['spesa', 'idraulico', 'bollett', 'pulizie', 'banca', 'posta', 'auto', 'meccanico'], svago: ['concerto', 'cinema', 'teatro', 'mostra', 'viaggio'], crescita: ['meditazion', 'lettura', 'diario', 'ritiro'] };
function guessCat(title) {
  const t = norm(title), tag = t.match(/#([a-z0-9_-]+)/);
  if (tag) { const c = findCat(tag[1]); if (c) return c.id; }
  for (const [cat, words] of Object.entries(GUESS)) if (S.cats.some(c => c.id === cat) && words.some(w => t.includes(w))) return cat;
  return null;
}
async function syncCalendar(manual = false) {
  const list = pontiOk().filter(p => p.cal);
  if (!list.length || STATO.busy) return;
  STATO.busy = true; refreshPonteStatus();
  const from = addDays(today(), -14), to = addDays(today(), 90);
  const res = await Promise.allSettled(list.map(p => ponte('eventi', { da: from, a: to }, p)));
  const okP = [], evs = [], cals = [], errs = [];
  res.forEach((r, i) => {
    const p = list[i];
    if (r.status === 'fulfilled') { okP.push(p.id); (r.value.calendari || []).forEach(c => cals.push({ ...c, pid: p.id, acc: p.nome })); (r.value.eventi || []).forEach(e => evs.push({ ...e, pid: p.id })); }
    else errs.push(r.reason.message);
  });
  let n = 0;
  if (okP.length) {
    const seenCal = new Set();
    S.gCals = [...(S.gCals || []).filter(c => c.pid && !okP.includes(c.pid)), ...cals].filter(c => { if (seenCal.has(c.id)) return false; seenCal.add(c.id); return true; });
    const off = S.gOff || {}, seen = new Set();
    const fin = evs.filter(e => { if (off[e.cal]) return false; const k = e.cal + '|' + e.id + '|' + e.inizio; if (seen.has(k)) return false; seen.add(k); return true; });
    n = fin.length;
    mergeEvents(fin, from, to, okP);
    localStorage.setItem(KEY, JSON.stringify(S));
    if (!DR && !FOCUS && $('#modal').classList.contains('hidden')) render();
  }
  STATO.cal = (okP.length ? `aggiornato alle ${hhmm()} · ${n} eventi` : '') + (errs.length ? ` ⚠ ${errs.join(' · ')}` : '');
  if (manual) toast(errs.length ? '⚠ ' + esc(errs.join(' · ')) : `Calendari sincronizzati: ${n} eventi`);
  STATO.busy = false; refreshPonteStatus();
}
function mergeEvents(list, from, to, okP) {
  const old = new Map(S.tasks.filter(t => t.ext === 'gcal').map(t => [t.gid, t]));
  const hidden = new Set(S.gHidden || []), map = S.gMap || {};
  S.tasks = S.tasks.filter(t => !(t.ext === 'gcal' && t.date >= from && t.date <= to && (!t.pid || okP.includes(t.pid))));
  for (const ev of list) {
    const [sd, st] = ev.inizio.split('T'), [ed, et] = ev.fine.split('T');
    let days = [];
    if (ev.tuttoIlGiorno) { let d = sd; while (d < ed && days.length < 31) { days.push(d); d = addDays(d, 1); } if (!days.length) days = [sd]; }
    else days = [sd];
    for (const ds of days) {
      if (ds < from || ds > to) continue;
      const gid = ev.cal + '|' + ev.id + '|' + ds; if (hidden.has(gid)) continue;
      const o = old.get(gid);
      let start = null, dur = null;
      if (!ev.tuttoIlGiorno) { start = st; const a = toMin(st), b = ed === sd ? toMin(et) : 1440; dur = Math.max(5, Math.min(1440 - a, b - a)); }
      S.tasks.push({
        ...newTask({}), id: o?.id || 'g' + uid(), ext: 'gcal', gid, pid: ev.pid, cal: ev.cal, title: ev.titolo, date: ds, start, dur,
        type: o?.typeSet ? o.type : (map[ev.cal] || guessCat(ev.titolo) || S.settings.gDefault || 'altro'), typeSet: !!o?.typeSet,
        prio: o?.prio || 2, energy: o?.energy || 'normale', notes: o?.notes || '', done: !!o?.done, doneAt: o?.doneAt || null,
        place: ev.luogo || '', gdesc: ev.descrizione || '', created: o?.created || Date.now()
      });
    }
  }
}

/* ───────── salvataggio su Google Drive (un solo account: quello con 💾) ───────── */
let pushTimer = null, pulling = false;
function schedulePush() {
  if (!driveP() || pulling) return;
  clearTimeout(pushTimer); STATO.drive = 'modifiche da salvare…'; refreshPonteStatus();
  pushTimer = setTimeout(pushRemote, 2500);
}
async function pushRemote() {
  const p = driveP(); if (!p) return;
  try { await ponte('salva', { dati: S }, p); STATO.drive = `salvato alle ${hhmm()}`; }
  catch (e) { STATO.drive = '⚠ non salvato: ' + e.message; }
  refreshPonteStatus();
}
async function pullRemote() {
  const p = driveP(); if (!p) return;
  try {
    const j = await ponte('carica', {}, p), d = j.dati;
    const hasRemote = d && Array.isArray(d.tasks);
    let useRemote = hasRemote && (d.updatedAt || 0) > (S.updatedAt || 0);
    if (PONTE.fresh && hasRemote && S.tasks.length) {
      useRemote = confirm('Su Google Drive ci sono già dati di Kō.\n\nOK = usa quelli di Drive (consigliato)\nAnnulla = sostituiscili con quelli di questo dispositivo');
    } else if (PONTE.fresh && hasRemote) useRemote = true;
    PONTE.fresh = false; savePonte();
    if (useRemote) {
      const def = defaults(); pulling = true;
      S = { ...def, ...d, settings: { ...def.settings, ...d.settings } };
      localStorage.setItem(KEY, JSON.stringify(S)); pulling = false;
      STATO.drive = `dati aggiornati da Drive alle ${hhmm()}`;
      if (!DR && !FOCUS && $('#modal').classList.contains('hidden')) render();
    } else if (!hasRemote || (S.updatedAt || 0) >= (d.updatedAt || 0)) { if (!hasRemote || (S.updatedAt || 0) > (d.updatedAt || 0)) await pushRemote(); else STATO.drive = `in sintonia (${hhmm()})`; }
  } catch (e) { STATO.drive = '⚠ ' + e.message; }
  refreshPonteStatus();
}
async function syncAll(manual) { await pullRemote(); await syncCalendar(manual); }

/* ───────── link per collegare un altro dispositivo ───────── */
const b64u = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); };
const linkCollega = () => location.origin + location.pathname + '#collega=' + b64u(JSON.stringify({ ponti: pontiOk().map(({ id, nome, url, key, cal, drive }) => ({ id, nome, url, key, cal, drive })) }));
function collegaDaTesto(txt) {
  txt = (txt || '').trim(); if (!txt) return false;
  const code = txt.includes('#collega=') ? txt.split('#collega=')[1] : txt;
  try {
    const d = JSON.parse(unb64u(code.replace(/\s/g, '')));
    if (!Array.isArray(d.ponti) || !d.ponti.length) throw new Error();
    PONTE.ponti = d.ponti; PONTE.fresh = true; savePonte();
    STATO.cal = ''; STATO.drive = ''; render();
    koSay('Collegamento attivo! Leggo i calendari: ci vuole circa mezzo minuto…', 'saluta');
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
    if (Array.isArray(d.ponti) && d.ponti.length) { PONTE.ponti = d.ponti; PONTE.fresh = true; savePonte(); setTimeout(() => koSay('Collegamento attivo! Leggo i calendari: ci vuole circa mezzo minuto…', 'saluta'), 600); }
  } catch (e) { setTimeout(() => toast('⚠ Link di collegamento non valido'), 600); }
  history.replaceState(null, '', location.pathname + location.search);
})();

/* ───────── impostazioni ───────── */
function refreshPonteStatus() {
  const el = document.getElementById('ponteStato');
  if (el) el.innerHTML = ponteStatusHTML();
  const chip = document.getElementById('calChip');
  if (chip) chip.textContent = ponteOn() ? (STATO.busy ? '↻ sincronizzo…' : (STATO.cal.includes('⚠') ? '⚠ Calendar' : '↻ ' + (STATO.cal.match(/\d\d:\d\d/)?.[0] || 'Calendar'))) : '';
}
const ponteStatusHTML = () => ponteOn() ? `<div class="small">📅 <b>${esc(STATO.cal || 'in attesa')}</b></div><div class="small">💾 <b>${esc(driveP() ? (STATO.drive || 'in attesa') : 'nessun account scelto per i dati')}</b></div>` : '<div class="small muted">Nessun account collegato.</div>';
const ponteRowHTML = p => `<div class="ponte-row" data-pid="${esc(p.id)}">
  <input type="text" class="p-nome" value="${esc(p.nome || '')}" placeholder="Nome (es. Scuola)">
  <input type="text" class="p-url" value="${esc(p.url || '')}" placeholder="URL app web …/exec">
  <input type="password" class="p-key" value="${esc(p.key || '')}" title="Chiave segreta" autocomplete="off">
  <span class="p-opts"><label title="Importa i calendari di questo account"><input type="checkbox" class="p-cal" ${p.cal !== false ? 'checked' : ''}> 📅</label><label title="Salva i dati di Kō sul Drive di questo account"><input type="radio" name="pdrive" class="p-drive" ${p.drive ? 'checked' : ''}> 💾</label>
  <button type="button" class="btn sm p-copy" title="Copia il codice del ponte con questa chiave">📋</button><button type="button" class="btn sm ghost danger p-del" title="Rimuovi">✕</button></span></div>`;
function ponteSettingsHTML() {
  if (!PONTE.ponti.length) { PONTE.ponti.push({ id: 'p' + uid(), nome: '', url: '', key: newKey(), cal: true, drive: true }); savePonte(); }
  const cals = S.gCals || [], off = S.gOff || {};
  return `<div class="set-sec"><h4>Google Calendar e Drive</h4>
    <div class="quick" style="margin-bottom:8px"><input type="text" id="pPaste" placeholder="Incolla qui il link di collegamento…" style="flex:1;min-width:200px"><button type="button" class="btn sm moss" id="pPasteGo">Collega</button></div>
    <div class="small muted" style="margin-bottom:8px">Un ponte per ogni account Google. 📅 = importa i calendari · 💾 = salva qui i dati di Kō.</div>
    <div id="pList">${PONTE.ponti.map(ponteRowHTML).join('')}</div>
    <div class="quick"><button type="button" class="btn sm" id="pAdd">＋ Account</button><button type="button" class="btn sm" id="pSync">↻ Sincronizza</button>${ponteOn() ? '<button type="button" class="btn sm" id="pLink">🔗 Link per il telefono</button>' : ''}</div>
    <div id="ponteStato" style="margin-top:6px">${ponteStatusHTML()}</div>
    <details style="margin-top:8px"><summary style="cursor:pointer;font-weight:700" class="small">Come si crea un ponte</summary>
      <ol class="small" style="padding-left:20px;line-height:1.7"><li>📋 copia il codice (ha già la chiave)</li><li><a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a> con l’account giusto → incolla → salva</li><li>Esegui il deployment → App web · Esegui come: Me · Accesso: Chiunque → autorizza</li><li>Incolla qui l’URL …/exec</li></ol></details>
    ${cals.length ? `<div class="sub">Calendari</div><div class="cal-list">${cals.map(c => `<div class="cal-row"><label><input type="checkbox" data-gon="${esc(c.id)}" ${off[c.id] ? '' : 'checked'}> <span class="dot" style="--c:${esc(c.colore || '#999')}"></span> ${esc(c.nome)} <span class="muted small">${esc(c.acc || '')}</span></label><select data-gmap="${esc(c.id)}"><option value="">tipologia: dal titolo</option>${S.cats.map(k => `<option value="${k.id}" ${(S.gMap || {})[c.id] === k.id ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select></div>`).join('')}</div>` : ''}
    <label class="small" style="display:flex;gap:6px;align-items:center;margin-top:8px">Se non riconosco la tipologia: <select id="pDef">${S.cats.map(c => `<option value="${c.id}" ${(S.settings.gDefault || 'altro') === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
  </div>`;
}
function readPonti(sh) {
  const before = JSON.stringify(driveP() || null);
  PONTE.ponti = [...sh.querySelectorAll('.ponte-row')].map(r => ({ id: r.dataset.pid, nome: r.querySelector('.p-nome').value.trim() || 'Account', url: r.querySelector('.p-url').value.trim(), key: r.querySelector('.p-key').value.trim(), cal: r.querySelector('.p-cal').checked, drive: r.querySelector('.p-drive').checked }));
  if (JSON.stringify(driveP() || null) !== before && driveP()) PONTE.fresh = true;
  savePonte();
}
function wirePonteSettings(sh) {
  const list = sh.querySelector('#pList');
  sh.querySelector('#pAdd').onclick = () => { list.insertAdjacentHTML('beforeend', ponteRowHTML({ id: 'p' + uid(), nome: '', url: '', key: newKey(), cal: true, drive: !list.querySelector('.p-drive:checked') })); };
  list.addEventListener('click', async e => {
    const row = e.target.closest('.ponte-row'); if (!row) return;
    if (e.target.closest('.p-del')) { if (confirm('Rimuovere questo account da Kō? (Il ponte resta su Google.)')) row.remove(); }
    if (e.target.closest('.p-copy')) {
      const code = PONTE_CODICE(row.querySelector('.p-key').value.trim());
      try { await navigator.clipboard.writeText(code); toast('Codice copiato: incollalo su script.google.com'); } catch (er) { openModalCode(code); }
    }
  });
  sh.querySelector('#pSync').onclick = () => { readPonti(sh); syncAll(true); };
  sh.querySelector('#pPasteGo').onclick = () => { if (collegaDaTesto(sh.querySelector('#pPaste').value)) closeModal(); };
  sh.querySelector('#pLink')?.addEventListener('click', async () => {
    readPonti(sh); const l = linkCollega();
    try { await navigator.clipboard.writeText(l); toast('Link copiato: aprilo sul telefono (è personale, non condividerlo)', null, null, 7000); } catch (er) { prompt('Apri questo link sul telefono:', l); }
  });
}
function readPonteSettings(sh) {
  if (!sh.querySelector('#pList')) return;
  const was = JSON.stringify(pontiOk());
  readPonti(sh);
  S.settings.gDefault = sh.querySelector('#pDef').value;
  S.gMap = S.gMap || {}; sh.querySelectorAll('[data-gmap]').forEach(s => { if (s.value) S.gMap[s.dataset.gmap] = s.value; else delete S.gMap[s.dataset.gmap]; });
  const offBefore = JSON.stringify(S.gOff || {});
  S.gOff = {}; sh.querySelectorAll('[data-gon]').forEach(c => { if (!c.checked) S.gOff[c.dataset.gon] = true; });
  S.tasks.forEach(t => { if (t.ext === 'gcal' && !t.typeSet) t.type = S.gMap[t.cal] || guessCat(t.title) || S.settings.gDefault || 'altro'; });
  if ((was !== JSON.stringify(pontiOk()) || offBefore !== JSON.stringify(S.gOff)) && ponteOn()) setTimeout(() => syncAll(true), 300);
}
function openModalCode(code) {
  const w = window.open('', '_blank');
  if (w) { w.document.write(`<pre style="white-space:pre-wrap;font:13px monospace;padding:16px">${esc(code)}</pre>`); w.document.close(); }
}

/* ───────── avvio dell'app ───────── */
document.body.insertAdjacentHTML('afterbegin', ART_DEFS);
render(); showInstallBtn();
probeArt(() => { if (Object.keys(ART_IMG).length) render(); });
if (ponteOn()) syncAll(!!PONTE.fresh);
setInterval(() => { if (ponteOn() && document.visibilityState === 'visible') syncAll(false); }, 3 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ponteOn()) syncAll(false); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
