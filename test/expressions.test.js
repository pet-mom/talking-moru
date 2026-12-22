import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { poseTime } from '../src/rig.js'

import { motion, durations, tricks } from '../src/motion.js'

test('all twelve tricks are distinct, finite and return to rest on both sides',()=>{
  const signatures=new Set()
  for(const name of Object.keys(tricks)){
    for(const s of [-1,1]){
      const trace=[]
      for(let i=0;i<=120;i++){
        const t=durations[name]*i/120
        const p=motion(name,t,poseTime(name,t),s,t,'idle',0)
        assert.ok(Object.values(p).every(Number.isFinite),name)
        if(i===120){
          assert.ok(Math.abs(Math.sin(p.spin))<1e-6)
          for(const [key,value] of Object.entries(p))if(key!=='spin')assert.ok(Math.abs(value)<1e-5,name+' '+key)
        }
        if(i%10===3)trace.push(p)
      }
      if(s===1)signatures.add(JSON.stringify(trace))
    }
  }
  assert.equal(signatures.size,12)
})

test('iris surface stays clear of the eye for any rotation in normalized space',()=>{
  const bytes=readFileSync(new URL('../public/moru.glb',import.meta.url))
  const end=20+bytes.readUInt32LE(12)
  const doc=JSON.parse(bytes.toString('utf8',20,end))
  const node=name=>doc.nodes.find(o=>o.name===name)
  for(const s of ['L','R']){
    const globe=node('EyeSurface'+s), eye=node('Gaze'+s), iris=node('Iris'+s)
    assert.ok(globe.children.includes(doc.nodes.indexOf(eye)))
    assert.ok(eye.children.includes(doc.nodes.indexOf(iris)))
    assert.ok(!eye.translation || eye.translation.every(v=>v===0))
    const a=doc.accessors[doc.meshes[iris.mesh].primitives[0].attributes.POSITION]
    const v=doc.bufferViews[a.bufferView]
    const offset=end+8+(v.byteOffset||0)+(a.byteOffset||0)
    for(let i=0;i<a.count;i++){
      const r=eye.scale.map((scale,j)=>scale*bytes.readFloatLE(offset+i*(v.byteStride||12)+j*4))
      assert.ok(Math.hypot(...r)>1.001,'inset iris vertex '+i)
    }
  }
})
