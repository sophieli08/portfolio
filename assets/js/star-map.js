// Star map: one photo at a time, opened by hovering, focusing or tapping its star.
(() => {
  const stars = [...document.querySelectorAll('.star-map .map-star')];
  let current = null, openedAt = 0;
  let hovered = false;  // opened by the mouse, so it closes when the mouse leaves
  let press = null;  // { type, wasOpen } from the pointerdown before a click; null when the click came from a key

  function show(star) {
    if (star === current) return;
    current = star;
    hovered = false;
    openedAt = performance.now();
    stars.forEach(s => s.setAttribute('aria-expanded', s === star));
  }

  // On a short phone screen, scroll just enough to bring the whole photo into view.
  function reveal(photo) {
    const bottom = photo.offsetParent.getBoundingClientRect().top + photo.offsetTop + photo.offsetHeight + 12;
    const hidden = bottom - document.documentElement.clientHeight;
    if (hidden > 0) scrollBy({ top: hidden, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  for (const star of stars) {
    star.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && current !== star) { show(star); hovered = true; } });
    star.addEventListener('pointerleave', e => { if (hovered && current === star) show(null); });
    star.addEventListener('focus', () => { if (star.matches(':focus-visible')) show(star); });
    star.addEventListener('blur', () => { if (current === star) show(null); });
    star.addEventListener('pointerdown', e => { press = { type: e.pointerType, wasOpen: current === star }; });
    star.addEventListener('click', () => {
      // A tap can focus the star first, so toggle from how it was before the tap. Keys and screen readers
      // send no pointerdown; for them, ignore a click that arrives together with the focus that opened it.
      const close = press ? press.type !== 'mouse' && press.wasOpen
                          : current === star && performance.now() - openedAt > 300;
      const touched = press && press.type !== 'mouse';
      press = null;
      show(close ? null : star);
      if (!touched) return;
      hovered = false;  // browsers follow a tap with pretend mouse events; don't let those close it
      if (!close) reveal(star.nextElementSibling);
    });
  }
  // pointerup rather than pointerdown, so scrolling by touch leaves the photo open
  document.addEventListener('pointerup', e => {
    if (e.target.closest('.star-map .map-star')) return;
    press = null;
    show(null);
  });
  document.addEventListener('keydown', e => {
    press = null;
    if (e.key === 'Escape') show(null);
  });
})();
