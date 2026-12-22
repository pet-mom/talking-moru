import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { durations } from '../src/motion.js'
import { createReactions, reactionStarts } from '../src/reactions.js'

test('every gesture has an audible mono PCM clip that fits its animation', () => {
  assert.deepEqual(Object.keys(reactionStarts).sort(), Object.keys(durations).sort())
  for (const [name, offset] of Object.entries(reactionStarts)) {
    const wav = readFileSync(new URL('../public/voices/' + name + '.wav', import.meta.url))
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
    assert.equal(wav.toString('ascii', 8, 12), 'WAVE')
    assert.equal(wav.readUInt16LE(20), 1)
    assert.equal(wav.readUInt16LE(22), 1)
    assert.equal(wav.readUInt32LE(24), 24000)
    assert.equal(wav.readUInt16LE(34), 16)
    assert.equal(wav.toString('ascii', 36, 40), 'data')
    assert.equal(wav.readUInt32LE(40), wav.length-44)
    assert.ok(offset >= 0 && offset + (wav.length-44)/48000 <= durations[name], name)
    let peak = 0
    for (let i=44; i<wav.length; i+=2) peak = Math.max(peak, Math.abs(wav.readInt16LE(i)))
    assert.ok(peak > 3000 && peak < 32767, name + ' peak ' + peak)
  }
})

function mockAudio() {
  const starts = [], stops = []
  const node = { connect: other => other, disconnect() {} }
  return {
    currentTime: 0,
    starts, stops,
    decodeAudioData: async () => ({duration:2}),
    createBufferSource: () => ({
      ...node,
      start: (...args) => starts.push(args), stop: time => stops.push(time)
    }),
    createGain: () => ({ ...node, gain: {setValueAtTime() {}, linearRampToValueAtTime() {}} }),
    createAnalyser: () => ({ ...node, getFloatTimeDomainData: data => data.fill(.1) })
  }
}

test('gesture audio starts on cue, tracks speech and stops on interruption', async () => {
  const ctx = mockAudio()
  const reactions = createReactions(async () => new ArrayBuffer(4))
  await reactions.play('peek', ctx, {})
  assert.deepEqual(ctx.starts, [[reactionStarts.peek, 0]])
  assert.equal(reactions.amplitude(), -1)
  ctx.currentTime = .5
  assert.ok(reactions.amplitude() > .5)
  await reactions.play('sneeze', ctx, {})
  assert.equal(ctx.stops.length, 1)
  assert.deepEqual(ctx.starts[1], [.5 + reactionStarts.sneeze, 0])
  reactions.stop()
  assert.equal(ctx.stops.length, 2)
  assert.equal(reactions.amplitude(), -1)
})

test('an interrupted download cannot play a stale voice', async () => {
  let finish
  const ctx = mockAudio()
  const reactions = createReactions(() => new Promise(resolve => { finish = resolve }))
  const pending = reactions.play('bow', ctx, {})
  reactions.stop()
  finish(new ArrayBuffer(4))
  await pending
  assert.deepEqual(ctx.starts, [])
  await reactions.play('bow', ctx, {})
  assert.deepEqual(ctx.starts, [[reactionStarts.bow, 0]])
})
