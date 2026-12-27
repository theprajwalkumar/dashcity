// Motor harmonics, tyre hiss and short gameplay effects. All sources are synthesized.
let audio, bus, motor, exhaust, rev, wind, filter
let muted = false
export function soundOn() {
  if (!window.AudioContext) return
  if (audio) {
    if (audio.state === 'suspended') audio.resume()
    return
  }
  audio = new AudioContext()
  bus = audio.createGain()
  bus.gain.value = muted ? 0 : .48
  bus.connect(audio.destination)
  rev = audio.createGain()
  rev.gain.value = 0
  filter = audio.createBiquadFilter()
  filter.frequency.value = 210
  filter.connect(rev).connect(bus)
  motor = audio.createOscillator()
  motor.type = 'sawtooth'
  exhaust = audio.createOscillator()
  exhaust.type = 'triangle'
  for (const source of [motor, exhaust]) {
    source.connect(filter)
    source.start()
  }
  const noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const hiss = audio.createBufferSource()
  hiss.buffer = noise
  hiss.loop = true
  const low = audio.createBiquadFilter()
  low.frequency.value = 1400
  wind = audio.createGain()
  wind.gain.value = 0
  hiss.connect(low).connect(wind).connect(bus)
  hiss.start()
}
export function mute() {
  muted = !muted
  soundOn()
  if (bus) bus.gain.setTargetAtTime(muted ? 0 : .48, audio.currentTime, .02)
  return muted
}
export function engine(rider, on) {
  if (!audio) return
  const t = audio.currentTime, v = rider.speed
  const rpm = 30 + v * 2.1 + v % 8 * 3 + Math.sin(t * 19) * 1.5
  motor.frequency.setTargetAtTime(rpm, t, .058)
  exhaust.frequency.setTargetAtTime(rpm * .49, t, .064)
  filter.frequency.setTargetAtTime(145 + v * 10, t, .075)
  rev.gain.setTargetAtTime(on ? .115 + v * .002 : 0, t, .055)
  wind.gain.setTargetAtTime(on ? (v / 35) ** 2 * .25 : 0, t, .09)
}
export function effect(type) {
  if (!audio || muted) return
  const [start, end, length] = ({
    bag: [550, 1160, .23], pass: [510, 202, .22], hit: [109, 25, .39],
    go: [882, 880, .48], tick: [480, 477, .175], select: [310, 566, .09],
    finish: [342, 970, .59], miss: [312, 161, .31],
  })[type]
  const o = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime
  o.type = type === 'hit' ? 'sawtooth' : 'sine'
  o.frequency.setValueAtTime(start, t)
  o.frequency.exponentialRampToValueAtTime(end, t + length)
  gain.gain.setValueAtTime(.38, t)
  gain.gain.exponentialRampToValueAtTime(.001, t + length)
  o.connect(gain).connect(bus)
  o.start()
  o.stop(t + length)
}
