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
  dot.setAttribute('aria-hidden', 'true');
  const labelClip = document.createElement('span');
  labelClip.className = 'cursor-label-clip';
  const labelEl = document.createElement('span');  // the text when it turns into a label pill
  labelEl.className = 'cursor-label';
  labelClip.appendChild(labelEl);
  dot.appendChild(labelClip);
  document.body.appendChild(dot);
  document.body.classList.add('has-cursor');

  const DOT = 12;         // dot size
  const LINK = 22;        // dot size over a link or button
  const PAD = 8;          // space around a snapped element
  const PULL = 0.12;      // how much the highlight leans toward the pointer
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // how much of the remaining distance to cover per 60fps frame (1 = instant): the free dot
  // keeps up with the pointer almost exactly, snapping on/off a button glides a little
  const FOLLOW = reduceMotion ? 1 : 0.75;  // position while free
  const SNAP = reduceMotion ? 1 : 0.3;     // position while snapped, and all shape changes
  const PILL = reduceMotion ? 1 : 0.28;    // the label pill unrolling

  let mouseX = 0, mouseY = 0, target = null, pressed = false, info = false, link = false;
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
    // only things with data-cursor="..." change the dot: it turns into a pill with that text
    // (the project cards). Links and buttons no longer snap a box around themselves; the dot just
    // keeps following the pointer like a regular cursor
    target = document.body.classList.contains('dragging') ? null : e.target.closest('[data-cursor]');
    // over something clickable the dot grows a little instead of turning into the text bar, so a
    // link reads as "click" rather than "select"
    link = !target && !!e.target.closest('a, button, .burrito');
    info = !!(target && target.closest('.project.static'));  // nothing to open: the pill is a pale caption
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
    const arrow = !!target?.hasAttribute('data-cursor-arrow');
    const rightEdge = arrow ? document.documentElement.clientWidth - 12 : Infinity;
    if (label) {
      // a pill with the label, following the pointer like the free dot
      if (label !== shown.label || arrow !== shown.arrow) {
        labelEl.textContent = label;
        labelEl.classList.toggle('page-link', arrow);
        shown.arrow = arrow;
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
      if (textStale) { text = link ? null : textLineAt(mouseX, mouseY); textStale = false; }
      // text: a slim bar that follows the pointer sideways but sits centered on the line
      goal = text ? { cx: mouseX, cy: text.cy, w: 2.5, h: text.h, r: 1.25 }
                  : link ? { cx: mouseX, cy: mouseY, w: LINK, h: LINK, r: LINK / 2 }
                  : { cx: mouseX, cy: mouseY, w: DOT, h: DOT, r: DOT / 2 };
    }
    if (pressed && !info) {
      const scale = label ? 0.9 : 2 / 3;  // a label pill only dips a little, so its text still fits
      goal.w *= scale;
      goal.h *= scale;
      goal.r *= scale;
    }
    if (arrow) goal.cx = Math.min(goal.cx, rightEdge - goal.w / 2);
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
    if (target && !label) pillWidth = 0;  // snapped onto a button: no pill to roll back, so the box centers on it
    pillOut = !label && !target && cur.w > DOT + 0.5 && pillWidth > DOT;
    if (label || pillOut) {
      const t = Math.max(0, Math.min(1, (cur.w - DOT) / (pillWidth - DOT)));
      cur.cx = mouseX - (DOT / 2 + 9 * t) + cur.w / 2;  // the dot's own left edge, easing out to the little square
      if (arrow) cur.cx = Math.min(cur.cx, rightEdge - cur.w / 2);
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
    const onLink = !target && link;
    if (onLink !== shown.onLink) dot.classList.toggle('link', onLink);
    if (labeled !== shown.labeled) dot.classList.toggle('labeled', labeled);
    const press = pressed && !info;
    if (press !== shown.pressed) dot.classList.toggle('pressed', press);
    if (info !== shown.info) dot.classList.toggle('info', info);
    Object.assign(shown, { x, y, w: cur.w, h: cur.h, r: cur.r, snapped, onText, onLink, labeled, pressed: press, info, label: label || shown.label });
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


// Project sheet: clicking a card opens its write-up over the page at its own address
// (/project/dormant), so it can be linked to directly; back, esc, the x, or clicking outside close it
(() => {
  const sheet = document.querySelector('.sheet');
  if (!sheet) return;
  const backdrop = document.querySelector('.sheet-backdrop');
  const body = sheet.querySelector('.sheet-body');
  const closeBtn = sheet.querySelector('.sheet-close');
  const baseTitle = document.title;
  const slugOf = path => (path.match(/^\/project\/([\w-]+)\/?$/) || [])[1];
  let openSlug = null, opener = null, pushed = false, hideTimer;

  // An animated PNG only plays from the start when it loads under a new address, so each opening
  // swaps in a fresh blob URL of the already-downloaded file (no re-download)
  let ucBlob = null, ucUrl = null;
  fetch('/assets/under-construction-stacked.png').then(r => r.blob()).then(b => { ucBlob = b; }).catch(() => {});
  function restartLettering() {
    const img = body.querySelector('img.uc');
    if (!img || !ucBlob) return;
    if (ucUrl) URL.revokeObjectURL(ucUrl);
    img.src = ucUrl = URL.createObjectURL(ucBlob);
  }

  function show(slug, animate = true) {
    const tpl = document.querySelector(`template[data-project="${slug}"]`);
    if (!tpl) return false;
    clearTimeout(hideTimer);
    body.replaceChildren(tpl.content.cloneNode(true));
    body.scrollTop = 0;
    restartLettering();
    document.title = tpl.content.querySelector('h2').textContent.trim() + ' · ' + baseTitle;
    sheet.hidden = backdrop.hidden = false;
    document.body.classList.add('sheet-open');
    if (!animate) sheet.style.transition = backdrop.style.transition = 'none';
    sheet.offsetWidth;  // start from the closed state so it slides in
    sheet.classList.add('open'); backdrop.classList.add('open');
    if (!animate) requestAnimationFrame(() => { sheet.style.transition = backdrop.style.transition = ''; });
    openSlug = slug;
    if (animate) closeBtn.focus({ preventScroll: true });  // not on a direct visit, where it would just show a focus ring
    return true;
  }
  function hide() {
    if (!openSlug) return;
    openSlug = null;
    sheet.classList.remove('open'); backdrop.classList.remove('open');
    document.body.classList.remove('sheet-open');
    document.title = baseTitle;
    hideTimer = setTimeout(() => { sheet.hidden = backdrop.hidden = true; body.replaceChildren(); }, 500);
    if (opener) { opener.focus({ preventScroll: true }); opener = null; }
  }
  function close() {
    if (!openSlug) return;
    if (pushed) { pushed = false; history.back(); }       // back to the page it came from (popstate hides it)
    else { history.replaceState(null, '', '/'); hide(); }  // opened straight from a link: go home
  }

  document.querySelectorAll('a.project[href^="/project/"]').forEach(card => card.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;  // new tab etc. still work
    const slug = slugOf(card.getAttribute('href'));
    e.preventDefault();
    opener = card;
    if (show(slug)) { history.pushState({ sheet: slug }, '', card.getAttribute('href')); pushed = true; }
  }));
  addEventListener('popstate', () => {
    const slug = slugOf(location.pathname);
    if (slug) show(slug); else { pushed = false; hide(); }
  });
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', close);
  addEventListener('keydown', e => { if (e.key === 'Escape' && openSlug) close(); });

  const start = slugOf(location.pathname);  // arrived at /project/... directly
  if (start && !show(start, false)) history.replaceState(null, '', '/');
})();

// Replay for the name: shows up once the first writing has finished, then restarts it
(() => {
  const btn = document.querySelector('.name-replay');
  const svg = document.querySelector('.hello .name');
  if (!btn || !svg || !svg.getAnimations) return;
  // the full lettering fading in is the last step of the writing
  const settle = svg.querySelector('.name-settle');
  const cs = settle && getComputedStyle(settle);
  const ms = cs ? (parseFloat(cs.animationDelay) + parseFloat(cs.animationDuration)) * 1000 : 0;
  setTimeout(() => btn.classList.remove('waiting'), ms || 0);
  btn.addEventListener('click', () => {
    btn.classList.remove('spin');
    void btn.offsetWidth;  // restart the icon spin
    btn.classList.add('spin');
    svg.getAnimations({ subtree: true }).forEach(a => { a.currentTime = 0; a.play(); });
  });
})();
