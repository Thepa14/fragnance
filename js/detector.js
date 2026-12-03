// Localisation du flacon en temps réel.
//  - TensorFlow.js + COCO-SSD (classe « bottle » et voisines) quand il reconnaît l'objet ;
//  - sinon un suivi par motif (TemplateTracker) amorcé par COCO, par Claude ou par le viseur.
// Les scripts sont chargés à la demande pour que l'interface s'affiche tout de suite.

import { TemplateTracker } from './tracker.js';

const SCRIPTS = [
  'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js',
  'https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js',
];

// Classes COCO qui correspondent souvent à un flacon de parfum.
const CLASS_WEIGHT = { bottle: 1, vase: 0.85, cup: 0.6, 'wine glass': 0.6 };

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.crossOrigin = 'anonymous';
    s.onload = resolve;
    s.onerror = () => reject(new Error('Impossible de charger ' + src));
    document.head.appendChild(s);
  });
}

export class BottleDetector {
  constructor() {
    this.model = null;
    this.tracker = new TemplateTracker();
    this.box = null;          // boîte lissée {x,y,w,h} en pixels source
    this.via = '';            // 'coco' | 'suivi'
    this.lastSeen = 0;
    this.stableSince = 0;
    this.frame = 0;
    this.motionCanvas = document.createElement('canvas');
    this.motionCanvas.width = this.motionCanvas.height = 32;
    this.motionCtx = this.motionCanvas.getContext('2d', { willReadFrequently: true });
    this.prevSmall = null;
    this.sceneMotion = 99;    // différence moyenne entre deux images (0-255)
  }

  async load() {
    for (const src of SCRIPTS) await loadScript(src);
    /* global tf, cocoSsd */
    await tf.ready();
    this.model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
  }

  get ready() { return !!this.model; }

  /** Amorce le suivi sur une zone connue (boîte renvoyée par Claude, viseur…). */
  anchor(source, sw, sh, box) {
    this.tracker.seed(source, sw, sh, box);
    this.setBox(box, performance.now(), true);
    this.via = 'suivi';
  }

  setBox(target, now, jump = false) {
    if (!this.box || jump || this.iou(this.box, target) < 0.1) {
      this.box = { ...target };
      this.stableSince = now;
    } else {
      const a = 0.5;
      for (const k of ['x', 'y', 'w', 'h']) this.box[k] += (target[k] - this.box[k]) * a;
    }
    this.lastSeen = now;
  }

  /** Une passe de localisation sur la source (video ou img). */
  async detect(source, sw, sh, now = performance.now()) {
    this.frame++;
    this.measureMotion(source, sw, sh);

    let found = null;
    if (this.model && this.frame % 2 === 0) {
      const preds = await this.model.detect(source, 6, 0.3);
      found = this.pick(preds);
      if (found) {
        const [x, y, w, h] = found.bbox;
        const b = { x, y, w, h };
        // Ré-amorce le suivi par motif sur ce que COCO a trouvé.
        if (!this.tracker.active || this.frame % 20 === 0) this.tracker.seed(source, sw, sh, b);
        this.setBox(b, now);
        this.via = 'coco';
        return this.box;
      }
    }

    if (this.tracker.tpl) {
      const b = this.tracker.update(source, sw, sh);
      if (b) {
        this.setBox(b, now);
        this.via = 'suivi';
        return this.box;
      }
    }

    if (now - this.lastSeen > 1200) {
      this.box = null;
      this.stableSince = 0;
    }
    return this.box;
  }

  /** Mouvement global de la scène : sert à déclencher le scan quand le téléphone ne bouge plus. */
  measureMotion(source, sw, sh) {
    const s = Math.min(sw, sh) * 0.6;
    this.motionCtx.drawImage(source, (sw - s) / 2, (sh - s) / 2, s, s, 0, 0, 32, 32);
    const d = this.motionCtx.getImageData(0, 0, 32, 32).data;
    const small = new Uint8Array(32 * 32);
    for (let i = 0, j = 0; j < small.length; i += 4, j++) small[j] = (d[i] + d[i + 1] + d[i + 2]) / 3;
    if (this.prevSmall) {
      let diff = 0;
      for (let j = 0; j < small.length; j++) diff += Math.abs(small[j] - this.prevSmall[j]);
      this.sceneMotion = this.sceneMotion * 0.6 + (diff / small.length) * 0.4;
    }
    this.prevSmall = small;
  }

  pick(preds) {
    let best = null;
    let bestScore = 0;
    for (const p of preds) {
      const w = CLASS_WEIGHT[p.class];
      if (!w) continue;
      let s = p.score * w;
      if (this.box) s += 0.3 * this.iou(this.box, { x: p.bbox[0], y: p.bbox[1], w: p.bbox[2], h: p.bbox[3] });
      if (s > bestScore) { bestScore = s; best = p; }
    }
    return bestScore > 0.35 ? best : null;
  }

  iou(a, b) {
    const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y);
    const x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
    const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
    return inter / (a.w * a.h + b.w * b.h - inter || 1);
  }

  /** Durée (ms) pendant laquelle le flacon est suivi sans saut. */
  stableFor(now = performance.now()) {
    return this.box && this.stableSince ? now - this.stableSince : 0;
  }

  reset() {
    this.box = null; this.stableSince = 0; this.lastSeen = 0;
    this.tracker.reset(); this.prevSmall = null; this.sceneMotion = 99;
  }
}
