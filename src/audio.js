// Locally synthesized wind, rain, wave wash and distant thunder.
export function ambience() {
  const ctx = new AudioContext()
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  function layer(freq, rate) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    src.buffer = buffer
    src.loop = true
    src.playbackRate.value = rate
    filter.frequency.value = freq
    gain.gain.value = 0
    src.connect(filter).connect(gain).connect(ctx.destination)
    src.start()
    return gain.gain
  }
  const air = layer(430, 0.96),
    rain = layer(5400, 1.05),
    bass = layer(95, 0.71)
  const lfo = ctx.createOscillator(),
    gain = ctx.createGain()
  lfo.frequency.value = 0.17
  gain.gain.value = 0.027
  lfo.connect(gain).connect(air)
  lfo.start()
  return {
    update(id) {
      air.setTargetAtTime(
        { snow: 0.33, storm: 0.25, fog: 0.06, stars: 0.04 }[id] ?? 0.102,
        ctx.currentTime,
        0.44,
      )
      rain.setTargetAtTime(id === 'storm' ? 0.104 : 0.002, ctx.currentTime, 0.29)
    },
    thunder() {
      const t = ctx.currentTime + 0.38
      bass.setTargetAtTime(1.3, t, 0.055)
      bass.setTargetAtTime(0, t + 0.14, 0.62)
    },
    close() {
      ctx.close()
    },
  }
}
