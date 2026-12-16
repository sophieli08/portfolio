// Shared scripts for the footer and custom cursor

// East coast clock in the footer, e.g. "3:42:07 PM"
const clock = document.getElementById('clock');
const clockFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', second: '2-digit' });
function tick() {
  if (!clock) return;  // pages without the footer (the playground)
  clock.textContent = clockFormat.format(new Date());
  setTimeout(tick, 1000 - Date.now() % 1000);  // update right on the second
}
tick();

// Show one photo per visit to the words, starting with the original CSS background.
const blanket = document.querySelector('.burrito');
if (blanket) {
  const card = blanket.querySelector('.burrito-pic');
  const photos = [
    ['', card.getAttribute('aria-label')],
    ['/assets/burrito-tennis.webp', 'Sharing my burrito blanket by the tennis courts'],
    ['/assets/burrito-couch.webp', 'Wrapped in my burrito blanket on the couch', '0 40%', '128%'],  // closer in, with my face in the middle
    ['/assets/burrito-headphones.webp', 'Laughing in my burrito blanket with headphones on'],
    ['/assets/burrito-bus.webp', 'Hiding under my burrito blanket on the bus'],
    ['/assets/burrito-window.webp', 'Asleep in my burrito blanket by the bus window'],
  ];
  let next = 0;
  blanket.addEventListener('pointerenter', () => {
    const [src, description, position = '', size = ''] = photos[next];
    card.style.backgroundImage = src ? `url("${src}")` : '';
    // photos fill the card as set in the CSS, unless they have their own framing above
    card.style.backgroundPosition = position;
    card.style.backgroundSize = size;
    card.setAttribute('aria-label', description);
    next = (next + 1) % photos.length;
    // Warm the next photo only once someone has found the blanket.
    if (next) new Image().src = photos[next][0];
  });
}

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
  const surfaceRadius = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--radius'));
  const PAD = 8;          // space around a snapped element
  const PULL = 0.12;      // how much the highlight leans toward the pointer
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // how much of the remaining distance to cover per 60fps frame (1 = instant): the free dot
  // keeps up with the pointer almost exactly, snapping on/off a button glides a little
  const FOLLOW = reduceMotion ? 1 : 0.75;  // position while free
  const SNAP = reduceMotion ? 1 : 0.3;     // position while snapped, and all shape changes
  const PILL = reduceMotion ? 1 : 0.28;    // the label pill unrolling

  let mouseX = 0, mouseY = 0, target = null, pressed = false, link = false;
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

  // Collage previews uncover the artwork after the intro. Piano keeps its Exploration label.
  let previewing = null;
  document.querySelectorAll('.cover:has(.preview)').forEach(cover => {
    let timer;
    cover.addEventListener('mouseenter', () => {
      if (reduceMotion) return;
      timer = setTimeout(() => {
        previewing = cover;
        if (target === cover) {
          target = null;
          link = true;
          textStale = true;
          wake();
        }
      }, 900);
    });
    cover.addEventListener('mouseleave', () => {
      clearTimeout(timer);
      previewing = null;
    });
  });

  addEventListener('mousemove', e => {
    pressed = (e.buttons & 1) !== 0;
    mouseX = e.clientX;
    mouseY = e.clientY;
    // only things with data-cursor="..." change the dot: it turns into a pill with that text
    // (the project cards). Links and buttons no longer snap a box around themselves; the dot just
    // keeps following the pointer like a regular cursor
    target = document.body.classList.contains('dragging') ? null : e.target.closest('[data-cursor]');
    if (target === previewing) target = null;
    // over something clickable the dot grows a little instead of turning into the text bar, so a
    // link reads as "click" rather than "select"
    link = !target && !!e.target.closest('a, button, .burrito');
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
    const arrow = !!label && !!target.closest('a[target="_blank"]');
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
        r: vinyl ? (b.height + PAD * 2) / 2 : Math.min(surfaceRadius, (b.height + PAD * 2) / 2),
      };
    } else {
      if (textStale) { text = link ? null : textLineAt(mouseX, mouseY); textStale = false; }
      // text: a slim bar that follows the pointer sideways but sits centered on the line
      goal = text ? { cx: mouseX, cy: text.cy, w: 2.5, h: text.h, r: 1.25 }
                  : link ? { cx: mouseX, cy: mouseY, w: LINK, h: LINK, r: LINK / 2 }
                  : { cx: mouseX, cy: mouseY, w: DOT, h: DOT, r: DOT / 2 };
    }
    if (pressed) {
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
    if (pressed !== shown.pressed) dot.classList.toggle('pressed', pressed);
    Object.assign(shown, { x, y, w: cur.w, h: cur.h, r: cur.r, snapped, onText, onLink, labeled, pressed, label: label || shown.label });
    if (settled) running = false;
    else requestAnimationFrame(frame);
  }
}

// Pause the grid behind an open project. The piano rests as just its keys; on hover, keyboard focus or
// touch scroll it opens to the score (see the CSS) and then plays. The poster covers blocked autoplay.
(() => {
  const video = document.querySelector('.piano-preview');
  const card = video?.closest('.project');
  const cover = video?.closest('.cover');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let hovered = false;  // not :hover, which can stick after a tap or a trip to the piano's tab
  function syncPiano() {
    if (!video) return;
    const visible = !document.hidden && cover.classList.contains('in-view');
    if (!visible) hovered = false;
    const open = visible && !reduced.matches && !document.body.classList.contains('sheet-open') &&
      (hovered || card.matches(':focus-visible') || cover.classList.contains('preview-active'));
    if (open === cover.classList.contains('piano-open')) return;
    cover.classList.toggle('piano-open', open);
    if (!open) {
      cover.classList.remove('piano-playing');
      video.pause();
      if (video.currentTime) video.currentTime = 0;
      return;
    }
    video.preload = 'auto';  // load while the keys slide
    // Reversing a transition cancels its finished promise. Only uncover the full
    // video once the slide has settled and playback actually starts.
    Promise.all(video.getAnimations().map(a => a.finished)).then(async () => {
      if (!cover.classList.contains('piano-open')) return;
      await video.play();
      if (!video.paused) cover.classList.add('piano-playing');
    }).catch(() => {});  // interrupted slide or blocked autoplay leaves the still in place
  }
  function hover(e) {
    const over = e.type !== 'pointerleave' && e.pointerType !== 'touch';
    if (over === hovered) return;
    hovered = over;
    syncPiano();
  }
  ['pointerenter', 'pointermove', 'pointerleave'].forEach(type => card?.addEventListener(type, hover));
  ['focus', 'blur'].forEach(type => card?.addEventListener(type, syncPiano));
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      entry.target.classList.toggle('in-view', entry.intersectionRatio >= .3);
    }
    syncPiano();
  }, { threshold: .3 });
  document.querySelectorAll('.projects .cover').forEach(cover => observer.observe(cover));
  const classes = new MutationObserver(syncPiano);
  classes.observe(document.body, { attributeFilter: ['class'] });
  if (cover) classes.observe(cover, { attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', syncPiano);
  reduced.addEventListener('change', syncPiano);
})();

// Dormant's preview is three phones with short clips inside: they load and play only while the card is showing them.
(() => {
  const cover = document.querySelector('.cover.dormant');
  if (!cover) return;
  const card = cover.closest('.project');
  const clips = cover.querySelectorAll('.preview video');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function sync() {
    const showing = cover.classList.contains('preview-active') || card.matches(':focus-visible') ||
      (card.matches(':hover') && !card.parentElement.classList.contains('scroll-previews'));
    const play = showing && !reduced.matches && !document.hidden && !document.body.classList.contains('sheet-open');
    clips.forEach(clip => play ? clip.play().catch(() => {}) : clip.pause());
  }
  ['pointerenter', 'pointerleave', 'focus', 'blur'].forEach(type => card.addEventListener(type, sync));
  new MutationObserver(sync).observe(cover, { attributeFilter: ['class'] });
  new MutationObserver(sync).observe(document.body, { attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
})();

// Reveal the design under the reader's eye, leaving the edges of the feed still.
(() => {
  const grid = document.querySelector('.projects');
  if (!grid) return;
  const touch = matchMedia('(hover: none), (pointer: coarse)');
  const covers = Array.from(grid.querySelectorAll('.cover > :is(.preview, .piano-preview)'), preview => preview.parentElement);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active, frame, timer, touchX = 0;

  function select(cover) {
    if (cover === active) return;
    active?.classList.remove('preview-active');
    active = cover;
    active?.classList.add('preview-active');
  }
  function reset() {
    grid.classList.toggle('scroll-previews', touch.matches);
    cancelAnimationFrame(frame);
    frame = 0;
    clearTimeout(timer);
    select(null);
  }
  function preview() {
    frame = 0;
    // On tablets the finger's column breaks a tie between covers in the same row.
    const line = innerHeight * .56;
    let nearest = null, distance = Infinity;
    for (const cover of covers) {
      const { top, bottom, left, right } = cover.getBoundingClientRect();
      if (line < top || line > bottom) continue;
      const dx = Math.abs(touchX - (left + right) / 2);
      if (dx < distance) {
        nearest = cover;
        distance = dx;
      }
    }
    select(nearest);
  }
  window.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
  window.addEventListener('scroll', () => {
    if (!touch.matches || reduced.matches || document.body.classList.contains('sheet-open')) return;
    if (!frame) frame = requestAnimationFrame(preview);
    clearTimeout(timer);
    timer = setTimeout(reset, 2200); // let the preview play briefly, then return to the still
  }, { passive: true });
  reset();
  touch.addEventListener('change', reset);
  reduced.addEventListener('change', reset);
  document.addEventListener('visibilitychange', reset);
  grid.addEventListener('focusin', reset);
})();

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
    const bar = btn.closest('.masthead');
    if (getComputedStyle(bar).position === 'sticky') {
      const offset = document.querySelector('main.home').getBoundingClientRect().top - bar.getBoundingClientRect().bottom - 16;
      if (offset < 0) window.scrollBy(0, offset);
    }
  }));
})();


// Project sheet: clicking a card opens its write-up over the page at its own address
// (/project/penn-spark), so it can be linked to directly; back, esc, the x, or clicking outside close it
(() => {
  const sheet = document.querySelector('.sheet');
  if (!sheet) return;
  const backdrop = document.querySelector('.sheet-backdrop');
  const body = sheet.querySelector('.sheet-body');
  // Move the live footer with its clock and blanket listener into the open sheet.
  // Reserve its space so closing the sheet restores the homepage scroll position.
  const footer = document.querySelector('body > footer');
  const space = document.createElement('div');
  const closeBtn = sheet.querySelector('.sheet-close');
  const baseTitle = document.title;
  const slugOf = path => (path.match(/^\/project\/([\w-]+)\/?$/) || [])[1];
  let openSlug = null, hideTimer;

  // Each play needs a fresh URL to restart the one-shot PNG. Download it only on first use.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let ucBlob;
  function setupConstruction(button) {
    const img = button.querySelector('.uc');
    const still = '/assets/under-construction-still.png';
    async function play() {
      try {
        ucBlob ??= fetch(img.dataset.animation).then(response => {
          if (!response.ok) throw new Error('Animation unavailable');
          return response.blob();
        });
        const blob = await ucBlob;
        if (!button.isConnected) return;
        if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
        img.src = URL.createObjectURL(blob);
      } catch {
        ucBlob = null;
        img.src = still;
      }
    }
    button.onclick = play;
    if (reduced.matches) img.src = still;
    else play();
  }

  function releaseConstruction() {
    body.querySelectorAll('.uc[src^="blob:"]').forEach(img => URL.revokeObjectURL(img.src));
  }

  function setupGallery(gallery) {
    const deck = gallery.querySelector('.artworks');
    const controls = document.querySelector('#gallery-controls').content.cloneNode(true);
    const modes = controls.querySelector('.gallery-modes');
    const nav = controls.querySelector('.gallery-nav');
    const [prev, next] = nav.querySelectorAll('button');
    deck.before(modes);
    deck.after(nav);

    let current = 0, direction = -1, indexed = false, drag = null;
    let wasDragged = false;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const cards = [...deck.querySelectorAll('img')].map((img, i) => {
      const card = document.createElement('button');
      card.type = 'button';
      img.draggable = false;
      img.replaceWith(card);
      const label = document.createElement('span');
      label.textContent = String(i + 1).padStart(2, '0') + ' / ' + img.dataset.title;
      card.append(img, label);
      card.onclick = e => {
        // A pointer release can also generate a click, even after a short drag.
        if (e.detail && wasDragged && !indexed) return;
        if (indexed) {
          current = i;
          setView('layered');
          if (e.detail === 0) card.focus({ preventScroll: true });
        } else if (i === current) {
          advance(1, direction, e.detail === 0);
        }
      };
      return card;
    });

    function render() {
      cards.forEach((card, i) => {
        const depth = (i - current + cards.length) % cards.length;
        card.dataset.depth = depth;
        card.hidden = !indexed && depth > 2;
        card.inert = !indexed && depth !== 0;
        card.setAttribute('aria-current', String(depth === 0));
        if (indexed) card.removeAttribute('aria-label');
        else card.setAttribute('aria-label', card.firstChild.alt + '. Show next design');
      });
      const image = cards[current].firstChild;
      nav.querySelector('em').textContent = image.dataset.title;
      nav.querySelector('span').textContent = (current + 1) + ' / ' + cards.length;
    }

    function setView(view) {
      indexed = view === 'index';
      gallery.dataset.view = view;
      for (const button of modes.children) {
        button.setAttribute('aria-pressed', String(button.dataset.view === view));
      }
      render();
      body.scrollTop = 0;
    }

    function advance(step, side, keyboard = false) {
      if (indexed || drag) return;
      const top = cards[current];
      // Only carry keyboard focus between slides. A swipe can also focus the old button.
      const moveFocus = keyboard && document.activeElement === top;
      // Animate a copy so the original can immediately rejoin even a two-card stack.
      if (!reduced.matches) {
        const outgoing = top.cloneNode(true);
        outgoing.inert = true;
        outgoing.className = 'outgoing';
        deck.append(outgoing);
        const end = 'translateX(' + side * 94 + '%) rotate(' + side * 14 + 'deg)';
        const slide = outgoing.animate([
          { transform: getComputedStyle(top).transform, opacity: 1 },
          { transform: end, opacity: 0 }
        ], { duration: 420, easing: 'cubic-bezier(.22,.65,.3,1)' });
        slide.onfinish = () => outgoing.remove();
      }
      top.style.transform = '';
      direction = -side;
      current = (current + step + cards.length) % cards.length;
      render();
      if (moveFocus) cards[current].focus({ preventScroll: true });
    }

    modes.onclick = e => {
      const button = e.target.closest('button');
      if (button) setView(button.dataset.view);
    };
    prev.onclick = () => advance(-1, 1);
    next.onclick = () => advance(1, -1);

    // Count a trackpad swipe once, including the momentum events after release.
    let lastWheel = -Infinity, travel = 0, turned = false;
    deck.addEventListener('wheel', e => {
      if (indexed || e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (e.timeStamp - lastWheel > 180) {
        travel = 0;
        turned = false;
      }
      lastWheel = e.timeStamp;
      travel += e.deltaX;
      if (!turned && Math.abs(travel) > 48) {
        advance(Math.sign(travel), -Math.sign(travel));
        turned = true;
      }
    }, { passive: false });

    deck.onpointerdown = e => {
      const top = cards[current];
      if (indexed || !e.isPrimary || e.button !== 0 || !top.contains(e.target)) return;
      // A short drag on a keyboard-focused card can otherwise leave its ring visible.
      if (document.activeElement === top) top.blur();
      wasDragged = false;
      // Before the image loads, use the card width so a tiny movement isn't a swipe.
      drag = { id: e.pointerId, start: e.clientX, width: top.firstChild.offsetWidth || top.offsetWidth };
      top.setPointerCapture(e.pointerId);
      top.classList.add('dragging');
    };
    deck.onpointermove = e => {
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.start;
      if (Math.abs(dx) > 7) wasDragged = true;
      if (reduced.matches) return;
      cards[current].style.transform = 'translateX(' + dx + 'px) rotate(' + dx / drag.width * 12 + 'deg)';
    };
    deck.onlostpointercapture = deck.onpointerup = e => {
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.start;
      const swipe = e.type === 'pointerup' && Math.abs(dx) > Math.min(60, drag.width * 0.14);
      const top = cards[current];
      drag = null;
      if (swipe) advance(dx < 0 ? 1 : -1, Math.sign(dx));
      top.classList.remove('dragging');
      top.style.transform = '';
    };
    setView('layered');
    return e => {
      if (indexed || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const step = e.key === 'ArrowLeft' ? -1 : 1;
        advance(step, -step, true);
      }
    };
  }

  let handleGalleryKey;
  function show(slug, animate = true) {
    const tpl = document.querySelector(`template[data-project="${slug}"]`);
    if (!tpl) return false;
    clearTimeout(hideTimer);
    if (!space.isConnected) {
      space.style.height = footer.offsetHeight + 'px';
      footer.replaceWith(space);
    }
    releaseConstruction();
    body.replaceChildren(tpl.content.cloneNode(true), footer);
    body.scrollTop = 0;
    body.querySelectorAll('.uc-replay').forEach(setupConstruction);
    const gallery = body.querySelector('.gallery');
    handleGalleryKey = gallery ? setupGallery(gallery) : null;
    body.querySelectorAll('h2 .ink').forEach(title => ink.write(title, animate ? 250 : 0));
    document.title = tpl.content.querySelector('h2').textContent.trim() + ' / ' + baseTitle;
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
    const opener = document.querySelector(`a.project[href="/project/${openSlug}"]`);
    openSlug = null;
    handleGalleryKey = null;
    sheet.classList.remove('open'); backdrop.classList.remove('open');
    space.replaceWith(footer);
    document.body.classList.remove('sheet-open');
    document.title = baseTitle;
    hideTimer = setTimeout(() => {
      sheet.hidden = backdrop.hidden = true;
      releaseConstruction();
      body.replaceChildren();
    }, 500);
    opener?.focus({ preventScroll: true });
  }
  function close() {
    if (!openSlug) return;
    if (history.state?.sheet === openSlug) return history.back();
    // Direct visits have no portfolio entry to go back to.
    history.replaceState(null, '', '/');
    hide();
  }
  document.querySelectorAll('a.project[href^="/project/"]').forEach(card => card.addEventListener('click', e => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const slug = slugOf(card.pathname);
    if (!slug || !show(slug)) return;
    e.preventDefault();
    history.pushState({ sheet: slug }, '', card.href);
  }));
  addEventListener('popstate', () => {
    const slug = slugOf(location.pathname);
    if (slug) show(slug); else hide();
  });
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', close);
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && openSlug) close();
    else handleGalleryKey?.(e);
  });

  const start = slugOf(location.pathname);  // arrived at /project/... directly
  if (start && !show(start, false)) history.replaceState(null, '', '/');
})();

// Replay the original pen strokes in place, including during a previous replay.
(() => {
  const btn = document.querySelector('.name-replay');
  if (!btn?.getAnimations) return;
  btn.disabled = false;
  btn.setAttribute('aria-label', 'Sophie Li, replay handwriting');
  btn.addEventListener('click', () => {
    // Reduced motion skips automatic writing but permits a deliberate replay.
    btn.classList.add('replaying');
    const strokes = btn.getAnimations({ subtree: true });
    strokes.forEach(a => { a.currentTime = 0; a.play(); });
    Promise.allSettled(strokes.map(a => a.finished)).then(() => btn.classList.remove('replaying'));
  });
})();
