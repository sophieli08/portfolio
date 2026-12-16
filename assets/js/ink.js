// Hand-lettered project titles that write themselves on, like the name in the corner.
// Markup: <button type="button" class="ink" data-ink="penn-spark" style="--w;--h;--up"><span>penn spark</span></button>
// The typed words stay in the page for screen readers, and show if the lettering can't load.
// assets/titles/*.webp hold coverage, writing time and ink color per pixel: see scripts/title-strokes.py.
const ink = (() => {
  const DOWN = [145, 175, 231], UP = [208, 214, 254];  // the signature's two inks
  const SOFT = 8;       // how gradually ink appears behind the pen, out of 255
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const loading = {};

  function load(name) {
    return loading[name] ??= (async () => {
      const img = new Image();
      img.src = `/assets/titles/${name}.webp`;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width; canvas.height = img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (name === 'dormant' && img.width === 378) {
        // Move the a five source pixels toward the n, stretching only the joins.
        // Remap coverage, timing and ink together so the pen follows the lettering.
        const stops = [[0, 0], [202, 202], [212, 217], [250, 255], [268, 268], [img.width, img.width]];
        for (let i = 1; i < stops.length; i++) {
          const [x, left] = stops[i - 1];
          const [end, right] = stops[i];
          ctx.drawImage(img, x, 0, end - x, img.height, left, 0, right - left, img.height);
        }
      } else {
        ctx.drawImage(img, 0, 0);
      }
      return ctx.getImageData(0, 0, img.width, img.height);
    })().catch(error => { delete loading[name]; throw error; });
  }

  // put a blank canvas in the title, ready to be written on
  async function prepare(el) {
    if (el.ink) return el.ink;
    const map = await load(el.dataset.ink);
    if (el.ink) return el.ink;
    const canvas = document.createElement('canvas');
    canvas.width = map.width; canvas.height = map.height;
    canvas.setAttribute('aria-hidden', 'true');
    el.append(canvas);
    el.classList.add('inked');
    const ctx = canvas.getContext('2d');
    const out = ctx.createImageData(map.width, map.height);
    for (let i = 0; i < out.data.length; i += 4) {
      const t = map.data[i + 2] / 255;
      for (let c = 0; c < 3; c++) out.data[i + c] = DOWN[c] + (UP[c] - DOWN[c]) * t;
    }
    return el.ink = {
      frame: 0,
      draw(pen) {
        for (let i = 0; i < out.data.length; i += 4) {
          out.data[i + 3] = map.data[i] * Math.min(Math.max((pen - map.data[i + 1]) / SOFT, 0), 1);
        }
        ctx.putImageData(out, 0, 0);
      }
    };
  }

  async function write(el, delay = 0, replay = false) {
    const run = el.inkRun = {};
    let state;
    try { state = await prepare(el); } catch { el.classList.add('typed'); return; }
    if (el.inkRun !== run) return;  // started again while loading
    cancelAnimationFrame(state.frame);
    if (reduced.matches && !replay) {
      state.draw(255 + SOFT);
      el.classList.add('written');
      return;
    }
    state.draw(0);
    const ms = 450 + 85 * parseFloat(el.style.getPropertyValue('--w'));  // longer titles take longer
    let start;
    state.frame = requestAnimationFrame(function step(now) {
      start ??= now + delay;
      const t = Math.min(Math.max((now - start) / ms, 0), 1);
      state.draw((255 + SOFT) * (t < .5 ? t * (1.5 - t) : 1 - (1 - t) * (.5 + t)));  // ease a little at both ends
      if (t < 1) state.frame = requestAnimationFrame(step);
      else el.classList.add('written');
    });
  }
  // Native buttons handle tap, click, Enter and Space, including newly opened sheets.
  document.addEventListener('click', event => {
    const title = event.target.closest('button.ink');
    if (title) write(title, 0, true);
  });
  return { write };
})();

// Standalone titles write on load. Play titles write when their sheet opens (site.js).
document.querySelectorAll('h1 .ink').forEach(el => ink.write(el, 200));
