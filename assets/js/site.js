// Shared scripts for the footer and custom cursor

// East coast clock in the footer, e.g. "3:42:07 PM"
const clock = document.getElementById('clock');
if (clock) {
  const clockFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', second: '2-digit' });
  (function tick() {
    clock.textContent = clockFormat.format(new Date());
    setTimeout(tick, 1000 - Date.now() % 1000);  // update right on the second
  })();
}

// Custom cursor (mouse/trackpad only; touch devices keep their normal behavior).
// A small translucent circle that follows the pointer. Over a link or button it grows a little
// and softens, and over text it becomes a slim vertical bar the height of the line, like the iPad pointer.
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const dot = document.createElement('div');
  dot.className = 'cursor';
  dot.setAttribute('aria-hidden', 'true');
  document.body.appendChild(dot);
  document.body.classList.add('has-cursor');

  const DOT = 12;   // the circle's size
  const LINK = 22;  // its size over a link or button
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // how much of the remaining distance to cover per 60fps frame (1 = instant)
  const FOLLOW = reduceMotion ? 1 : 0.75;  // position
  const MORPH = reduceMotion ? 1 : 0.3;    // shape changes, into and out of the text bar

  let mouseX = 0, mouseY = 0, link = false;
  let text = null;  // { cy, h } of the line of text under the pointer, if any
  let textStale = true;  // the text lookup forces a layout, so it only reruns after the pointer or page moves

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
  const shown = {};  // what was last written to the page, so unchanged styles aren't rewritten
  let last = 0, running = false;

  // The loop only runs while the dot has somewhere to go, so an idle page does no work.
  function wake() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }
  function track(element) {
    link = !!element?.closest('a, button');
    textStale = true;
  }

  addEventListener('mousemove', e => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    track(e.target);
    if (!dot.classList.contains('visible')) {
      cur.cx = mouseX; cur.cy = mouseY;
      dot.classList.add('visible');
    }
    wake();
  }, { passive: true });
  // Scrolling can move text or a link under a stationary pointer without firing mousemove.
  let retarget = false;
  const moved = () => {
    if (!dot.classList.contains('visible')) return;
    retarget = true;
    wake();
  };
  addEventListener('scroll', moved, { passive: true, capture: true });
  addEventListener('resize', moved);
  document.addEventListener('mouseleave', () => dot.classList.remove('visible'));

  function frame(now) {
    // per-frame easing scaled by elapsed time, so it feels the same at 60Hz and 120Hz
    const dt = Math.min(now - last, 100) / (1000 / 60);
    last = now;
    const step = base => 1 - Math.pow(1 - base, dt);
    if (retarget) {
      retarget = false;
      track(document.elementFromPoint(mouseX, mouseY));
    }
    if (textStale) { text = link ? null : textLineAt(mouseX, mouseY); textStale = false; }
    // text: a slim bar that follows the pointer sideways but sits centered on the line
    const goal = text ? { cx: mouseX, cy: text.cy, w: 2.5, h: text.h, r: 1.25 }
                      : link ? { cx: mouseX, cy: mouseY, w: LINK, h: LINK, r: LINK / 2 }
                      : { cx: mouseX, cy: mouseY, w: DOT, h: DOT, r: DOT / 2 };
    const move = step(FOLLOW), morph = step(MORPH);
    let settled = true;
    for (const key of ['cx', 'cy', 'w', 'h', 'r']) {
      const k = key === 'cx' || key === 'cy' ? move : morph;
      cur[key] += (goal[key] - cur[key]) * k;
      if (Math.abs(goal[key] - cur[key]) < 0.05) cur[key] = goal[key];  // close enough: land exactly
      else settled = false;
    }
    const x = cur.cx - cur.w / 2, y = cur.cy - cur.h / 2;
    if (x !== shown.x || y !== shown.y) dot.style.transform = `translate(${x}px, ${y}px)`;
    // size changes cost a layout, so they're only written while the shape is morphing
    if (cur.w !== shown.w) dot.style.width = cur.w + 'px';
    if (cur.h !== shown.h) dot.style.height = cur.h + 'px';
    if (cur.r !== shown.r) dot.style.borderRadius = cur.r + 'px';
    const onText = !!text, onLink = link;
    if (onText !== shown.onText) dot.classList.toggle('text', onText);
    if (onLink !== shown.onLink) dot.classList.toggle('link', onLink);
    Object.assign(shown, { x, y, w: cur.w, h: cur.h, r: cur.r, onText, onLink });
    if (settled) running = false;
    else requestAnimationFrame(frame);
  }
}

// Touch previews every visible cover. A mouse previews only the image under the
// cursor, while keyboard users can still focus the whole project link.
(() => {
  const grid = document.querySelector('.projects');
  if (!grid) return;
  const covers = grid.querySelectorAll('.cover');
  const touch = matchMedia('(hover: none), (pointer: coarse)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set();
  let hovered, focused;
  // Dormant's logo builds itself like the case study's opening, each time it comes into view or back from a hover.
  const boot = grid.querySelector('.cover .dc-boot');
  const bootCover = boot?.closest('.cover');
  let bootShown = false;
  boot?.classList.add('ready');
  function replayBoot() {
    boot.classList.remove('ready', 'go');
    boot.getBoundingClientRect();  // restart from the first frame
    boot.classList.add('ready', 'go');
  }

  function play(video) {
    video.muted = true;
    video.play().catch(() => {});  // Keep the poster if the browser blocks autoplay.
  }
  function sync() {
    const enabled = !reduced.matches && !document.hidden && !document.body.classList.contains('sheet-open');
    for (const cover of covers) {
      const shown = enabled && visible.has(cover);
      const active = shown && (touch.matches || cover === (focused || hovered));
      cover.classList.toggle('preview-active', active);
      if (cover === bootCover) {
        const resting = shown && !active;
        if (resting && !bootShown) replayBoot();
        bootShown = resting;
      }
      for (const video of cover.querySelectorAll('video')) {
        // the piano's keys play whenever the card is on screen; other videos only while previewing
        const run = video.classList.contains('piano-preview') ? shown : active;
        if (run && video.paused) play(video);
        else if (!run && !video.paused) video.pause();
      }
    }
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    sync();
  });
  covers.forEach(cover => {
    observer.observe(cover);
    const card = cover.closest('.project');
    card.addEventListener('focus', () => {
      if (card.matches(':focus-visible')) focused = cover;
      sync();
    });
    card.addEventListener('blur', () => { focused = null; sync(); });
    cover.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch') return;
      hovered = cover;
      sync();
    });
    cover.addEventListener('pointerleave', () => { hovered = null; sync(); });
  });
  // Tabbing can scroll another cover under a stationary pointer. Only real movement takes over.
  let pointerX, pointerY;
  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || (e.clientX === pointerX && e.clientY === pointerY)) return;
    pointerX = e.clientX;
    pointerY = e.clientY;
    if (!focused) return;
    focused = null;
    sync();
  });
  // Some browsers require a gesture even for muted, inline video.
  function retryPlayback() {
    grid.querySelectorAll('.preview-active video').forEach(video => {
      if (video.paused) play(video);
    });
  }
  document.addEventListener('touchend', retryPlayback, { passive: true });
  document.addEventListener('keydown', retryPlayback);
  new MutationObserver(sync).observe(document.body, { attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', sync);
  touch.addEventListener('change', sync);
  reduced.addEventListener('change', sync);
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


// Play sheet: clicking a card opens its write-up over the page at its own address
// (/project/penn-spark), so it can be linked to directly; back, esc, the x, or clicking outside close it
(() => {
  const sheet = document.querySelector('.sheet');
  if (!sheet) return;
  const backdrop = document.querySelector('.sheet-backdrop');
  const body = sheet.querySelector('.sheet-body');
  const closeBtn = sheet.querySelector('.sheet-close');
  // The homepage's title. Not document.title: project/<slug>.html starts out with its project's.
  const baseTitle = document.querySelector('meta[property="og:site_name"]').content;
  const slugOf = path => (path.match(/^\/project\/([\w-]+)\/?$/) || [])[1];
  let openSlug = null, hideTimer;

  // Recordings of a website: each loops while it is on screen, and clicking one pauses or plays it.
  function setupClips(clips) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    clips.querySelectorAll('button').forEach(button => {
      const video = button.querySelector('video');
      video.muted = true;
      let inView = false, wanted = !reduced.matches;  // with reduced motion, only a click starts it
      const sync = () => {
        if (inView && wanted) video.play().catch(() => {});  // keep the poster if the browser blocks autoplay
        else video.pause();
      };
      const label = () => button.setAttribute('aria-label', (video.paused ? 'Play ' : 'Pause ') + button.dataset.title + ' recording');
      label();
      video.addEventListener('play', label);
      video.addEventListener('pause', label);
      button.onclick = () => { wanted = video.paused; inView = true; sync(); };
      new IntersectionObserver(entries => {
        inView = entries.at(-1).intersectionRatio >= .25;
        sync();
      }, { threshold: [0, .25] }).observe(button);
    });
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
      label.textContent = String(i + 1).padStart(2, '0');
      card.append(img, label);
      card.onclick = e => {
        // A pointer release can also generate a click, even after a short drag.
        if (e.detail && wasDragged && !indexed) return;
        if (indexed) {
          current = i;
          setView('layered');
          deck.scrollIntoView({ block: 'center', behavior: 'instant' });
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
        else card.setAttribute('aria-label', card.querySelector('img').alt + '. Show next design');
      });
      const image = cards[current].querySelector('img');
      nav.querySelector('.slide-description').textContent = '. ' + image.dataset.title;
      nav.querySelector('span').textContent = (current + 1) + ' / ' + cards.length;
    }

    function setView(view) {
      indexed = view === 'index';
      gallery.dataset.view = view;
      for (const button of modes.children) {
        button.setAttribute('aria-pressed', String(button.dataset.view === view));
      }
      render();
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
    body.replaceChildren(tpl.content.cloneNode(true));
    body.scrollTop = 0;
    const gallery = body.querySelector('.gallery');
    const clips = body.querySelector('.site-clips');
    if (clips) setupClips(clips);
    handleGalleryKey = gallery && !clips ? setupGallery(gallery) : null;
    body.querySelectorAll('h2 .ink').forEach(title => ink.write(title, animate ? 250 : 0));
    document.title = tpl.content.querySelector('h2').textContent.trim() + ' / ' + baseTitle;
    sheet.hidden = backdrop.hidden = false;
    document.querySelector('.split').inert = true;
    document.body.classList.add('sheet-open');
    if (!animate) sheet.style.transition = backdrop.style.transition = 'none';
    sheet.offsetWidth;  // start from the closed state so it slides in
    sheet.classList.add('open'); backdrop.classList.add('open');
    if (!animate) requestAnimationFrame(() => { sheet.style.transition = backdrop.style.transition = ''; });
    openSlug = slug;
    if (animate) closeBtn.focus({ preventScroll: true });  // not on a direct visit, where it would just show a focus ring
    return true;
  }
  let openedByPointer = false;  // opened with a click or tap, not the keyboard
  function hide() {
    if (!openSlug) return;
    const opener = document.querySelector(`a.project[href="/project/${openSlug}"]`);
    openSlug = null;
    handleGalleryKey = null;
    sheet.classList.remove('open'); backdrop.classList.remove('open');
    document.querySelector('.split').inert = false;
    document.body.classList.remove('sheet-open');
    document.title = baseTitle;
    hideTimer = setTimeout(() => {
      sheet.hidden = backdrop.hidden = true;
      body.replaceChildren();
    }, 500);
    // Focus goes back to the card either way. Only show its focus ring if the sheet was opened from the keyboard:
    // after a click, closing with Esc would otherwise make the browser draw one.
    if (opener && openedByPointer) {
      opener.classList.add('quiet-focus');
      opener.addEventListener('blur', () => opener.classList.remove('quiet-focus'), { once: true });
    }
    opener?.focus({ preventScroll: true, focusVisible: !openedByPointer });
  }
  function close() {
    if (!openSlug) return;
    if (history.state?.sheet === openSlug) return history.back();
    // Direct visits have no portfolio entry to go back to.
    history.replaceState(null, '', '/');
    hide();
  }
  document.querySelectorAll('a.project[data-tags~="play"][href^="/project/"]').forEach(card => card.addEventListener('click', e => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const slug = slugOf(card.pathname);
    if (!slug || !show(slug)) return;
    openedByPointer = e.detail > 0;  // a keyboard Enter on a link reports 0 clicks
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

// ⌘G (Ctrl+G) shows the layout grid over the page, and hides it again
(() => {
  let overlay;
  addEventListener('keydown', e => {
    if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'g') return;
    e.preventDefault();
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'grid-overlay';
      overlay.setAttribute('aria-hidden', 'true');
      overlay.hidden = true;
      for (let i = 0; i < 16; i++) overlay.append(document.createElement('i'));  // enough for the widest grid; extras wrap out of sight
      document.body.append(overlay);
    }
    overlay.hidden = !overlay.hidden;
  });
})();

