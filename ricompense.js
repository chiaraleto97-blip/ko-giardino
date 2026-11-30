/* Kō – ricompense: suoni, ensō, petali, giardino che cresce, focus. */
'use strict';

/* ───────── suoni (sintetizzati, nessun file) ───────── */
let AC = null;
const audio = () => { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (AC.state === 'suspended') AC.resume(); return AC; };
const soundOn = () => S.settings.sound !== false;
function bowl(freq = 392, vol = .16, when = 0, len = 3.2) {
  const ac = audio(); if (!ac || !soundOn()) return;
  const t = ac.currentTime + when, out = ac.createGain();
  out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(vol, t + .02); out.gain.exponentialRampToValueAtTime(.0008, t + len);
  out.connect(ac.destination);
  [[1, 1], [2.76, .35], [5.4, .12], [1.003, .5]].forEach(([r, g]) => {
    const o = ac.createOscillator(), gg = ac.createGain(); o.type = 'sine'; o.frequency.value = freq * r; gg.gain.value = g;
    o.connect(gg); gg.connect(out); o.start(t); o.stop(t + len);
  });
}
const PENTA = [392, 440, 523.25, 587.33, 659.25, 783.99];
function chimeDone() { bowl(PENTA[Math.floor(Math.random() * PENTA.length)], .14); }
function chimeBig() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bowl(f, .11, i * .28, 4)); }
function chimeSoft() { bowl(880, .05, 0, 1.4); }

/* ambiente per il focus: pioggia / ruscello (rumore filtrato) */
let AMB = null;
function ambient(kind) {
  if (AMB) { try { AMB.src.stop(); } catch (e) { } AMB = null; }
  if (!kind) return; const ac = audio(); if (!ac) return;
  const len = ac.sampleRate * 4, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (kind === 'ruscello') { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w * .5; }
  const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
  const f = ac.createBiquadFilter(); f.type = kind === 'pioggia' ? 'highpass' : 'lowpass'; f.frequency.value = kind === 'pioggia' ? 900 : 700;
  const g = ac.createGain(); g.gain.value = kind === 'pioggia' ? .09 : .35;
  src.connect(f); f.connect(g); g.connect(ac.destination); src.start(); AMB = { src };
}

/* ───────── giardino: statistiche ───────── */
function completionsByDay() {
  const m = {};
  S.tasks.forEach(t => {
    if (isRec(t)) (t.doneDates || []).forEach(d => m[d] = (m[d] || 0) + 1);
    else if (t.done) { const d = t.doneAt ? iso(new Date(t.doneAt)) : (t.date || today()); m[d] = (m[d] || 0) + 1; }
  });
  return m;
}
const BONSAI = [[0, 'Semina', 'Il seme è nella terra.'], [3, 'Germoglio', 'Le prime foglie si aprono.'], [12, 'Crescita e formazione', 'Il tronco prende forma.'], [35, 'Bonsai giovane', 'I rami trovano il loro equilibrio.'], [80, 'Bonsai maturo', 'Radici profonde, chioma serena.']];
const BAMBU = [[0, 'Germoglio di bambù', 'Un giorno alla volta.'], [2, 'Crescita rapida', 'La costanza dà slancio.'], [5, 'Canne e foglie', 'Il ritmo diventa abitudine.'], [12, 'Bambù stabile', 'Flessibile e forte, come te.']];
const stageOf = (tab, n) => { let s = 0; tab.forEach(([th], i) => { if (n >= th) s = i; }); return s; };
function dayStreak(m) {
  let d = today(), n = 0; if (!m[d]) d = addDays(d, -1);
  while (m[d]) { n++; d = addDays(d, -1); }
  return n;
}
function gardenStats() {
  const m = completionsByDay(), total = Object.values(m).reduce((a, b) => a + b, 0), it = itemsOn(today());
  const streakD = dayStreak(m);
  return { m, total, bonsai: stageOf(BONSAI, total), streak: streakD, bambu: stageOf(BAMBU, streakD), cranes: Math.floor(total / 10), dayTot: it.length, dayDone: it.filter(o => o.done).length };
}
function nextInfo(tab, n) {
  const s = stageOf(tab, n); if (s >= tab.length - 1) return { pct: 1, txt: 'Stadio massimo raggiunto' };
  const a = tab[s][0], b = tab[s + 1][0];
  return { pct: (n - a) / (b - a), txt: `ancora ${b - n} per «${tab[s + 1][1]}»` };
}
function gardenHTML() {
  const g = gardenStats(), nb = nextInfo(BONSAI, g.total), nm = nextInfo(BAMBU, g.streak);
  const lv = g.dayTot ? g.dayDone / g.dayTot : 0;
  const lName = lv >= 1 ? 'Progetto completo' : lv >= .5 ? 'Splendore' : lv > 0 ? 'Accensione' : 'Idea iniziale';
  const dots = (tab, s) => `<div class="stages">${tab.map((_, i) => `<i class="${i <= s ? 'on' : ''}"></i>`).join('')}</div>`;
  const shown = Math.min(g.cranes, 24);
  return `<div class="garden">
    <div class="gtile">${bonsai(g.bonsai)}<h4>${BONSAI[g.bonsai][1]}</h4><div class="st">${g.total} compiti completati · ${nb.txt}</div><div class="progress"><span style="width:${nb.pct * 100}%"></span></div>${dots(BONSAI, g.bonsai)}</div>
    <div class="gtile">${bamboo(g.bambu)}<h4>${BAMBU[g.bambu][1]}</h4><div class="st">${g.streak} giorn${g.streak === 1 ? 'o' : 'i'} di fila · ${nm.txt}</div><div class="progress"><span style="width:${nm.pct * 100}%"></span></div>${dots(BAMBU, g.bambu)}</div>
    <div class="gtile">${lantern(lv)}<h4>${lName}</h4><div class="st">La lanterna di oggi: ${g.dayDone} su ${g.dayTot}</div><div class="progress"><span style="width:${lv * 100}%"></span></div></div>
    <div class="gtile"><div class="cranes">${shown ? range(0, shown).map(() => icon('gru')).join('') : `<span class="muted small" style="font-style:italic">Ogni 10 compiti completati pieghi una gru di carta.</span>`}${g.cranes > shown ? `<b class="small">+${g.cranes - shown}</b>` : ''}</div><h4>${g.cranes} gru di carta</h4><div class="st">verso le mille gru della leggenda · ${10 - g.total % 10} compiti alla prossima</div><div class="progress"><span style="width:${(g.total % 10) * 10}%"></span></div></div>
  </div>`;
}
/* piantina per la striscia della settimana */
function plantSVG(n) {
  const s = Math.min(1, .35 + n * .16), h = 40 * s;
  return `<svg viewBox="0 0 30 46"><path d="M15 46 C15 ${46 - h * .6} 15 ${46 - h * .9} 15.5 ${46 - h}" stroke="#5f8a4e" stroke-width="2" fill="none"/>
    <path d="M15 ${46 - h * .7} C${15 - 9 * s} ${46 - h * .95} ${15 - 13 * s} ${46 - h * .7} ${15 - 11 * s} ${46 - h * .55} C${15 - 7 * s} ${46 - h * .45} 15 ${46 - h * .6} 15 ${46 - h * .7}Z" fill="url(#g-leaf)"/>
    <path d="M15.3 ${46 - h * .85} C${15 + 8 * s} ${46 - h * 1.15} ${15 + 13 * s} ${46 - h * .95} ${15 + 11 * s} ${46 - h * .75} C${15 + 7 * s} ${46 - h * .6} 15.3 ${46 - h * .75} 15.3 ${46 - h * .85}Z" fill="url(#g-leaf2)"/>
    ${n >= 5 ? `<circle cx="15.5" cy="${46 - h - 2}" r="3" fill="#e9b9c4"/>` : ''}</svg>`;
}
function weekStrip() {
  const m = completionsByDay(), t0 = today();
  return `<div class="strip">${range(0, 7).map(i => { const d = addDays(t0, i - 6), n = m[d] || 0; return `<div class="d ${d === t0 ? 'today' : ''}" data-act="goto-day" data-ds="${d}" title="${fmtLong(d)}: ${n} completati"><div class="pl">${n ? plantSVG(n) : '<div class="none"></div>'}</div><span>${d === t0 ? 'oggi' : GGs[parseD(d).getDay()]}</span></div>`; }).join('')}</div>`;
}

/* ───────── effetti al completamento ───────── */
const FRASI = ['Un passo leggero.', 'Ben fatto. Respira.', 'Come acqua che scorre.', 'Un altro seme piantato.', 'La mente si fa più quieta.', 'Piccolo gesto, grande cammino.', 'Il giardino ti ringrazia.', 'Uno alla volta, con calma.', 'Ecco, fatto. Sorridi.', 'Il bambù cresce in silenzio.'];
const PETAL = [
  `<svg viewBox="0 0 20 20"><path d="M10 2 C15 6 15 13 10 18 C5 13 5 6 10 2Z" fill="#a6c792"/><path d="M10 4 V16" stroke="#5b8a4c" stroke-width=".8"/></svg>`,
  `<svg viewBox="0 0 20 20"><path d="M10 3 C14 3 17 7 15 12 C13 16 10 17 10 17 C10 17 7 16 5 12 C3 7 6 3 10 3Z M10 3 L9 6 L11 6Z" fill="#f2c9d2"/></svg>`,
  `<svg viewBox="0 0 20 20"><path d="M10 2 C15 6 15 13 10 18 C5 13 5 6 10 2Z" fill="#c9dcb6"/></svg>`
];
function burstAt(x, y, n = 9) {
  const e = document.createElement('div'); e.className = 'fx fx-enso'; e.style.left = x + 'px'; e.style.top = y + 'px';
  e.innerHTML = `<svg viewBox="0 0 64 64"><path d="M46 13 C30 4 10 14 9 33 C8 50 24 59 38 56 C51 53 58 40 55 28" fill="none" stroke="#5b7f4f" stroke-width="4.5" stroke-linecap="round" filter="url(#f-brush)"/></svg>`;
  document.body.appendChild(e); setTimeout(() => e.remove(), 2000);
  for (let i = 0; i < n; i++) {
    const p = document.createElement('div'); p.className = 'fx fx-petal';
    p.style.left = x + 'px'; p.style.top = y + 'px';
    const a = Math.random() * Math.PI * 2, d = 50 + Math.random() * 90;
    p.style.setProperty('--x', Math.cos(a) * d + 'px'); p.style.setProperty('--y', (Math.sin(a) * d - 60 - Math.random() * 40) + 'px');
    p.style.setProperty('--r', (Math.random() * 540 - 270) + 'deg'); p.style.setProperty('--d', (1.4 + Math.random() * .9) + 's');
    p.innerHTML = PETAL[i % PETAL.length]; document.body.appendChild(p); setTimeout(() => p.remove(), 2600);
  }
}
let popTimer;
function koSay(text, pose = 'gioia') {
  document.querySelectorAll('.ko-pop').forEach(x => x.remove()); clearTimeout(popTimer);
  const e = document.createElement('div'); e.className = 'ko-pop';
  e.innerHTML = `<div class="bub">${text}</div>${ko(pose)}`;
  document.body.appendChild(e); popTimer = setTimeout(() => e.remove(), 3400);
}
function celebrateOverlay(kicker, title, text, artHTML) {
  chimeBig();
  const e = document.createElement('div'); e.className = 'celebrate';
  e.innerHTML = `<div class="cbox"><div class="cart">${artHTML}</div><div class="kicker">${kicker}</div><h3>${title}</h3><p>${text}</p><button class="btn pri">Continua</button></div>`;
  document.body.appendChild(e);
  const r = e.querySelector('.cart').getBoundingClientRect();
  setTimeout(() => burstAt(r.left + r.width / 2, r.top + r.height / 2, 16), 500);
  e.onclick = () => e.remove();
}
/* chiamata dopo aver segnato "fatto": confronta il giardino prima/dopo */
function reward(before, rect) {
  const after = gardenStats();
  const x = rect ? rect.left + rect.width / 2 : innerWidth / 2, y = rect ? rect.top + rect.height / 2 : innerHeight / 2;
  burstAt(x, y); chimeDone();
  setTimeout(() => {
    if (after.bonsai > before.bonsai) celebrateOverlay('Il tuo bonsai è cresciuto', BONSAI[after.bonsai][1], BONSAI[after.bonsai][2] + ` ${after.total} compiti completati.`, bonsai(after.bonsai));
    else if (after.bambu > before.bambu) celebrateOverlay('Il bambù si alza', BAMBU[after.bambu][1], `${after.streak} giorni di fila. ${BAMBU[after.bambu][2]}`, bamboo(after.bambu));
    else if (after.dayTot >= 2 && after.dayDone === after.dayTot && before.dayDone < before.dayTot) celebrateOverlay('Giornata in armonia', 'La lanterna è accesa', 'Hai completato tutto ciò che avevi scelto per oggi. Ora riposa: anche questo fa parte del cammino.', lantern(1));
    else if (after.cranes > before.cranes) celebrateOverlay('Una nuova gru di carta', `Gru n. ${after.cranes}`, 'Dieci compiti completati, piegati in una gru. Mille gru, dice la leggenda, realizzano un desiderio.', `<div style="width:150px;margin:0 auto">${ICON_SVG.gru}</div>`);
    else koSay(FRASI[Math.floor(Math.random() * FRASI.length)]);
  }, 450);
}

/* ───────── focus (pomodoro con l'ensō) ───────── */
const RESPIRI = ['Inspira lentamente…', 'Trattieni un istante…', 'Espira, lascia andare…', 'Torna a ciò che stai facendo.'];
let FOCUS = null;
function openFocus(taskId) {
  const t = taskById(taskId);
  closeFocus();
  const el = document.createElement('div'); el.className = 'focus';
  FOCUS = { el, t, total: 25 * 60, left: 25 * 60, running: false, last: 0, iv: null, amb: '' };
  el.innerHTML = `<div class="ftitle">Momento di concentrazione</div><h3>${t ? esc(t.title) : 'Lavoro profondo'}</h3>
    <div class="fring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#2f2c28" stroke-width="5" opacity=".08" filter="url(#f-brush)"/><circle id="fArc" cx="50" cy="50" r="42" fill="none" stroke="#5b7f4f" stroke-width="5.5" stroke-linecap="round" filter="url(#f-brush)" transform="rotate(-80 50 50)" stroke-dasharray="0 264"/></svg><div class="ftime" id="fTime">25:00</div></div>
    <div class="fbreath" id="fBreath">Scegli la durata e premi Inizia.</div>
    <div class="quick" id="fDur">${[15, 25, 45, 60].map(m => `<button class="chip" data-m="${m}">${m} min</button>`).join('')}</div>
    <div class="fctl"><button class="btn pri" id="fGo">Inizia</button><button class="btn" id="fEnd">Termina</button></div>
    <div class="amb">Suono d’ambiente: <span class="seg-tog" id="fAmb"><button class="on" data-a="">Silenzio</button><button data-a="pioggia">Pioggia</button><button data-a="ruscello">Ruscello</button></span></div>
    ${ko('medita')}`;
  document.body.appendChild(el);
  const $f = s => el.querySelector(s);
  const draw = () => {
    const m = Math.floor(FOCUS.left / 60), s = Math.floor(FOCUS.left % 60);
    $f('#fTime').textContent = `${pad(m)}:${pad(s)}`;
    const c = 2 * Math.PI * 42, p = 1 - FOCUS.left / FOCUS.total;
    $f('#fArc').setAttribute('stroke-dasharray', `${(c * p).toFixed(1)} ${c.toFixed(1)}`);
    if (FOCUS.running) $f('#fBreath').textContent = RESPIRI[Math.floor(Date.now() / 4000) % 4 === 3 ? 3 : Math.floor(Date.now() / 4000) % 3];
    document.title = FOCUS.running ? `${pad(m)}:${pad(s)} · Kō` : 'Kō · il giardino della mente';
  };
  el.querySelectorAll('#fDur button').forEach(b => b.onclick = () => { if (FOCUS.running) return; FOCUS.total = FOCUS.left = +b.dataset.m * 60; draw(); });
  el.querySelectorAll('#fAmb button').forEach(b => b.onclick = () => { el.querySelectorAll('#fAmb button').forEach(x => x.classList.toggle('on', x === b)); FOCUS.amb = b.dataset.a; ambient(FOCUS.running ? FOCUS.amb : ''); if (!FOCUS.running && FOCUS.amb) ambient(FOCUS.amb); });
  $f('#fGo').onclick = () => {
    FOCUS.running = !FOCUS.running; $f('#fGo').textContent = FOCUS.running ? 'Pausa' : 'Riprendi';
    if (FOCUS.running) { chimeSoft(); FOCUS.last = Date.now(); ambient(FOCUS.amb); FOCUS.iv = setInterval(tick, 250); }
    else { clearInterval(FOCUS.iv); ambient(''); $f('#fBreath').textContent = 'In pausa.'; }
  };
  $f('#fEnd').onclick = () => closeFocus();
  function tick() {
    const now = Date.now(); FOCUS.left = Math.max(0, FOCUS.left - (now - FOCUS.last) / 1000); FOCUS.last = now; draw();
    if (FOCUS.left <= 0) {
      clearInterval(FOCUS.iv); FOCUS.running = false; ambient(''); chimeBig();
      $f('#fBreath').innerHTML = 'Tempo concluso. Ben fatto.';
      $f('.fctl').innerHTML = (t && !isDone(t, t.date || today()) ? `<button class="btn moss" id="fDone">Segna come fatto</button>` : '') + `<button class="btn" id="fClose">Chiudi</button>`;
      $f('#fClose').onclick = closeFocus;
      const d = $f('#fDone'); if (d) d.onclick = () => { const before = gardenStats(); setDone(t, t.date || today(), true); save(); closeFocus(); render(); reward(before, null); };
    }
  }
  draw();
}
function closeFocus() { if (!FOCUS) return; clearInterval(FOCUS.iv); ambient(''); FOCUS.el.remove(); FOCUS = null; document.title = 'Kō · il giardino della mente'; }
