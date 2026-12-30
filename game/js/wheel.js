// The weapon wheel. Hold △ (or Q), point with the left stick, let go. The game stands still meanwhile.
import { WEAPONS } from './weapons.js';

const N = WEAPONS.length, A = (Math.PI * 2) / N, P = (r, a) => `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`;
const slice = (i, r0, r1, gap) => { const a = i * A - A / 2, b = a + A, g0 = gap / r0, g1 = gap / r1; return `M${P(r0, a + g0)}L${P(r1, a + g1)}A${r1} ${r1} 0 0 1 ${P(r1, b - g1)}L${P(r0, b - g0)}A${r0} ${r0} 0 0 0 ${P(r0, a + g0)}Z`; };

export class Wheel {
  constructor(root, pictures, onTap) {
    this.root = root; this.on = false; this.at = 0;
    root.innerHTML = `<svg viewBox="-260 -260 520 520" aria-hidden="true">${WEAPONS.map((w, i) => `<g class="slot" data-i="${i}" style="--c:#${w.color.toString(16).padStart(6, '0')}"><path d="${slice(i, 104, 244, 5)}"/><path class="low" d="${slice(i, 104, 112, 5)}"/><image href="${pictures[w.id]}" x="${Math.sin(i * A) * 178 - 74}" y="${-Math.cos(i * A) * 178 - 74}" width="148" height="148"/></g>`).join('')}<circle r="99" fill="rgba(10,15,38,.8)"/><path class="point" d="M-13 -86L0 -101L13 -86Z"/></svg><div class="mid"><b></b><span></span><i></i></div>`;
    this.slots = [...root.querySelectorAll('.slot')]; this.point = root.querySelector('.point'); [this.name, this.what, this.left] = root.querySelectorAll('.mid > *');
    this.slots.forEach((s, i) => s.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onTap(i); })); root.addEventListener('pointerdown', (e) => { if (!e.target.closest('.slot')) onTap(-1); });
  }
  open(i, ammo) { this.on = true; this.moved = false; this.since = performance.now(); this.root.classList.add('on'); this.ammo = ammo; this.show(i); }
  close() { this.on = false; this.root.classList.remove('on'); }
  // x to the right, y up
  aim(x, y) { if (Math.hypot(x, y) < 0.45) return false; const i = ((Math.round(Math.atan2(x, y) / A) % N) + N) % N, was = this.at; this.moved = true; if (i !== was) this.show(i); return i !== was; }
  show(i) { this.at = i; const w = WEAPONS[i], n = Math.floor(this.ammo[w.id]); this.slots.forEach((s, k) => { s.classList.toggle('sel', k === i); s.classList.toggle('empty', this.ammo[WEAPONS[k].id] < 1); }); this.point.setAttribute('transform', `rotate(${(i * 360) / N})`); this.root.style.setProperty('--c', '#' + w.color.toString(16).padStart(6, '0')); this.name.textContent = w.name; this.what.textContent = w.what; this.left.textContent = `${n} av ${w.ammo} skott`; }
}
