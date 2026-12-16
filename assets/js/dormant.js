// Dormant case study: the section rail, entrance motion and demo players

(() => {
  const study = document.querySelector('.dormant-case');
  if (!study) return;

  // Rail: plain anchor links do the jumping (so deep links and back/forward just work);
  // this only marks the section being read
  const links = [...document.querySelectorAll('.dc-rail a')];
  const chapters = links.map(link => study.querySelector(link.hash));
  let queued = false;
  function updateRail() {
    queued = false;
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

  const reveals = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.add('dc-enter');
      reveals.unobserve(target);
    }
  });
  study.querySelectorAll('.dc-copy, .dc-statement, .dc-times')
    .forEach(section => reveals.observe(section));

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

  // Demos loop while they are on screen; clicking one pauses or plays it
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  study.querySelectorAll('.dc-player').forEach(figure => {
    const video = figure.querySelector('video');
    const button = figure.querySelector('button');
    video.muted = true;
    let inView = false;
    let userPaused = false;
    let requestedMotion = false;
    let retries = 4;

    function label() {
      const action = video.paused ? 'Play' : 'Pause';
      button.setAttribute('aria-label', action + ' ' + button.dataset.title);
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
    label();
    video.addEventListener('play', label);
    video.addEventListener('pause', label);
    button.addEventListener('click', () => {
      userPaused = !video.paused;
      requestedMotion = !userPaused;
      sync();
    });
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= .25;
      sync();
    }, { threshold: [0, .25] }).observe(button);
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
