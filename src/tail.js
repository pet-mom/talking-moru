// Motion propagates from the sacrum to the plume. Each bend drives the
// guard hairs with the same weight as the coat directly underneath.
export function makeTail(nodes) {
  const actors=Object.values(nodes).filter(node=>node.morphTargetDictionary?.SweepLeft!==undefined)
  const root=nodes.Tail
  const sections=['Sweep','Curve','Flick'].map((name,index)=>({
    name, index, value:0, velocity:0, frequency:11.5-index*1.6
  }))
  let phase=.32, energy=0, lastX=0, lastY=0, carry=0
  return (t,dt,play,nap,startle,wag,bodyX,bodyY,hips,narrow) => {
    const active=Math.min(1,play)
    energy+=(active-energy)*(1-Math.exp(-dt*4))
    phase+=dt*(2.42+.32*Math.sin(t*.87)+energy*2.47-1.08*nap)
    const dx=bodyX-lastX, dy=bodyY-lastY
    lastX=bodyX
    lastY=bodyY
    // Oppose a sudden weight shift and let the tip settle after landing.
    carry=Math.max(-.6,Math.min(.6,carry*Math.exp(-dt*6)+dx*1.16-dy*.71))
    const amp=(.62+energy*.22-.46*nap)*(1-.39*narrow)
    const substeps=Math.max(1,Math.ceil(dt*120)), step=dt/substeps
    let previous=0
    for(const part of sections) {
      const a=phase-part.index*.52
      const wave=amp*(Math.sin(a)+.22*Math.sin(a*1.77+.7))
      const target=Math.max(-1,Math.min(1,
        wave*(part.index ? .73 : 1)+previous*.36+carry*(.6+.18*part.index)
        +startle*.5+wag*.29+part.index*.045*Math.sin(t*4.23-part.index)))
      const omega=part.frequency
      for(let k=0;k<substeps;k++){
        const damping=1.52*omega*part.velocity
        part.velocity+=((target-part.value)*omega*omega-damping)*step
        part.value+=part.velocity*step
      }
      previous=Math.max(-1,Math.min(1,part.value))
      for(const mesh of actors) {
        const keys=mesh.morphTargetDictionary
        mesh.morphTargetInfluences[keys[part.name+'Left']]=Math.max(0,-previous)
        mesh.morphTargetInfluences[keys[part.name+'Right']]=Math.max(0,previous)
      }
    }
    root.userData.sweep=sections[1].value*.57+sections[2].value*.43
    root.position.x=root.userData.origin.x+hips*.78
    root.rotation.set(.037*Math.sin(phase-.3),.13*Math.sin(phase+.46)+.077*energy*Math.sin(t*5),
      .067+(.052+.05*narrow)*Math.sin(phase+.8)+.19*startle+.46*wag+.042*energy)
  }
}
