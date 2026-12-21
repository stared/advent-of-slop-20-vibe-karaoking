// The glass sits between the bathroom and the interactive player and lyrics.
// Only the drifting mist and a few slipping drops need to be redrawn.
export function condensation(main: HTMLElement) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const canvas = document.createElement('canvas')
  canvas.id = 'condensation'
  canvas.setAttribute('aria-hidden', 'true')
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  main.prepend(canvas)

  // Combine several scales of noise to get soft, irregular mist.
  const mist = document.createElement('canvas')
  mist.width = mist.height = 384
  const fog = mist.getContext('2d')!
  const octave = document.createElement('canvas')
  const noise = octave.getContext('2d')!
  for (const n of [5, 10, 20, 40, 80]) {
    octave.width = octave.height = n
    for (let x = 0; x < n; x++)
      for (let y = 0; y < n; y++) {
        noise.fillStyle = 'rgba(255,249,235,' + Math.random() ** 3 + ')'
        noise.fillRect(x, y, 1, 1)
      }
    fog.globalAlpha = 1.5 / Math.sqrt(n)
    fog.drawImage(octave, 0, 0, 384, 384)
  }

  // A single bead sprite, with an inverted reflection, shadow and a glint.
  const bead = document.createElement('canvas')
  bead.width = bead.height = 64
  const c = bead.getContext('2d')!
  const lens = c.createRadialGradient(36, 44, 2, 32, 31, 25)
  lens.addColorStop(0, '#fffff8bc')
  lens.addColorStop(0.38, '#fffffa33')
  lens.addColorStop(0.87, '#2630205c')
  lens.addColorStop(1, '#2024140a')
  c.fillStyle = lens
  c.shadowBlur = 5
  c.shadowOffsetY = 3
  c.shadowColor = '#25211975'
  c.beginPath()
  c.arc(32, 31, 24, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = '#fffee6ed'
  c.beginPath()
  c.ellipse(23, 17, 6, 3, -0.6, 0, 2 * Math.PI)
  c.fill()

  const still = document.createElement('canvas')
  const glass = still.getContext('2d')!
  let w = 0,
    h = 0,
    frame = 0,
    last = 0,
    seconds = 0
  let tracks: { x: number; y: number; length: number; period: number; phase: number; r: number }[] = []
  function prepare() {
    w = main.clientWidth
    h = main.clientHeight
    const scale = Math.min(2, devicePixelRatio, 1900 / Math.max(w, h))
    canvas.width = still.width = Math.round(w * scale)
    canvas.height = still.height = Math.round(h * scale)
    ctx!.setTransform(scale, 0, 0, scale, 0, 0)
    glass.setTransform(scale, 0, 0, scale, 0, 0)
    for (let i = 0; i < (w * h) / 600; i++) {
      const x = Math.random() * w,
        y = Math.random() * h
      const r = 0.55 + Math.random() ** 5 * 3.6
      glass.globalAlpha = 0.4 + Math.random() * 0.55
      glass.drawImage(bead, x - r, y - r, 2 * r, r * (2 + 0.55 * Math.random()))
    }
    tracks = Array.from({ length: 8 }, (_, i) => ({
      x: w * (i % 2 ? 0.95 + Math.random() * 0.04 : 0.018 + Math.random() * 0.058),
      y: h * Math.random() * 0.68,
      length: h * (0.12 + Math.random() * 0.2),
      period: 13 + Math.random() * 12,
      phase: i / 8,
      r: 2.6 + Math.random() * 2.2,
    }))
  }
  function paint() {
    ctx!.clearRect(0, 0, w, h)
    ctx!.globalAlpha = 0.64
    ctx!.drawImage(
      mist,
      -0.18 * w + Math.sin(seconds * 0.12) * w * 0.045,
      -0.22 * h + Math.cos(seconds * 0.16) * h * 0.1,
      w * 1.35,
      h * 1.4,
    )
    ctx!.globalAlpha = 0.38
    ctx!.drawImage(
      mist,
      -0.1 * w - Math.cos(seconds * 0.15) * w * 0.07,
      -0.2 * h - Math.sin(seconds * 0.18) * h * 0.14,
      w * 1.3,
      h * 1.5,
    )
    ctx!.globalAlpha = 1
    ctx!.drawImage(still, 0, 0, w, h)
    for (const { x, y, length, period, phase, r } of tracks) {
      const age = (seconds / period + phase) % 1
      // Surface tension holds a bead until it grows enough to slip.
      const slip = Math.min(1, Math.max(0, (age - 0.44) / 0.21))
      const travel = slip * slip * (3 - 2 * slip)
      const radius = r * Math.min(1, 0.32 + age * 1.6)
      const stretch = radius * (1.12 + slip * (1 - slip) * 2)
      const offset = travel * length
      const drift = Math.sin(offset * 0.058) * 1.5
      ctx!.globalAlpha = Math.min(1, age * 8, (1 - age) * 6)
      if (offset > 0) {
        ctx!.strokeStyle = 'rgba(255,255,255,' + Math.max(0, 0.22 - (age - 0.44) * 0.48) + ')'
        ctx!.lineWidth = 1.3
        ctx!.beginPath()
        for (let dy = 0; dy < offset; dy += 3) ctx!.lineTo(x + Math.sin(dy * 0.058) * 1.5, y + dy)
        ctx!.stroke()
      }
      ctx!.drawImage(bead, x + drift - radius, y + offset - stretch, 2 * radius, 2 * stretch)
    }
  }
  function tick(now: number) {
    if (now - last >= 50) {
      seconds += Math.min(0.1, (now - last) / 1000)
      last = now
      paint()
    }
    frame = requestAnimationFrame(tick)
  }
  function update() {
    cancelAnimationFrame(frame)
    if (document.body.dataset.room !== 'shower' || document.hidden) return
    if (main.clientWidth !== w || main.clientHeight !== h) prepare()
    paint()
    if (!reduced.matches) frame = requestAnimationFrame(tick)
  }
  new ResizeObserver(update).observe(main)
  reduced.addEventListener('change', update)
  document.addEventListener('visibilitychange', update)
  return update
}
