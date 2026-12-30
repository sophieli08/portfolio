// Shared scripts for the footer, cursor and project previews

// East coast clock in the footer, e.g. "3:42:07 PM"
const clock = document.getElementById('clock');
if (clock) {
  const clockFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', second: '2-digit' });
  (function tick() {
    clock.textContent = clockFormat.format(new Date());
    setTimeout(tick, 1000 - Date.now() % 1000);  // update right on the second
  })();
}

// The cursor: a see-through circle that grows over anything you can press, and shrinks while pressed.
// Over text you can't press it becomes a slim upright bar, like the iPad's.
// It goes by what is actually moving, not by what the computer says its main input is: laptops with a touchscreen
// often report touch, even while a trackpad is in use. The computer's own cursor is hidden only once the circle has
// been drawn, so if anything here can't run, the normal one is still there.
(() => {
  if (!window.PointerEvent) return;
  const REST = 16, OVER = 24, PRESS = 10, PRESS_OVER = 12;  // the circle's sizes
  const BAR = 2.5;  // the text bar's width; its height comes from the size of the text
  const EASE = 45;  // ms: how quickly it changes shape. It slows into the new shape and never passes it
  const MIN_PRESS = 110;  // ms: a trackpad tap is over almost instantly, so hold the press long enough to see
  const PRESSABLE = 'a[href], button:not(:disabled), summary, label, select, [role="button"]';
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const forced = matchMedia('(forced-colors: active)');

  const dot = document.createElement('div');
  dot.className = 'cursor';
  dot.setAttribute('aria-hidden', 'true');
  document.body.append(dot);

  let x = 0, y = 0, shown = false, over = false, recheck = false;
  let pressed = false, hold = 0;  // hold: how much of the shortest press is still to be shown
  let target = null, line = null, stale = false;  // the element and the line of text under the pointer
  let selecting = false, barHeight = REST;  // a drag that starts on text keeps the bar until it ends
  let width = REST, height = REST, middle = 0, lift = 0, fresh = true;
  let last = 0, running = false;

  // Frames are only requested while something is changing, so a still page does no work.
  function wake() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }
  function hide() {
    shown = pressed = selecting = false;
    hold = 0;
    root.classList.remove('has-cursor');
  }
  const isPressable = element => !!element?.closest?.(PRESSABLE);

  // The line of plain text at a point, if there is one: its middle, and how tall the bar should be.
  function lineAt(x, y) {
    const node = document.caretPositionFromPoint ? document.caretPositionFromPoint(x, y)?.offsetNode
      : document.caretRangeFromPoint?.(x, y)?.startContainer;
    if (node?.nodeType !== Node.TEXT_NODE || !node.data.trim() || !target?.contains(node)) return null;
    const style = getComputedStyle(node.parentElement);
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const box of range.getClientRects()) {
      // reach across the space between lines, so it stays a bar from one line to the next
      const reach = Math.max(0, ((parseFloat(style.lineHeight) || 0) - box.height) / 2) + 0.5;
      if (x >= box.left - 2 && x <= box.right + 2 && y >= box.top - reach && y <= box.bottom + reach) {
        return { middle: box.top + box.height / 2, height: Math.round(parseFloat(style.fontSize) * 1.15) };
      }
    }
    return null;
  }

  function frame(now) {
    if (!shown) { running = false; return; }
    if (recheck) {
      recheck = false;
      target = document.elementFromPoint(x, y);
      over = isPressable(target);
      stale = true;
    }
    const elapsed = Math.min(Math.max(now - last, 0), 64);  // a stalled frame counts as a short one, so nothing is skipped
    last = now;
    const held = pressed || hold > 0;
    hold -= elapsed;
    if (stale) {
      stale = false;
      line = over ? null : lineAt(x, y);
      if (line) barHeight = line.height;
    }
    const bar = !!line || selecting;
    const round = held ? (over ? PRESS_OVER : PRESS) : (over ? OVER : REST);
    const goalWidth = bar ? BAR : round, goalHeight = bar ? barHeight : round;
    // eased by elapsed time, so it moves the same on 60Hz and 120Hz screens
    const step = fresh || reduced.matches ? 1 : 1 - Math.exp(-elapsed / EASE);
    fresh = false;
    const near = (value, goal) => Math.abs(goal - value) < 0.03 ? goal : value + (goal - value) * step;
    width = near(width, goalWidth);
    height = near(height, goalHeight);
    // sideways it is always exactly on the pointer; up and down, the bar rests on the middle of its line
    const goalLift = line ? line.middle - y : 0;
    lift = near(line ? middle - y : lift, goalLift);
    middle = y + lift;
    const settled = width === goalWidth && height === goalHeight && lift === goalLift;
    dot.style.width = width + 'px';
    dot.style.height = height + 'px';
    dot.style.transform = `translate3d(${x - width / 2}px, ${middle - height / 2}px, 0)`;
    dot.classList.toggle('text', bar);
    root.classList.add('has-cursor');
    if (settled && !held) running = false;
    else requestAnimationFrame(frame);
  }

  function follow(e) {
    if (e.pointerType === 'touch' || forced.matches) return hide();
    x = e.clientX;
    y = e.clientY;
    target = e.target;
    over = isPressable(target);
    stale = true;
    if (!(e.buttons & 1)) pressed = selecting = false;  // let go outside the window, or over a menu
    if (!shown) {
      shown = fresh = true;
      middle = y;
      lift = 0;
    }
    wake();
  }
  const listen = { passive: true, capture: true };
  addEventListener('pointermove', follow, listen);
  addEventListener('pointerover', follow, listen);  // something new arrived under a still pointer
  addEventListener('pointerdown', e => {
    follow(e);
    if (!shown || e.button !== 0) return;
    pressed = true;
    selecting = !over && !!lineAt(x, y);
    hold = MIN_PRESS;
    wake();
  }, listen);
  addEventListener('pointerup', () => {
    pressed = selecting = false;
    wake();
  }, listen);
  addEventListener('scroll', () => {
    if (!shown) return;
    recheck = true;
    wake();
  }, listen);
  // The browser draws its own cursor while dragging a link or picture, and outside the window.
  addEventListener('pointercancel', hide, listen);
  addEventListener('dragstart', hide, listen);
  root.addEventListener('pointerleave', hide);
  addEventListener('pagehide', hide);
  forced.addEventListener?.('change', hide);
})();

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

