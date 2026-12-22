import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeTail} from '../src/tail.js'

const file=readFileSync(new URL('../public/moru.glb',import.meta.url))
const end=20+file.readUInt32LE(12)
const doc=JSON.parse(file.toString('utf8',20,end))
const plume=doc.nodes.find(n=>n.name==='Plume')
const skin=doc.meshes[plume.mesh]
const hair=doc.meshes[doc.nodes[plume.children[0]].mesh]

test('the striped tail has two closed poles and no boundary edges',()=>{
  const geometry=skin.primitives[0]
  const a=doc.accessors[geometry.indices]
  const view=doc.bufferViews[a.bufferView]
  const base=end+8+(view.byteOffset||0)+(a.byteOffset||0)
  const size=a.componentType===5123?2:4
  const edge=new Map()
  for(let i=0;i<a.count;i+=3) {
    const idx=[0,1,2].map(j=>file.readUIntLE(base+(i+j)*size,size))
    for(let j=0;j<3;j++) {
      const pair=[idx[j],idx[(j+1)%3]].sort((x,y)=>x-y).join('/')
      edge.set(pair,(edge.get(pair)||0)+1)
    }
  }
  assert.ok([...edge.values()].every(count=>count===2))
  assert.equal(doc.accessors[geometry.attributes.POSITION].count-edge.size+a.count/3,2)
})

test('tip follows the base with a delay and fur follows the skin',()=>{
  const actor=m=>({morphTargetDictionary:Object.fromEntries(m.extras.targetNames.map((k,i)=>[k,i])),morphTargetInfluences:[]})
  const a=actor(skin),b=actor(hair)
  const run=makeTail({a,b,Tail:{userData:{origin:{x:0}},rotation:{set(){}},position:{}}})
  const frames=[]
  for(let i=0;i<480;i++) {
    run(i/60,1/60,0,0,0,0,0,0,0,1)
    assert.deepEqual(a.morphTargetInfluences,b.morphTargetInfluences)
    assert.ok(a.morphTargetInfluences.every(v=>v>=0&&v<=1))
    const [l,r,,,fl,fr]=a.morphTargetInfluences
    frames.push([r-l,fr-fl])
  }
  const peak=j=>frames.slice(120,260).reduce((best,current,i)=>current[j]>frames[120+best][j]?i:best,0)
  assert.ok(frames.some(f=>f[1]>.16)&&frames.some(f=>f[1]<-.16))
  assert.ok(peak(1)>peak(0)+5)
})
