// The room and the tablet have separate glass surfaces.
// Only the drifting mist and a few slipping drops need to be redrawn.
export function condensation(main: HTMLElement) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const canvas = document.createElement('canvas')
  canvas.id = 'condensation'
  canvas.setAttribute('aria-hidden', 'true')
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  main.prepend(canvas)
  // Keep this sibling intact when the player is rebuilt.
  const tablet = document.createElement('canvas')
  tablet.id = 'tablet-glass'
  tablet.setAttribute('aria-hidden', 'true')
  main.querySelector('#record')!.append(tablet)
  const screenGlass = tablet.getContext('2d')!
  const beads = document.createElement('canvas')
  const film = beads.getContext('2d')!
  let tw = 0,
    th = 0

  // Tileable value noise. Distort it with a second, slower field so the
  // steam curls and disperses while rising instead of sliding as a sheet.
  const field = new Float32Array(256 * 256)
  const smooth = (v: number) => v * v * (3 - 2 * v)
  for (const n of [4, 8, 16, 32, 64]) {
    const values = Float32Array.from({ length: n * n }, () => Math.random() - 0.5)
    const at = (x: number, y: number) => values[(y % n) * n + (x % n)]!
    for (let i = 0; i < field.length; i++) {
      const u = ((i % 256) * n) / 256,
        v = (Math.floor(i / 256) * n) / 256
      const x = Math.floor(u),
        y = Math.floor(v)
      const fx = smooth(u - x),
        fy = smooth(v - y)
      const top = at(x, y) * (1 - fx) + at(x + 1, y) * fx
      const bottom = at(x, y + 1) * (1 - fx) + at(x + 1, y + 1) * fx
      field[i] = field[i]! + ((top * (1 - fy) + bottom * fy) * 2) / Math.sqrt(n)
    }
  }
  function sample(x: number, y: number) {
    const ix = Math.floor(x),
      iy = Math.floor(y)
    const fx = x - ix,
      fy = y - iy
    const l = ix & 255,
      r = (ix + 1) & 255,
      top = (iy & 255) * 256,
      bottom = ((iy + 1) & 255) * 256
    return (
      (field[top + l]! * (1 - fx) + field[top + r]! * fx) * (1 - fy) +
      (field[bottom + l]! * (1 - fx) + field[bottom + r]! * fx) * fy
    )
  }
  const mist = document.createElement('canvas')
  const fog = mist.getContext('2d')!
  let vapor: ImageData
  const portraitMode = matchMedia('(max-width:699px),(max-aspect-ratio:4/5)')
  function steam() {
    const width = mist.width,
      height = mist.height
    const t = seconds * 7
    const portrait = portraitMode.matches
    for (let y = 0; y < height; y++) {
      const v = y / height
      for (let x = 0; x < width; x++) {
        const u = x / width
        const a = sample(x, y + t * 0.65)
        const b = sample(y + t * 0.39, x + 81)
        const curls = sample(x * 1.6 + 36 * a, y * 1.1 + t + 38 * b)
        const detail = sample(x * 3 + 29 * b, y * 2.7 + t * 1.7 + 44 * a)
        const density = Math.min(1, Math.max(0, 0.38 + curls * 0.61 + detail * 0.2))
        const wall = portrait ? v : u
        const edge = 1 - smooth(Math.min(1, Math.max(0, (wall - 0.32) / 0.25)))
        const strength = 48 + 105 * edge + 42 * Math.pow(Math.abs(wall * 2 - 1), 10)
        const i = (y * width + x) * 4
        vapor.data[i] = 250
        vapor.data[i + 1] = 246
        vapor.data[i + 2] = 230
        vapor.data[i + 3] = strength * density * density
      }
    }
    fog.putImageData(vapor, 0, 0)
    ctx!.drawImage(mist, 0, 0, w, h)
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
    mist.width = Math.round(230 * Math.min(w / h, 1))
    mist.height = Math.round(230 * Math.min(h / w, 1))
    vapor = fog.createImageData(mist.width, mist.height)
    const scale = Math.min(2, devicePixelRatio, 1900 / Math.max(w, h))
    canvas.width = still.width = Math.round(w * scale)
    canvas.height = still.height = Math.round(h * scale)
    tw = tablet.clientWidth
    th = tablet.clientHeight
    tablet.width = beads.width = tw * 2
    tablet.height = beads.height = th * 2
    screenGlass.setTransform(2, 0, 0, 2, 0, 0)
    film.setTransform(2, 0, 0, 2, 0, 0)
    const haze = film.createRadialGradient(tw * 0.45, th * 0.58, 0, tw * 0.45, th * 0.58, tw * 0.69)
    haze.addColorStop(0, '#eaffff00')
    haze.addColorStop(0.58, '#def6f31a')
    haze.addColorStop(1, '#def6f368')
    film.fillStyle = haze
    film.fillRect(0, 0, tw, th)
    for (let i = 0; i < (tw * th) / 250; i++) {
      const x = Math.random() * tw
      const y = Math.random() * th
      const r = 0.7 + Math.random() ** 6 * 4.7
      film.drawImage(bead, x - r, y - r, 2 * r, (2 + Math.random() * 0.65) * r)
    }
    ctx!.setTransform(scale, 0, 0, scale, 0, 0)
    glass.setTransform(scale, 0, 0, scale, 0, 0)
    for (let i = 0; i < (w * h) / 450; i++) {
      const x = Math.random() * w,
        y = Math.random() * h
      if (
        (w > h ? x > w * 0.45 && x < w * 0.94 : y > h * 0.49 && x > w * 0.1 && x < w * 0.9) &&
        Math.random() > 0.13
      )
        continue
      const r = 0.55 + Math.random() ** 5 * 3.6
      glass.globalAlpha = 0.4 + Math.random() * 0.55
      glass.drawImage(bead, x - r, y - r, 2 * r, r * (2 + 0.55 * Math.random()))
    }
    tracks = Array.from({ length: 8 }, (_, i) => ({
      x:
        w *
        (i % 2 ? 0.95 + Math.random() * 0.04 : (w > h && i % 4 === 0 ? 0.37 : 0.01) + Math.random() * 0.065),
      y: h * Math.random() * 0.68,
      length: h * (0.12 + Math.random() * 0.2),
      period: 13 + Math.random() * 12,
      phase: i / 8,
      r: 2.6 + Math.random() * 2.2,
    }))
  }
  function paint() {
    ctx!.clearRect(0, 0, w, h)
    ctx!.globalAlpha = 1
    steam()
    screenGlass.clearRect(0, 0, tw, th)
    screenGlass.globalAlpha = 0.68
    screenGlass.drawImage(mist, 0, 0, mist.width * 0.55, mist.height * 0.65, 0, 0, tw, th)
    screenGlass.globalAlpha = 1
    screenGlass.drawImage(beads, 0, 0, tw, th)
    for (const [i, position] of [0.12, 0.36, 0.73, 0.9].entries()) {
      const phase = (seconds / (9 + i * 1.7) + 0.27 * i) % 1
      const y = th * (0.06 + 0.84 * smooth(phase))
      const x = tw * position + Math.sin(y * 0.08) * 1.3
      screenGlass.globalAlpha = Math.min(phase * 10, 1, (1 - phase) * 10)
      screenGlass.drawImage(bead, x - 5, y - 7, 10, 14)
    }
    ctx!.globalAlpha = 0.86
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
