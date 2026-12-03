import { BottleDetector } from './detector.js';
import { identifyWithClaude, identifyWithOcr, searchAll, loadBigDb } from './identify.js';
import { noteVisual, noteImageTitle, noteImageUrl, normalize, LAYER_LABELS, LAYER_COLORS } from './notes.js';

const $ = (id) => document.getElementById(id);
const video = $('video');
const still = $('still');
const overlay = $('overlay');
const links = $('links');
const frameEl = $('bottle-frame');
const statusEl = $('status');
const scanBtn = $('btn-scan');
const panel = $('panel');

const LAYERS = ['top', 'heart', 'base'];
const MAX_AR_PER_LAYER = 4;

// ------------------------------------------------------------------ état
const store = {
  get(k, d) { try { const v = localStorage.getItem('fragnance.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('fragnance.' + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
};

const state = {
  source: video,          // video ou img
  perfume: null,          // { brand, name, notes, source, confidence }
  scanning: false,
  lastScanAt: 0,
  lostSince: 0,
  failCount: 0,           // scans automatiques ratés d'affilée
  stillSince: 0,          // depuis quand le téléphone ne bouge plus
  cards: [],              // { el, note, layer, size, x, y, tx, ty }
  screenBox: null,        // boîte du flacon lissée à l'écran
  // Lectures successives du même flacon : texte cumulé + votes par parfum (résultat stable).
  reading: { n: 0, text: '', votes: new Map(), locked: false },
  settings: {
    apiKey: store.get('apiKey', ''),
    autoScan: store.get('autoScan', true),
    showFrame: store.get('showFrame', true),
  },
};

const detector = new BottleDetector();

// ---------------------------------------------------------------- statut
let statusHoldUntil = 0;
function setStatus(text, kind = '', hold = 0) {
  if (!hold && performance.now() < statusHoldUntil) return;
  statusHoldUntil = hold ? performance.now() + hold : 0;
  $('status-text').textContent = text;
  statusEl.className = kind;
}

// ---------------------------------------------------------------- caméra
async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    setStatus('Caméra non disponible ici — importez une photo 🖼', 'err');
    return false;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
    video.srcObject = stream;
    await video.play();
    useSource(video);
    return true;
  } catch (e) {
    setStatus('Accès caméra refusé — importez une photo 🖼', 'err');
    return false;
  }
}

function useSource(el) {
  state.source = el;
  video.hidden = el !== video;
  still.hidden = el !== still;
  detector.reset();
  state.screenBox = null;
}

function sourceSize() {
  const s = state.source;
  return s === video ? { w: video.videoWidth, h: video.videoHeight } : { w: still.naturalWidth, h: still.naturalHeight };
}

function sourceReady() {
  const s = state.source;
  return s === video ? video.readyState >= 2 && video.videoWidth > 0 : still.complete && still.naturalWidth > 0;
}

/** Transforme une boîte en pixels source vers les pixels écran (object-fit: cover). */
function toScreen(box) {
  const { w: sw, h: sh } = sourceSize();
  const vw = innerWidth, vh = innerHeight;
  const k = Math.max(vw / sw, vh / sh);
  const ox = (vw - sw * k) / 2, oy = (vh - sh * k) / 2;
  return { x: box.x * k + ox, y: box.y * k + oy, w: box.w * k, h: box.h * k };
}

/** Inverse de toScreen. */
function toSource(b) {
  const { w: sw, h: sh } = sourceSize();
  const vw = innerWidth, vh = innerHeight;
  const k = Math.max(vw / sw, vh / sh);
  const ox = (vw - sw * k) / 2, oy = (vh - sh * k) / 2;
  return { x: (b.x - ox) / k, y: (b.y - oy) / k, w: b.w / k, h: b.h / k };
}

function defaultScreenBox() {
  const vw = innerWidth, vh = innerHeight;
  const w = Math.min(vw * 0.38, 260), h = Math.min(vh * 0.36, 320);
  return { x: (vw - w) / 2, y: (vh - h) / 2 - 10, w, h };
}

// ------------------------------------------------------- capture d'image
function captureCanvas(box, maxSide = 1024) {
  const { w: sw, h: sh } = sourceSize();
  let r = { x: 0, y: 0, w: sw, h: sh };
  if (box) {
    const padX = box.w * 0.25, padY = box.h * 0.15;
    r.x = Math.max(0, box.x - padX); r.y = Math.max(0, box.y - padY);
    r.w = Math.min(sw - r.x, box.w + padX * 2); r.h = Math.min(sh - r.y, box.h + padY * 2);
  }
  const scale = Math.min(1, maxSide / Math.max(r.w, r.h));
  const c = document.createElement('canvas');
  c.width = Math.round(r.w * scale); c.height = Math.round(r.h * scale);
  c.getContext('2d').drawImage(state.source, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  return { canvas: c, rect: r };
}

// --------------------------------------------------------- identification
async function scan(manual = false) {
  if (state.scanning || !sourceReady()) return;
  state.scanning = true;
  state.lastScanAt = performance.now();
  scanBtn.classList.add('busy');
  frameEl.classList.add('scanning');
  const confirming = !!state.perfume && !manual;
  setStatus(confirming ? 'Vérification…' : 'Analyse du flacon…', 'busy', 60000);

  // Scan manuel sans flacon détecté : on analyse toute l'image.
  const { canvas, rect } = captureCanvas(detector.box);
  const R = state.reading;
  let result = null;
  let error = null;
  try {
    if (state.settings.apiKey) {
      try {
        result = await (window.fragnance.mockClaude || identifyWithClaude)(canvas.toDataURL('image/jpeg', 0.85).split(',')[1], state.settings.apiKey);
      } catch (e) {
        error = e;
        console.warn('Claude :', e);
      }
    }
    if (!result && (!state.settings.apiKey || error)) {
      setStatus('Lecture de l\'étiquette…', 'busy', 60000);
      // Plus de pixels pour l'OCR que pour Claude.
      const big = captureCanvas(detector.box, 1600).canvas;
      const ocr = await identifyWithOcr(big, R.text);
      R.text = (R.text + '\n' + ocr.text).slice(-4000);
      result = ocr.match;
    }
  } catch (e) {
    error = e;
    console.warn(e);
  }

  state.scanning = false;
  scanBtn.classList.remove('busy');
  frameEl.classList.remove('scanning');

  if (result) {
    state.failCount = 0;
    // Claude indique où se trouve le flacon : on amorce le suivi dessus.
    if (result.box) {
      const { w: sw, h: sh } = sourceSize();
      detector.anchor(state.source, sw, sh, {
        x: rect.x + result.box.x * rect.w, y: rect.y + result.box.y * rect.h,
        w: result.box.w * rect.w, h: result.box.h * rect.h,
      });
    } else if (!detector.box && state.source === video) {
      // Pas de position connue : on suit ce qui est dans le viseur.
      const { w: sw, h: sh } = sourceSize();
      detector.anchor(state.source, sw, sh, toSource(defaultScreenBox()));
    }
    R.n++;
    const winner = vote(result);
    if (!state.perfume || winner.key !== keyOf(state.perfume)) showPerfume(winner.perfume);
    const sure = winner.count >= 2 ? ` · confirmé ${winner.count}×` : '';
    setStatus(`${state.perfume.source} · ${countNotes(state.perfume)} notes${sure}`, 'ok', 3000);
  } else if (confirming) {
    R.n++;
    setStatus('', '', 0);
  } else if (!manual && ++state.failCount >= 3) {
    setStatus('Aucun parfum reconnu — appuyez sur Scanner', '', 5000);
  } else if (error && state.settings.apiKey) {
    setStatus('Erreur : ' + shortError(error), 'err', 5000);
  } else {
    setStatus(state.settings.apiKey
      ? 'Parfum non reconnu — rapprochez-vous de l\'étiquette'
      : 'Étiquette illisible — essayez la recherche 🔍', manual ? 'err' : '', 4000);
  }
}

function shortError(e) {
  const m = (e && (e.message || String(e))) || 'inconnue';
  if (/401|authentication/i.test(m)) return 'clé API invalide';
  if (/fetch|network/i.test(m)) return 'pas de connexion';
  return m.slice(0, 60);
}

const keyOf = (p) => normalize(`${p.brand}|${p.name}`);

/**
 * Ajoute un résultat aux votes du flacon en cours et renvoie le parfum le plus souvent trouvé.
 * À égalité, le parfum déjà affiché reste : l'écran ne change plus à chaque scan.
 */
function vote(p) {
  const votes = state.reading.votes;
  const k = keyOf(p);
  const v = votes.get(k) || { key: k, perfume: p, count: 0 };
  v.count++;
  v.perfume = p;
  votes.set(k, v);
  const current = state.perfume && votes.get(keyOf(state.perfume));
  let best = current || v;
  for (const x of votes.values()) if (x.count > best.count) best = x;
  return best;
}

function resetReading() {
  state.reading = { n: 0, text: '', votes: new Map(), locked: false };
}

const countNotes = (p) => LAYERS.reduce((n, l) => n + p.notes[l].length, 0);

// ------------------------------------------------------------ affichage
function tileHTML(note, layer) {
  const v = noteVisual(note.name, layer);
  const inner = v.emoji ? `<span class="emo">${v.emoji}</span>` : `<span class="letter">${escapeHTML(note.name.charAt(0))}</span>`;
  const title = noteImageTitle(note.name);
  const photo = title ? `<img class="photo" alt="" data-wiki="${escapeHTML(title)}" />` : '';
  return { color: v.color, inner: `<span class="bg"></span>${inner}${photo}` };
}

/** Remplace l'emoji par la vraie photo dès qu'elle est chargée (sinon l'emoji reste). */
function loadPhotos(root) {
  for (const img of root.querySelectorAll('img.photo[data-wiki]')) {
    const title = img.dataset.wiki;
    img.removeAttribute('data-wiki');
    noteImageUrl(title).then((url) => {
      if (!url) return;
      img.onload = () => img.closest('.tile')?.classList.add('has-photo');
      img.src = url;
    });
  }
}

function escapeHTML(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function showPerfume(p) {
  state.perfume = p;
  state.lostSince = 0;
  $('perfume-brand').textContent = p.brand;
  $('perfume-name').textContent = p.name;
  buildCards();
  renderPanel();
}

function clearPerfume() {
  state.perfume = null;
  resetReading();
  $('perfume-brand').textContent = '';
  $('perfume-name').textContent = 'Visez un flacon';
  for (const c of state.cards) c.el.remove();
  state.cards = [];
  links.innerHTML = '';
}

function sizeFor(intensity) {
  // Taille de base (avant ajustement à la place disponible) : discrète mais lisible.
  const vmin = Math.min(innerWidth, innerHeight);
  const min = Math.max(34, vmin * 0.09), max = Math.max(60, vmin * 0.18);
  return Math.round(min + (max - min) * (intensity - 1) / 9);
}

function buildCards() {
  for (const c of state.cards) c.el.remove();
  state.cards = [];
  const start = state.screenBox || defaultScreenBox();
  for (const layer of LAYERS) {
    const notes = state.perfume.notes[layer].slice(0, MAX_AR_PER_LAYER);
    notes.forEach((note, i) => {
      const el = document.createElement('div');
      el.className = 'note';
      const size = sizeFor(note.intensity);
      const t = tileHTML(note, layer);
      el.style.setProperty('--s', size + 'px');
      el.style.setProperty('--c', t.color);
      el.innerHTML = `<div class="tile">${t.inner}<span class="lvl">${note.intensity}</span></div>`
        + `<div class="label">${escapeHTML(note.name)}</div>`;
      el.querySelector('.tile').style.setProperty('--c', t.color);
      el.querySelector('.tile').style.boxShadow = `0 6px 18px rgba(0,0,0,.35), inset 0 0 0 3px ${LAYER_COLORS[layer]}`;
      overlay.appendChild(el);
      loadPhotos(el);
      const card = {
        el, note, layer, size, index: i, count: notes.length,
        x: start.x + start.w / 2 - size / 2, y: start.y + start.h / 2 - size / 2, tx: 0, ty: 0,
      };
      state.cards.push(card);
      setTimeout(() => el.classList.add('show'), 60 * state.cards.length);
    });
  }
}

/**
 * Place les carrés autour du flacon : tête au-dessus, cœur sur les côtés, fond en dessous.
 * Puis quelques itérations de relaxation pour éviter les chevauchements et rester à l'écran.
 */
/**
 * Disposition « étagères » : chaque famille est une rangée de carrés posée sur un trait,
 * qui se prolonge en diagonale jusqu'au flacon.
 *   notes de tête : en haut à gauche ; notes de cœur : à droite ; notes de fond : en bas à gauche.
 * Tous les carrés sont réduits du même facteur jusqu'à ce que les trois rangées tiennent.
 */
function layoutCards(B) {
  const cards = state.cards;
  if (!cards.length) return;
  const vw = innerWidth, vh = innerHeight;
  const PAD = 10, GAP = 8, LABEL = 34, LABEL_MAX = 92, RISE = 26; // RISE : hauteur mini de la diagonale
  const top = 112, bottom = vh - 128;
  const maxRowW = vw * 0.46;

  const byLayer = { top: [], heart: [], base: [] };
  for (const c of cards) {
    if (!c.labelW) c.labelW = c.el.querySelector('.label').offsetWidth || 0;
    byLayer[c.layer].push(c);
  }
  const desc = (a, b) => b.note.intensity - a.note.intensity;
  for (const l of LAYERS) byLayer[l].sort(desc);           // de la plus forte à la plus faible

  const cellW = (c, k) => Math.max(sizeFor(c.note.intensity) * k, Math.min(c.labelW, LABEL_MAX));
  // Rangées d'au plus ~la moitié de l'écran ; au-delà, la famille passe sur 2 lignes.
  const rowsOf = (list, k) => {
    const rows = [];
    let row = null;
    for (const c of list) {
      const w = cellW(c, k);
      if (!row || row.w + GAP + w > maxRowW) { row = { items: [], w: -GAP, h: 0 }; rows.push(row); }
      row.items.push(c);
      row.w += GAP + w;
      row.h = Math.max(row.h, sizeFor(c.note.intensity) * k);
    }
    // Lignes équilibrées (2 + 2 plutôt que 3 + 1) quand ça tient.
    if (rows.length > 1) {
      const per = Math.ceil(list.length / rows.length);
      const even = [];
      for (let i = 0; i < list.length; i += per) {
        const items = list.slice(i, i + per);
        even.push({ items, w: items.reduce((t, c) => t + cellW(c, k), 0) + GAP * (items.length - 1),
          h: Math.max(...items.map((c) => sizeFor(c.note.intensity) * k)) });
      }
      if (even.length === rows.length && even.every((r) => r.w <= maxRowW)) return even;
    }
    return rows;
  };
  // Hauteur d'une famille (carrés + noms), posée sur son trait.
  const blockH = (rows) => rows.reduce((t, r) => t + r.h + LABEL, 0) + (rows.length - 1) * GAP;
  const fitsK = (k) => {
    const R = Object.fromEntries(LAYERS.map((l) => [l, rowsOf(byLayer[l], k)]));
    const h = (l) => (byLayer[l].length ? blockH(R[l]) : 0);
    const left = h('top') + h('base') + (byLayer.top.length && byLayer.base.length ? RISE * 2 : 0);
    return left <= bottom - top && h('heart') <= bottom - top
      && LAYERS.every((l) => R[l].every((r) => r.w <= maxRowW + 0.5));
  };
  let k = 1;
  while (k > 0.45 && !fitsK(k)) k -= 0.04;
  const R = Object.fromEntries(LAYERS.map((l) => [l, rowsOf(byLayer[l], k)]));
  const H = (l) => blockH(R[l]);

  // Hauteur des traits : près de la partie du flacon concernée. À gauche, tête et fond ne se
  // chevauchent pas ; le cœur, seul à droite, est libre.
  const clampY = (y, l) => Math.min(Math.max(y, top + H(l)), bottom);
  const shelf = {};
  if (byLayer.top.length) shelf.top = clampY(B.y + B.h * 0.25, 'top');
  if (byLayer.base.length) {
    shelf.base = clampY(Math.max(B.y + B.h, (shelf.top ?? top) + RISE * 2 + H('base')), 'base');
    if (shelf.top !== undefined && shelf.base - H('base') < shelf.top + RISE * 2) {
      shelf.top = Math.max(top + H('top'), shelf.base - H('base') - RISE * 2);
    }
  }
  if (byLayer.heart.length) shelf.heart = clampY(B.y + B.h * 0.6, 'heart');

  state.shelves = [];
  for (const l of LAYERS) {
    if (!byLayer[l].length) continue;
    const right = l === 'heart';
    let y = shelf[l] - H(l);
    let widest = 0;
    for (const r of R[l]) {
      widest = Math.max(widest, r.w);
      let x = right ? vw - PAD - r.w : PAD;
      for (const c of r.items) {
        const sz = Math.round(sizeFor(c.note.intensity) * k);
        if (sz !== c.size) { c.size = sz; c.el.style.setProperty('--s', sz + 'px'); }
        const w = cellW(c, k);
        c.tx = x + (w - sz) / 2;
        c.ty = y + r.h - sz; // carrés alignés par le bas, nom dessous
        x += w + GAP;
      }
      y += r.h + LABEL + GAP;
    }
    // Trait : du bord de l'écran au bout de la rangée, puis diagonale jusqu'au flacon.
    const sy = shelf[l];
    const end = right ? vw - PAD - widest - 8 : PAD + widest + 8;
    const ax = right ? Math.max(Math.min(end - 18, B.x + B.w * 0.9), B.x + B.w * 0.5)
      : Math.min(Math.max(end + 18, B.x + B.w * 0.1), B.x + B.w * 0.5);
    const ay = { top: B.y + B.h * 0.32, heart: B.y + B.h * 0.5, base: B.y + B.h * 0.72 }[l];
    state.shelves.push({ layer: l, pts: [[right ? vw : 0, sy], [end, sy], [ax, ay]] });
  }
}

function render() {
  requestAnimationFrame(render);
  const now = performance.now();

  // Boîte du flacon à l'écran (lissée).
  let target = null;
  if (detector.box && sourceReady()) target = toScreen(detector.box);
  if (target) {
    if (!state.screenBox) state.screenBox = { ...target };
    else for (const k of ['x', 'y', 'w', 'h']) state.screenBox[k] += (target[k] - state.screenBox[k]) * 0.25;
    state.lostSince = 0;
  } else if (state.perfume && state.source === video) {
    if (!state.lostSince) state.lostSince = now;
    // Flacon perdu depuis longtemps : on prépare un nouveau scan.
    if (now - state.lostSince > 4000 && state.settings.autoScan) { clearPerfume(); state.screenBox = null; }
  }

  const B = target ? state.screenBox : (state.screenBox || defaultScreenBox());

  // Cadre de suivi.
  const showFrame = state.settings.showFrame && (target || !state.perfume);
  frameEl.hidden = !showFrame;
  frameEl.classList.toggle('reticle', !target);
  if (showFrame) {
    Object.assign(frameEl.style, { left: B.x + 'px', top: B.y + 'px', width: B.w + 'px', height: B.h + 'px' });
  }

  // Carrés de notes.
  if (state.cards.length) {
    layoutCards(B);
    for (const c of state.cards) {
      c.x += (c.tx - c.x) * 0.2;
      c.y += (c.ty - c.y) * 0.2;
      c.el.style.transform = `translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px)`;
    }
    // Étagères : trait horizontal sous les carrés + diagonale jusqu'au flacon.
    let svg = '';
    for (const sh of state.shelves || []) {
      const pts = sh.pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
      const [ax, ay] = sh.pts[sh.pts.length - 1];
      svg += `<polyline class="halo" points="${pts}"/><polyline class="${sh.layer}" points="${pts}"/><circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="3.5"/>`;
    }
    links.innerHTML = svg;
  }

  // Scan automatique quand le flacon est stable.
  // Scan automatique : flacon suivi et stable, ou téléphone immobile.
  if (detector.sceneMotion > 14) state.failCount = 0;           // l'utilisateur vise autre chose
  if (detector.sceneMotion < 5) { if (!state.stillSince) state.stillSince = now; } else state.stillSince = 0;
  const steady = (detector.box && detector.stableFor(now) > 900) || (state.stillSince && now - state.stillSince > 1200);
  if (state.settings.autoScan && !state.perfume && !state.scanning && steady && sourceReady()
      && state.failCount < 3 && now - state.lastScanAt > 5000) {
    scan(false);
  }
  // Parfum trouvé : encore 2 lectures pour confirmer (vote), tant que le flacon reste en vue.
  else if (state.settings.autoScan && state.perfume && !state.reading.locked && state.reading.n < 3
      && state.source === video && !state.scanning && steady && target && now - state.lastScanAt > 2500) {
    scan(false);
  }
}

// ---------------------------------------------------- boucle de détection
async function detectLoop() {
  if (sourceReady()) {
    const { w, h } = sourceSize();
    try { await detector.detect(state.source, w, h); } catch (e) { console.warn(e); }
    if (!state.perfume && !state.scanning) {
      setStatus(detector.box ? 'Flacon détecté — ne bougez plus…' : 'Placez le flacon dans le viseur', detector.box ? 'busy' : '');
    }
  }
  // Une photo fixe n'a besoin que de quelques passes.
  setTimeout(detectLoop, state.source === video ? 70 : 400);
}

// ------------------------------------------------------------- panneau
function renderPanel() {
  const p = state.perfume;
  const box = $('panel-content');
  if (!p) { box.innerHTML = '<div class="panel-empty">Scannez un flacon pour voir sa pyramide olfactive.</div>'; return; }
  let html = '';
  for (const layer of LAYERS) {
    const notes = p.notes[layer];
    if (!notes.length) continue;
    html += `<div class="tier"><h3>${LAYER_LABELS[layer]}</h3><div class="items">`;
    for (const n of notes) {
      const t = tileHTML(n, layer);
      const s = Math.round(36 + (100 - 36) * (n.intensity - 1) / 9);
      html += `<div class="item"><div class="tile" style="--s:${s}px;--c:${t.color}">${t.inner}</div><span>${escapeHTML(n.name)}</span></div>`;
    }
    html += '</div></div>';
  }
  html += `<div class="panel-meta">${escapeHTML(p.brand)} — ${escapeHTML(p.name)} · source : ${escapeHTML(p.source)}`
    + `<br>Taille des carrés = intensité de la note (1 à 10)</div>`;
  box.innerHTML = html;
  loadPhotos(box);
}

function togglePanel(open = !panel.classList.contains('open')) {
  panel.classList.toggle('open', open);
  panel.setAttribute('aria-hidden', String(!open));
}

// ------------------------------------------------------------ réglages
function openSettings() {
  $('api-key').value = state.settings.apiKey;
  $('auto-scan').checked = state.settings.autoScan;
  $('show-frame').checked = state.settings.showFrame;
  $('settings').showModal();
}

$('settings').addEventListener('close', () => {
  if ($('settings').returnValue !== 'save') return;
  state.settings.apiKey = $('api-key').value.trim();
  state.settings.autoScan = $('auto-scan').checked;
  state.settings.showFrame = $('show-frame').checked;
  store.set('apiKey', state.settings.apiKey);
  store.set('autoScan', state.settings.autoScan);
  store.set('showFrame', state.settings.showFrame);
  setStatus(state.settings.apiKey ? 'Clé enregistrée — reconnaissance complète' : 'Mode base locale', 'ok', 2500);
});

// ------------------------------------------------------------ recherche
const searchEl = $('search');
const searchInput = $('search-input');
const searchResults = $('search-results');
let searchFound = [];

function openSearch() {
  searchEl.hidden = false;
  togglePanel(false);
  searchInput.value = '';
  searchResults.innerHTML = '<li class="empty">Chargement de la base…</li>';
  searchInput.focus();
  loadBigDb().then(() => renderSearch()).catch(() => {
    searchResults.innerHTML = '<li class="empty">Base indisponible hors connexion.</li>';
  });
}

function closeSearch() { searchEl.hidden = true; searchInput.blur(); }

function renderSearch() {
  const q = searchInput.value;
  if (!q.trim()) {
    searchResults.innerHTML = '<li class="empty">Tapez le nom ou la marque, par ex. « Sauvage » ou « Chanel N°5 ».</li>';
    return;
  }
  searchFound = searchAll(q, 12);
  if (!searchFound.length) { searchResults.innerHTML = '<li class="empty">Aucun parfum trouvé.</li>'; return; }
  searchResults.innerHTML = searchFound.map((p, i) => {
    const preview = [...p.notes.top, ...p.notes.heart, ...p.notes.base]
      .sort((a, b) => b.intensity - a.intensity).slice(0, 5).map((n) => n.name).join(', ');
    return `<li data-i="${i}"><span class="b">${escapeHTML(p.brand)}</span>`
      + `<span class="n">${escapeHTML(p.name)}</span><span class="s">${escapeHTML(preview)}</span></li>`;
  }).join('');
}

searchInput.addEventListener('input', renderSearch);
searchResults.addEventListener('click', (e) => {
  const li = e.target.closest('li[data-i]');
  if (!li) return;
  const p = searchFound[Number(li.dataset.i)];
  closeSearch();
  clearPerfume();
  // Le flacon devant la caméra devient l'ancre des carrés.
  if (!detector.box && sourceReady()) {
    const { w: sw, h: sh } = sourceSize();
    detector.anchor(state.source, sw, sh, toSource(defaultScreenBox()));
  }
  showPerfume({ ...p, source: p.source + ' (recherche)' });
  state.reading.locked = true; // choisi à la main : les scans automatiques n'y touchent plus
  setStatus(`${p.source} · ${countNotes(p)} notes`, 'ok', 3000);
});
$('search-close').addEventListener('click', closeSearch);
$('btn-search').addEventListener('click', openSearch);

// ------------------------------------------------------------- événements
$('btn-settings').addEventListener('click', openSettings);
$('btn-panel').addEventListener('click', () => togglePanel());
// Fermer la pyramide : bouton ✕, barre du haut, glisser vers le bas, ou toucher l'image derrière.
$('panel-close').addEventListener('click', () => togglePanel(false));
panel.querySelector('.grab').addEventListener('click', () => togglePanel(false));
{
  let startY = null, dy = 0;
  panel.addEventListener('touchstart', (e) => {
    // Glisser depuis le haut du panneau, ou n'importe où quand son contenu est en haut.
    if (!panel.classList.contains('open')) return;
    if (panel.scrollTop > 0 && !e.target.closest('.panel-head')) return;
    startY = e.touches[0].clientY; dy = 0;
  }, { passive: true });
  panel.addEventListener('touchmove', (e) => {
    if (startY === null) return;
    dy = e.touches[0].clientY - startY;
    if (dy <= 0) { panel.style.transform = ''; panel.classList.remove('dragging'); return; }
    panel.classList.add('dragging');
    panel.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  const end = () => {
    if (startY === null) return;
    panel.classList.remove('dragging');
    panel.style.transform = '';
    if (dy > 70) togglePanel(false);
    startY = null;
  };
  panel.addEventListener('touchend', end);
  panel.addEventListener('touchcancel', end);
}
$('stage').addEventListener('click', (e) => {
  if (panel.classList.contains('open') && !panel.contains(e.target) && !e.target.closest('#actions, #topbar, dialog')) {
    togglePanel(false);
  }
});
scanBtn.addEventListener('click', () => { clearPerfume(); togglePanel(false); scan(true); });

$('file').addEventListener('change', (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  still.onload = () => {
    if (video.srcObject) video.srcObject.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
    useSource(still);
    clearPerfume();
    setStatus('Photo chargée — recherche du flacon…', 'busy');
    // Laisse le détecteur trouver le flacon, puis scanne.
    setTimeout(() => scan(true), 300);
  };
  still.src = url;
  e.target.value = '';
});

addEventListener('resize', () => {
  for (const c of state.cards) {
    c.size = sizeFor(c.note.intensity);
    c.el.style.setProperty('--s', c.size + 'px');
  }
});

// Expose quelques fonctions pour les tests et le débogage.
window.fragnance = { state, showPerfume, scan, detector };

// --------------------------------------------------------------- départ
(async function init() {
  renderPanel();
  requestAnimationFrame(render);
  setStatus('Ouverture de la caméra…', 'busy');
  const camOk = await startCamera();
  detectLoop();
  if (camOk) setStatus('Chargement du détecteur de flacon…', 'busy');
  try {
    await detector.load();
    if (!state.perfume) setStatus(camOk ? 'Placez le flacon dans le viseur' : 'Importez une photo de flacon 🖼', camOk ? '' : 'err');
  } catch (e) {
    console.warn(e);
    setStatus('Détecteur indisponible — utilisez le viseur', 'err', 3000);
  }
  // Prépare la grande base hors-ligne pour les scans sans clé et la recherche.
  loadBigDb().catch((e) => console.warn('Base locale :', e));
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
