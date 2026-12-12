import { terrain } from './terrain'
import { lightning, precipitation } from './precipitation'
import clouds from './clouds.glsl?raw'
import scene from './landscape.glsl?raw'

const vertex = `#version 300 es
out vec2 uv;
void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 uv=vec2(p.x,1.-p.y);
 gl_Position=vec4(p*2.-1.,0.,1.);
}`
const clamp = (x) => Math.min(1, Math.max(0, x))
const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
function environment({ id, hour, wind }) {
  const storm = +(id === 'storm'),
    snow = +(id === 'snow'),
    fog = +(id === 'fog')
  const day = ease((hour - 6.1) / 1.5) * ease((19.6 - hour) / 1.7)
  const dusk = Math.max(0, 1 - Math.min(Math.abs(hour - 18.65), Math.abs(hour - 6.85)) ** 2 / 2)
  const phase = (hour - 6.7) / 12.25
  const night = ((hour + 5.5) % 24) / 12.3
  return {
    storm,
    snow,
    fog,
    day,
    dusk,
    wind,
    cover: { sun: 0, cloud: 0.81, storm: 1, snow: 0.98, fog: 0.62, sunset: 0.19, stars: 0 }[id],
    sx: 0.55 + 0.32 * Math.sin(phase * 1.83) - 0.202 * dusk,
    sy: 0.48 - 0.46 * Math.sin(phase * Math.PI) - 0.098 * dusk,
    mx: 0.62 + 0.25 * Math.cos(night * 3.14),
    my: 0.44 - 0.29 * Math.sin(night * 3.14),
  }
}

// Pre-filtered tileable fractal volume, sampled with hardware trilinear interpolation.
function turbulence() {
  let seed = 331
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
  const n = 64,
    field = new Float32Array(n ** 3)
  for (let scale = 4; scale <= 64; scale *= 2) {
    const grid = Float32Array.from({ length: scale ** 3 }, random)
    const mask = scale - 1,
      f = scale / n
    const at = (x, y, z) => grid[(x & mask) + scale * ((y & mask) + scale * (z & mask))]
    function line(x, y, z, s) {
      return at(x, y, z) * (1 - s) + at(x + 1, y, z) * s
    }
    function plane(x, y, z, s, v) {
      return line(x, y, z, s) * (1 - v) + line(x, y + 1, z, s) * v
    }
    let i = 0
    for (let k = 0; k < n; k++)
      for (let j = 0; j < n; j++)
        for (let h = 0; h < n; h++) {
          const x = (h * f) | 0,
            y = (j * f) | 0,
            z = (k * f) | 0,
            s = ease(h * f - x),
            v = ease(j * f - y),
            u = ease(k * f - z)
          field[i++] += ((plane(x, y, z, s, v) * (1 - u) + plane(x, y, z + 1, s, v) * u - 0.5) * 4) / scale
        }
  }
  return Uint8Array.from(field, (x) => clamp(x * 0.82 + 0.5) * 255)
}

export function start(canvas, overlay, current, onThunder) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    powerPreference: 'high-performance',
  })
  if (!gl) throw new Error('需要支持 WebGL 2 的浏览器')
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const software = debug && /SwiftShader|llvmpipe/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  function shader(type, source) {
    const s = gl.createShader(type)
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    return s
  }
  const vs = shader(gl.VERTEX_SHADER, vertex)
  function program(src) {
    const pr = gl.createProgram(),
      fs = shader(gl.FRAGMENT_SHADER, src)
    gl.attachShader(pr, vs)
    gl.attachShader(pr, fs)
    gl.linkProgram(pr)
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr))
    gl.deleteShader(fs)
    gl.useProgram(pr)
    const uniforms = {}
    for (let i = 0; i < gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i++) {
      const { name, type } = gl.getActiveUniform(pr, i)
      const loc = gl.getUniformLocation(pr, name)
      if (type === gl.SAMPLER_2D || type === gl.SAMPLER_3D)
        gl.uniform1i(loc, ['mountains', 'volume', 'noiseMap', 'bolt', 'clouds'].indexOf(name))
      else uniforms[name] = loc
    }
    return { pr, uniforms }
  }
  const sky = program(clouds),
    world = program(scene)
  gl.deleteShader(vs)
  const textures = []
  const flat = gl.TEXTURE_2D
  function texture(unit, repeat = false, target = flat) {
    const tex = gl.createTexture()
    textures.push(tex)
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(target, tex)
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(target, key, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE)
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(target, key, gl.LINEAR)
    return tex
  }
  texture(0)
  const map = terrain()
  gl.texImage2D(flat, 0, gl.RGBA, map.width, map.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, map.data)
  texture(1, true, gl.TEXTURE_3D)
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 64, 64, 64, 0, gl.RED, gl.UNSIGNED_BYTE, turbulence())
  texture(2, true)
  gl.texImage2D(
    flat,
    0,
    gl.R8,
    256,
    256,
    0,
    gl.RED,
    gl.UNSIGNED_BYTE,
    Uint8Array.from({ length: 65536 }, () => Math.random() * 256),
  )
  const bolt = document.createElement('canvas')
  bolt.width = 1536
  bolt.height = 960
  texture(3)
  function upload() {
    gl.activeTexture(gl.TEXTURE3)
    gl.texImage2D(flat, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bolt)
  }
  upload()
  const buffer = gl.createFramebuffer(),
    cloudTexture = texture(4)
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, flat, cloudTexture, 0)
  const particles = precipitation(overlay)
  let w,
    h,
    cw,
    ch,
    aspect,
    quality = 1,
    refresh = true
  function resize() {
    const x = canvas.clientWidth,
      y = canvas.clientHeight
    refresh = true
    aspect = x / y
    const d = Math.min(devicePixelRatio, Math.sqrt((software ? 520000 : 2900000) / (x * y))) * quality
    w = canvas.width = overlay.width = Math.round(x * d)
    h = canvas.height = overlay.height = Math.round(y * d)
    const ratio = Math.min(1, Math.sqrt((software ? 68000 : 970000) / (w * h)) * quality)
    cw = Math.round(w * ratio)
    ch = Math.round(h * ratio)
    gl.activeTexture(gl.TEXTURE4)
    gl.texImage2D(flat, 0, gl.RGBA, cw, ch, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let from = environment(current.current),
    state = { ...from },
    target = current.current
  let t = 0,
    drift = 0,
    elapsed = 10,
    last = 0,
    frame,
    flash = 0,
    strike = 0.7,
    nextBolt = 1,
    age = 10,
    frames = 0,
    sampleStart = 0
  function draw({ pr, uniforms }, dest, width, height, props) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, dest)
    gl.viewport(0, 0, width, height)
    gl.useProgram(pr)
    for (const [name, loc] of Object.entries(uniforms)) {
      if (name === 'sun')
        gl.uniform2f(
          loc,
          state.sx + clamp((1 - aspect) * 2) * state.dusk * 0.196,
          state.sy + clamp((1 - aspect) * 2) * (0.119 - 0.102 * state.dusk),
        )
      else if (name === 'moon') gl.uniform2f(loc, state.mx, state.my + Math.max(0, 1 - aspect) * 0.052)
      else gl.uniform1f(loc, props[name])
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function render(now) {
    frame = requestAnimationFrame(render)
    if (document.hidden || (reduced.matches && now - last < 200)) return
    const delta = Math.min((now - last) / 1000, 0.45)
    const dt = Math.min(delta, 0.1)
    last = now
    t += reduced.matches ? dt * 0.1 : dt
    elapsed += delta
    if (target.id !== current.current.id) {
      nextBolt = 0.97
      from = { ...state }
      target = current.current
      elapsed = 0
    }
    const goal = environment(current.current)
    const blend = reduced.matches ? 1 : ease(elapsed / 1.65)
    for (const key of Object.keys(goal)) {
      if (blend < 1) state[key] = from[key] + (goal[key] - from[key]) * blend
      else state[key] += (goal[key] - state[key]) * (reduced.matches ? 1 : 1 - Math.exp(-dt * 9))
    }
    drift += dt * (0.55 + state.cover * 0.5 + state.wind * 0.004) * (reduced.matches ? 0.07 : 1)
    age += delta
    nextBolt -= delta
    if (state.storm > 0.48 && nextBolt <= 0 && !reduced.matches) {
      strike = 0.52 + Math.random() * 0.32
      lightning(bolt, strike)
      upload()
      age = 0
      nextBolt = 4 + Math.random() * 4
      onThunder()
    }
    flash = state.storm * (Math.exp(-age * 5.5) + 0.55 * Math.exp(-Math.abs(age - 0.18) * 24))
    const props = { ...state, aspect, t, drift, flash, strike, shore: aspect < 0.85 ? 0.633 : 0.593 }
    if (refresh || frames % (software ? 4 : 2) === 0 || blend < 1 || reduced.matches) {
      draw(sky, buffer, cw, ch, props)
      refresh = false
    }
    draw(world, null, w, h, props)
    particles(reduced.matches ? 0 : dt, t, state.storm, state.snow, state.wind)
    if (frames === 2) sampleStart = now
    if (frames === 22 && !software && now - sampleStart > 870 && !reduced.matches) {
      quality = 0.72
      resize()
    }
    frames++
  }
  frame = requestAnimationFrame(render)
  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    textures.forEach((tex) => gl.deleteTexture(tex))
    gl.deleteFramebuffer(buffer)
    gl.deleteProgram(sky.pr)
    gl.deleteProgram(world.pr)
  }
}
