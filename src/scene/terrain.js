// Generate an orthographic relief map. Channels: diffuse light, snow,
// atmospheric distance, vegetation. All color and weather pass through GLSL.
export function terrain() {
  const width = 2560,
    height = 640
  const data = new Uint8Array(width * height * 4)
  let seed = 381
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
  const lut = Float32Array.from({ length: 65536 }, rand)
  const mix = (a, b, t) => a + (b - a) * t
  function noise(x, z) {
    const i = Math.floor(x),
      j = Math.floor(z),
      k = i + j * 317
    const u = x - i,
      v = z - j
    return mix(
      mix(lut[k & 65535], lut[(k + 1) & 65535], u),
      mix(lut[(k + 317) & 65535], lut[(k + 318) & 65535], u),
      v,
    )
  }
  const sat = (x) => Math.min(1, Math.max(0, x))
  function pixel(x, y, light, snow, depth, tree) {
    if (x < 0 || x >= width || y < 0 || y >= height) return
    const k = (x + y * width) * 4
    data[k] = sat(light) * 255
    data[k + 1] = sat(snow) * 255
    data[k + 2] = sat(depth) * 255
    data[k + 3] = tree
  }
  function range(band, profile, scale, depth) {
    const row = new Float32Array(width),
      prev = row.slice()
    for (let z = -100; z < 520; z += 2) {
      for (let x = 0; x < width; x++) {
        const u = (x / width) * (profile.length - 1)
        const base = mix(profile[u | 0], profile[1 + (u | 0)], u % 1)
        const offset = z + 95 * (noise(x / 246, band * 7) - 0.5)
        let a = (x + offset * 0.24 + noise(x / 86, z / 89) * 38) / 137
        let b = z / 157 + band * 13
        let ridge = 0,
          amplitude = 1,
          weight = 1
        for (let o = 0; o < 7; o++) {
          const r = 1 - Math.abs(noise(a, b) * 2 - 1)
          ridge += (r * r * weight - 0.27) * amplitude
          weight = Math.min(1, r * 1.5)
          amplitude *= 0.51
          const temp = a
          a = 1.88 * a + 0.8 * b
          b = 1.88 * b - 0.8 * temp
        }
        row[x] = base + ridge * scale - Math.abs(offset) * 0.93
      }
      let horizon = -Infinity
      for (let x = width - 1; x >= 0; x--) {
        const h = row[x]
        const dx = (row[Math.min(x + 2, width - 1)] - row[Math.max(0, x - 2)]) * 0.25
        const dz = (h - prev[x]) * 0.5
        horizon = Math.max(h, horizon - 1.15)
        const slope = Math.sqrt(1 + dx * dx + dz * dz)
        const direct = sat((0.7 - dx * 0.86 + dz * 0.32) / slope) * Math.exp((h - horizon) * 0.15)
        const snow = band === 0 ? sat((h - 200) / 67 + 1.65 / slope - 1.22 + rand() * 0.13) : 0
        const l = 0.08 + 0.67 * direct + 0.1 / slope + rand() * 0.11
        for (let y = Math.max(0, Math.floor(h)); y <= prev[x] && y < height; y++)
          pixel(x, y, l, snow, depth + sat(1 - h / 180) * 0.25, band > 0 ? 80 : 5)
        if (h > 0) pixel(x, h | 0, l, snow, depth + sat(1 - h / 180) * 0.25, band > 0 ? 80 : 5)
      }
      prev.set(row)
    }
  }
  range(
    0,
    [114, 98, 92, 82, 98, 132, 164, 190, 206, 240, 227, 258, 286, 343, 374, 336, 362, 301, 317],
    66,
    0.56,
  )
  range(1, [92, 75, 69, 68, 55, 89, 87, 100, 141, 152, 189, 169, 155, 102, 89, 134, 161, 189, 206], 42, 0.4)
  range(2, [65, 91, 82, 70, 60, 52, 43, 55, 67, 73, 84, 89, 95, 109, 99, 73, 79, 123, 125], 27, 0.25)

  // Several stands of conifers; vary the branch spacing at each depth.
  function pine(x, y, size, depth, light) {
    const spread = 0.12 + rand() * 0.15
    const lean = (rand() - 0.5) * 0.14
    for (let i = 0; i < size; i++) {
      const r = i * spread * (0.45 + rand() * 0.65)
      const cx = Math.round(x + i * lean)
      for (let j = -Math.floor(r); j <= r; j++) {
        const l = (0.25 + 0.48 * (j / (r + 0.1) + 0.7) + rand() * 0.42) * (1 - (i / size) * 0.82)
        pixel(cx + j, Math.floor(y + size - i - Math.abs(j) * 0.46), l * light, 0, depth, 255)
      }
    }
  }
  for (let n = 0; n < 7; n++) {
    for (let x = 0; x < width; x++) {
      const u = x / width
      const side = Math.pow(Math.abs(u - 0.56) * 1.8, 1.6)
      const hill = 10 + side * 85 + noise(x / 180, n * 0.43) * 43 + noise(x / 46, n) * 12
      const top = Math.floor(hill * (1 - n * 0.16))
      const light = 0.32 + noise(x / 42, n * 0.9) * 1.14
      for (let y = 0; y < top; y++) pixel(x, y, (rand() * 0.23 + 0.14) * light, 0, 0.18 - n * 0.023, 255)
      if (rand() > 0.35)
        pine(x, top, (5 + rand() ** 2 * (13 + n * 5)) * (0.55 + side * 0.75), 0.18 - n * 0.023, light)
    }
  }
  return { data, width, height }
}
