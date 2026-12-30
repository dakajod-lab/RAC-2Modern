// Controls: a PS5 DualSense (or any standard gamepad), keyboard and mouse, or touch.
// DualSense in the browser's standard layout: 0 cross, 1 circle, 2 square, 3 triangle, 4 L1, 5 R1,
// 6 L2, 7 R2, 9 options, 11 right stick pressed, 12-15 d-pad; axes 0-1 left stick, 2-3 right stick.
export class Input {
  constructor(el) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseDX = 0; this.mouseDY = 0;
    this.drag = false;
    this.padPrev = [];
    this.pad = null;
    this.usingPad = false;
    this.touch = { stick: null, cam: null, buttons: new Set(), pressed: new Set() };
    this.clickAttack = false; this.rmb = false; this.rmbHit = false; this.scroll = 0; this.mouse = { x: 0, y: 0, moved: 0 };
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code); this.pressed.add(e.code); this.usingPad = false;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && !e.target.closest?.('input')) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.rmb = false; });
    el.addEventListener('mousedown', (e) => { this.drag = true; this.dragMoved = 0; this.usingPad = false; if (e.button === 0) this.downAt = performance.now(); if (e.button === 2) this.rmb = this.rmbHit = true; });
    el.addEventListener('wheel', (e) => { this.scroll += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    addEventListener('mouseup', (e) => {
      if (e.button === 2) this.rmb = false;
      if (this.drag && e.button === 0 && this.dragMoved < 6 && performance.now() - (this.downAt || 0) < 300) this.clickAttack = true;
      this.drag = false;
    });
    addEventListener('mousemove', (e) => { this.mouse.x = e.clientX - innerWidth / 2; this.mouse.y = e.clientY - innerHeight / 2; this.mouse.moved += Math.abs(e.movementX) + Math.abs(e.movementY); if (this.drag) { this.mouseDX += e.movementX; this.mouseDY += e.movementY; this.dragMoved += Math.abs(e.movementX) + Math.abs(e.movementY); } });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.setupTouch(el);
  }

  setupTouch(el) {
    const T = this.touch;
    const pad = document.getElementById('touch');
    if (!pad) return;
    const stickEl = document.getElementById('stick'), knob = document.getElementById('knob');
    el.addEventListener('touchstart', (e) => {
      document.body.classList.add('touching');
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.45 && !T.stick) {
          T.stick = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: 0, y: 0 };
          stickEl.style.left = t.clientX + 'px'; stickEl.style.top = t.clientY + 'px'; stickEl.classList.add('on');
        } else if (!T.cam) T.cam = { id: t.identifier, x: t.clientX, y: t.clientY };
      }
      e.preventDefault();
    }, { passive: false });
    el.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (T.stick && t.identifier === T.stick.id) {
          let dx = (t.clientX - T.stick.x0) / 55, dy = (t.clientY - T.stick.y0) / 55;
          const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
          T.stick.x = dx; T.stick.y = dy;
          knob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
        } else if (T.cam && t.identifier === T.cam.id) {
          this.mouseDX += (t.clientX - T.cam.x) * 1.6; this.mouseDY += (t.clientY - T.cam.y) * 1.6;
          T.cam.x = t.clientX; T.cam.y = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (T.stick && t.identifier === T.stick.id) { T.stick = null; stickEl.classList.remove('on'); knob.style.transform = ''; }
        if (T.cam && t.identifier === T.cam.id) T.cam = null;
      }
    };
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    for (const b of pad.querySelectorAll('[data-btn]')) {
      b.addEventListener('touchstart', (e) => { T.buttons.add(b.dataset.btn); T.pressed.add(b.dataset.btn); b.classList.add('down'); e.preventDefault(); e.stopPropagation(); }, { passive: false });
      const up = (e) => { T.buttons.delete(b.dataset.btn); b.classList.remove('down'); e.preventDefault(); };
      b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
    }
  }

  readPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let p = null;
    for (const g of pads) if (g && g.connected) { p = g; break; }
    this.pad = p;
    if (!p) return null;
    const b = p.buttons.map((x) => x.pressed || x.value > 0.5);
    const prev = this.padPrev;
    const down = (i) => !!b[i];
    const hit = (i) => !!b[i] && !prev[i];
    this.padPrev = b;
    const dz = (x, y) => { const l = Math.hypot(x, y); if (l < 0.18) return [0, 0]; const s = Math.min(1, (l - 0.18) / 0.82) / l; return [x * s, y * s]; };
    const [lx, ly] = dz(p.axes[0] || 0, p.axes[1] || 0);
    const [rx, ry] = dz(p.axes[2] || 0, p.axes[3] || 0);
    if (b.some(Boolean) || lx || ly || rx || ry) this.usingPad = true;
    return { lx, ly, rx, ry, down, hit };
  }

  // Everything the game needs this frame.
  poll() {
    const k = (c) => this.keys.has(c), kp = (c) => this.pressed.has(c);
    const g = this.readPad();
    const T = this.touch;
    let mx = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0);
    let my = (k('KeyW') ? 1 : 0) - (k('KeyS') ? 1 : 0);
    const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    let cx = ((k('ArrowRight') ? 1 : 0) - (k('ArrowLeft') ? 1 : 0)) * 2.2 + this.mouseDX * 0.12;
    let cy = ((k('ArrowDown') ? 1 : 0) - (k('ArrowUp') ? 1 : 0)) * 1.4 + this.mouseDY * 0.08;
    this.mouseDX = 0; this.mouseDY = 0;
    if (T.stick) { mx = T.stick.x; my = -T.stick.y; }
    if (g) { if (g.lx || g.ly) { mx = g.lx; my = -g.ly; } cx += g.rx * 2.6; cy += g.ry * 1.6; }
    const tb = (n) => T.buttons.has(n), tp = (n) => T.pressed.has(n);
    const out = {
      moveX: mx, moveY: my, camX: cx, camY: cy,
      jumpPressed: kp('Space') || tp('jump') || (g && g.hit(0)),
      jumpHeld: k('Space') || tb('jump') || (g && g.down(0)),
      attackPressed: kp('KeyJ') || kp('KeyF') || this.clickAttack || tp('hit') || (g && g.hit(2)),
      firePressed: kp('KeyL') || kp('KeyG') || this.rmbHit || tp('fire') || (g && (g.hit(1) || g.hit(7))),
      fireHeld: k('KeyL') || k('KeyG') || this.rmb || tb('fire') || (g && (g.down(1) || g.down(7))),
      wheelPressed: kp('KeyQ') || (g && g.hit(3)), wheelHeld: k('KeyQ') || (g && g.down(3)), wheelTap: tp('wheel'),
      pickNumber: [1, 2, 3, 4, 5].find((n) => kp('Digit' + n)) || 0, scroll: this.scroll,
      zipPressed: kp('KeyE') || kp('KeyK') || kp('ShiftLeft') || tp('zip') || (g && g.hit(5)),
      pausePressed: kp('Escape') || kp('KeyP') || tp('pause') || (g && g.hit(9)),
      camReset: kp('KeyR') || (g && g.hit(11)),
      up: kp('ArrowUp') || kp('KeyW') || (g && (g.hit(12))),
      down: kp('ArrowDown') || kp('KeyS') || (g && (g.hit(13))),
      left: kp('ArrowLeft') || kp('KeyA') || (g && g.hit(14)),
      right: kp('ArrowRight') || kp('KeyD') || (g && g.hit(15)),
      confirm: kp('Enter') || (g && g.hit(0)),
      back: (g && g.hit(1)) || kp('Backspace'),
      stickY: g ? g.ly : 0, stickX: g ? g.lx : 0,
    };
    this.pressed.clear(); T.pressed.clear(); this.clickAttack = this.rmbHit = false; this.scroll = 0;
    return out;
  }

  rumble(weak, strong, ms) {
    const a = this.pad && this.pad.vibrationActuator;
    if (!a || !a.playEffect) return;
    try { a.playEffect('dual-rumble', { duration: ms, weakMagnitude: weak, strongMagnitude: strong }); } catch (e) { /* not supported */ }
  }
}
