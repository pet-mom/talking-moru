import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { poseTime, rig } from '../src/rig.js'

test('one-shot actions fade out, nap stays until woken',()=>{
  for(const name of ['snack','play','dance','pet','hop','wave','surprise','tickle']){
    assert.equal(poseTime(name,0),0)
    assert.equal(poseTime(name,.41),1)
    assert.equal(poseTime(name,7),0)
  }
  assert.equal(poseTime('nap',120),1)
})

test('the exported Blender model contains the pivots, facial shapes and coat colors used in the player',()=>{
  const bytes=readFileSync(new URL('../public/moru.glb',import.meta.url))
  assert.equal(bytes.toString('ascii',0,4),'glTF')
  assert.equal(bytes.readUInt32LE(8),bytes.length)
  const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
  const node=name=>doc.nodes.find(o=>o.name===name)
  const mesh=name=>doc.meshes[node(name).mesh]
  const names=['Moru','Head','Torso','Tail']
  for(const s of ['L','R']) for(const key of ['Lid','Eye','Gaze','Ear','Brow','Leg','Foot','Shoulder','Elbow','Wrist'])names.push(key+s)
  for(const name of names)assert.ok(node(name),name)
  for(const n of ['Smile','LipTop','LipBottom','Tongue'])assert.deepEqual(mesh(n).extras.targetNames,['Open','Grin','Round'])
  for(const n of ['LidL','LidR'])assert.deepEqual(mesh(n).extras.targetNames,['Close','Happy'])
  assert.ok('COLOR_0' in mesh('Ruff').primitives[0].attributes)
})

test('gestures move both sides and mouth amplitude follows sound',()=>{
  const vec=()=>({x:0,y:0,z:0,clone:vec,set(x,y,z){Object.assign(this,{x,y,z})}})
  const part=()=>({position:vec(),scale:{...vec(),setScalar(){}},rotation:vec(),userData:{},material:{},
    morphTargetDictionary:{Open:0,Grin:1,Round:2,Happy:3,Close:4},morphTargetInfluences:[]})
  const nodes={}
  for(const name of ['Head','Moru','Torso','Tail','Smile','Tongue','LipTop','LipBottom'])nodes[name]=part()
  for(const k of ['L','R'])for(const name of ['Ear','Brow','Eye','Gaze','Lid','Shoulder','Elbow','Wrist','Leg','Foot'])nodes[name+k]=part()
  const update=rig({traverse(f){for(const [name,o] of Object.entries(nodes))f({...o,name})}},part(),part(),part())
  const run=(name,v='idle',a=0)=>update(1,.05,name,.6,vec(),v,a,1)
  run('wave')
  assert.ok(nodes.ShoulderR.rotation.x<nodes.ShoulderL.rotation.x-1.5)
  run('nap')
  assert.equal(nodes.LidL.morphTargetInfluences[4],1)
  run('pet')
  assert.equal(nodes.LidR.morphTargetInfluences[3],1)
  run('','repeat',1)
  assert.ok(nodes.Smile.morphTargetInfluences[0]>.5)
})
