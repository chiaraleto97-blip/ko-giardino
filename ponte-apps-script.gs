// Kō – ponte personale (Google Calendar + salvataggio su Drive + promemoria) · versione 3
// Incolla tutto in un progetto su script.google.com, poi Esegui il deployment come "App web".
// Per aggiornare un ponte che c'è già: incolla al posto del vecchio codice, Salva, poi
// Esegui il deployment → Gestisci deployment → ✏ → Versione: «Nuova versione» → Esegui il deployment (l'indirizzo resta lo stesso).
const CHIAVE = 'INCOLLA-QUI-LA-CHIAVE-CHE-VEDI-NELL-APP';          // la stessa chiave che vedi nell'app Kō: non condividerla
const FILE_DATI = 'Kō - dati.json'; // il file che conterrà i tuoi dati, nella radice del tuo Drive
const CAL_KO = 'Kō';                // calendario dei promemoria (lo crea il ponte se serve)
const VERSIONE_PONTE = 3;

function doPost(e) {
  let p = {};
  try { p = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, errore: 'Richiesta non valida' }); }
  if (p.k !== CHIAVE) return out_({ ok: false, errore: 'Chiave non valida' });
  try {
    if (p.azione === 'ping') return out_({ ok: true, ora: new Date().toISOString(), versione: VERSIONE_PONTE });
    if (p.azione === 'eventi') return out_(Object.assign({ ok: true, versione: VERSIONE_PONTE }, eventi_(p.da, p.a, p.escludi || [], p.aggiungi || [])));
    if (p.azione === 'carica') return out_({ ok: true, dati: carica_(), versione: VERSIONE_PONTE });
    if (p.azione === 'salva') { salva_(p.dati); return out_({ ok: true, salvato: new Date().toISOString() }); }
    if (p.azione === 'salvaSe') return out_(salvaSe_(p.dati, p.atteso));
    if (p.azione === 'promemoria') return out_(Object.assign({ ok: true }, promemoria_(p.voci || [], p.da, p.a)));
    return out_({ ok: false, errore: 'Azione sconosciuta' });
  } catch (err) { return out_({ ok: false, errore: String(err) }); }
}
function doGet() { return out_({ ok: true, messaggio: 'Ponte di Kō attivo.', versione: VERSIONE_PONTE }); }

/* calendari: tutti quelli dell'elenco (anche nascosti) + quelli aggiunti per indirizzo; legge gli eventi solo dei non esclusi */
function eventi_(da, a, escludi, aggiungi) {
  const inizio = new Date(da + 'T00:00:00'), fine = new Date(a + 'T23:59:59'), no = {}, ci = {};
  escludi.forEach(function (id) { no[id] = true; });
  const cals = CalendarApp.getAllCalendars().filter(function (c) { return c.getName() !== CAL_KO; });
  cals.forEach(function (c) { ci[c.getId().toLowerCase()] = true; });
  aggiungi.forEach(function (id) {
    id = String(id || '').trim(); if (!id || ci[id.toLowerCase()]) return;
    try { const c = CalendarApp.getCalendarById(id); if (c) { cals.push(c); ci[id.toLowerCase()] = true; } } catch (x) {}
  });
  const calendari = [], eventi = [];
  cals.forEach(function (c) {
    const tz = c.getTimeZone() || Session.getScriptTimeZone();
    calendari.push({ id: c.getId(), nome: c.getName(), colore: c.getColor() });
    if (no[c.getId()]) return;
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

/* dati su Drive */
function file_() { const it = DriveApp.getFilesByName(FILE_DATI); return it.hasNext() ? it.next() : null; }
function carica_() { const f = file_(); return f ? JSON.parse(f.getBlob().getDataAsString()) : null; }
function salva_(dati) {
  const testo = JSON.stringify(dati), f = file_();
  if (f) f.setContent(testo); else DriveApp.createFile(FILE_DATI, testo, 'application/json');
  PropertiesService.getScriptProperties().setProperty('agg', String(dati && dati.updatedAt || 0));
}
// salva solo se nessun altro dispositivo ha salvato nel frattempo; altrimenti restituisce i dati di Drive da unire
function salvaSe_(dati, atteso) {
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const f = file_();
    if (f) {
      let ora = PropertiesService.getScriptProperties().getProperty('agg'), remoti = null;
      if (ora === null) { remoti = JSON.parse(f.getBlob().getDataAsString() || 'null'); ora = String(remoti && remoti.updatedAt || 0); }
      if (String(atteso) !== ora) return { ok: true, conflitto: true, dati: remoti || JSON.parse(f.getBlob().getDataAsString() || 'null') };
    }
    salva_(dati);
    return { ok: true, salvato: new Date().toISOString() };
  } finally { lock.releaseLock(); }
}

/* promemoria: gli impegni con orario diventano eventi del calendario «Kō» con notifica sul telefono */
function promemoria_(voci, da, a) {
  let cal = CalendarApp.getCalendarsByName(CAL_KO)[0];
  if (!cal) { if (!voci.length) return { n: 0 }; cal = CalendarApp.createCalendar(CAL_KO, { summary: 'Promemoria degli impegni di Kō' }); }
  const tz = cal.getTimeZone() || Session.getScriptTimeZone();
  const esistenti = {};
  cal.getEvents(new Date(da + 'T00:00:00'), new Date(a + 'T23:59:59')).forEach(function (ev) {
    const k = ev.getTag('ko'); if (!k) return;
    if (esistenti[k]) ev.deleteEvent(); else esistenti[k] = ev;
  });
  let n = 0;
  voci.forEach(function (v) {
    const firma = [v.titolo, v.inizio, v.fine, v.minuti].join('|');
    let ev = esistenti[v.id]; delete esistenti[v.id];
    if (ev && ev.getTag('firma') === firma) return;
    if (ev) ev.deleteEvent();
    ev = cal.createEvent(v.titolo, Utilities.parseDate(v.inizio, tz, "yyyy-MM-dd'T'HH:mm"), Utilities.parseDate(v.fine, tz, "yyyy-MM-dd'T'HH:mm"), { description: 'Da Kō · il giardino della mente' });
    ev.setTag('ko', v.id); ev.setTag('firma', firma);
    ev.removeAllReminders(); if (v.minuti >= 0) ev.addPopupReminder(v.minuti);
    n++;
  });
  Object.keys(esistenti).forEach(function (k) { esistenti[k].deleteEvent(); });
  return { n: n };
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
