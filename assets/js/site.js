// Shared scripts for every page: the footer clock and the custom cursor

// East coast clock in the footer, e.g. "3:42:07 pm"
const clock = document.getElementById('clock');
const clockFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', second: '2-digit' });
function tick() {
  if (!clock) return;  // pages without the footer (the playground)
  clock.textContent = clockFormat.format(new Date()).toLowerCase();
  setTimeout(tick, 1000 - Date.now() % 1000);  // update right on the second
}
tick();

// Custom cursor (mouse/trackpad only; touch devices keep their normal behavior).
// Over a button or link (or the burrito blanket, which shows a photo) it morphs into a rounded
// highlight around it, and over text into a slim vertical bar the height of the line, like
// the iPad pointer.
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const dot = document.createElement('div');
  dot.className = 'cursor';
  const labelEl = document.createElement('span');  // the text when it turns into a label pill
  labelEl.className = 'cursor-label';
  dot.appendChild(labelEl);
  document.body.appendChild(dot);
  document.body.classList.add('has-cursor');

  const DOT = 12;         // dot size
  const PAD = 8;          // space around a snapped element
  const PULL = 0.12;      // how much the highlight leans toward the pointer
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // how much of the remaining distance to cover per 60fps frame (1 = instant): the free dot
  // keeps up with the pointer almost exactly, snapping on/off a button glides a little
  const FOLLOW = reduceMotion ? 1 : 0.75;  // position while free
  const SNAP = reduceMotion ? 1 : 0.3;     // position while snapped, and all shape changes
  const PILL = reduceMotion ? 1 : 0.2;     // the label pill unrolling: a touch slower

  let mouseX = 0, mouseY = 0, target = null, pressed = false;
  let text = null;  // { cy, h } of the line of text under the pointer, if any

  // the line of text right under the pointer: only over actual letters, not the empty space
  // around them (so the bar shows exactly where you can start a selection)
  function textLineAt(x, y) {
    let node;
    if (document.caretPositionFromPoint) node = document.caretPositionFromPoint(x, y)?.offsetNode;
    else if (document.caretRangeFromPoint) node = document.caretRangeFromPoint(x, y)?.startContainer;
    if (!node || node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) return null;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const line of range.getClientRects()) {
      if (x >= line.left - 1 && x <= line.right + 1 && y >= line.top && y <= line.bottom) {
        const size = parseFloat(getComputedStyle(node.parentElement).fontSize);
        return { cy: line.top + line.height / 2, h: Math.round(size * 1.15) };
      }
    }
    return null;
  }
  const cur = { cx: 0, cy: 0, w: DOT, h: DOT, r: DOT / 2 };  // tracked by center, so it morphs around the pointer
  const shown = {};       // what was last written to the page, so unchanged styles aren't rewritten
  let last = 0, running = false;
  let textStale = true;
  let labelWidth = 0, pillWidth = 0, pillOut = false;   // the text lookup forces a layout, so it only reruns after the pointer or page moves

  // The loop only runs while the dot has somewhere to go and stops once it settles, so an idle
  // page does no work (it used to run, and force a layout, on every frame forever).
  function wake() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  addEventListener('mousemove', e => {
    pressed = (e.buttons & 1) !== 0;
    mouseX = e.clientX;
    mouseY = e.clientY;
    // anything with data-cursor="..." turns the dot into a pill with that text (e.g. project cards);
    // while dragging the playground it stays a plain dot
    target = document.body.classList.contains('dragging') ? null : e.target.closest('a, button, .burrito, [data-cursor]');
    if (target && target.closest('.hello')) target = null;  // the lettered name is a link, but stays a plain dot
    textStale = true;
    if (!dot.classList.contains('visible')) {
      cur.cx = mouseX; cur.cy = mouseY;
      dot.classList.add('visible');
    }
    wake();
  }, { passive: true });
  const moved = () => { textStale = true; wake(); };  // the page moved under a still pointer
  addEventListener('scroll', moved, { passive: true, capture: true });
  addEventListener('resize', moved);
  document.addEventListener('mouseleave', () => dot.classList.remove('visible'));
  addEventListener('mousedown', e => { pressed = (e.buttons & 1) !== 0; wake(); });
  addEventListener('mouseup', e => { pressed = (e.buttons & 1) !== 0; wake(); });
  addEventListener('blur', () => { pressed = false; wake(); });

  function frame(now) {
    // per-frame easing scaled by elapsed time, so it feels the same at 60Hz and 120Hz
    const dt = Math.min(now - last, 100) / (1000 / 60);
    last = now;
    const step = base => 1 - Math.pow(1 - base, dt);
    let goal;
    const label = target && target.dataset.cursor;
    if (label) {
      // a pill with the label, following the pointer like the free dot
      if (label !== shown.label) {
        labelEl.textContent = label;
        labelWidth = labelEl.offsetWidth + 24;  // measured once per new label
      }
      goal = { cx: mouseX - 15 + labelWidth / 2, cy: mouseY, w: labelWidth, h: 32, r: 16 };  // grows rightward from the pointer, which sits on the little square
    } else if (target) {
      // the Spotify vinyl snaps as a circle; everything else gets a rounded box
      const vinyl = target.classList.contains('vinyl');
      let b = target.getBoundingClientRect();
      const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      if (vinyl) {  // the disc spins, which inflates its bounding box; use its real size around the same center
        const size = target.offsetWidth;
        b = { left: cx - size / 2, top: cy - size / 2, width: size, height: size };
      }
      goal = {
        cx: cx + (mouseX - cx) * PULL,
        cy: cy + (mouseY - cy) * PULL,
        w: b.width + PAD * 2,
        h: b.height + PAD * 2,
        r: vinyl ? (b.height + PAD * 2) / 2 : Math.min(14, (b.height + PAD * 2) / 2),
      };
    } else {
      if (textStale) { text = textLineAt(mouseX, mouseY); textStale = false; }
      // text: a slim bar that follows the pointer sideways but sits centered on the line
      goal = text ? { cx: mouseX, cy: text.cy, w: 2.5, h: text.h, r: 1.25 }
                  : { cx: mouseX, cy: mouseY, w: DOT, h: DOT, r: DOT / 2 };
    }
    if (pressed) {
      const scale = label ? 0.9 : 2 / 3;  // a label pill only dips a little, so its text still fits
      goal.w *= scale;
      goal.h *= scale;
      goal.r *= scale;
    }
    // the label pill grows and shrinks a little slower, so the words unfold instead of popping
    const growing = label || pillOut;
    const move = step(target && !label ? SNAP : FOLLOW), morph = step(growing ? PILL : SNAP);
    let settled = true;
    for (const key of ['cx', 'cy', 'w', 'h', 'r']) {
      const k = key === 'cx' || key === 'cy' ? move : morph;
      cur[key] += (goal[key] - cur[key]) * k;
      if (Math.abs(goal[key] - cur[key]) < 0.05) cur[key] = goal[key];  // close enough: land exactly
      else settled = false;
    }
    // while it is (or was just) a pill, pin its left edge to the pointer instead of easing the
    // center, so it unrolls to the right from the dot and rolls back into it, never sliding
    if (label) pillWidth = labelWidth;
    pillOut = !label && cur.w > DOT + 0.5 && pillWidth > DOT;
    if (label || pillOut) {
      const t = Math.max(0, Math.min(1, (cur.w - DOT) / (pillWidth - DOT)));
      cur.cx = mouseX - (DOT / 2 + 9 * t) + cur.w / 2;  // the dot's own left edge, easing out to the little square
      cur.cy = mouseY;
    }
    const x = cur.cx - cur.w / 2, y = cur.cy - cur.h / 2;
    if (x !== shown.x || y !== shown.y) dot.style.transform = `translate(${x}px, ${y}px)`;
    // size changes cost a layout, so they're only written while the shape is morphing
    if (cur.w !== shown.w) dot.style.width = cur.w + 'px';
    if (cur.h !== shown.h) dot.style.height = cur.h + 'px';
    if (cur.r !== shown.r) dot.style.borderRadius = cur.r + 'px';
    const snapped = !!target && !label, onText = !target && !!text, labeled = !!label;
    if (snapped !== shown.snapped) dot.classList.toggle('snapped', snapped);
    if (onText !== shown.onText) dot.classList.toggle('text', onText);
    if (labeled !== shown.labeled) dot.classList.toggle('labeled', labeled);
    if (pressed !== shown.pressed) dot.classList.toggle('pressed', pressed);
    Object.assign(shown, { x, y, w: cur.w, h: cur.h, r: cur.r, snapped, onText, labeled, pressed, label: label || shown.label });
    if (settled) running = false;
    else requestAnimationFrame(frame);
  }
}

// Work filter: show only the cards tagged with the chosen category ("all" shows everything)
(() => {
  const buttons = document.querySelectorAll('.filters button');
  if (!buttons.length) return;
  const cards = document.querySelectorAll('.project[data-tags]');
  buttons.forEach(btn => {  // how many cards each option shows, e.g. "design (4)"
    const f = btn.dataset.filter;
    const n = [...cards].filter(c => f === 'all' || c.dataset.tags.split(' ').includes(f)).length;
    const count = btn.querySelector('.count');
    if (count) count.textContent = '(' + n + ')';
  });
  buttons.forEach(btn => btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    cards.forEach(c => { c.hidden = f !== 'all' && !c.dataset.tags.split(' ').includes(f); });
  }));
})();

// The name writes itself on: every pixel of the lettering fades in when the pen reaches it.
// assets/name-time.png holds, per pixel, when that is (0-254 across the whole writing time;
// made by scripts/name-strokes.py from the pen paths, so loops and crossings come in stroke order)
(() => {
  const root = document.documentElement;
  const img = document.querySelector('.hello img.name');
  const done = () => root.classList.remove('writing');
  if (!img || matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  const duration = parseFloat(img.dataset.duration) * 1000, TIP = 70;  // ms for one pixel to fade in
  const load = src => new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });
  const pixels = i => {
    const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height);
  };
  Promise.all([img.decode ? img.decode().then(() => img) : load(img.src), load(img.dataset.times)]).then(([ink, times]) => {
    const src = pixels(ink), tm = pixels(times), w = src.width, h = src.height;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h; canvas.className = 'name'; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', img.alt);
    const g = canvas.getContext('2d'), out = g.createImageData(w, h);
    // only the inked pixels, with their reveal moments in ms
    const idx = [], when = [];
    for (let i = 0; i < w * h; i++) if (src.data[i * 4 + 3]) { idx.push(i); when.push(tm.data[i * 4] / 254 * duration); }
    for (const i of idx) { const o = i * 4; out.data[o] = src.data[o]; out.data[o + 1] = src.data[o + 1]; out.data[o + 2] = src.data[o + 2]; }
    img.replaceWith(canvas); done();
    let start;
    const frozen = parseFloat(new URLSearchParams(location.search).get('name-t'));  // ?name-t=1.2 shows that moment (for checking frames)
    const frame = now => {
      start ??= now;
      const t = isNaN(frozen) ? now - start : frozen * 1000;
      for (let k = 0; k < idx.length; k++) {
        const f = (t - when[k]) / TIP, o = idx[k] * 4 + 3;
        out.data[o] = f <= 0 ? 0 : f >= 1 ? src.data[o] : src.data[o] * f;
      }
      g.putImageData(out, 0, 0);
      if (!isNaN(frozen)) return;
      if (t < duration + TIP) requestAnimationFrame(frame);
      else canvas.replaceWith(img);  // finished: the plain image again (crisp, draggable-proof, no canvas left running)
    };
    requestAnimationFrame(frame);
  }).catch(done);
})();
