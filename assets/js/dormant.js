// Dormant case study: the section rail, the opening animation and the demo players

(() => {
  const study = document.querySelector('.dormant-case');
  if (!study) return;

  // Rail: plain anchor links do the jumping (so deep links and back/forward just work);
  // this only marks the section being read
  const backToTop = document.querySelector('.dc-top');
  const links = [...document.querySelectorAll('.dc-rail li a')];
  const chapters = links.map(link => study.querySelector(link.hash));
  let queued = false;
  function updateRail() {
    queued = false;
    backToTop.hidden = scrollY < 160;
    const page = document.documentElement;
    const atEnd = scrollY + innerHeight >= page.scrollHeight - 2;
    const line = innerHeight * .28;
    const current = atEnd ? chapters.length - 1
      : Math.max(0, chapters.findLastIndex(section => section.getBoundingClientRect().top <= line));
    links.forEach((link, index) => {
      if (index === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  function queueRail() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(updateRail);
  }
  addEventListener('scroll', queueRail, { passive: true });
  addEventListener('resize', queueRail);
  addEventListener('pageshow', queueRail);
  updateRail();

  // The app's loading animation plays once when it scrolls into view; clicking replays it
  const boot = study.querySelector('.dc-boot');
  if (boot) {
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const allow = () => { boot.disabled = still.matches; };
    allow();
    still.addEventListener('change', allow);
    boot.classList.add('ready');  // holds the first frame
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      boot.classList.add('go');
      seen.disconnect();
    }, { threshold: .6 });
    seen.observe(boot);
    boot.addEventListener('click', () => {
      boot.classList.remove('ready', 'go');
      boot.getBoundingClientRect();  // restart from the first frame
      boot.classList.add('ready', 'go');
    });
  }

  // Reveal each comparison and the identity heading once as it enters view.
  study.querySelectorAll('.dc-pair, .dc-identity-title').forEach((panel) => {
    panel.classList.add('ready');  // holds the first frame
    // Wait until the whole heading is comfortably inside the viewport before the house slides in.
    const heading = panel.classList.contains('dc-identity-title');
    const arrived = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || (heading && entry.intersectionRatio < 1)) return;
      panel.classList.add('go');
      arrived.disconnect();
    }, heading ? { threshold: 1, rootMargin: '0px 0px -96px' } : { threshold: .6 });
    arrived.observe(panel);
  });

  // Timelapse to song: the phone grows toward its song card as the panel scrolls up the screen
  const zoom = study.querySelector('.dc-zoom');
  if (zoom) {
    const stage = zoom.querySelector('.dc-stage');
    const phone = stage.querySelector('.dc-demo');
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let shown = null, last = 0, moving = false;
    function move(now) {
      moving = false;
      if (still.matches) { phone.style.transform = ''; shown = null; return; }
      const box = stage.getBoundingClientRect();
      // from just below the middle of the screen, where the whole phone is in view, to when the song copy is being read
      const middle = (box.top + box.height / 2) / document.documentElement.clientHeight;
      const goal = Math.min(Math.max((.58 - middle) / .34, 0), 1);
      // ease toward the scroll position, so the steps of a mouse wheel don't show
      const t = shown = shown === null || Math.abs(goal - shown) < .001 ? goal
        : shown + (goal - shown) * (1 - Math.exp(-Math.min(now - last, 50) / 80));
      last = now;
      const size = parseFloat(getComputedStyle(zoom).getPropertyValue('--zoom'));
      phone.style.transform = t ? `scale(${1 + (size - 1) * t * t * (3 - 2 * t)})` : '';
      if (t !== goal) next();
    }
    function next() {
      if (moving) return;
      moving = true;
      requestAnimationFrame(move);
    }
    function update() {
      if (!moving) last = performance.now();
      next();
    }
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    still.addEventListener('change', update);
    update();
  }

  // Demos loop while they are on screen. Each has pause and replay buttons in the corner of its panel; clicking the phone also pauses or plays.
  const ICONS = {
    pause: '<path d="M7 4.500v11M13 4.500v11"/>',
    play: '<path d="M6.500 4.200v11.600l9-5.800z"/>',
    replay: '<path d="M4 10a6 6 0 1 0 2-4.470L4 7.300M4 3.800v3.500h3.500"/>'
  };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  study.querySelectorAll('.dc-player').forEach(figure => {
    const video = figure.querySelector('video');
    const phone = figure.querySelector('button');
    const title = phone.dataset.title.toLowerCase();
    video.muted = true;
    let inView = false;
    let userPaused = false;
    let requestedMotion = false;
    let retries = 4;

    const controls = document.createElement('div');
    controls.className = 'dc-controls';
    const [toggle, again] = ['play', 'replay'].map(kind => {
      const button = document.createElement('button');
      button.type = 'button';
      button.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true">${ICONS[kind]}</svg>`;
      controls.append(button);
      return button;
    });
    again.setAttribute('aria-label', 'Replay ' + title);
    toggle.setAttribute('aria-describedby', phone.getAttribute('aria-describedby'));
    const holder = figure.closest('figure:not(.dc-pair figure)');
    holder.querySelector(':scope > figcaption').after(controls);
    // the buttons do the job for keyboards and screen readers, so the phone isn't a second stop
    phone.tabIndex = -1;
    phone.setAttribute('aria-hidden', 'true');

    function label() {
      const action = video.paused ? 'play' : 'pause';
      toggle.setAttribute('aria-label', (video.paused ? 'Play ' : 'Pause ') + title);
      toggle.firstChild.innerHTML = ICONS[action];
    }
    function sync() {
      const shouldPlay = inView && !document.hidden && !userPaused && (!motion.matches || requestedMotion);
      video.autoplay = shouldPlay;
      if (shouldPlay) {
        video.play().catch(error => {
          label();
          // Safari can refuse a demo that is on screen while the page is still loading, so ask again shortly.
          if (error.name === 'NotAllowedError' && retries-- > 0) setTimeout(sync, 400);
        });
      } else {
        video.pause();
      }
    }
    function playOrPause() {
      userPaused = !video.paused;
      requestedMotion = !userPaused;
      if (!userPaused) inView = true;
      sync();
    }
    label();
    video.addEventListener('play', label);
    video.addEventListener('pause', label);
    phone.addEventListener('click', playOrPause);
    toggle.addEventListener('click', playOrPause);
    again.addEventListener('click', () => {
      video.currentTime = 0;
      userPaused = false;
      requestedMotion = inView = true;
      sync();
    });
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= .25;
      sync();
    }, { threshold: [0, .25] }).observe(phone);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', () => {
      requestedMotion = false;
      video.autoplay = false;
      if (motion.matches) {
        video.pause();
        video.load(); // Restore the descriptive still when motion is reduced.
      }
      sync();
    });
  });
})();
