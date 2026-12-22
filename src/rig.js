// Blender Z-up becomes Y-up in the exported glTF. Each joint rotates about
// the pivot authored in the studio file. Shape keys are applied after posing.
const sin = Math.sin, cos = Math.cos, pi = Math.PI
const clamp = x => Math.max(0, Math.min(1,x))
export const ease = t => (t=clamp(t),t*t*(3-2*t))
import { makeTail } from './tail.js'
import { durations as lasting, motion, poseLimbs, settle } from './motion.js'

export function poseTime(name, age) {
  const length = lasting[name] || 0
  if(age<0 || age>=length) return 0
  return ease(age/.23)*ease((length-age)/.38)
}

export function rig(model, apple, ball, shadow) {
  const nodes = {}
  model.traverse(o => {
    nodes[o.name] = o
    o.userData.origin = o.position.clone()
  })
  const {Moru, Head, Torso, Tail} = nodes
  if (!Moru || !Head || !Torso || !Tail) throw Error('Moru rig missing')
  const sway=makeTail(nodes)
  let winkAt = 1.8, blinkAt = 2.6, loud = 0, expression = 0, speaking = 0
  const key = (o,k,v) => { o.morphTargetInfluences[o.morphTargetDictionary[k]] = clamp(v) }
  return function animate(time,dt,action,age,look,voice,level,side,narrow=0,vocal=-1) {
    const e = poseTime(action,age)
    const p=motion(action,age,e,side,time,voice,level)
    const weight = n => action===n?e:0
    const nap=weight('nap'), wave=weight('wave'), pet=weight('pet'), hop=weight('hop')
    const dance=weight('dance'), tickle=weight('tickle'), surprise=weight('surprise')
    const play=weight('play'), snack=weight('snack')
    const listen=voice==='listen'?1:0, speak=voice==='repeat'?1:0
    const breathe=sin(time*(nap?1.85:2.71)), beat=age*pi*2.5
    const chewing = snack*ease((age-.82)*7)
    const munch=chewing*(.5+.5*sin(age*17))
    const joy = Math.max(pet, tickle, dance*.38, chewing*.8)
    const bounce = Math.abs(sin(beat)), skip = Math.abs(sin(age*2*pi))
    const height = (p.y + .13*bounce*dance + .19*surprise*sin(clamp(age/.68)*pi))
    loud += (speak*level-loud)*(1-Math.exp(-dt*27))
    const baseOpen = .215 + p.jaw + .70*loud + .62*tickle*(.65+.35*sin(age*23)) + .69*munch + .38*wave + .78*surprise + .17*dance
    const turn = look.x*.23*(1-nap) + sin(time*.9)*.036 + .15*dance*sin(beat)
    // Follow the recorded syllables while keeping part of the authored pose.
    expression += (Math.max(0,vocal)-expression)*(1-Math.exp(-dt*28))
    speaking += ((vocal>=0?1:0)-speaking)*(1-Math.exp(-dt*23))
    const openness = baseOpen*(1-.68*speaking)+(.095+.9*expression)*.68*speaking
    const x = (p.x+dance*.19*sin(beat)+tickle*.086*sin(age*17))*(1-.68*narrow)
      - side*.135*weight('wink')*narrow
    Moru.rotation.y=p.spin
    Moru.scale.setScalar(1+p.zoom*(1-.67*narrow)-.046*weight('wink')*narrow)
    Moru.position.set(x,height,0)
    shadow.position.x=x
    shadow.scale.setScalar(1-height*.6)
    shadow.material.opacity=.56-height*.58
    Torso.position.y=.54-.095*nap-p.squat*.61
    Torso.scale.y=1+.017*breathe-.09*nap-.53*p.squat+.04*dance*bounce-.04*hop*(1-skip)
    Torso.rotation.set(p.lean+.035*listen+.05*nap,.35*turn+p.turn*.28,p.roll+.053*dance*cos(beat)+.082*tickle*sin(age*13))
    Head.position.y=2.105+.021*breathe+.028*sin(age*17)*chewing+.038*loud
    Head.rotation.set(p.nod+.044+.028*sin(time*1.2)-look.y*.122+.1*nap+.073*snack-.085*pet-.1*surprise-.085*tickle-.081*loud,
      turn+p.turn+.072*pet*sin(age*6), p.tilt+.031*sin(time*1.37)+.155*nap-.13*listen+.165*pet*sin(age*4.8)+.18*dance*sin(beat)+.065*wave)
    if (time>blinkAt+.2) blinkAt=time+2.45+Math.random()*3.8
    if (time>winkAt+.55) winkAt=time+3.5+Math.random()*6
    const blink=clamp(1-Math.abs(time-blinkAt)/.095)
    for(const [k,s] of [['L',-1],['R',1]]) {
      const ear=nodes['Ear'+k], brow=nodes['Brow'+k], eye=nodes['Eye'+k], iris=nodes['Gaze'+k]
      const twitch = Math.exp(-(((time-winkAt-.095*s)*13)**2))
      ear.rotation.z=s*(p.ears-.056-.043*sin(time*2.1+.6*s)-twitch*.31+.14*listen-.4*nap-.28*pet+.12*surprise-.12*chewing)
      ear.rotation.x=.07*cos(time*2+s)+.13*listen-.14*nap
      brow.position.y=brow.userData.origin.y+.037*listen*(1+s)+.056*surprise-.021*nap+.023*loud+.012*sin(time*2.1+s)
      const happy = Math.max(chewing,pet,tickle,p.blink,s===side?p.wink:0)
      const rawShut = Math.max(blink,nap,happy)
      const shut = ease((rawShut-.23)/.54)
      eye.scale.set(1+surprise*.055,Math.max(.001,(1-shut)*(1-.16*joy+.082*surprise)),1-.2*shut)
      eye.visible=shut<.75
      // Rotate the iris and both glints in normalized eye space. Translating
      // the iris lets its outside edge sink below the curved white surface.
      iris.rotation.y=-s*.121 + Math.max(-.156,Math.min(.156,.105*look.x+p.gaze/.266+.024*sin(time*1.12)))
      iris.rotation.x=-.036-.094*look.y+.092*snack+.105*play
      key(nodes['Lid'+k],'Happy',Math.min(shut,happy))
      key(nodes['Lid'+k],'Close',shut-Math.min(shut,happy))
      const hello=side===s?wave:0
      const arm=nodes['Shoulder'+k], wrist=nodes['Wrist'+k]
      const raised=hello*(2.1+sin(age*13)*.13) + dance*(1.32+.98*s*sin(beat)) + 1.71*snack + play*(.95+.45*bounce) + 1.3*surprise + .67*tickle + .66*nap
      arm.rotation.order='ZXY'
      arm.position.set(s*(.49-.09*snack+.27*hello),.917+.09*snack+.09*hello,.018+.47*snack+.66*hello)
      arm.rotation.x=-.08-raised+.056*sin(time*2+s)
      arm.rotation.z=s*(.05+.22*snack+.35*surprise+.58*dance-.42*nap-.24*play)
      arm.rotation.y=s*(-.50*snack-.31*nap+.19*play)
      wrist.rotation.x=-.06-.61*snack-.28*play-.25*hello
      wrist.rotation.z=s*(.1+hello*.55*sin(age*12)+.3*dance*sin(beat*2))
      nodes['Leg'+k].rotation.x=-.54*dance*Math.max(0,s*sin(beat))-.33*hop*skip-.11*nap
      nodes['Foot'+k].rotation.z=-s*.095*hop
      poseLimbs(p,s,side,arm,wrist,nodes["Leg"+k],nodes["Foot"+k])
    }
    for(const n of ['Smile','Tongue','LipTop','LipBottom']) {
      key(nodes[n],'Open',openness*(1-nap))
      key(nodes[n],'Grin',.22+p.grin+joy*.63+wave*.42)
      key(nodes[n],'Round',p.round+.8*surprise+.15*expression+loud*(.45+.4*sin(time*21)))
    }
    apple.visible=snack>0 && age<2.57
    if(apple.visible) {
      const lift=ease((age-.16)/.8)
      apple.position.set(-.82*(1-lift),1.21+lift*.84+.047*munch,1.13+.108*lift)
      apple.rotation.z=.24*cos(age*5)
      apple.scale.setScalar(snack*(1-.27*ease((age-1.12)*9)-.36*ease((age-1.65)*9)-.37*ease((age-2.2)*5)))
    }
    ball.visible=play>0
    if(ball.visible) {
      const arc=age*pi*1.45
      ball.position.set(.97*cos(arc),.27+1.14*(1-Math.pow(1-Math.abs(cos(arc)),2)),1.18)
      ball.rotation.z=age*-4.6
      ball.scale.setScalar(play)
    }
    settle(nodes,time,e,action,voice)
    sway(time,dt,Math.max(joy,dance,play,hop,wave,action==='wag'?e:0),
         nap,surprise,p.wag,x,height,Torso.position.x,narrow)
    return height
  }
}
