/** The rim of the helmet around the view: thick bent plate with bolts, a rubber seal, and a grille to breathe through. */

/** How far it reaches past the edges of the screen, in dots. The same number is in style.css. */
const OVER = 16;
type Spot = [number, number];

export class Helmet {
  private readonly picture = document.getElementById('visor') as HTMLCanvasElement;
  private drawn = '';
  private lit = '';

  /** Moves the rim against the view. `lean` is -1 to 1, and `dip` how far the last step pressed the armour down, in metres. */
  sway(lean: number, dip: number): void { this.picture.style.transform = `translate(${(-lean * 2.5).toFixed(2)}px, ${(-dip * 130).toFixed(2)}px)`; }

  /** How bright it is around the hero, 0 to 1. In the dark the rim is hardly there. */
  shine(light: number): void {
    const to = (0.45 + 0.55 * light).toFixed(2);
    if (to !== this.lit) this.picture.style.filter = `brightness(${this.lit = to})`;
  }

  /** Draws it for a screen of this size. On a phone it is thin, so that thumbs and view have room. */
  fit(wide: number, high: number, phone: boolean): void {
    const id = `${wide} ${high} ${phone}`;
    if (id === this.drawn) return;
    this.drawn = id;
    const k = phone ? 0.42 : Math.max(0.6, Math.min(1.15, Math.min(high / 720, wide / 1100))), dots = Math.min(1.5, devicePixelRatio || 1);
    const w = wide + OVER * 2, h = high + OVER * 2, g = this.picture.getContext('2d')!;
    this.picture.width = Math.round(w * dots);
    this.picture.height = Math.round(h * dots);
    g.scale(dots, dots);

    // One half of the opening, from the top in the middle to the bottom in the middle. The other half is its mirror image.
    const mid = w / 2, o = OVER, brow = Math.min(330, wide * 0.3), chin = Math.min(150, wide * 0.13), side = o + 28 * k, low = h - o - 34 * k;
    const half: Spot[] = [
      [mid - brow, o + 20 * k], [mid - brow - 44 * k, o + 44 * k], [side + 120 * k, o + 50 * k], [side + 20 * k, o + 112 * k],
      [side + 4 * k, h * 0.4], [side + 13 * k, h * 0.5], [side, h * 0.6], [side + 6 * k, low - 92 * k], [side + 84 * k, low - 4 * k], [mid - chin - 46 * k, low], [mid - chin, low - 20 * k],
    ];
    const rim: Spot[] = [...half, ...half.map(([x, y]): Spot => [w - x, y]).reverse()];
    const trace = (points: Spot[]) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
    /** The same shape, larger by so many dots on every side. */
    const wider = (by: number): Spot[] => rim.map(([x, y]) => [x + Math.sign(x - mid) * by, y + (y < h / 2 ? -by : by) * (y > h * 0.3 && y < h * 0.7 ? 0 : 1)]);

    const steel = g.createLinearGradient(0, 0, 0, h);
    for (const [at, color] of [[0, '#35352b'], [0.12, '#26261f'], [0.5, '#1f1f1a'], [0.86, '#1b1b17'], [1, '#121210']] as const) steel.addColorStop(at, color);
    g.fillStyle = steel;
    g.fillRect(0, 0, w, h);
    // Dirt and scratches. The same ones every time.
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const band = 90 * k + o;
    for (let i = 0; i < 1500; i++) {
      const along = rnd(), deep = rnd() * band, [x, y] = i % 4 === 0 ? [along * w, deep] : i % 4 === 1 ? [along * w, h - deep] : i % 4 === 2 ? [deep, along * h] : [w - deep, along * h];
      g.fillStyle = i % 7 === 0 ? 'rgba(122, 74, 38, .16)' : i % 3 ? 'rgba(0, 0, 0, .2)' : 'rgba(190, 184, 160, .07)';
      const s = rnd() * 3.2 * k;
      g.fillRect(x, y, s * (1 + rnd() * 5), s * 0.6 + 0.4);
    }
    // Seams between the plates.
    const seam = (a: Spot, b: Spot) => {
      for (const [m, off, color] of [[2.4, 0, 'rgba(0, 0, 0, .75)'], [1, 1.6, 'rgba(200, 192, 160, .16)']] as const) {
        g.strokeStyle = color; g.lineWidth = m * k;
        for (const f of [1, -1]) { g.beginPath(); g.moveTo(mid + f * (a[0] - mid) + off, a[1] + off); g.lineTo(mid + f * (b[0] - mid) + off, b[1] + off); g.stroke(); }
      }
    };
    seam([mid - brow - 30 * k, 0], [mid - brow - 44 * k, o + 40 * k]);
    seam([0, h * 0.37], [side, h * 0.4]);
    seam([0, h * 0.63], [side, h * 0.6]);
    seam([mid - chin - 70 * k, low], [mid - chin - 88 * k, h]);

    // The edge is bent inwards: light from above falls on its lower half, and then comes the rubber.
    g.lineJoin = 'round';
    for (const [by, thick, top, bottom] of [[9, 3, 'rgba(0, 0, 0, .55)', 'rgba(214, 204, 170, .34)'], [5, 8, '#15150f', '#3a3a2e'], [0, 6, '#080807', '#0c0c0a']] as const) {
      const lit = g.createLinearGradient(0, h * 0.3, 0, h * 0.7);
      lit.addColorStop(0, top); lit.addColorStop(1, bottom);
      g.strokeStyle = lit; g.lineWidth = thick * k * 2;
      trace(wider(by * k)); g.stroke();
    }
    // Bolts.
    const bolt = (x: number, y: number) => {
      for (const at of [x, w - x]) {
        const r = 5.2 * k, shine = g.createRadialGradient(at - r * 0.4, y - r * 0.5, 0, at, y, r);
        shine.addColorStop(0, '#8d876f'); shine.addColorStop(0.55, '#4a4739'); shine.addColorStop(1, '#17160f');
        g.fillStyle = 'rgba(0, 0, 0, .6)'; g.beginPath(); g.arc(at + k, y + 1.5 * k, r * 1.3, 0, 7); g.fill();
        g.fillStyle = shine; g.beginPath(); g.arc(at, y, r, 0, 7); g.fill();
        g.strokeStyle = 'rgba(0, 0, 0, .7)'; g.lineWidth = 1.3 * k; g.beginPath(); g.moveTo(at - r * 0.6, y - r * 0.35); g.lineTo(at + r * 0.6, y + r * 0.35); g.stroke();
      }
    };
    if (!phone) {
      for (const [x, y] of [[side + 34 * k, o + 32 * k], [side + 100 * k, o + 22 * k], [mid - brow - 78 * k, o + 20 * k], [side + 24 * k, low + 6 * k], [mid - chin - 130 * k, low + 18 * k]] as Spot[]) bolt(x, y);
      for (const y of [0.44, 0.56]) bolt(o + 13 * k, h * y);
      // The grille in the chin.
      const slots = 9, from = mid - chin + 26 * k, room = (chin * 2 - 52 * k) / slots;
      for (let i = 0; i < slots; i++) {
        g.fillStyle = '#060605'; g.fillRect(from + i * room, low - 4 * k, room * 0.62, 26 * k);
        g.fillStyle = 'rgba(214, 204, 170, .22)'; g.fillRect(from + i * room, low + 22 * k, room * 0.62, 1.5 * k);
      }
    }
    // The opening, and the shadow that the rim throws on the glass.
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    trace(rim); g.fill();
    g.globalCompositeOperation = 'destination-over';
    g.save();
    trace(rim); g.clip();
    g.shadowColor = 'rgba(0, 0, 0, .8)'; g.shadowBlur = 46 * k * dots;
    g.globalCompositeOperation = 'source-over';
    // Only the shadow of this frame falls into the opening.
    g.beginPath(); g.rect(-200, -200, w + 400, h + 400);
    rim.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath(); g.fillStyle = '#000'; g.fill('evenodd');
    g.restore();
  }
}
