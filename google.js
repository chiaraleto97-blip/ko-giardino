/* Kō – «Accedi con Google»: calendari, salvataggio su Drive e promemoria senza ponti.
   Usa Google Identity Services (gratuito) e le API di Google Calendar e Drive direttamente dal browser.
   Ogni persona accede con il proprio account: i dati restano nel SUO Drive, in una cartella nascosta riservata a Kō.
   Serve un «ID client OAuth» creato una sola volta su Google Cloud (vedi config.js e LEGGIMI). */
'use strict';

const G_SCOPE_BASE = 'openid email https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/drive.appdata';
const G_SCOPE_PROM = 'https://www.googleapis.com/auth/calendar.app.created';
const G_TKEY = 'ko-google-token';
const G_FILE = 'ko-dati.json';
const gOn = () => typeof KO_GOOGLE_CLIENT_ID === 'string' && /apps\.googleusercontent\.com$/.test(KO_GOOGLE_CLIENT_ID);
const G = { tok: (() => { try { return JSON.parse(localStorage.getItem(G_TKEY) || '{}'); } catch (e) { return {}; } })() };
const gSaveTok = () => { try { localStorage.setItem(G_TKEY, JSON.stringify(G.tok)); } catch (e) { } };
const gValid = email => { const t = G.tok[email]; return t && t.exp > Date.now() + 60000 ? t : null; };
const gConPromemoria = email => (G.tok[email]?.scope || '').includes('calendar.app.created');
const gServeAccesso = () => pontiOk().filter(p => p.tipo === 'google' && !gValid(p.email));
class GoogleAccesso extends Error { constructor(p) { super(`«${p.nome}»: Google chiede di ricollegarti (tocca «Riconnetti Google»)`); this.accesso = true; } }

/* libreria di Google, caricata solo quando serve */
let gLib = null;
function gLoad() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gLib) return gLib;
  gLib = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = () => { gLib = null; ko(new Error('Non riesco a raggiungere Google (sei offline?)')); }; document.head.appendChild(s); });
  return gLib;
}
/* chiede un permesso a Google: va chiamata da un tocco dell'utente (si apre la finestra di Google) */
async function gRichiedi({ email = '', scelta = false, promemoria = false } = {}) {
  await gLoad();
  return new Promise((ok, ko) => {
    const scope = G_SCOPE_BASE + (promemoria || (email && gConPromemoria(email)) ? ' ' + G_SCOPE_PROM : '');
    const client = google.accounts.oauth2.initTokenClient({
      client_id: KO_GOOGLE_CLIENT_ID, scope, include_granted_scopes: true, hint: email || undefined,
      callback: async r => {
        if (r.error) { ko(new Error(r.error === 'access_denied' ? 'Accesso non consentito' : 'Google: ' + r.error)); return; }
        try {
          const me = await (await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + r.access_token } })).json();
          const mail = String(me.email || email || '').toLowerCase();
          if (!mail) throw new Error('Google non ha indicato l’account');
          G.tok[mail] = { token: r.access_token, exp: Date.now() + (+r.expires_in || 3600) * 1000, scope: r.scope || scope };
          gSaveTok(); ok(mail);
        } catch (e) { ko(e); }
      },
      error_callback: e => ko(new Error(e?.type === 'popup_closed' ? 'Finestra di Google chiusa' : e?.type === 'popup_failed_to_open' ? 'Il browser ha bloccato la finestra di Google' : 'Accesso non riuscito'))
    });
    client.requestAccessToken({ prompt: scelta ? 'select_account' : '' });
  });
}

/* ───────── pulsanti: accedi, riconnetti, promemoria ───────── */
async function gAccedi() {
  if (!gOn()) { toast('L’accesso con Google non è ancora attivo in questa copia di Kō.'); return; }
  try {
    const email = await gRichiedi({ scelta: true });
    let p = PONTE.ponti.find(x => x.tipo === 'google' && x.email === email);
    if (!p) {
      const primo = !driveP();
      p = { id: 'g' + uid(), tipo: 'google', email, nome: email, cal: true, drive: primo, ver: 99 };
      PONTE.ponti = PONTE.ponti.filter(x => x.url || x.tipo === 'google');   // via le righe vuote del metodo vecchio
      PONTE.ponti.push(p);
      if (primo) { PONTE.fresh = true; localStorage.removeItem(BKEY); }
    }
    savePonte(); STATO.cal = ''; closeModal(); render();
    koSay('Collegato! Leggo i tuoi calendari…', 'gioia');
    syncAll(true);
  } catch (e) { toast('⚠ ' + esc(e.message)); }
}
async function gRiconnetti() {
  const lista = gServeAccesso(); if (!lista.length) { syncAll(true); return; }
  try { await gRichiedi({ email: lista[0].email }); } catch (e) { toast('⚠ ' + esc(e.message)); return; }
  if (gServeAccesso().length) { refreshPonteStatus(); render(); toast('Ora tocca di nuovo per l’altro account', 'Riconnetti', gRiconnetti, 8000); return; }
  syncAll(true);
}
async function gPermessoPromemoria() {
  const p = promP(); if (!p || p.tipo !== 'google') return inviaPromemoria(true);
  try { await gRichiedi({ email: p.email, promemoria: true }); S.settings.remindOn = true; save(); inviaPromemoria(true); } catch (e) { toast('⚠ ' + esc(e.message)); }
}
function gEsci(p) { const t = G.tok[p.email]; if (t && window.google?.accounts?.oauth2) try { google.accounts.oauth2.revoke(t.token, () => { }); } catch (e) { } delete G.tok[p.email]; gSaveTok(); }

/* ───────── chiamate alle API ───────── */
async function gApi(p, url, opt = {}) {
  const t = gValid(p.email); if (!t) throw new GoogleAccesso(p);
  const r = await fetch(url, { ...opt, headers: { Authorization: 'Bearer ' + t.token, ...(opt.headers || {}) } });
  if (r.status === 401) { delete G.tok[p.email]; gSaveTok(); throw new GoogleAccesso(p); }
  if (r.status === 204) return null;
  const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { }
  if (!r.ok) { const err = new Error(`«${p.nome}»: ${j?.error?.message || 'errore ' + r.status}`); err.status = r.status; throw err; }
  return j;
}
const CAL = 'https://www.googleapis.com/calendar/v3';
const gLocale = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
async function gTutte(p, url, campo = 'items') {
  const out = []; let tok = '';
  for (let i = 0; i < 20; i++) {
    const j = await gApi(p, url + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''));
    out.push(...(j?.[campo] || [])); tok = j?.nextPageToken; if (!tok) break;
  }
  return out;
}
async function gEventi(p, { da, a, escludi = [], aggiungi = [] }) {
  const lista = await gTutte(p, `${CAL}/users/me/calendarList?maxResults=250&showHidden=true`);
  const calendari = lista.filter(c => !c.deleted && c.summary !== 'Kō').map(c => ({ id: c.id, nome: c.summaryOverride || c.summary || c.id, colore: c.backgroundColor || '' }));
  const ci = new Set(calendari.map(c => c.id.toLowerCase()));
  aggiungi.forEach(id => { id = String(id || '').trim(); if (id && !ci.has(id.toLowerCase())) { calendari.push({ id, nome: id, colore: '', aggiunto: true }); ci.add(id.toLowerCase()); } });
  const no = new Set(escludi), tMin = new Date(da + 'T00:00:00').toISOString(), tMax = new Date(a + 'T23:59:59').toISOString();
  const eventi = [];
  await Promise.all(calendari.filter(c => !no.has(c.id) && !isClassroomId(c.id)).map(async c => {
    let items;
    try { items = await gTutte(p, `${CAL}/calendars/${encodeURIComponent(c.id)}/events?singleEvents=true&orderBy=startTime&maxResults=2500&timeMin=${encodeURIComponent(tMin)}&timeMax=${encodeURIComponent(tMax)}`); }
    catch (e) { if (e.accesso) throw e; if (c.aggiunto) c.nome = c.id + ' (non accessibile)'; return; }
    items.forEach(ev => {
      if (ev.status === 'cancelled' || (ev.attendees || []).some(x => x.self && x.responseStatus === 'declined')) return;
      const tutto = !!ev.start?.date;
      const inizio = tutto ? ev.start.date + 'T00:00' : gLocale(new Date(ev.start.dateTime));
      const fine = tutto ? (ev.end?.date || ev.start.date) + 'T00:00' : gLocale(new Date(ev.end?.dateTime || ev.start.dateTime));
      eventi.push({ id: ev.id, cal: c.id, titolo: ev.summary || '(senza titolo)', tuttoIlGiorno: tutto, inizio, fine, luogo: ev.location || '', descrizione: (ev.description || '').slice(0, 500) });
    });
  }));
  return { ok: true, versione: 99, calendari, eventi };
}

/* Drive: un file nella cartella nascosta dell'app (appDataFolder), con la data dell'ultima modifica nelle proprietà */
const DRV = 'https://www.googleapis.com/drive/v3/files';
async function gFile(p) {
  const j = await gApi(p, `${DRV}?spaces=appDataFolder&q=${encodeURIComponent(`name='${G_FILE}' and trashed=false`)}&fields=files(id,appProperties)`);
  return j?.files?.[0] || null;
}
const gLeggi = async (p, f) => f ? gApi(p, `${DRV}/${f.id}?alt=media`) : null;
async function gScrivi(p, f, dati) {
  const b = 'ko' + Math.random().toString(36).slice(2), meta = f ? { appProperties: { agg: String(dati.updatedAt || 0) } } : { name: G_FILE, parents: ['appDataFolder'], appProperties: { agg: String(dati.updatedAt || 0) } };
  const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(dati)}\r\n--${b}--`;
  await gApi(p, `https://www.googleapis.com/upload/drive/v3/files${f ? '/' + f.id : ''}?uploadType=multipart`, { method: f ? 'PATCH' : 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body });
}
async function gSalvaSe(p, dati, atteso) {
  const f = await gFile(p);
  if (f) { const ora = String(f.appProperties?.agg ?? ''); if (String(atteso) !== ora) return { ok: true, conflitto: true, dati: await gLeggi(p, f) }; }
  await gScrivi(p, f, dati);
  return { ok: true, salvato: new Date().toISOString() };
}

/* promemoria: calendario «Kō» creato dall'app (permesso calendar.app.created) */
async function gPromemoria(p, { voci = [], da, a }) {
  if (!gConPromemoria(p.email)) { const e = new Error('serve il permesso per i promemoria'); e.permesso = true; throw e; }
  const ck = 'ko-prom-cal-' + p.email;
  let calId = localStorage.getItem(ck);
  if (calId) { try { await gApi(p, `${CAL}/calendars/${encodeURIComponent(calId)}`); } catch (e) { if (e.accesso) throw e; calId = null; } }
  if (!calId) {
    if (!voci.length) return { ok: true, n: 0 };
    calId = (await gApi(p, `${CAL}/calendars`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ summary: 'Kō', description: 'Promemoria degli impegni di Kō' }) })).id;
    localStorage.setItem(ck, calId);
  }
  const base = `${CAL}/calendars/${encodeURIComponent(calId)}/events`;
  const esistenti = {};
  (await gTutte(p, `${base}?singleEvents=true&maxResults=2500&timeMin=${encodeURIComponent(new Date(da + 'T00:00:00').toISOString())}&timeMax=${encodeURIComponent(new Date(a + 'T23:59:59').toISOString())}`)).forEach(ev => {
    const k = ev.extendedProperties?.private?.ko; if (k) esistenti[k] = ev;
  });
  let n = 0;
  for (const v of voci) {
    const firma = [v.titolo, v.inizio, v.fine, v.minuti].join('|'), ev = esistenti[v.id]; delete esistenti[v.id];
    if (ev && ev.extendedProperties?.private?.firma === firma) continue;
    const corpo = { summary: v.titolo, description: 'Da Kō · il giardino della mente', start: { dateTime: new Date(v.inizio).toISOString() }, end: { dateTime: new Date(v.fine).toISOString() },
      reminders: { useDefault: false, overrides: v.minuti >= 0 ? [{ method: 'popup', minutes: v.minuti }] : [] }, extendedProperties: { private: { ko: v.id, firma } } };
    await gApi(p, ev ? `${base}/${ev.id}` : base, { method: ev ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    n++;
  }
  for (const k of Object.keys(esistenti)) await gApi(p, `${base}/${esistenti[k].id}`, { method: 'DELETE' });
  return { ok: true, n };
}

/* stesse azioni del ponte Apps Script, così il resto dell'app non cambia */
async function gAzione(azione, extra, p) {
  if (azione === 'ping') { await gApi(p, 'https://www.googleapis.com/oauth2/v3/userinfo'); return { ok: true, versione: 99 }; }
  if (azione === 'eventi') return gEventi(p, extra);
  if (azione === 'carica') return { ok: true, dati: await gLeggi(p, await gFile(p)), versione: 99 };
  if (azione === 'salva') { await gScrivi(p, await gFile(p), extra.dati); return { ok: true }; }
  if (azione === 'salvaSe') return gSalvaSe(p, extra.dati, extra.atteso);
  if (azione === 'promemoria') return gPromemoria(p, extra);
  throw new Error('Azione sconosciuta');
}
