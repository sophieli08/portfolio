// Only introduce the homepage on arrival. Leave project links and history navigation alone.
(() => {
  const quiet = matchMedia('(prefers-reduced-motion: reduce)')
  if (quiet.matches || location.hash || !['/', '/index.html'].includes(location.pathname)
      || performance.getEntriesByType('navigation')[0]?.type === 'back_forward'
      || document.referrer.startsWith(location.origin + '/project/')
      || !Element.prototype.getAnimations || !('inert' in HTMLElement.prototype)) return

  const root = document.documentElement
  root.classList.add('autograph', 'awaiting-signature')
  document.addEventListener('DOMContentLoaded', () => {
    // Leave the finished, replayable signature in the masthead.
    const name = document.querySelector('.name-replay')
    name.getAnimations({ subtree: true }).forEach(animation => animation.finish())

    const overlay = document.createElement('div')
    overlay.className = 'signature-intro'
    overlay.setAttribute('aria-hidden', 'true')
    const art = name.querySelector('svg').cloneNode(true)
    art.querySelector('#pen-soft').id = 'intro-pen-soft'
    art.querySelector('#pen').id = 'intro-pen'
    art.querySelector('[filter]').setAttribute('filter', 'url(#intro-pen-soft)')
    art.querySelector('[mask]').setAttribute('mask', 'url(#intro-pen)')
    overlay.append(art)
    document.body.append(overlay)
    root.classList.remove('awaiting-signature')

    const background = document.querySelectorAll('.split, body > footer')
    const events = new AbortController()
    const options = { signal: events.signal }
    const fallback = setTimeout(finish, 5400)

    function finish() {
      if (events.signal.aborted) return
      clearTimeout(fallback)
      events.abort()
      overlay.remove()
      root.classList.remove('autograph')
      background.forEach(el => el.inert = false)
    }

    background.forEach(el => el.inert = true)
    addEventListener('pagehide', finish, options)
    addEventListener('keydown', e => {
      if (['Tab', 'Escape', 'Enter', ' '].includes(e.key)) finish()
    }, options)
    addEventListener('pointerdown', finish, options)
    quiet.addEventListener('change', finish, options)

    const img = new Image()
    img.src = art.querySelector('image').getAttribute('href')
    img.decode().then(async () => {
      if (events.signal.aborted) return
      const writing = art.getAnimations({ subtree: true })
      for (const animation of writing) {
        animation.playbackRate = 1.18
        animation.play()
      }
      await Promise.all(writing.map(animation => animation.finished))
      if (events.signal.aborted) return
      await overlay.animate({ opacity: [1, 0] }, {
        delay: 100, duration: 540, easing: 'cubic-bezier(.38,0,.50,1)', fill: 'forwards'
      }).finished
    }).then(finish, finish)
  })
})()
