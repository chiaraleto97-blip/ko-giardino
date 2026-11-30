// Kō – ponte personale (Google Calendar + salvataggio su Drive)
// Incolla tutto in un nuovo progetto su script.google.com, poi Esegui il deployment come "App web".
const CHIAVE = 'INCOLLA-QUI-LA-CHIAVE-CHE-VEDI-NELL-APP';          // la stessa chiave che vedi nell'app Kō: non condividerla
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
