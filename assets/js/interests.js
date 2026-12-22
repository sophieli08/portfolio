// Star map: one photo at a time, opened by hovering, focusing or tapping its star.
(() => {
  const stars = [...document.querySelectorAll('.star-map .map-star')];
  const albums = {
    'star-sunsets': [
      ['pink-river', 'Pink sunset clouds reflected in the river'],
      ['skyline', 'The Philadelphia skyline under a pastel sky'],
      ['traffic-light', 'Red traffic lights against a purple sunset'],
      ['orange-river', 'An orange horizon reflected between the riverbanks'],
      ['street-lamp', 'A streetlamp under wispy pink clouds'],
      ['highways', 'A pink sky over the highway'],
      ['river-lamp', 'A glowing lamp by the river at sunset'],
      ['dock', 'Stargazing on a dock by a blue lake'],
      ['lake-lights', 'Lights reflected on a lake at night'],
    ],
    'star-food': [
      ['beli-stats', 'My 2026 restaurant stats on Beli'],
      ['friends', 'Sharing ramen and sushi with a friend'],
      ['hot-plate', 'Sizzling rice with beef, corn and kimchi'],
      ['cheese-pull', 'Pulling melted cheese from a hot skillet'],
      ['drinks', 'Matcha, iced drinks and cheesecake'],
      ['bread', 'Sharing bread at dinner'],
      ['nigiri', 'Plates of assorted nigiri'],
      ['sushi-boat', 'A wooden boat filled with sushi'],
      ['ordering', 'Choosing dinner from a tablet menu'],
      ['noodles', 'A Korean corn dog and noodles'],
      ['banh-mi', 'Bánh mì and an iced matcha'],
    ],
    'star-burrito': [
      ['burrito', 'Wrapped up in my burrito blanket'],
      ['burrito-tennis', 'Sharing my burrito blanket by the tennis courts'],
      ['burrito-headphones', 'Laughing in my burrito blanket with headphones on'],
      ['burrito-bus', 'Hiding under my burrito blanket on the bus'],
      ['burrito-window', 'Asleep in my burrito blanket by the bus window'],
    ],
  };
  const next = new Map();

  function advance(star) {
    const id = star.getAttribute('aria-controls');
    const photos = albums[id];
    const index = next.get(id) ?? 0;
    const [name, description] = photos[index];
    const image = document.getElementById(id).querySelector('img');
    image.alt = description;
    image.src = `/assets/stars/${name}.webp`;

    // Preload just the next photo in this album.
    const following = (index + 1) % photos.length;
    next.set(id, following);
    if (following) new Image().src = `/assets/stars/${photos[following][0]}.webp`;
  }

  let current = null, openedAt = 0;
  let hovered = false;  // opened by the mouse, so it closes when the mouse leaves
  let press = null;  // { type, wasOpen } from the pointerdown before a click; null when the click came from a key

  function show(star) {
    if (star === current) return;
    if (star) advance(star);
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
