// The "under construction" lettering (an animated PNG) and its replay button.
// An animated PNG only restarts when it's loaded under a new URL, so replay
// swaps in a fresh blob URL of the already-downloaded file (no re-download).

(function underConstruction() {
  const img = document.getElementById('lettering');
  const replay = document.getElementById('replay');
  if (!img || !replay) return;
  const sources = img.parentElement.querySelectorAll('source');
  let blob = null;
  let blobUrl = null;

  // How long the animation plays (until its final frame), read from the APNG's own
  // frame delays (fcTL chunks), so this stays right if the animation changes.
  function playLength(buffer) {
    const v = new DataView(buffer);
    const delays = [];
    for (let pos = 8; pos + 8 <= v.byteLength; ) {
      const len = v.getUint32(pos);
      const type = String.fromCharCode(v.getUint8(pos + 4), v.getUint8(pos + 5), v.getUint8(pos + 6), v.getUint8(pos + 7));
      if (type === 'fcTL') {
        const num = v.getUint16(pos + 8 + 20), den = v.getUint16(pos + 8 + 22) || 100;
        delays.push(1000 * num / den);
      }
      pos += 12 + len;
    }
    return delays.slice(0, -1).reduce((a, b) => a + b, 0);  // the last frame just holds
  }

  // Show the replay button once the first play has finished (it stays visible after that)
  const loaded = img.complete ? Promise.resolve() : new Promise(r => img.addEventListener('load', r, { once: true }));
  const startedAt = loaded.then(() => performance.now());
  const src = loaded.then(() => img.currentSrc);  // the wide or the stacked (phone) version
  const length = src.then(fetch)
    .then(r => r.blob())
    .then(b => { blob = b; return b.arrayBuffer(); })
    .then(playLength)
    .catch(() => 3000);  // e.g. opened as a local file: use the usual length
  Promise.all([startedAt, length]).then(([t0, ms]) => {
    const wait = Math.max(ms - (performance.now() - t0), 0);
    setTimeout(() => replay.classList.remove('waiting'), wait);
  });

  replay.addEventListener('click', async () => {
    replay.classList.remove('spin');
    void replay.offsetWidth;  // restart the icon spin
    replay.classList.add('spin');
    let url;
    if (blob) {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      url = blobUrl = URL.createObjectURL(blob);
    } else {
      url = (await src) + '?replay=' + Date.now();  // fallback, e.g. when opened as a local file
    }
    sources.forEach(s => { s.srcset = url; });  // a matching <source> wins over img.src
    img.src = url;
  });
})();
