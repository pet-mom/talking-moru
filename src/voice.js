import { createReactions } from './reactions.js'

const reactions = createReactions(async name => {
  const res = await fetch(import.meta.env.BASE_URL + 'voices/' + name + '.wav')
  if (!res.ok) throw Error('HTTP ' + res.status)
  return res.arrayBuffer()
})
export const preloadReactions = () => reactions.preload()
export const reactionLevel = () => reactions.amplitude()

export function react(name, quiet = false) {
  if (muted || mode !== 'idle' || !window.AudioContext || document.hidden) return
  if (quiet && ctx?.state !== 'running') return
  const c = audio()
  return reactions.play(name, c, out, quiet ? .45 : 1)
}

// The microphone is opened only by the talk button. Nothing leaves this tab.
let ctx, out, live, replay, take, muted = false
let generation = 0
let mode = 'idle'
const emit = (phase, note) => {
  mode = phase
  document.dispatchEvent(new CustomEvent('voice', { detail: { phase, note, replay: !!take } }))
}

function audio() {
  if (!ctx) {
    ctx = new AudioContext()
    out = ctx.createGain()
    out.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume()
  out.gain.value = muted ? 0 : .76
  return ctx
}

export function mute(flag) {
  if (flag) reactions.stop()
  muted = flag
  if (out) out.gain.value = flag ? 0 : .76
}

export function tone(freq, length = .16, volume = .1, end = freq, delay = 0, type = 'sine') {
  if (muted || mode === 'listen' || mode === 'request' || !window.AudioContext) return
  const c = audio(), at = c.currentTime + delay, osc = c.createOscillator(), gain = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, at)
  osc.frequency.exponentialRampToValueAtTime(end, at + length)
  gain.gain.setValueAtTime(.0001, at)
  gain.gain.exponentialRampToValueAtTime(volume, at + .018)
  gain.gain.exponentialRampToValueAtTime(.0001, at + length)
  osc.connect(gain).connect(out)
  osc.start(at)
  osc.stop(at + length)
}

function release() {
  if (live) {
    clearInterval(live.timer)
    live.stream.getTracks().forEach(track => track.stop())
    live.node.disconnect()
    live = undefined
  }
}

export function stopVoice(msg = '') {
  reactions.stop()
  generation++
  if (live?.rec.state === 'recording') live.rec.stop()
  release()
  replay?.source.stop()
  replay = undefined
  emit('idle', msg)
}

function sample(meter, buf) {
  meter.getFloatTimeDomainData(buf)
  let energy = 0
  for (const x of buf) energy += x*x
  return Math.sqrt(energy/buf.length)
}

export function level() {
  const state = replay || live
  return state ? Math.min(1, sample(state.meter, state.buf) * 7) : 0
}

export function repeat() {
  if (!take) return
  stopVoice()
  const id = generation
  const c = audio()
  const source = c.createBufferSource(), meter = c.createAnalyser()
  source.buffer = take
  source.playbackRate.value = 1.36
  meter.fftSize = 512
  source.connect(meter).connect(out)
  replay = {source, meter, buf: new Float32Array(meter.fftSize)}
  source.onended = () => {
    if (generation !== id) return
    replay = undefined
    emit('idle')
  }
  emit('repeat')
  source.start()
}

export async function talk() {
  reactions.stop()
  if (mode === 'listen') { live.rec.stop(); return }
  if (mode !== 'idle') { stopVoice(); return }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !window.AudioContext) {
    emit('idle', '마이크는 HTTPS 또는 localhost에서 사용할 수 있어요')
    return
  }
  const id = ++generation
  emit('request')
  let stream
  const active = () => id === generation
  try {
    const c = audio()
    stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})
    if (!active()) { stream.getTracks().forEach(t=>t.stop()); return }
    const chunks = [], rec = new MediaRecorder(stream), meter = c.createAnalyser()
    const node = c.createMediaStreamSource(stream)
    meter.fftSize = 1024
    node.connect(meter)
    const buf = new Float32Array(meter.fftSize)
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
    rec.onerror = () => { if (active()) stopVoice('녹음을 다시 시작해 주세요') }
    const start = performance.now()
    let first, last
    rec.onstop = async () => {
      if (!active()) return
      release()
      if (!last) { stopVoice('조금 더 크게 말해 주세요'); return }
      emit('process')
      try {
        const bytes = await new Blob(chunks,{type:rec.mimeType}).arrayBuffer()
        const decoded = await c.decodeAudioData(bytes)
        if (!active()) return
        const rate = decoded.sampleRate
        const begin = Math.max(0,Math.floor((first-start-220)*rate/1000))
        const end = Math.min(decoded.length,Math.ceil((last-start+240)*rate/1000))
        const clip = c.createBuffer(decoded.numberOfChannels,end-begin,rate)
        for (let i=0;i<decoded.numberOfChannels;i++) clip.copyToChannel(decoded.getChannelData(i).subarray(begin,end),i)
        take = clip
        repeat()
      } catch { if (active()) stopVoice('다시 한번 말해 주세요') }
    }
    rec.start()
    const timer = setInterval(() => {
      const now = performance.now()
      if (sample(meter,buf) > .016) { first ??= now; last = now }
      if ((last && now-last>680) || now-start>10000) {
        clearInterval(timer)
        if (rec.state==='recording') rec.stop()
      }
    },32)
    live = { stream, rec, meter, node, buf, timer }
    emit('listen')
  } catch (err) {
    stream?.getTracks().forEach(t=>t.stop())
    if (active()) stopVoice(err.name==='NotAllowedError' ? '브라우저에서 마이크 사용을 허용해 주세요' : '사용할 수 있는 마이크가 없어요')
  }
}

document.addEventListener('visibilitychange',()=>{ if (document.hidden) stopVoice() })
window.addEventListener('pagehide',()=>{ stopVoice(); take=undefined })
