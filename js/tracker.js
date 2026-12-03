// Suivi visuel léger par correspondance de motif (template matching).
// Utilisé quand COCO-SSD ne reconnaît pas le flacon (formes atypiques, angles) :
// on mémorise l'apparence du flacon puis on le retrouve image après image.

const W = 192; // largeur de travail (image réduite en niveaux de gris)

export class TemplateTracker {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.tpl = null;      // Float32Array du motif
    this.tw = 0; this.th = 0;
    this.pos = null;      // {x,y,w,h} en pixels réduits
    this.k = 1;           // facteur source -> réduit
    this.score = 0;
    this.prevCenter = null;
    this.motion = 0;      // mouvement moyen (pixels réduits / image) lissé
  }

  grab(source, sw, sh) {
    const h = Math.round(W * sh / sw);
    if (this.canvas.width !== W || this.canvas.height !== h) { this.canvas.width = W; this.canvas.height = h; }
    this.k = W / sw;
    this.ctx.drawImage(source, 0, 0, W, h);
    const d = this.ctx.getImageData(0, 0, W, h).data;
    const g = new Float32Array(W * h);
    for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    return { g, w: W, h };
  }

  /** Mémorise l'apparence de la zone `box` (pixels source). */
  seed(source, sw, sh, box) {
    const { g, w } = this.grab(source, sw, sh);
    const x = Math.round(box.x * this.k), y = Math.round(box.y * this.k);
    const bw = Math.max(8, Math.round(box.w * this.k)), bh = Math.max(8, Math.round(box.h * this.k));
    // On sous-échantillonne le motif à ~24 px de large pour la vitesse.
    this.step = Math.max(1, Math.floor(Math.min(bw, bh) / 20));
    this.tw = Math.floor(bw / this.step); this.th = Math.floor(bh / this.step);
    this.tpl = new Float32Array(this.tw * this.th);
    let mean = 0;
    for (let j = 0; j < this.th; j++) for (let i = 0; i < this.tw; i++) {
      const v = g[(y + j * this.step) * w + x + i * this.step] || 0;
      this.tpl[j * this.tw + i] = v; mean += v;
    }
    mean /= this.tpl.length;
    let n = 0;
    for (let i = 0; i < this.tpl.length; i++) { this.tpl[i] -= mean; n += this.tpl[i] ** 2; }
    this.tplNorm = Math.sqrt(n) || 1;
    this.pos = { x, y, w: bw, h: bh };
    this.score = 1;
    this.prevCenter = null;
  }

  get active() { return !!this.tpl && this.score > 0.45; }

  /** Cherche le motif autour de sa dernière position. Renvoie la boîte en pixels source. */
  update(source, sw, sh) {
    if (!this.tpl) return null;
    const { g, w, h } = this.grab(source, sw, sh);
    const R = 18, st = this.step;
    let best = -2, bx = this.pos.x, by = this.pos.y;
    const search = (x0, y0, x1, y1, inc) => {
      for (let y = y0; y <= y1; y += inc) {
        if (y < 0 || y + this.th * st >= h) continue;
        for (let x = x0; x <= x1; x += inc) {
          if (x < 0 || x + this.tw * st >= w) continue;
          // Corrélation croisée normalisée.
          let mean = 0;
          for (let j = 0; j < this.th; j++) { const row = (y + j * st) * w + x; for (let i = 0; i < this.tw; i++) mean += g[row + i * st]; }
          mean /= this.tpl.length;
          let num = 0, den = 0;
          for (let j = 0; j < this.th; j++) {
            const row = (y + j * st) * w + x;
            for (let i = 0; i < this.tw; i++) {
              const v = g[row + i * st] - mean;
              num += v * this.tpl[j * this.tw + i]; den += v * v;
            }
          }
          const s = num / (Math.sqrt(den) * this.tplNorm || 1);
          if (s > best) { best = s; bx = x; by = y; }
        }
      }
    };
    // Recherche grossière puis fine.
    search(this.pos.x - R, this.pos.y - R, this.pos.x + R, this.pos.y + R, 3);
    search(bx - 2, by - 2, bx + 2, by + 2, 1);

    this.score = this.score * 0.5 + best * 0.5;
    const c = { x: bx + this.pos.w / 2, y: by + this.pos.h / 2 };
    if (this.prevCenter) {
      const m = Math.hypot(c.x - this.prevCenter.x, c.y - this.prevCenter.y);
      this.motion = this.motion * 0.7 + m * 0.3;
    }
    this.prevCenter = c;
    this.pos.x = bx; this.pos.y = by;
    if (!this.active) return null;
    const k = this.k;
    return { x: bx / k, y: by / k, w: this.pos.w / k, h: this.pos.h / k };
  }

  reset() { this.tpl = null; this.pos = null; this.score = 0; this.motion = 0; this.prevCenter = null; }
}
