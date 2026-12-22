// Interests: one photo at a time, opened by hovering, focusing or tapping an interest's symbol.
(() => {
  const stars = [...document.querySelectorAll('.interests .peek > button')];
  const albums = {
    'peek-stargazing': [
      ['night-sky', 'Stars over a dark night sky'],
      ['dock', 'Stargazing on a dock by a blue lake'],
      ['lake-lights', 'Lights reflected on a lake at night'],
    ],
    'peek-sunsets': [
      ['pink-river', 'Pink sunset clouds reflected in the river'],
      ['skyline', 'The Philadelphia skyline under a pastel sky'],
      ['traffic-light', 'Red traffic lights against a purple sunset'],
      ['orange-river', 'An orange horizon reflected between the riverbanks'],
      ['street-lamp', 'A streetlamp under wispy pink clouds'],
      ['highways', 'A pink sky over the highway'],
      ['river-lamp', 'A glowing lamp by the river at sunset'],
    ],
    'peek-food': [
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
    'peek-calligraphy': [
      ['rainbow', 'The word rainbow brush-lettered eight times, in each color of the rainbow'],
    ],
    'peek-creative': [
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

  let current = null, openedAt = 0, hoverTimer = 0;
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

  // On a phone, scroll just enough to bring the whole photo into view above its symbol.
  function reveal(photo) {
    const top = photo.getBoundingClientRect().top - 12;
    if (top < 0) scrollBy({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  for (const star of stars) {
    // Wait a moment before opening, so passing over a symbol on the way somewhere else doesn't open it.
    star.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse' || current === star) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => { show(star); hovered = true; }, 120);
    });
    star.addEventListener('pointerleave', () => {
      clearTimeout(hoverTimer);
      if (hovered && current === star) show(null);
    });
    star.addEventListener('focus', () => { if (star.matches(':focus-visible')) show(star); });
    star.addEventListener('blur', () => { if (current === star) show(null); });
    star.addEventListener('pointerdown', e => { press = { type: e.pointerType, wasOpen: current === star }; });
    star.addEventListener('click', () => {
      clearTimeout(hoverTimer);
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
    if (e.target.closest('.interests .peek > button')) return;
    press = null;
    show(null);
  });
  document.addEventListener('keydown', e => {
    press = null;
    if (e.key === 'Escape') show(null);
  });
})();
