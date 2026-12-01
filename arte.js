/* Kō – disegni (SVG) dell'app: personaggio, icone, giardino.
   Ogni disegno si può sostituire con un'immagine: metti un PNG con lo stesso nome nella cartella img/
   (es. img/ko-medita.png, img/bonsai-3.png, img/icona-foglia.png) e l'app lo userà al posto del disegno. */
'use strict';

const ART_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="g-stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9a69f"/><stop offset="1" stop-color="#64615b"/></linearGradient>
<linearGradient id="g-stone2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f8c85"/><stop offset="1" stop-color="#4f4d48"/></linearGradient>
<linearGradient id="g-leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a6c792"/><stop offset="1" stop-color="#5b8a4c"/></linearGradient>
<linearGradient id="g-leaf2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fb47c"/><stop offset="1" stop-color="#466f3b"/></linearGradient>
<radialGradient id="g-drop" cx=".4" cy=".55" r=".7"><stop offset="0" stop-color="#eef9fc"/><stop offset=".55" stop-color="#9fd0de"/><stop offset="1" stop-color="#5d9fb5"/></radialGradient>
<linearGradient id="g-paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdf9f0"/><stop offset="1" stop-color="#e4d8c1"/></linearGradient>
<linearGradient id="g-paper2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eee3cd"/><stop offset="1" stop-color="#cdbd9e"/></linearGradient>
<radialGradient id="g-ko" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#bdbab2"/><stop offset=".6" stop-color="#9a978f"/><stop offset="1" stop-color="#7c7972"/></radialGradient>
<linearGradient id="g-pot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9db0c2"/><stop offset="1" stop-color="#5c7083"/></linearGradient>
<radialGradient id="g-lant" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#fff7de"/><stop offset=".7" stop-color="#f6cf7e"/><stop offset="1" stop-color="#e3a654"/></radialGradient>
<radialGradient id="g-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".95"/><stop offset=".55" stop-color="#ffd27a" stop-opacity=".35"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
<linearGradient id="g-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a07b57"/><stop offset="1" stop-color="#6b4e35"/></linearGradient>
<linearGradient id="g-bamboo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7fa35c"/><stop offset=".45" stop-color="#b6cf8c"/><stop offset="1" stop-color="#6c904d"/></linearGradient>
<linearGradient id="g-shoot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9b27a"/><stop offset="1" stop-color="#7f6a3f"/></linearGradient>
<filter id="f-brush" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2"/></filter>
<filter id="f-soft"><feGaussianBlur stdDeviation="2"/></filter>
</defs></svg>`;

const svg = (vb, inner, cls = '') => `<svg viewBox="${vb}" class="${cls}" aria-hidden="true">${inner}</svg>`;
const shadow = (cx, cy, rx) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${rx / 6}" fill="#5a4a35" opacity=".12"/>`;

const ICON_SVG = {
  foglia: svg('0 0 64 64', `${shadow(32, 56, 18)}<path d="M10 52 C12 27 29 12 55 9 C53 34 38 51 10 52Z" fill="url(#g-leaf)"/><path d="M12 50 C24 38 37 25 50 14" stroke="#456b39" stroke-width="1.6" fill="none" opacity=".7"/><path d="M24 39 L22 30 M32 31 L31 22 M30 34 L40 34 M22 42 L31 43" stroke="#456b39" stroke-width="1" opacity=".45"/>`),
  sassi: svg('0 0 64 64', `${shadow(32, 58, 24)}<ellipse cx="32" cy="51" rx="22" ry="8" fill="url(#g-stone2)"/><ellipse cx="31" cy="39.5" rx="16" ry="6.8" fill="url(#g-stone)"/><ellipse cx="33" cy="29" rx="11.5" ry="5.4" fill="url(#g-stone2)"/><ellipse cx="32" cy="20" rx="7" ry="4.2" fill="url(#g-stone)"/><path d="M20 37 Q30 34 42 37 M25 26.5 Q33 25 40 27" stroke="#fff" stroke-width="1.2" opacity=".25" fill="none"/>`),
  gru: svg('0 0 64 64', `${shadow(32, 58, 18)}<polygon points="30,38 10,24 13,22 33,35" fill="url(#g-paper2)" stroke="#bfae8e" stroke-width=".6"/><polygon points="10,24 6,30 13,26" fill="#cdbd9e"/><polygon points="33,36 16,7 37,32" fill="url(#g-paper)" stroke="#bfae8e" stroke-width=".6"/><polygon points="35,36 58,14 40,40" fill="url(#g-paper2)" stroke="#bfae8e" stroke-width=".6"/><polygon points="24,40 34,30 44,40 34,49" fill="url(#g-paper)" stroke="#bfae8e" stroke-width=".6"/><polygon points="42,40 60,32 44,44" fill="url(#g-paper2)" stroke="#bfae8e" stroke-width=".6"/><path d="M34 30 L34 49" stroke="#bfae8e" stroke-width=".6"/>`),
  goccia: svg('0 0 64 64', `${shadow(32, 59, 14)}<path d="M32 6 C40 21 49 30 49 41 A17 17 0 0 1 15 41 C15 30 24 21 32 6Z" fill="url(#g-drop)"/><ellipse cx="25" cy="39" rx="3.6" ry="7" fill="#fff" opacity=".65" transform="rotate(-18 25 39)"/><circle cx="38" cy="48" r="2" fill="#fff" opacity=".4"/>`),
  lanterna: svg('0 0 64 64', `${shadow(32, 60, 14)}<path d="M32 2 V9" stroke="#5a4a35" stroke-width="1.5"/><rect x="24" y="8" width="16" height="5" rx="1.5" fill="#3f3a33"/><rect x="15" y="12" width="34" height="39" rx="16" fill="url(#g-paper)" stroke="#cbb994"/><path d="M17 20 H47 M15.5 27 H48.5 M15.5 35 H48.5 M16 43 H48" stroke="#d8c8a6" stroke-width="1"/><circle cx="32" cy="31" r="6" fill="#c0573f" opacity=".9"/><circle cx="32" cy="31" r="2.6" fill="#fdf3e3"/><rect x="24" y="50" width="16" height="5" rx="1.5" fill="#3f3a33"/><path d="M32 55 V62" stroke="#c0573f" stroke-width="2"/>`),
  germoglio: svg('0 0 64 64', `<ellipse cx="32" cy="54" rx="20" ry="6" fill="#8b6a4b"/><ellipse cx="32" cy="52.5" rx="15" ry="3.5" fill="#a5835f"/><path d="M32 52 C32 42 31 36 32 30" stroke="#5f8a4e" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M32 33 C24 22 12 24 11 30 C17 37 27 37 32 33Z" fill="url(#g-leaf)"/><path d="M32 31 C38 18 52 17 54 23 C50 31 39 34 32 31Z" fill="url(#g-leaf2)"/>`),
  pennello: svg('0 0 64 64', `${shadow(30, 58, 16)}<path d="M50 6 L26 38" stroke="#8b5e3c" stroke-width="5" stroke-linecap="round"/><path d="M48.5 8 L45 13" stroke="#c9a15f" stroke-width="5.4"/><path d="M27 35 C21 40 14 46 10 56 C20 53 27 47 31 40Z" fill="#2f2c28"/><path d="M27 37 L31 40" stroke="#d6c39d" stroke-width="4"/><rect x="40" y="48" width="18" height="8" rx="2" fill="#3f3a33"/><rect x="42" y="50" width="14" height="4" rx="1" fill="#24211d"/>`),
  libro: svg('0 0 64 64', `${shadow(32, 58, 20)}<rect x="14" y="8" width="38" height="46" rx="3" fill="#efe6d3" stroke="#c9b893"/><rect x="11" y="6" width="38" height="46" rx="3" fill="#9a8b74"/><rect x="11" y="6" width="5" height="46" rx="2" fill="#7c6f5c"/><circle cx="32" cy="26" r="8" fill="none" stroke="#efe6d3" stroke-width="2" opacity=".8"/><circle cx="32" cy="26" r="2.5" fill="#efe6d3" opacity=".8"/>`),
  montagna: svg('0 0 64 64', `${shadow(32, 58, 24)}<path d="M4 54 L24 18 L36 36 L44 26 L60 54Z" fill="#9fb89a"/><path d="M24 18 L30 27 L26 26 L22 30 Z M44 26 L48 32 L44 31 L41 34Z" fill="#f4f0e6"/><path d="M4 54 L24 18 L20 54Z" fill="#7e9c79" opacity=".6"/><path d="M14 54 C26 48 18 44 30 40 C40 37 36 32 44 30" stroke="#f4ecd8" stroke-width="2.5" fill="none" stroke-linecap="round"/>`),
  tazza: svg('0 0 64 64', `${shadow(32, 56, 20)}<path d="M12 30 H52 C52 44 44 52 32 52 C20 52 12 44 12 30Z" fill="#c9b08c"/><ellipse cx="32" cy="30" rx="20" ry="5" fill="#8fae6a"/><ellipse cx="32" cy="30" rx="15" ry="3" fill="#a9c487"/><path d="M14 36 C24 39 40 39 50 36" stroke="#a88e68" stroke-width="1.2" fill="none"/><path d="M26 22 C23 18 29 15 26 10 M34 22 C31 17 37 14 34 8" stroke="#b9b2a5" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".7"/>`),
  casa: svg('0 0 64 64', `${shadow(32, 58, 22)}<rect x="16" y="32" width="32" height="22" fill="#efe6d3" stroke="#c9b893"/><path d="M30 54 V42 H38 V54" fill="#9a8b74"/><path d="M6 33 C16 30 22 24 32 16 C42 24 48 30 58 33 C48 33 16 33 6 33Z" fill="#4a4640"/><path d="M20 40 H27 V46 H20Z" fill="none" stroke="#9a8b74"/><path d="M32 16 V10" stroke="#4a4640" stroke-width="2"/>`),
  torii: svg('0 0 64 64', `${shadow(32, 58, 22)}<path d="M6 14 C20 17 44 17 58 14 L56 20 C42 22 22 22 8 20Z" fill="#b8553e"/><rect x="12" y="26" width="40" height="4" fill="#b8553e"/><rect x="17" y="20" width="5" height="36" fill="#a84b36"/><rect x="42" y="20" width="5" height="36" fill="#a84b36"/><rect x="30" y="20" width="4" height="7" fill="#a84b36"/>`),
  enso: svg('0 0 64 64', `<path d="M45 12 C30 4 10 14 9 33 C8 50 24 59 38 56 C51 53 58 40 55 28" fill="none" stroke="#2f2c28" stroke-width="5" stroke-linecap="round" filter="url(#f-brush)" opacity=".85"/>`),
  orologio: svg('0 0 64 64', `${shadow(32, 58, 18)}<circle cx="32" cy="32" r="22" fill="url(#g-paper)" stroke="#9a8b74" stroke-width="2"/><path d="M32 18 V32 L42 38" stroke="#4a4640" stroke-width="3" stroke-linecap="round" fill="none"/>`)
};

/* Kō: il piccolo personaggio di pietra con il germoglio */
function koSVG(pose = 'medita') {
  const face = pose === 'gioia'
    ? `<path d="M39 37 q4 -4.5 8 0 M53 37 q4 -4.5 8 0" stroke="#45423d" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M44.5 44 q5.5 7 11 0 z" fill="#6e4d46"/>`
    : pose === 'dorme'
      ? `<path d="M39 38 q4 2.5 8 0 M53 38 q4 2.5 8 0" stroke="#45423d" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M47 46 q3 1.5 6 0" stroke="#45423d" stroke-width="1.6" fill="none" stroke-linecap="round"/><text x="68" y="20" font-size="10" fill="#8a857a" font-family="serif">z</text><text x="75" y="12" font-size="7" fill="#8a857a" font-family="serif">z</text>`
      : `<path d="M39 37.5 q4 3 8 0 M53 37.5 q4 3 8 0" stroke="#45423d" stroke-width="1.9" fill="none" stroke-linecap="round"/><path d="M46 45 q4 3 8 0" stroke="#45423d" stroke-width="1.7" fill="none" stroke-linecap="round"/>`;
  const sprout = `<path d="M50 15 C50 11 50.5 8 51.5 4.5" stroke="#5f8a4e" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M51 8 C44 1.5 38.5 5 40.5 9 C44.5 11 48.5 10 51 8Z" fill="url(#g-leaf)"/><path d="M51.5 6 C57 -0.5 63.5 2 61.5 6.5 C58 9.5 54 9 51.5 6Z" fill="url(#g-leaf2)"/>`;
  const blush = `<circle cx="37" cy="43" r="3.4" fill="#e7ab9c" opacity=".45"/><circle cx="63" cy="43" r="3.4" fill="#e7ab9c" opacity=".45"/>`;
  const head = `<circle cx="50" cy="36" r="22" fill="url(#g-ko)"/>${sprout}${face}${blush}`;
  let body;
  if (pose === 'gioia') {
    body = `<path d="M31 64 C22 54 19 44 21 33" stroke="#959189" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M69 64 C78 54 81 44 79 33" stroke="#959189" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M30 100 C26 76 32 56 50 56 C68 56 74 76 70 100 Z" fill="url(#g-ko)"/><ellipse cx="40" cy="101" rx="9" ry="4" fill="#85827b"/><ellipse cx="60" cy="101" rx="9" ry="4" fill="#85827b"/>`;
  } else if (pose === 'saluta') {
    body = `<path d="M70 66 C79 58 82 48 80 38" stroke="#959189" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M30 100 C26 76 32 56 50 56 C68 56 74 76 70 100 Z" fill="url(#g-ko)"/><path d="M32 70 C28 78 30 86 34 90" stroke="#8a877f" stroke-width="8" fill="none" stroke-linecap="round"/><ellipse cx="40" cy="101" rx="9" ry="4" fill="#85827b"/><ellipse cx="60" cy="101" rx="9" ry="4" fill="#85827b"/>`;
  } else {
    body = `<ellipse cx="50" cy="96" rx="32" ry="10" fill="#8a877f"/><path d="M24 96 C20 72 30 54 50 54 C70 54 80 72 76 96 Z" fill="url(#g-ko)"/><ellipse cx="50" cy="83" rx="10" ry="6" fill="#a9a69e"/><path d="M33 70 C37 80 42 83 46 83 M67 70 C63 80 58 83 54 83" stroke="#8a877f" stroke-width="2" fill="none" opacity=".6"/>`;
  }
  return svg('0 0 100 110', `${shadow(50, 106, 30)}${body}${head}`, 'ko-svg ko-' + pose);
}

/* Giardino: bonsai (compiti completati in totale) */
const cloud = (cx, cy, s, dark) => `<g transform="translate(${cx} ${cy}) scale(${s})"><ellipse cx="0" cy="4" rx="17" ry="7" fill="${dark ? '#3f6a37' : '#4c7a42'}"/><ellipse cx="-8" cy="-1" rx="10" ry="7" fill="url(#g-leaf2)"/><ellipse cx="7" cy="-2" rx="11" ry="7.5" fill="url(#g-leaf)"/><ellipse cx="0" cy="-6" rx="8" ry="5.5" fill="url(#g-leaf)"/><ellipse cx="3" cy="-7" rx="4" ry="2" fill="#c4dcae" opacity=".55"/></g>`;
function bonsaiSVG(stage) {
  const pot = `${shadow(60, 95, 40)}<path d="M24 74 H96 L90 93 H30 Z" fill="url(#g-pot)"/><rect x="19" y="68" width="82" height="8" rx="3" fill="#6f8598"/><ellipse cx="60" cy="69" rx="38" ry="3.4" fill="#6b5240"/><rect x="33" y="92" width="8" height="3" fill="#4d5e6e"/><rect x="79" y="92" width="8" height="3" fill="#4d5e6e"/>`;
  let p = '';
  if (stage === 0) p = `<ellipse cx="60" cy="67" rx="9" ry="3" fill="#7d5f47"/><ellipse cx="60" cy="65.5" rx="3" ry="2" fill="#c9a26f"/>`;
  if (stage === 1) p = `<path d="M60 68 C60 60 59 56 60 51" stroke="#5f8a4e" stroke-width="2.4" fill="none"/><path d="M60 54 C53 45 44 47 44 51 C48 56 56 57 60 54Z" fill="url(#g-leaf)"/><path d="M60 52 C65 42 75 42 76 46 C73 52 65 55 60 52Z" fill="url(#g-leaf2)"/>`;
  if (stage === 2) p = `<path d="M60 68 C58 58 64 52 60 42 C58 36 62 32 61 28" stroke="#6f5038" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M61 46 C68 44 72 40 76 38" stroke="#6f5038" stroke-width="2" fill="none"/>${cloud(61, 27, .65)}${cloud(77, 37, .5, 1)}${cloud(50, 40, .45)}`;
  if (stage === 3) p = `<path d="M58 68 C52 58 66 52 58 42 C52 34 60 28 64 24" stroke="#6f5038" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="M59 44 C70 42 78 38 84 34 M57 50 C48 48 42 44 36 42" stroke="#6f5038" stroke-width="3" fill="none" stroke-linecap="round"/>${cloud(64, 22, .85)}${cloud(85, 32, .7, 1)}${cloud(36, 40, .7, 1)}`;
  if (stage >= 4) p = `<path d="M56 68 C46 58 70 52 58 42 C48 33 58 24 66 20" stroke="#6a4b33" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M58 44 C72 42 82 38 90 32 M55 52 C44 50 36 46 28 42 M62 30 C72 28 76 24 80 18" stroke="#6a4b33" stroke-width="3.6" fill="none" stroke-linecap="round"/>${cloud(64, 16, 1)}${cloud(90, 30, .85, 1)}${cloud(28, 38, .85, 1)}${cloud(80, 14, .6)}${cloud(46, 26, .6)}<ellipse cx="45" cy="67.5" rx="12" ry="2.6" fill="#7fa35c"/><ellipse cx="74" cy="67.5" rx="9" ry="2.2" fill="#8db469"/>`;
  return svg('0 0 120 100', pot + p, 'garden-svg');
}
/* Giardino: bambù (giorni di fila con almeno un compito completato) */
function caneSVG(x, base, h, w = 5) {
  let s = `<rect x="${x - w / 2}" y="${base - h}" width="${w}" height="${h}" rx="${w / 2}" fill="url(#g-bamboo)"/>`;
  for (let y = base - 12; y > base - h + 4; y -= 12) s += `<rect x="${x - w / 2 - .6}" y="${y}" width="${w + 1.2}" height="1.6" rx=".8" fill="#5d7d42"/>`;
  return s;
}
const bLeaf = (x, y, r, l = 12) => `<ellipse cx="${x}" cy="${y}" rx="${l}" ry="2.2" fill="url(#g-leaf2)" transform="rotate(${r} ${x - l} ${y})"/>`;
function bambooSVG(stage) {
  const box = `${shadow(60, 95, 44)}<rect x="14" y="76" width="92" height="17" rx="2" fill="url(#g-wood)"/><rect x="14" y="74" width="92" height="4" rx="1.5" fill="#8a6a4b"/><path d="M18 84 H102" stroke="#5b4330" stroke-width=".8" opacity=".5"/><ellipse cx="60" cy="75" rx="44" ry="2.4" fill="#6b5240"/>`;
  let p = '';
  if (stage === 0) p = `<path d="M54 75 C55 66 58 58 60 52 C62 58 65 66 66 75Z" fill="url(#g-shoot)"/><path d="M56 70 L64 66 M57 63 L63 60" stroke="#6d5a33" stroke-width="1"/>`;
  if (stage === 1) p = `<path d="M53 75 C54 52 58 32 60 18 C62 32 66 52 67 75Z" fill="url(#g-shoot)"/><path d="M55 64 L65 60 M56 52 L64 48 M57 40 L63 37 M58 30 L62 28" stroke="#6d5a33" stroke-width="1.1"/><path d="M44 75 C45 70 47 66 48 63 C49 66 51 70 52 75Z" fill="url(#g-shoot)"/>`;
  if (stage === 2) p = caneSVG(48, 75, 52) + caneSVG(60, 75, 64) + caneSVG(72, 75, 44) + bLeaf(48, 28, -20) + bLeaf(60, 16, 20) + bLeaf(60, 22, -160, 11) + bLeaf(72, 34, 25) + bLeaf(48, 36, -150, 10) + bLeaf(72, 40, -160, 10);
  if (stage >= 3) {
    p = [[24, 46], [34, 60], [44, 70], [54, 58], [64, 72], [74, 64], [84, 54], [96, 42]].map(([x, h]) => caneSVG(x, 75, h, 4.5)).join('');
    [[24, 32], [34, 18], [44, 8], [54, 20], [64, 6], [74, 14], [84, 24], [96, 36], [40, 26], [70, 30]].forEach(([x, y], i) => { p += bLeaf(x, y, i % 2 ? 25 : -25, 12) + bLeaf(x, y + 5, i % 2 ? -155 : 155, 10); });
    p += `<path d="M10 75 C30 72 90 72 110 75" stroke="#7fa35c" stroke-width="3" fill="none" opacity=".6"/>`;
  }
  return svg('0 0 120 100', box + p, 'garden-svg');
}
/* Giardino: lanterna (completamento della giornata, da 0 a 1) */
function lanternSVG(level) {
  level = Math.max(0, Math.min(1, level));
  return svg('0 0 100 110', `<circle cx="50" cy="56" r="${30 + level * 22}" fill="url(#g-glow)" opacity="${level}"/>${shadow(50, 106, 22)}
    <path d="M50 2 V14" stroke="#5a4a35" stroke-width="1.6"/><rect x="37" y="12" width="26" height="7" rx="2" fill="#3f3a33"/>
    <rect x="22" y="18" width="56" height="70" rx="27" fill="url(#g-paper)" stroke="#cbb994"/>
    <rect x="22" y="18" width="56" height="70" rx="27" fill="url(#g-lant)" opacity="${level * .95}"/>
    <path d="M25 31 H75 M22.5 44 H77.5 M22.5 58 H77.5 M23.5 72 H76.5" stroke="#cdb994" stroke-width="1.2" opacity=".8"/>
    <circle cx="50" cy="52" r="10" fill="#c0573f" opacity="${.55 + level * .4}"/><circle cx="50" cy="52" r="4" fill="#fdf3e3"/>
    <rect x="37" y="86" width="26" height="7" rx="2" fill="#3f3a33"/><path d="M50 93 V104" stroke="#c0573f" stroke-width="2.6"/>`, 'garden-svg');
}
/* Ensō che si riempie (percentuale 0-1) */
function ensoRing(pct, inner = '') {
  const r = 42, c = 2 * Math.PI * r;
  return `<div class="enso-ring">${svg('0 0 100 100', `<circle cx="50" cy="50" r="${r}" fill="none" stroke="#2f2c28" stroke-width="6" opacity=".08" filter="url(#f-brush)"/>
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="#5b7f4f" stroke-width="6.5" stroke-linecap="round" filter="url(#f-brush)" stroke-dasharray="${(c * Math.min(1, pct)).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-80 50 50)" class="enso-prog"/>`)}<div class="enso-in">${inner}</div></div>`;
}

/* disegni dalle tavole dell'utente (img/*.webp, ritagliati con _tavole/ritaglia.py) */
const ART_IMG = {};
const ART_PRONTE = ['ko-medita', 'ko-cuscino', 'ko-osserva', 'ko-pietre', 'ko-crea',
  'bonsai-0', 'bonsai-1', 'bonsai-2', 'bonsai-3', 'bonsai-4', 'bambu-0', 'bambu-1', 'bambu-2', 'bambu-3',
  'icona-foglia', 'icona-sassi', 'icona-gru', 'icona-goccia', 'icona-germoglio', 'icona-enso', 'icona-lanterna', 'icona-libro', 'icona-montagna',
  'icona-chochin', 'icona-pennello', 'icona-torii', 'icona-pagoda', 'icona-bonsai', 'icona-cielo', 'scena-percorso', 'scena-giardino', 'sabbia'];
ART_PRONTE.forEach(n => { ART_IMG[n] = `img/${n}.webp`; });
/* pose di Kō non ancora disegnate nel nuovo stile: si usa la più vicina */
const ART_ALIAS = { 'ko-gioia': 'ko-osserva', 'ko-saluta': 'ko-osserva', 'ko-gru': 'ko-osserva', 'ko-annaffia': 'ko-osserva', 'ko-dorme': 'ko-cuscino', 'ko-legge': 'ko-crea', 'ko-origami': 'ko-crea' };
/* icone nuove senza un disegno vettoriale: usano quello più simile se l'immagine manca */
Object.assign(ICON_SVG, { chochin: ICON_SVG.lanterna, pagoda: ICON_SVG.casa, bonsai: ICON_SVG.germoglio, cielo: ICON_SVG.gru });
/* sostituzione facoltativa: un PNG con lo stesso nome in img/ prende il posto del disegno */
const ART_NAMES = ['ko-gioia', 'ko-saluta', 'ko-dorme', ...Object.keys(ICON_SVG).map(k => 'icona-' + k)].filter(n => !ART_PRONTE.includes(n));
function probeArt(done) {
  let left = ART_NAMES.length, found = 0;
  ART_NAMES.forEach(n => { const i = new Image(); i.onload = () => { ART_IMG[n] = i.src; found++; if (!--left && found) done(); }; i.onerror = () => { if (!--left && found) done(); }; i.src = `img/${n}.png`; });
}
const artName = n => ART_IMG[n] ? n : (ART_ALIAS[n] && ART_IMG[ART_ALIAS[n]] ? ART_ALIAS[n] : null);
const imgOr = (name, fallback, cls = '') => { const n = artName(name); return n ? `<img src="${ART_IMG[n]}" alt="" class="art-img ${cls}" draggable="false">` : fallback; };
/* disegno grande per le pagine */
const pic = (name, cls = '') => imgOr(name, name.startsWith('ko-') ? koSVG(name.slice(3)) : (ICON_SVG[name.replace('icona-', '')] || koSVG('medita')), cls);
const icon = (name, cls = 'ic') => `<span class="${cls}">${imgOr('icona-' + name, ICON_SVG[name] || ICON_SVG.foglia)}</span>`;
const ko = (pose = 'medita', cls = 'ko') => `<span class="${cls}">${imgOr('ko-' + pose, koSVG(pose))}</span>`;
const bonsai = s => imgOr('bonsai-' + s, bonsaiSVG(s));
const bamboo = s => imgOr('bambu-' + s, bambooSVG(s));
/* la lanterna di carta si accende man mano che completi la giornata (0 = spenta, 1 = piena luce) */
function lantern(lv) {
  lv = Math.max(0, Math.min(1, lv || 0));
  if (!ART_IMG['icona-lanterna']) return lanternSVG(lv);
  const f = `sepia(${(0.25 - 0.25 * lv).toFixed(2)}) saturate(${(0.7 + 0.45 * lv).toFixed(2)}) brightness(${(0.96 + 0.1 * lv).toFixed(2)}) drop-shadow(0 0 ${Math.round(4 + 34 * lv)}px rgba(255,186,90,${(0.15 + 0.7 * lv).toFixed(2)}))`;
  return `<img src="${ART_IMG['icona-lanterna']}" alt="" class="art-img lanterna-img" style="filter:${f}" draggable="false">`;
}
