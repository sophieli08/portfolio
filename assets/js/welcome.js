// Only introduce the homepage on arrival. Leave project links and history navigation alone.
(() => {
  const quiet = matchMedia('(prefers-reduced-motion: reduce)')
  if (quiet.matches || location.hash || !['/', '/index.html'].includes(location.pathname)
      || performance.getEntriesByType('navigation')[0]?.type === 'back_forward'
      || document.referrer.startsWith(location.origin + '/project/')
      || !Element.prototype.getAnimations || !('inert' in HTMLElement.prototype)) return

  const root = document.documentElement
  root.classList.add('autograph')
  document.addEventListener('DOMContentLoaded', () => {
    const name = document.querySelector('.name-replay')
    const art = name.querySelector('svg')
    const writing = name.getAnimations({ subtree: true })
    const background = document.querySelectorAll('.split, body > footer')
    const content = document.querySelectorAll('.filters, .intro-wrap, .interests, .star-map, body > footer')
    const fades = []
    const events = new AbortController()
    const options = { signal: events.signal }
    let done = false
    let revealing = false

    function center() {
      if (revealing || done) return
      name.style.transform = ''
      const rect = name.getBoundingClientRect()
      const r = art.getBoundingClientRect()
      const w = root.clientWidth
      const h = innerHeight
      const scale = Math.min(366, w * .76, h * .82) / r.width
      const x = w / 2 - rect.left - (r.left - rect.left + r.width / 2) * scale
      const y = h * .49 - rect.top - (r.top - rect.top + r.height / 2) * scale
      name.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')'
    }

    function finish() {
      if (done) return
      done = true
      clearTimeout(fallback)
      events.abort()
      writing.forEach(a => {
        a.playbackRate = 1
        a.finish()
      })
      fades.forEach(a => a.cancel())
      name.style.transform = ''
      root.classList.remove('autograph', 'show-ink')
      background.forEach(el => el.inert = false)
    }

    function fade(el, opacity, duration, delay, easing = 'cubic-bezier(.38,0,.50,1)') {
      const animation = el.animate({ opacity }, { duration, delay, easing, fill: 'both' })
      fades.push(animation)
      return animation
    }

    async function reveal() {
      if (done) return
      revealing = true
      // Return the signature to its corner only while completely transparent.
      const leave = fade(name, [1, 0], 425, 0)
      for (const el of content) fade(el, [0, 1], 540, 90)
      fade(document.querySelector('main.home'), [0, 1], 535, 160)
      await Promise.allSettled([leave.finished])
      if (done) return
      name.style.transform = ''
      fade(name, [0, 1], 270, 0, 'cubic-bezier(.28,0,.22,1)')
      await Promise.allSettled(fades.map(a => a.finished))
      finish()
    }

    const fallback = setTimeout(finish, 5400)
    background.forEach(el => el.inert = true)
    addEventListener('resize', center, options)
    addEventListener('pagehide', finish, options)
    addEventListener('keydown', e => {
      if (['Tab', 'Escape', 'Enter', ' '].includes(e.key)) finish()
    }, options)
    addEventListener('pointerdown', finish, options)
    quiet.addEventListener('change', finish, options)
    document.fonts.ready.then(center)
    const img = new Image()
    img.src = name.querySelector('image').getAttribute('href')
    img.decode().then(() => requestAnimationFrame(now => {
      if (done) return
      center()
      root.classList.add('show-ink')
      for (const a of writing) {
        a.playbackRate = 1.18
        a.currentTime = 0
        a.play()
        a.startTime = now
      }
      Promise.allSettled(writing.map(a => a.finished)).then(() => setTimeout(reveal, 100))
    }), finish)
  })
})()
