export function lightning(canvas, x) {
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'black'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.shadowColor = '#fff'
  ctx.strokeStyle = '#fff'
  function branch(x, y, end, size) {
    const path = new Path2D()
    path.moveTo(x, y)
    const drift = (Math.random() - 0.5) * 1.15
    while (y < end) {
      const dy = Math.random() * 8 + 1.5
      x += dy * drift + (Math.random() - 0.5) * 21
      y += dy
      path.lineTo(x, y)
      if (size > 1 && Math.random() < 0.077) branch(x, y, y + Math.random() * 140, size * 0.44)
    }
    for (const scale of [8, 2, 0]) {
      ctx.shadowBlur = scale * size
      ctx.lineWidth = size
      ctx.globalAlpha = Math.min(1, size * 0.54)
      ctx.stroke(path)
    }
  }
  branch(x * canvas.width, 45, 520, 2.2)
  ctx.globalAlpha = 1
}

export function precipitation(canvas) {
  const ctx = canvas.getContext('2d')
  const rain = [],
    flakes = []
  const random = Math.random
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = 64
  const brush = sprite.getContext('2d')
  const gradient = brush.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [pos, a] of [
    [0, 1],
    [0.35, 0.81],
    [0.75, 0.29],
    [1, 0],
  ])
    gradient.addColorStop(pos, 'rgba(255,255,255,' + a + ')')
  brush.fillStyle = gradient
  brush.fillRect(0, 0, 64, 64)
  function spawn(w, h, initial) {
    return {
      x: random() * w,
      y: initial ? random() * h : -30,
      z: random() ** 2,
      vx: 0,
      vy: 280 + random() * 370,
      phase: random() * 6.28,
    }
  }
  let dirty = false
  return function draw(dt, t, storm, snow, wind) {
    if (!dirty && storm + snow < 0.002) return
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      dpr = canvas.width / w
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    dirty = storm + snow > 0.002
    const count = Math.min((w * h) / 960, 1800)
    while (rain.length < count && storm > 0.001) rain.push(spawn(w, h, true))
    while (flakes.length < count * 1.55 && snow > 0.001) flakes.push(spawn(w, h, true))
    const gust = wind * (1 + 0.19 * Math.sin(t * 2.2))
    if (storm > 0.001) {
      ctx.strokeStyle = '#d5eaff'
      for (const p of rain) {
        p.vy = Math.min(740 + p.z * 580, p.vy + dt * 1140)
        p.vx += (gust * (0.56 + p.z) - p.vx) * Math.min(1, dt * 4)
        p.y += p.vy * dt
        p.x = (p.x + w + p.vx * dt) % w
        if (p.y > h + 40) Object.assign(p, spawn(w, h, false), { vx: p.vx })
        const shutter = 0.013 + 0.025 * p.z
        ctx.globalAlpha = (0.15 + 0.28 * p.z) * storm
        ctx.lineWidth = 0.5 + p.z * 0.97
        ctx.beginPath()
        ctx.moveTo(p.x, p.y)
        ctx.lineTo(p.x - p.vx * shutter, p.y - p.vy * shutter)
        ctx.stroke()
      }
    }
    if (snow > 0.001) {
      for (const p of flakes) {
        p.x = (p.x + w + dt * (gust * (0.35 + p.z) + Math.sin(p.phase + t * 2) * 34)) % w
        p.y += dt * (47 + p.z * 155 + Math.sin(p.phase + t) * 29)
        if (p.y > h + 20) Object.assign(p, spawn(w, h, false))
        const r = 1.25 + p.z * 4.5 + Math.pow(p.z, 12) * 11
        ctx.globalAlpha = snow * (0.53 + 0.46 * Math.sin(p.phase + t * 0.76) ** 2) * (p.z > 0.86 ? 0.47 : 1)
        ctx.drawImage(sprite, p.x - r, p.y - r, 2 * r, 2 * r)
      }
    }
    ctx.globalAlpha = 1
  }
}
