// Identification du parfum à partir d'une image du flacon.
//  1. Avec une clé API : Claude (vision) reconnaît le flacon et renvoie la pyramide olfactive.
//  2. Sans clé : OCR de l'étiquette (Tesseract.js) + recherche dans les bases locales
//     (base choisie à la main avec intensités soignées, puis grande base Fragrantica + Parfumo).

import { PERFUMES } from './perfumes.js';
import { normalize } from './notes.js';
import { loadBigDb, matchText as matchBig, search as searchBig } from './bigdb.js';

const SDK_URL = 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.9.0/+esm';
const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';
const MODEL = 'claude-opus-5-5';

const noteList = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Nom de la note en français (ex. « Bergamote », « Fève tonka »).' },
      intensity: { type: 'integer', description: 'Présence de la note dans le parfum porté, de 1 (discrète) à 10 (dominante).' },
    },
    required: ['name', 'intensity'],
    additionalProperties: false,
  },
};

const SCHEMA = {
  type: 'object',
  properties: {
    identified: { type: 'boolean', description: 'true seulement si un flacon de parfum précis est reconnu.' },
    brand: { type: 'string' },
    name: { type: 'string', description: 'Nom exact du parfum, avec la concentration si visible (EDT, EDP, Extrait…).' },
    confidence: { type: 'number', description: 'Confiance de 0 à 1 dans l\'identification.' },
    bottle_box: {
      type: 'object',
      description: 'Rectangle englobant le flacon dans l\'image, en fractions de la largeur / hauteur (0 à 1). Zéros si aucun flacon.',
      properties: { x: { type: 'number' }, y: { type: 'number' }, w: { type: 'number' }, h: { type: 'number' } },
      required: ['x', 'y', 'w', 'h'],
      additionalProperties: false,
    },
    notes: {
      type: 'object',
      properties: { top: noteList, heart: noteList, base: noteList },
      required: ['top', 'heart', 'base'],
      additionalProperties: false,
    },
  },
  required: ['identified', 'brand', 'name', 'confidence', 'bottle_box', 'notes'],
  additionalProperties: false,
};

const PROMPT = `Tu es un expert en parfumerie. L'image vient de la caméra d'un téléphone qui filme un flacon de parfum.
1. Identifie le parfum (marque + nom) grâce à l'étiquette, la forme du flacon, le bouchon et la couleur du jus.
2. Donne sa pyramide olfactive officielle : notes de tête, de cœur et de fond, noms en français.
3. Donne le rectangle englobant du flacon (bottle_box), bouchon compris, en fractions de l'image.
4. Pour chaque note, estime son intensité de 1 à 10 : à quel point on la sent vraiment quand on porte ce parfum (10 = note signature dominante).
Limite-toi aux notes réellement publiées pour ce parfum (au plus 6 par étage), triées de la plus forte à la plus faible.
Si aucun flacon de parfum n'est visible ou si tu ne peux pas l'identifier, renvoie identified=false, des chaînes vides et des listes vides.`;

let clientPromise = null;
let clientKey = null;

async function getClient(apiKey) {
  if (!clientPromise || clientKey !== apiKey) {
    clientKey = apiKey;
    clientPromise = import(SDK_URL).then(({ default: Anthropic }) => new Anthropic({
      apiKey,
      // La clé appartient à l'utilisateur et reste sur son propre appareil.
      dangerouslyAllowBrowser: true,
    }));
  }
  return clientPromise;
}

/** Identification par Claude. `jpegBase64` = image sans le préfixe data:. */
export async function identifyWithClaude(jpegBase64, apiKey) {
  const client = await getClient(apiKey);
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpegBase64 } },
        { type: 'text', text: PROMPT },
      ],
    }],
  });

  if (response.stop_reason === 'refusal') throw new Error('Requête refusée par le modèle.');
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const data = JSON.parse(text);
  if (!data.identified) return null;
  return {
    brand: data.brand,
    name: data.name,
    confidence: data.confidence,
    box: validBox(data.bottle_box),
    source: 'Claude',
    notes: sanitizeNotes(data.notes),
  };
}

function validBox(b) {
  if (!b) return null;
  const x = Math.max(0, Math.min(1, b.x)), y = Math.max(0, Math.min(1, b.y));
  const w = Math.min(1 - x, b.w), h = Math.min(1 - y, b.h);
  return w > 0.03 && h > 0.03 ? { x, y, w, h } : null;
}

function sanitizeNotes(notes) {
  const clean = (arr) => (arr || [])
    .filter((n) => n && n.name)
    .map((n) => ({ name: n.name, intensity: Math.max(1, Math.min(10, Math.round(Number(n.intensity) || 5))) }))
    .sort((a, b) => b.intensity - a.intensity)
    .slice(0, 6);
  return { top: clean(notes.top), heart: clean(notes.heart), base: clean(notes.base) };
}

// ---------------------------------------------------------------- OCR local

let workerPromise = null;

async function getWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      if (!window.Tesseract) {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = TESSERACT_URL;
          s.onload = resolve;
          s.onerror = () => reject(new Error('Impossible de charger l\'OCR'));
          document.head.appendChild(s);
        });
      }
      return window.Tesseract.createWorker(['eng', 'fra']);
    })();
  }
  return workerPromise;
}

function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length][b.length];
}

/** Cherche le parfum de la base locale qui correspond le mieux au texte lu. */
export function matchText(rawText) {
  const text = ' ' + normalize(rawText).replace(/[^a-z0-9°'& ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
  const words = text.trim().split(' ').filter((w) => w.length >= 2);
  let best = null;
  let bestScore = 0;
  for (const p of PERFUMES) {
    const brand = normalize(p.brand);
    let score = 0;
    let nameHit = false; // la marque seule ne suffit pas (« Paco Rabanne » ≠ « 1 Million »)
    for (const kw of p.keywords) {
      const k = normalize(kw);
      let hit = false;
      if (k.includes(' ') || k.length <= 3) {
        if (text.includes(k.length <= 3 ? ` ${k.trim()} ` : k)) { score += 1; hit = true; }
      } else if (words.some((w) => w === k || (k.length >= 5 && lev(w, k) <= 1))) {
        score += k.length >= 6 ? 1.5 : 1; hit = true;
      }
      if (hit && !brand.includes(k.trim())) nameHit = true;
    }
    if (nameHit && score > bestScore) { bestScore = score; best = p; }
  }
  return bestScore >= 1.5 ? best : null;
}

/** Prépare une version tournée, agrandie et contrastée de l'image pour l'OCR. */
function prepare(canvas, deg, invert = false) {
  const scale = Math.min(2, 1600 / Math.max(canvas.width, canvas.height));
  const w = canvas.width * scale, h = canvas.height * scale;
  const a = deg * Math.PI / 180;
  const W = Math.ceil(Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)));
  const H = Math.ceil(Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a)));
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  ctx.translate(W / 2, H / 2); ctx.rotate(a);
  // Texte clair sur flacon foncé (très courant) : on inverse pour avoir du noir sur blanc.
  ctx.filter = invert ? 'grayscale(1) invert(1) contrast(1.6)' : 'grayscale(1) contrast(1.6)';
  ctx.drawImage(canvas, -w / 2, -h / 2, w, h);
  return c;
}

const curated = (p) => ({ brand: p.brand, name: p.name, confidence: 0.7, source: 'Base locale', notes: p.notes });

/** Mots lus avec une confiance correcte seulement : le bruit faisait changer le résultat d'un scan à l'autre. */
function confidentText(data) {
  if (!data.blocks) return data.text || '';
  const lines = [];
  for (const b of data.blocks) for (const p of b.paragraphs || []) for (const l of p.lines || []) {
    const ws = (l.words || []).filter((w) => w.confidence >= 55).map((w) => w.text);
    if (ws.length) lines.push(ws.join(' '));
  }
  return lines.join('\n');
}

/**
 * Lit l'étiquette et cherche le parfum.
 * `prior` : texte déjà lu sur le même flacon lors des scans précédents. Les lectures s'additionnent,
 * ce qui rend le résultat bien plus stable qu'une seule photo.
 */
export async function identifyWithOcr(canvas, prior = '') {
  const [worker] = await Promise.all([getWorker(), loadBigDb().catch((e) => console.warn(e))]);
  let text = '';
  // Les étiquettes sont souvent penchées, et parfois claires sur fond foncé : plusieurs essais.
  const passes = [[0, false], [0, true], [-18, false], [18, false], [-18, true], [18, true], [-35, false], [35, false]];
  for (const [deg, inv] of passes) {
    const { data } = await worker.recognize(prepare(canvas, deg, inv), {}, { text: true, blocks: true });
    text += '\n' + confidentText(data);
    const all = prior + '\n' + text;
    const p = matchText(all);
    if (p) return { match: curated(p), text };
    const big = matchBig(all);
    if (big) return { match: big, text };
  }
  return { match: null, text };
}

/** Recherche par nom (saisie manuelle) dans les deux bases. */
export function searchAll(query, limit = 8) {
  const q = normalize(query).split(/\s+/).filter(Boolean);
  if (!q.length) return [];
  const mine = PERFUMES.filter((p) => {
    const hay = normalize(`${p.brand} ${p.name} ${p.keywords.join(' ')}`);
    return q.every((w) => hay.includes(w));
  }).map(curated);
  const seen = new Set(mine.map((p) => normalize(p.brand + p.name)));
  const big = searchBig(query, limit).filter((p) => !seen.has(normalize(p.brand + p.name)));
  return [...mine, ...big].slice(0, limit);
}

export { loadBigDb };
