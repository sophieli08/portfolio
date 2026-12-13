// The play page: a collage of images you can drag around forever.
//
// To add or swap a picture, edit PIECES below. Each entry is one image:
//   project  which piece of work it belongs to (only used to tint the placeholder)
//   ratio    width / height, e.g. 1 for square, 4 / 5 for an instagram post, 16 / 10 for a screen
//   src      the image or video file (leave it out to show a soft placeholder block)
// The images are dealt into columns, and each column repeats on its own and starts at a
// different height, so the collage never visibly lines up into a repeating grid.

const PIECES = [
  { project: 'csa',      ratio: 1 },        // shirt front
  { project: 'spark',    ratio: 4 / 5 },    // post
  { project: 'signal',   ratio: 16 / 10 },  // homepage
  { project: 'rsf',      ratio: 4 / 5 },    // post
  { project: 'redesign', ratio: 16 / 10 },  // before
  { project: 'spark',    ratio: 1 },        // logo
  { project: 'rsf',      ratio: 1 },        // post
  { project: 'csa',      ratio: 4 / 5 },    // shirt on a person
  { project: 'signal',   ratio: 3 / 5 },    // phone screen
  { project: 'spark',    ratio: 4 / 5 },    // application
  { project: 'redesign', ratio: 16 / 10 },  // after
  { project: 'rsf',      ratio: 4 / 5 },    // post
  { project: 'csa',      ratio: 1 },        // shirt back
  { project: 'signal',   ratio: 16 / 10 },  // another page
  { project: 'spark',    ratio: 1 },        // post
  { project: 'rsf',      ratio: 4 / 5 },    // post
  { project: 'redesign', ratio: 3 / 5 },    // mobile
  { project: 'spark',    ratio: 4 / 5 },    // later post
];

// placeholder tints, one family per project
const TONES = {
  csa:      ['#f4e6f2', '#efdcee'],
  spark:    ['#e6e8fb', '#dde1f8'],
  rsf:      ['#e1e8f8', '#d7e1f5'],
  signal:   ['#ebe4f8', '#e2daf4'],
  redesign: ['#eef0f8', '#e6e9f4'],
};

(function playground() {
  const stage = document.getElementById('playground');
  const world = document.getElementById('pg-world');
  if (!stage || !world) return;

  const small = matchMedia('(max-width: 640px)').matches;
  const COL = small ? 150 : 250;         // column width
  const GAP = small ? 12 : 20;           // space between pictures, both ways
  const STEP = COL + GAP;
  const COLS = 6;                        // distinct columns before the pattern repeats sideways
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // deal the pictures into columns (column c gets every COLS-th picture); each column
  // also starts at its own height so the rows never line up
  const columns = [];
  for (let c = 0; c < COLS; c++) columns.push({ items: [], h: 0, shift: ((c * 137) % 211) / 211 });
  PIECES.forEach((p, i) => {
    const col = columns[i % COLS];
    const h = Math.round(COL / p.ratio);
    const tone = TONES[p.project][(i + col.items.length) % 2];
    col.items.push({ ...p, y: col.h, h, tone, i });
    col.h += h + GAP;
  });
  columns.forEach(col => { col.offset = -Math.round(col.shift * col.h); });

  let px = 0, py = 0;                    // how far the collage has been dragged
  let vx = 0, vy = 0;                    // drift speed after a fling (px per frame)
  const live = new Map();                // on-screen pictures, by position key

  function make(item) {
    const el = document.createElement('div');
    el.className = 'pg-item';
    el.style.width = COL + 'px';
    el.style.height = item.h + 'px';
    const pic = document.createElement('div');
    pic.className = 'pic';
    pic.style.setProperty('--tone', item.tone);
    if (item.src) {
      const video = /\.(mp4|webm|mov)$/i.test(item.src);
      const media = document.createElement(video ? 'video' : 'img');
      media.src = item.src;
      if (video) Object.assign(media, { autoplay: true, muted: true, loop: true, playsInline: true });
      else Object.assign(media, { alt: '', draggable: false, decoding: 'async' });
      pic.appendChild(media);
    } else {
      el.dataset.cursor = 'coming soon';
    }
    el.appendChild(pic);
    world.appendChild(el);
    return el;
  }

  // place every picture that touches the canvas; anything that moved out is removed
  function render() {
    const W = stage.clientWidth, H = stage.clientHeight;
    const seen = new Set();
    const c0 = Math.floor(-px / STEP) - 1, c1 = Math.ceil((W - px) / STEP);
    for (let c = c0; c <= c1; c++) {
      const col = columns[((c % COLS) + COLS) % COLS];
      const x = px + c * STEP;
      const top = py + col.offset;
      const k0 = Math.floor(-top / col.h) - 1, k1 = Math.ceil((H - top) / col.h);
      for (let k = k0; k <= k1; k++) {
        for (const item of col.items) {
          const y = top + k * col.h + item.y;
          if (y + item.h < 0 || y > H) continue;
          const key = c + ':' + k + ':' + item.i;
          let el = live.get(key);
          if (!el) live.set(key, el = make(item));
          el.style.transform = `translate(${x}px, ${y}px)`;
          seen.add(key);
        }
      }
    }
    for (const [key, el] of live) if (!seen.has(key)) { el.remove(); live.delete(key); }
  }

  // start with the collage centered sideways
  px = Math.round((stage.clientWidth - COLS * STEP + GAP) / 2);

  // drag to move, with a little drift when you let go
  let drag = null, glide = 0;
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    cancelAnimationFrame(glide);
    drag = { x: e.clientX, y: e.clientY, t: performance.now() };
    vx = vy = 0;
    stage.setPointerCapture(e.pointerId);
    document.body.classList.add('dragging');
  });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    const now = performance.now();
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    const dt = Math.max(now - drag.t, 1) / (1000 / 60);
    vx = vx * 0.5 + (dx / dt) * 0.5;     // smoothed speed, for the fling
    vy = vy * 0.5 + (dy / dt) * 0.5;
    px += dx; py += dy;
    drag = { x: e.clientX, y: e.clientY, t: now };
    render();
  });
  function release() {
    if (!drag) return;
    const idle = performance.now() - drag.t;
    drag = null;
    document.body.classList.remove('dragging');
    if (reduceMotion || idle > 80) return;  // held still before letting go: no drift
    let last = performance.now();
    (function drift(now) {
      const f = Math.min(now - last, 50) / (1000 / 60);
      last = now;
      px += vx * f; py += vy * f;
      const k = Math.pow(0.94, f);
      vx *= k; vy *= k;
      render();
      if (Math.abs(vx) + Math.abs(vy) > 0.1) glide = requestAnimationFrame(drift);
    })(last);
  }
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  // sideways trackpad swipes move the collage; up/down scrolling is left alone, so it
  // scrolls the page down to the footer
  stage.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    cancelAnimationFrame(glide);
    px -= e.deltaX * (e.deltaMode === 1 ? 16 : 1);  // some mice scroll in lines
    render();
  }, { passive: false });

  // left/right arrow keys move it too (up/down keep scrolling the page)
  addEventListener('keydown', e => {
    const d = { ArrowLeft: 120, ArrowRight: -120 }[e.key];
    if (!d) return;
    px += d;
    render();
    e.preventDefault();
  });

  addEventListener('resize', render);
  render();

  // the hint fades once you start exploring
  const hint = document.querySelector('.pg-hint');
  stage.addEventListener('pointerdown', () => hint && hint.classList.add('gone'), { once: true });
})();
