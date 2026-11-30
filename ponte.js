/* Kō – ponte personale con Google (gratuito, tramite il TUO Apps Script):
   • importa automaticamente gli eventi di Google Calendar
   • salva i dati dell'app in un file sul TUO Google Drive, così li ritrovi su ogni dispositivo.
   Nessun dato passa da altri server: solo il tuo browser e il tuo account Google. */
'use strict';

const PKEY = 'ko-ponte';
let PONTE = (() => { try { return { url: '', key: '', cal: true, drive: true, ...JSON.parse(localStorage.getItem(PKEY) || '{}') }; } catch (e) { return { url: '', key: '', cal: true, drive: true }; } })();
const savePonte = () => localStorage.setItem(PKEY, JSON.stringify(PONTE));
const ponteOn = () => !!(PONTE.url && PONTE.key);
const STATO = { cal: '', drive: '', busy: false };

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

async function ponte(azione, extra = {}) {
  if (!ponteOn()) throw new Error('Ponte non configurato');
  const r = await fetch(PONTE.url, { method: 'POST', body: JSON.stringify({ k: PONTE.key, azione, ...extra }) });
  let j; try { j = await r.json(); } catch (e) { throw new Error('Il ponte non ha risposto correttamente: controlla l’indirizzo e che l’accesso sia “Chiunque”.'); }
  if (!j.ok) throw new Error(j.errore || 'Errore del ponte');
  return j;
}
const hhmm = () => toHM(nowMin());

/* ───────── Google Calendar ───────── */
const GUESS = { salute: ['medico', 'dentista', 'palestra', 'yoga', 'corsa', 'visita', 'fisioterap', 'piscina', 'pilates', 'analisi'], lavoro: ['riunione', 'collegio', 'consiglio', 'scuola', 'lezione', 'scrutin', 'colloqui', 'dipartimento', 'lavoro', 'call', 'meet'], relazioni: ['cena', 'compleanno', 'amici', 'famiglia', 'pranzo', 'festa', 'matrimonio'], studio: ['corso', 'webinar', 'formazione', 'esame', 'master', 'studio'], casa: ['spesa', 'idraulico', 'bollett', 'pulizie', 'banca', 'posta', 'auto', 'meccanico'], svago: ['concerto', 'cinema', 'teatro', 'mostra', 'viaggio'], crescita: ['meditazion', 'lettura', 'diario', 'ritiro'] };
function guessCat(title) {
  const t = norm(title), tag = t.match(/#([a-z0-9_-]+)/);
  if (tag) { const c = findCat(tag[1]); if (c) return c.id; }
  for (const [cat, words] of Object.entries(GUESS)) if (S.cats.some(c => c.id === cat) && words.some(w => t.includes(w))) return cat;
  return null;
}
async function syncCalendar(manual = false) {
  if (!ponteOn() || !PONTE.cal || STATO.busy) return;
  STATO.busy = true;
  const from = addDays(today(), -14), to = addDays(today(), 90);
  try {
    const j = await ponte('eventi', { da: from, a: to });
    S.gCals = j.calendari || [];
    mergeEvents(j.eventi || [], from, to);
    STATO.cal = `aggiornato alle ${hhmm()} · ${(j.eventi || []).length} eventi`;
    localStorage.setItem(KEY, JSON.stringify(S)); if (!DR && !FOCUS && $('#modal').classList.contains('hidden')) render();
    if (manual) toast(`Calendar sincronizzato: ${(j.eventi || []).length} eventi`);
  } catch (e) { STATO.cal = '⚠ ' + e.message; if (manual) toast('⚠ ' + esc(e.message)); }
  STATO.busy = false; refreshPonteStatus();
}
function mergeEvents(list, from, to) {
  const old = new Map(S.tasks.filter(t => t.ext === 'gcal').map(t => [t.gid, t]));
  const hidden = new Set(S.gHidden || []), map = S.gMap || {};
  S.tasks = S.tasks.filter(t => !(t.ext === 'gcal' && t.date >= from && t.date <= to));
  for (const ev of list) {
    const [sd, st] = ev.inizio.split('T'), [ed, et] = ev.fine.split('T');
    let days = [];
    if (ev.tuttoIlGiorno) { let d = sd; while (d < ed && days.length < 31) { days.push(d); d = addDays(d, 1); } if (!days.length) days = [sd]; }
    else days = [sd];
    for (const ds of days) {
      if (ds < from || ds > to) continue;
      const gid = ev.id + '|' + ds; if (hidden.has(gid)) continue;
      const o = old.get(gid);
      let start = null, dur = null;
      if (!ev.tuttoIlGiorno) {
        start = st; const a = toMin(st), b = ed === sd ? toMin(et) : 1440;
        dur = Math.max(5, Math.min(1440 - a, b - a));
      }
      S.tasks.push({
        ...newTask({}), id: o?.id || 'g' + uid(), ext: 'gcal', gid, cal: ev.cal, title: ev.titolo, date: ds, start, dur,
        type: o?.typeSet ? o.type : (map[ev.cal] || guessCat(ev.titolo) || S.settings.gDefault || 'altro'), typeSet: !!o?.typeSet,
        prio: o?.prio || 2, energy: o?.energy || 'normale', notes: o?.notes || '', done: !!o?.done, doneAt: o?.doneAt || null,
        place: ev.luogo || '', gdesc: ev.descrizione || '', created: o?.created || Date.now()
      });
    }
  }
}

/* ───────── salvataggio su Google Drive ───────── */
let pushTimer = null, pulling = false;
function schedulePush() {
  if (!ponteOn() || !PONTE.drive || pulling) return;
  clearTimeout(pushTimer); STATO.drive = 'modifiche da salvare…'; refreshPonteStatus();
  pushTimer = setTimeout(pushRemote, 2500);
}
async function pushRemote() {
  try { await ponte('salva', { dati: S }); PONTE.lastPush = S.updatedAt; savePonte(); STATO.drive = `salvato su Drive alle ${hhmm()}`; }
  catch (e) { STATO.drive = '⚠ non salvato su Drive: ' + e.message; }
  refreshPonteStatus();
}
async function pullRemote(force = false) {
  if (!ponteOn() || !PONTE.drive) return;
  try {
    const j = await ponte('carica'), d = j.dati;
    if (d && Array.isArray(d.tasks) && (force || (d.updatedAt || 0) > (S.updatedAt || 0))) {
      const def = defaults(); pulling = true;
      S = { ...def, ...d, settings: { ...def.settings, ...d.settings } };
      localStorage.setItem(KEY, JSON.stringify(S)); pulling = false;
      STATO.drive = `dati aggiornati da Drive alle ${hhmm()}`;
      if (!DR && !FOCUS && $('#modal').classList.contains('hidden')) render();
    } else if (!d || (S.updatedAt || 0) > (d.updatedAt || 0)) { await pushRemote(); }
    else STATO.drive = `in sintonia con Drive (${hhmm()})`;
  } catch (e) { STATO.drive = '⚠ ' + e.message; }
  refreshPonteStatus();
}
async function syncAll(manual) { await pullRemote(); await syncCalendar(manual); }

/* ───────── impostazioni del ponte ───────── */
function refreshPonteStatus() {
  const el = document.getElementById('ponteStato');
  if (el) el.innerHTML = ponteStatusHTML();
  const chip = document.getElementById('calChip');
  if (chip) chip.textContent = ponteOn() ? (STATO.busy ? '↻ sincronizzo…' : '↻ Calendar ' + (STATO.cal.match(/\d\d:\d\d/)?.[0] || '')) : '';
}
const ponteStatusHTML = () => ponteOn() ? `<div class="small">📅 Calendar: <b>${esc(STATO.cal || (PONTE.cal ? 'in attesa' : 'disattivato'))}</b></div><div class="small">💾 Drive: <b>${esc(STATO.drive || (PONTE.drive ? 'in attesa' : 'disattivato'))}</b></div>` : '<div class="small muted">Non ancora collegato.</div>';
function ponteSettingsHTML() {
  if (!PONTE.key) { PONTE.key = Array.from(crypto.getRandomValues(new Uint8Array(18)), b => b.toString(36).padStart(2, '0')).join('').slice(0, 28); savePonte(); }
  const cals = S.gCals || [];
  return `<div class="set-sec"><h4>Google Calendar e salvataggio su Drive</h4>
    <div class="small muted" style="margin-bottom:8px">Un piccolo “ponte” che crei tu, gratis, con il tuo account Google: Kō importa da solo i tuoi eventi di Calendar (all’apertura e ogni 3 minuti) e salva i tuoi dati in un file sul tuo Drive. Restano solo tuoi, protetti da una chiave segreta.</div>
    <details ${ponteOn() ? '' : 'open'} style="margin-bottom:10px"><summary style="cursor:pointer;font-weight:700">Come si collega (5 minuti, una volta sola)</summary>
      <ol class="small" style="padding-left:20px;line-height:1.7">
        <li>Premi <b>Copia il codice del ponte</b> qui sotto (contiene già la tua chiave).</li>
        <li>Apri <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a> con l’account Google del tuo calendario, cancella il contenuto e incolla. Dai un nome, es. “Kō ponte”, e salva.</li>
        <li>In alto a destra: <b>Esegui il deployment → Nuovo deployment</b> → tipo <b>App web</b>. “Esegui come”: <b>Me</b>. “Chi ha accesso”: <b>Chiunque</b>. Premi Esegui il deployment e autorizza (Calendar e Drive del tuo account).</li>
        <li>Copia l’<b>URL dell’app web</b> (finisce con /exec) e incollalo qui sotto. Premi <b>Prova il collegamento</b>.</li>
        <li>Sugli altri dispositivi (es. il telefono) incolla lo stesso indirizzo e la stessa chiave: i dati arriveranno da Drive.</li>
      </ol></details>
    <div class="set-grid">
      <label style="grid-column:span 2">Indirizzo del ponte (URL app web)<input type="text" id="pUrl" value="${esc(PONTE.url)}" placeholder="https://script.google.com/macros/s/…/exec"></label>
      <label>Chiave segreta<input type="text" id="pKey" value="${esc(PONTE.key)}" autocomplete="off"></label>
    </div>
    <div class="quick"><button type="button" class="btn sm" id="pCopy">📋 Copia il codice del ponte</button><button type="button" class="btn sm" id="pTest">Prova il collegamento</button><button type="button" class="btn sm" id="pSync">↻ Sincronizza ora</button>
      <label class="small"><input type="checkbox" id="pCal" ${PONTE.cal ? 'checked' : ''}> importa da Calendar</label><label class="small"><input type="checkbox" id="pDrive" ${PONTE.drive ? 'checked' : ''}> salva i dati su Drive</label></div>
    <div id="ponteStato" style="margin-top:6px">${ponteStatusHTML()}</div>
    <div class="set-grid" style="margin-top:10px"><label>Tipologia per gli eventi di Calendar<select id="pDef">${S.cats.map(c => `<option value="${c.id}" ${(S.settings.gDefault || 'altro') === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    ${cals.map(c => `<label>${esc(c.nome)}<select data-gmap="${esc(c.id)}"><option value="">indovina dal titolo</option>${S.cats.map(k => `<option value="${k.id}" ${(S.gMap || {})[c.id] === k.id ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select></label>`).join('')}</div>
    <div class="small muted" style="margin-top:4px">Gli eventi di Calendar si spostano su Google Calendar; in Kō puoi spuntarli, cambiarne tipologia e priorità, o nasconderli.</div>
  </div>`;
}
function wirePonteSettings(sh) {
  const readP = () => { PONTE.url = sh.querySelector('#pUrl').value.trim(); PONTE.key = sh.querySelector('#pKey').value.trim(); PONTE.cal = sh.querySelector('#pCal').checked; PONTE.drive = sh.querySelector('#pDrive').checked; savePonte(); };
  sh.querySelector('#pCopy').onclick = async () => {
    readP(); const code = PONTE_CODICE(PONTE.key);
    try { await navigator.clipboard.writeText(code); toast('Codice copiato: incollalo su script.google.com'); }
    catch (e) { openModalCode(code); }
  };
  sh.querySelector('#pTest').onclick = async () => {
    readP(); const st = sh.querySelector('#ponteStato'); st.innerHTML = '<span class="dots small">Provo</span>';
    try { await ponte('ping'); st.innerHTML = '<div class="small">✅ Collegamento riuscito! Ora sincronizzo…</div>'; await syncAll(true); }
    catch (e) { st.innerHTML = `<div class="small" style="color:var(--rust)">⚠ ${esc(e.message)}</div>`; }
  };
  sh.querySelector('#pSync').onclick = () => { readP(); syncAll(true); };
  ['#pCal', '#pDrive'].forEach(s => sh.querySelector(s).onchange = readP);
}
function readPonteSettings(sh) {
  if (!sh.querySelector('#pUrl')) return;
  const changed = PONTE.url !== sh.querySelector('#pUrl').value.trim();
  PONTE.url = sh.querySelector('#pUrl').value.trim(); PONTE.key = sh.querySelector('#pKey').value.trim();
  PONTE.cal = sh.querySelector('#pCal').checked; PONTE.drive = sh.querySelector('#pDrive').checked; savePonte();
  S.settings.gDefault = sh.querySelector('#pDef').value;
  S.gMap = S.gMap || {}; sh.querySelectorAll('[data-gmap]').forEach(s => { if (s.value) S.gMap[s.dataset.gmap] = s.value; else delete S.gMap[s.dataset.gmap]; });
  S.tasks.forEach(t => { if (t.ext === 'gcal' && !t.typeSet) t.type = S.gMap[t.cal] || guessCat(t.title) || S.settings.gDefault || 'altro'; });
  if (changed && ponteOn()) setTimeout(() => syncAll(true), 300);
}
function openModalCode(code) {
  const w = window.open('', '_blank');
  if (w) { w.document.write(`<pre style="white-space:pre-wrap;font:13px monospace;padding:16px">${esc(code)}</pre>`); w.document.close(); }
}

/* ───────── avvio dell'app ───────── */
document.body.insertAdjacentHTML('afterbegin', ART_DEFS);
render(); showInstallBtn();
probeArt(() => { if (Object.keys(ART_IMG).length) render(); });
if (ponteOn()) syncAll(false);
setInterval(() => { if (ponteOn() && document.visibilityState === 'visible') syncAll(false); }, 3 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ponteOn()) syncAll(false); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
