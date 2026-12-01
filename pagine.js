/* Kō – schermate divise in pagine: poche scritte per schermata.
   • Impostazioni: prima un menu a tessere, poi una sezione per pagina (il modulo resta unico: «Salva» salva tutto).
   • Anno: tre tessere (parola dell'anno, obiettivi, i 12 mesi), ognuna con la sua pagina. */

/* ───── Impostazioni a pagine ───── */
const SEZ_ARTE = [[/giornata/i, 'ko-dorme', 'orari e pause'], [/aspetto/i, 'icona-pennello', 'giorno o notte'], [/telefono/i, 'icona-gru', 'condividi e scorciatoie'],
  [/google|calendar/i, 'icona-torii', 'calendari e salvataggio'], [/tipologie/i, 'icona-sassi', 'colori e ore'], [/gemini/i, 'ko-legge', 'assistente, facoltativo'], [/dati/i, 'icona-pagoda', 'backup']];
function impostazioniAPagine(sh, sez) {
  const f = sh.querySelector('#setf'); if (!f) return;
  const h4 = f.querySelector(':scope > h4'), grid = f.querySelector(':scope > .set-grid');
  if (h4 && grid) { const d = document.createElement('div'); d.className = 'set-sec'; h4.before(d); d.append(h4, grid); }
  const sezioni = [...f.querySelectorAll(':scope > .set-sec')], nome = s => s.querySelector('h4').textContent.replace(/\s*\(.*\)\s*$/, '').trim();
  const titolo = sh.querySelector('.mh h3'), t0 = titolo.innerHTML;
  const menu = document.createElement('div'); menu.className = 'tiles set-menu';
  menu.innerHTML = sezioni.map((s, i) => { const n = nome(s), a = SEZ_ARTE.find(([re]) => re.test(n)) || [0, 'icona-foglia', '']; return `<button type="button" class="tile" data-sez="${i}"><span class="ta">${pic(a[1])}</span><b>${esc(n)}</b>${a[2] ? `<small>${a[2]}</small>` : ''}</button>`; }).join('');
  const back = document.createElement('button'); back.type = 'button'; back.className = 'back set-back'; back.textContent = '‹ Impostazioni';
  f.prepend(menu); f.prepend(back);
  const mostra = i => {
    menu.hidden = i != null; back.hidden = i == null;
    sezioni.forEach((s, j) => { s.hidden = i == null || j !== i; s.classList.add('sez-pag'); });
    titolo.innerHTML = i == null ? t0 : esc(nome(sezioni[i]));
    sh.scrollTop = 0; $('#modal').scrollTop = 0;
  };
  menu.addEventListener('click', e => { const b = e.target.closest('[data-sez]'); if (b) mostra(+b.dataset.sez); });
  back.onclick = () => mostra(null);
  let i0 = null;
  if (sez) { const k = sezioni.findIndex(s => new RegExp(sez, 'i').test(nome(s))); if (k >= 0) i0 = k; }
  mostra(i0);
}

/* ───── Anno ───── */
const annoObiettivi = y => S.goals.filter(g => (g.year || y) === y);
function annoHero(y, sottotitolo, acts = '') {
  const goals = annoObiettivi(y), avg = goals.length ? Math.round(goals.reduce((a, g) => a + (g.progress || 0), 0) / goals.length) : 0;
  return heroHTML({ art: bonsai(Math.min(4, Math.floor(avg / 20))), title: `Anno ${y}`, sub: sottotitolo, acts });
}
VIEWS.anno = function () {
  const y = UI.year, goals = annoObiettivi(y), avg = goals.length ? Math.round(goals.reduce((a, g) => a + (g.progress || 0), 0) / goals.length) : 0;
  let imp = 0; for (let m = 0; m < 12; m++) { const nd = new Date(y, m + 1, 0).getDate(); for (let d = 1; d <= nd; d++) imp += itemsOn(iso(new Date(y, m, d))).length; }
  const parola = S.vision.word ? `<span class="anno-parola">${esc(S.vision.word)}</span>` : pic('icona-pennello');
  main.innerHTML = `${annoHero(y, 'il bonsai cresce con i tuoi obiettivi', `<button class="btn sm" data-act="year-prev" aria-label="Anno prima">‹</button><button class="btn sm" data-act="year-next" aria-label="Anno dopo">›</button>`)}
  <div class="tiles big">
    <button class="tile" data-view="anno:parola"><span class="ta">${parola}</span><b>Parola dell'anno</b><small>${S.vision.word ? 'la tua bussola' : 'scegline una'}</small></button>
    ${tileHTML('anno:obiettivi', pic('icona-montagna'), 'Obiettivi', goals.length ? `${goals.length} · ${avg}% del cammino` : 'due o tre, importanti')}
    ${tileHTML('anno:mesi', pic('icona-torii'), 'I 12 mesi', imp ? `${imp} impegni` : 'tutto da scrivere')}
  </div>`;
};
VIEWS['anno:parola'] = function () {
  const y = UI.year;
  main.innerHTML = `${backHTML('anno', 'Anno')}
  <div class="card vision anno-pag"><div class="ap-art">${pic('icona-pennello')}</div>
    <h2>La parola del ${y}</h2>
    <input class="word" data-vision="word" value="${esc(S.vision.word)}" placeholder="es. EQUILIBRIO" maxlength="30">
    <textarea data-vision="why" rows="3" placeholder="Perché è importante per me?">${esc(S.vision.why)}</textarea></div>`;
};
VIEWS['anno:obiettivi'] = function () {
  const y = UI.year, goals = annoObiettivi(y);
  main.innerHTML = `${backHTML('anno', 'Anno')}
  ${heroHTML({ art: pic('icona-montagna'), title: 'Obiettivi', sub: `${y}` })}
  <div class="card">${goals.map(goalHTML).join('') || `<div class="empty-art">${pic('ko-osserva')}Scegli 2 o 3 obiettivi, in aree diverse.</div>`}
    <form data-form="goal-add" class="goal-add"><input type="text" name="text" placeholder="Nuovo obiettivo" required>
    <select name="area">${S.cats.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><button class="btn pri">Aggiungi</button></form></div>`;
};
VIEWS['anno:mesi'] = function () {
  const y = UI.year, t0 = today(), max = S.settings.maxHours * 60;
  let out = '';
  for (let m = 0; m < 12; m++) {
    const first = new Date(y, m, 1), off = (first.getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
    let cells = '<i class="v"></i>'.repeat(off), n = 0;
    for (let d = 1; d <= nd; d++) {
      const ds = iso(new Date(y, m, d)), it = itemsOn(ds), mins = it.reduce((a, o) => a + (o.t.dur || 0), 0); n += it.length;
      const p = mins ? Math.min(90, 18 + mins / max * 72) : 0;
      cells += `<i class="${ds === t0 ? 'oggi' : ''}" style="${p ? `background:color-mix(in srgb,var(--accent) ${p.toFixed(0)}%,var(--soft))` : ''}"></i>`;
    }
    out += `<button class="carta-mese${y === +t0.slice(0, 4) && m === +t0.slice(5, 7) - 1 ? ' ora' : ''}" data-act="month-go" data-m="${y}-${pad(m + 1)}"><b>${MM[m]}</b><span class="mm-g">${cells}</span><small>${n ? `${n} impegni` : '—'}</small></button>`;
  }
  main.innerHTML = `${backHTML('anno', 'Anno')}
  <div class="pagehead"><h2>I 12 mesi <small>${y}</small></h2><span class="sp"></span><button class="btn sm" data-act="year-prev" aria-label="Anno prima">‹</button><button class="btn sm" data-act="year-next" aria-label="Anno dopo">›</button></div>
  <div class="mesi12">${out}</div>`;
};
