import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('each wrist carries one furred paw with dark pads on the underside',()=>{
  const file=readFileSync(new URL('../public/moru.glb',import.meta.url))
  const end=20+file.readUInt32LE(12)
  const glb=JSON.parse(file.toString('utf8',20,end))
  function attribute(id) {
    const a=glb.accessors[id], v=glb.bufferViews[a.bufferView]
    const [read,size,max]={
      5121:['readUInt8',1,255],
      5123:['readUInt16LE',2,65535],
      5126:['readFloatLE',4,1]
    }[a.componentType]
    const stride=v.byteStride||size*Number(a.type.slice(-1))
    const start=end+8+(v.byteOffset||0)+(a.byteOffset||0)
    return (i,c)=>file[read](start+i*stride+size*c)/max
  }
  for(const side of ['L','R']){
    const wrist=glb.nodes.find(n=>n.name==='Wrist'+side)
    const children=wrist.children.map(index=>glb.nodes[index])
    assert.deepEqual(children.map(n=>n.name),['Paw'+side])
    const {attributes:a}=glb.meshes[children[0].mesh].primitives[0]
    const pos=attribute(a.POSITION),color=attribute(a.COLOR_0)
    let pads=0
    for(let i=0;i<glb.accessors[a.POSITION].count;i++){
      const red=color(i,0)
      assert.ok(red<.11,'paw includes an unexpectedly bright patch')
      if(red>.07){
        assert.ok(pos(i,2)<-.02,'pad extends onto back of paw')
        pads++
      }
    }
    assert.ok(pads>20,'pad detail is missing')
  }
})
