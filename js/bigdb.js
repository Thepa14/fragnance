// Grande base hors-ligne (~70 000 parfums Fragrantica + Parfumo, générée par tools/build_db.py).
// Chargée à la demande, puis gardée en cache par le service worker.
//  - matchText(texte lu sur l'étiquette) -> meilleur parfum ou null
//  - search(saisie de l'utilisateur)      -> liste de suggestions

import { normalize } from './notes.js';

const URL_DB = 'data/perfumes-db.json';

// Mots trop courants pour identifier un parfum.
const STOP = new Set(('eau de du des la le les l d of the and et pour for homme femme men women man woman '
  + 'parfum perfume toilette cologne edt edp edc extrait spray vaporisateur natural ml oz fl paris london '
  + 'new york limited edition collection intense').split(' '));

const GENDER = new Set(['homme', 'femme', 'men', 'women', 'man', 'woman', 'her', 'him', 'uomo', 'donna']);

let loading = null;
let db = null;

export function loadBigDb() {
  if (!loading) {
    loading = fetch(URL_DB)
      .then((r) => { if (!r.ok) throw new Error('Base introuvable'); return r.json(); })
      .then((raw) => { db = build(raw); return db; })
      .catch((e) => { loading = null; throw e; });
  }
  return loading;
}

export const bigDbSize = () => (db ? db.items.length : 0);

const tokenize = (s) => normalize(s).replace(/n°\s*(\d)/g, 'n°$1').replace(/[^a-z0-9°]+/g, ' ').split(' ').filter(Boolean);

function build(raw) {
  const brandTokens = raw.brands.map((b) => tokenize(b).filter((t) => !STOP.has(t)));
  const items = raw.p.map((p, id) => {
    const nameTokens = tokenize(p[1]);
    // Le nom de la marque répété dans le nom du parfum ne prouve rien (« Paco Rabanne pour Homme »).
    const own = new Set(brandTokens[p[0]]);
    return {
      id, brandIdx: p[0], name: p[1], conc: p[2], pop: p[3], layers: [p[4], p[5], p[6]], src: p[7],
      nameTokens, keyTokens: [...new Set(nameTokens.filter((t) => !STOP.has(t) && !own.has(t)))],
    };
  });
  // Index inversé : mot -> parfums (nom) et mot -> marques.
  const nameIndex = new Map();
  const df = new Map();
  for (const it of items) {
    for (const t of new Set(it.keyTokens)) {
      if (!nameIndex.has(t)) nameIndex.set(t, []);
      nameIndex.get(t).push(it.id);
      df.set(t, (df.get(t) || 0) + 1);
    }
  }
  const brandIndex = new Map();
  brandTokens.forEach((toks, b) => {
    for (const t of new Set(toks)) {
      if (!brandIndex.has(t)) brandIndex.set(t, []);
      brandIndex.get(t).push(b);
    }
  });
  const byBrand = new Map();
  for (const it of items) {
    if (!byBrand.has(it.brandIdx)) byBrand.set(it.brandIdx, []);
    byBrand.get(it.brandIdx).push(it.id);
  }
  // Vocabulaire classé par longueur pour la recherche approximative (fautes d'OCR).
  const vocab = new Map();
  for (const t of new Set([...nameIndex.keys(), ...brandIndex.keys()])) {
    if (t.length < 5) continue;
    if (!vocab.has(t.length)) vocab.set(t.length, []);
    vocab.get(t.length).push(t);
  }
  return { raw, items, brandTokens, nameIndex, brandIndex, byBrand, df, vocab, N: items.length };
}

function lev1(a, b) {
  // true si a et b diffèrent d'au plus une opération (insertion, suppression, substitution).
  if (a === b) return true;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (la > lb) i++; else if (lb > la) j++; else { i++; j++; }
  }
  return edits + (la - i) + (lb - j) <= 1;
}

/** Mots lus + corrections plausibles des fautes d'OCR. */
function expandWords(words) {
  const out = new Set(words);
  for (const w of words) {
    if (w.length < 5 || STOP.has(w) || db.nameIndex.has(w) || db.brandIndex.has(w)) continue;
    for (const len of [w.length - 1, w.length, w.length + 1]) {
      for (const t of db.vocab.get(len) || []) if (t[0] === w[0] && lev1(w, t)) out.add(t);
    }
  }
  return out;
}

const idf = (t) => Math.log(1 + db.N / (db.df.get(t) || 1));

/**
 * Note un parfum par rapport à un ensemble de mots.
 * `prefix` : le dernier mot tapé peut être incomplet (recherche manuelle).
 */
function scoreItem(it, words, brandsHit, prefix) {
  const has = (t) => words.has(t) || (prefix && t.startsWith(prefix));
  let total = 0, got = 0;
  for (const t of it.keyTokens) {
    const w = idf(t);
    total += w;
    if (has(t)) got += w;
  }
  const brand = brandsHit.get(it.brandIdx) || 0;
  // Parfum qui porte juste le nom de la marque : choisi seulement si rien de plus précis.
  if (!total) return brand >= 1 ? brand * 3 + 0.3 + Math.log10(1 + it.pop) * 0.1 : 0;
  const coverage = got / total;
  if (coverage < 0.5) return 0;
  // « pour Femme », « for Men »… absents de l'étiquette : sans doute une autre version.
  for (const t of it.nameTokens) if (GENDER.has(t)) got += words.has(t) ? 1.5 : -1.5;
  return got * coverage + brand * 3 + Math.log10(1 + it.pop) * 0.4 - (it.conc ? 0 : 0.05);
}

function brandsMatched(words, prefix) {
  const hit = new Map();
  db.brandTokens.forEach((toks, b) => {
    if (!toks.length) return;
    const matched = toks.filter((t) => words.has(t) || (prefix && t.startsWith(prefix)));
    if (!matched.length) return;
    // « Armani » suffit pour « Giorgio Armani » : un mot long de la marque compte comme la marque.
    const frac = matched.length / toks.length;
    hit.set(b, frac >= 1 ? 1 : (matched.some((t) => t.length >= 5) ? 0.9 : frac));
  });
  return hit;
}

function candidates(words, brandsHit, prefix) {
  const ids = new Set();
  for (const w of words) for (const id of db.nameIndex.get(w) || []) ids.add(id);
  if (prefix) {
    for (const [t, list] of db.nameIndex) if (t.startsWith(prefix)) for (const id of list) ids.add(id);
  }
  for (const [b, frac] of brandsHit) if (frac >= 0.9) for (const id of db.byBrand.get(b) || []) ids.add(id);
  return ids;
}

function concOf(words) {
  if (words.has('extrait')) return 'Extrait';
  if (words.has('toilette')) return 'EDT';
  if (words.has('cologne')) return 'EDC';
  if (words.has('eau') && words.has('parfum')) return 'EDP';
  return words.has('parfum') ? 'Parfum' : '';
}

/** Cherche le parfum correspondant au texte de l'étiquette. */
export function matchText(text) {
  if (!db) return null;
  // Mots de 1-2 lettres : surtout du bruit d'OCR (« ve », « ay »), sauf les numéros (« n°5 », « 212 »).
  const toks = tokenize(text);
  // L'OCR coupe parfois un mot en deux (« RAB ANNE ») : on essaie aussi les paires recollées.
  const glued = toks.slice(1).map((t, i) => toks[i] + t).filter((w) => w.length >= 6
    && (db.nameIndex.has(w) || db.brandIndex.has(w)));
  const words = expandWords([...toks.filter((w) => w.length >= 3 || /\d/.test(w)), ...glued]);
  const brandsHit = brandsMatched(words);
  const conc = concOf(words);
  let best = null, bestScore = 0;
  for (const id of candidates(words, brandsHit)) {
    const it = db.items[id];
    let s = scoreItem(it, words, brandsHit);
    if (s && conc && it.conc === conc) s += 0.5; // « Eau de parfum » lu sur l'étiquette
    if (s > bestScore) { bestScore = s; best = it; }
  }
  if (!best) return null;
  // Sans la marque, on exige un nom vraiment distinctif.
  const brandOk = (brandsHit.get(best.brandIdx) || 0) >= 0.9;
  const nameWeight = best.keyTokens.filter((t) => words.has(t)).reduce((a, t) => a + idf(t), 0);
  // Sans marque : un nom rare ET assez long (un petit mot comme « Anne » se lit dans n'importe quel bruit).
  const nameChars = best.keyTokens.filter((t) => words.has(t)).join('').length;
  if (!brandOk && (nameWeight < 9 || nameChars < 6)) return null;
  if (brandOk && best.keyTokens.length && nameWeight < 2) return null;
  return toPerfume(best);
}

/** Suggestions pour la recherche manuelle : chaque mot tapé doit se retrouver dans la marque ou le nom. */
export function search(query, limit = 8) {
  if (!db) return [];
  const toks = tokenize(query);
  if (!toks.length) return [];
  const prefix = query.slice(-1) !== ' ' ? toks.pop() : '';
  const words = new Set(toks);
  const brandsHit = brandsMatched(words, prefix);
  const scored = [];
  for (const id of candidates(words, brandsHit, prefix)) {
    const it = db.items[id];
    const bt = db.brandTokens[it.brandIdx];
    const all = new Set([...it.nameTokens, ...bt]);
    if (![...words].every((w) => all.has(w))) continue;
    if (prefix && ![...all].some((t) => t.startsWith(prefix))) continue;
    const typed = (t) => words.has(t) || (prefix && t.startsWith(prefix));
    const nameHit = it.keyTokens.filter(typed);
    const extra = it.keyTokens.length - nameHit.length;
    const s = nameHit.reduce((a, t) => a + idf(t), 0) + (bt.some(typed) ? 3 : 0)
      + Math.log10(1 + it.pop) * 0.6 - extra * 0.8;
    scored.push([s, it]);
  }
  scored.sort((a, b) => b[0] - a[0]);
  // Une seule ligne par nom (les éditions annuelles se répètent).
  const seen = new Set();
  const out = [];
  for (const [, it] of scored) {
    const k = `${it.brandIdx}|${normalize(it.name)}|${it.conc}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(toPerfume(it));
    if (out.length >= limit) break;
  }
  return out;
}

function decodeLayer(s) {
  if (!s) return [];
  return s.split(',').map((x) => {
    const [i, v] = x.split('.');
    return { name: db.raw.notes[parseInt(i, 36)], intensity: Number(v) + 1 };
  });
}

const SOURCE = { v: 'Base Fragrantica', f: 'Base Fragrantica', p: 'Base Parfumo' };

function toPerfume(it) {
  return {
    brand: db.raw.brands[it.brandIdx],
    name: it.conc ? `${it.name} · ${it.conc}` : it.name,
    confidence: 0.6,
    source: SOURCE[it.src] || 'Base hors-ligne',
    notes: { top: decodeLayer(it.layers[0]), heart: decodeLayer(it.layers[1]), base: decodeLayer(it.layers[2]) },
  };
}
