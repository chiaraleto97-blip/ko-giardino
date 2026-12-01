/* Kō – la scheda di un impegno.
   Al posto del modulo lungo: un disegno, il titolo e poche etichette (giorno, ora, durata, tipo…).
   Tocchi un'etichetta e la cambi in una pagina sua (le stesse della pagina «Pianta»); ogni modifica si salva da sola.
   «Tutti i campi…» apre ancora il modulo completo. */
Object.assign(ADD_ARTE, { ripeti: 'icona-enso', scadenza: 'icona-montagna', nota: 'icona-libro' });
Object.assign(ADD_PAGINE, {
  scheda: t => {
    const c = catOf(t.type), g = t.ext === 'gcal', ds = ADD.ds, fatto = isDone(t, ds), rec = isRec(t);
    const ch = (passo, testo, cls = '') => g && ['cosa', 'quando', 'ora', 'durata', 'ripeti'].includes(passo) ? `<span class="chip fisso ${cls}">${testo}</span>` : `<button class="chip ${cls}" data-a="cambia" data-v="${passo}">${testo}</button>`;
    const fine = t.start && t.dur ? '–' + toHM(toMin(t.start) + t.dur) : '';
    return `<h2 class="add-tit">${g ? esc(t.title) : `<button data-a="cambia" data-v="cosa" title="Cambia il testo">${esc(t.title)}</button>`}</h2>
    <div class="add-sum">
      ${ch('quando', `📅 ${t.date ? fmtLong(ds || t.date) : 'negli sparsi'}`)}
      ${t.date ? ch('ora', `🕒 ${t.start ? t.start + fine : 'senza orario'}`) : ''}
      ${ch('durata', `⏱ ${fmtDur(t.dur || 30)}`)}
      ${ch('tipo', `<span class="dot" style="--c:${c.color}"></span>${esc(c.name)}`)}
      <button class="chip ${t.prio === 1 ? 'on' : ''}" data-a="prio">${t.prio === 1 ? '★ importante' : '☆ importante?'}</button>
      ${g ? '' : ch('ripeti', rec ? `↻ ${REP[t.rep].toLowerCase()}` : '↻ si ripete?', rec ? '' : 'vuoto')}
      ${ch('scadenza', t.deadline ? `⚑ entro ${fmtShort(t.deadline)}` : '⚑ scadenza?', t.deadline ? '' : 'vuoto')}
      ${ch('nota', t.notes ? '✎ nota' : '✎ nota?', t.notes ? '' : 'vuoto')}
      ${t.place ? `<span class="chip fisso">📍 ${esc(t.place)}</span>` : ''}
    </div>
    ${t.notes ? `<div class="add-nota-v">${esc(t.notes.length > 180 ? t.notes.slice(0, 180) + '…' : t.notes)}</div>` : ''}
    ${g ? '<div class="add-g">📅 da Google Calendar: giorno e ora si cambiano lì</div>' : ''}
    <button class="btn ${fatto ? '' : 'pri'} big" data-a="s-fatto">${fatto ? '↺ Da fare' : '✓ Fatto'}</button>
    <div class="add-azioni"><button class="btn" data-a="s-focus">◯ Concentrati</button>${!g && !rec ? '<button class="btn" data-a="s-dup">⧉ Duplica</button>' : ''}${rec && ds ? '<button class="btn" data-a="s-salta">Salta questa volta</button>' : ''}<button class="btn danger" data-a="s-del">${g ? 'Nascondi' : '🗑 Elimina'}</button></div>
    ${g ? '' : '<button class="btn ghost" data-a="s-tutti">Tutti i campi…</button>'}`;
  },
  ripeti: t => `<h2>Si ripete?</h2><div class="add-ch">${Object.entries(REP).map(([k, l]) => addCh('rep', k, l, '', (t.rep || 'no') === k)).join('')}</div>`,
  scadenza: t => `<h2>Entro quando?</h2>
    <div class="add-in"><input type="date" id="addS" value="${t.deadline || addDays(today(), 7)}"><button class="btn pri" data-a="scad-ok">Fatto</button></div>
    <div class="add-ch uno">${addCh('scad', '', 'Nessuna scadenza')}</div>`,
  nota: t => `<h2>Una nota</h2><textarea id="addN" class="add-nota" rows="6" placeholder="Dettagli, link, cosa preparare…">${esc(t.notes || '')}</textarea>
    <button class="btn pri big" data-a="nota-ok">Fatto</button>`
});

function openScheda(id, ds) {
  const t = taskById(id);
  if (!t) return;
  if (ADD) closeAggiungi(true);
  const el = document.createElement('div');
  el.className = 'addpg scheda'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Impegno');
  document.body.appendChild(el);
  snapshotUndo();
  ADD = { t, noti: new Set(['title', 'date', 'start', 'dur', 'type']), el, storia: [], ritorno: true, scheda: true, ds: ds || t.date || null, cambiato: false };
  history.pushState({ v: UI.view, add: 1 }, '', location.pathname);
  el.addEventListener('click', addClick);
  el.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeAggiungi(); return; }
    if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); el.querySelector('[data-a="avanti"],[data-a="scad-ok"]')?.click(); }
  });
  addVai('scheda', false);
}
/* lascia la scheda senza tornare indietro nella cronologia (per aprire subito un'altra finestra) */
function schedaLascia() {
  if (!ADD) return;
  ADD.el.remove(); ADD = null;
  if (history.state?.add) history.replaceState({ v: UI.view }, '', location.pathname);
}
function schedaClick(b) {
  if (!ADD || !ADD.scheda) return false;
  const { t, el } = ADD, v = b.dataset.v, ds = ADD.ds;
  if (b.dataset.a.startsWith('s-')) ADD.cambiato = false;
  switch (b.dataset.a) {
    case 'rep': t.rep = v; if (v !== 'no' && !t.date) t.date = today(); if (v === 'no') t.until = null; addVai('scheda'); return true;
    case 'scad': t.deadline = null; addVai('scheda'); return true;
    case 'scad-ok': t.deadline = el.querySelector('#addS').value || null; addVai('scheda'); return true;
    case 'nota-ok': t.notes = el.querySelector('#addN').value.trim(); addVai('scheda'); return true;
    case 's-fatto': {
      const giorno = ds || t.date || today(), nuovo = !isDone(t, giorno), before = gardenStats(), rect = b.getBoundingClientRect();
      setDone(t, giorno, nuovo); save(); closeAggiungi(); render();
      if (nuovo) reward(before, rect);
      return true;
    }
    case 's-focus': schedaLascia(); openFocus(t.id); return true;
    case 's-dup': S.tasks.push({ ...JSON.parse(JSON.stringify(t)), id: uid(), done: false, doneAt: null, created: Date.now() }); save(); closeAggiungi(); render(); toast('Duplicato', 'Annulla', undo); return true;
    case 's-salta': t.skip = [...(t.skip || []), ds]; save(); closeAggiungi(); render(); toast(`Saltato ${fmtShort(ds)}`, 'Annulla', undo); return true;
    case 's-del':
      if (t.ext) { if (!confirm('Nascondere questo evento in Kō? Resta comunque su Google Calendar.')) return true; S.gHidden = [...(S.gHidden || []), t.gid]; if (typeof gChiave === 'function') S.gHiddenK = [...(S.gHiddenK || []), gChiave(t)]; }
      else if (isRec(t) && !confirm('È un impegno ricorrente: eliminare tutta la serie?')) return true;
      S.tasks = S.tasks.filter(x => x.id !== t.id); save(); closeAggiungi(); render(); toast('Impegno eliminato', 'Annulla', undo); return true;
    case 's-tutti': schedaLascia(); openEditor(t.id, ds); return true;
  }
  return false;
}
