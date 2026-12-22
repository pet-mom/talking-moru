// Each offset is in seconds from the start of the corresponding gesture.
// The second syllable of the sneeze lands at 1.27s, the reveal at 1.96s.
export const reactionStarts = {
  peek:.32, sneeze:.13, stretch:.26, bow:.24, wave:.17, wink:.43,
  hop:.23, spin:.26, kiss:.79, wag:.62, sniff:.42, clap:.07,
  pet:.075, tickle:.075, surprise:.095, snack:.92, play:.36, dance:.14, nap:.15
}

export function createReactions(load) {
  const cache = new Map()
  let serial = 0, current
  function read(name) {
    if (!cache.has(name)) {
      const item = { bytes: load(name).catch(() => null) }
      cache.set(name, item)
    }
    return cache.get(name)
  }
  function preload() {
    for (const name of Object.keys(reactionStarts)) read(name)
  }
  function stop() {
    serial++
    if (!current) return
    const { source, gain, context } = current
    current = undefined
    const now = context.currentTime
    gain.gain.setValueAtTime(gain.gain.value, now)
    gain.gain.linearRampToValueAtTime(0, now+.015)
    source.stop(now+.016)
  }
  async function play(name, context, output, volume = 1) {
    stop()
    const offset = reactionStarts[name]
    if (offset === undefined) return
    const id = serial
    const at = context.currentTime + offset
    const item = read(name)
    try {
      if (!item.decoded) {
        const bytes = await item.bytes
        if (!bytes) throw Error('missing clip')
        if (id !== serial) return
        // decodeAudioData takes ownership of its input. Share a single decode.
        item.decoded ??= context.decodeAudioData(bytes)
        item.bytes = null
      }
      const buffer = await item.decoded
      if (id !== serial) return
      const now = context.currentTime
      const skip = Math.max(0,now-at)
      if (skip>=buffer.duration) return
      const source=context.createBufferSource(), meter=context.createAnalyser(), gain=context.createGain()
      meter.fftSize=1024
      source.buffer=buffer
      gain.gain.value=volume
      source.connect(meter).connect(gain).connect(output)
      source.onended=()=>{
        source.disconnect()
        meter.disconnect()
        gain.disconnect()
        if (current?.source===source) current=undefined
      }
      current={source, meter, gain, context, at, data:new Float32Array(meter.fftSize)}
      source.start(Math.max(now,at),skip)
    } catch (error) {
      cache.delete(name)
      console.warn('모루 음성을 재생할 수 없습니다',name,error)
    }
  }
  function amplitude(){
    if(!current || current.context.currentTime<current.at) return -1
    const {meter,data}=current
    meter.getFloatTimeDomainData(data)
    let sum=0
    for(const x of data) sum+=x*x
    return Math.min(1,Math.sqrt(sum/data.length)*5.7)
  }
  return {preload, play, stop, amplitude}
}
