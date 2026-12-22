import { tricks, durations } from './motion.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import icons from './icons.svg?raw'
import { paint } from './forest.js'
import { rig, poseTime } from './rig.js'
import { mute, tone, level, talk, repeat, stopVoice } from './voice.js'

document.body.insertAdjacentHTML('afterbegin', icons)
const $ = q=>document.querySelector(q)
const stage=$('#stage'), grove=$('#grove'), status=$('#status'), again=$('#again')
const mic=$('[data-action=talk]'), nap=$('[data-action=nap]')
const scene=new T.Scene()
const renderer=new T.WebGLRenderer({canvas:stage,alpha:true,antialias:true,powerPreference:'high-performance'})
renderer.setClearColor(0x000000,0)
const camera=new T.OrthographicCamera(-3,3,3,-3,.1,40)
const target=new T.Vector2(), look=new T.Vector2()
let units, resizeTimer
function resize(){
  const ratio=innerWidth/innerHeight
  units=Math.max(5.91,3.09/ratio)
  camera.left=-units*ratio/2
  camera.right=-camera.left
  camera.top=units/2
  camera.bottom=-units/2
  const mid = Math.min(2.04, units * (ratio < .52 ? .284 : ratio < .8 ? .252 : .292))
  camera.position.set(.055,mid+.69,11)
  camera.lookAt(.055,mid,0)
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth,innerHeight,false)
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  paint(grove)
}
window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(resize,90)})
resize()
scene.add(new T.HemisphereLight(0xfff4e7,0xffdbb5,1.52))
function sun(col,p,x,y,z){
  const light=new T.DirectionalLight(col,p)
  light.position.set(x,y,z)
  scene.add(light)
}
sun(0xfff2dc,2.18,-3,5,4)
sun(0xd9edff,.96,4,1,3)
sun(0xffdf97,3.72,2.5,4,-4)

function shade(){
  const c=document.createElement('canvas')
  c.width=256;c.height=128
  const g=c.getContext('2d')
  g.scale(2,1)
  const gradient=g.createRadialGradient(64,64,3,64,64,64)
  gradient.addColorStop(0,'#37180efc');gradient.addColorStop(.4,'#401c13c0');gradient.addColorStop(1,'#401c1300')
  g.fillStyle=gradient;g.fillRect(0,0,128,128)
  const m=new T.Mesh(new T.PlaneGeometry(3,.5),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}))
  m.position.set(0,.016,-.63)
  scene.add(m)
  return m
}
const shadow=shade()
const tailShade=shade()
tailShade.position.set(1.13,.015,-.78)
tailShade.scale.set(.76,.65,1)
tailShade.material.opacity=.28

function orb(parent,col,size,pos){
  const o=new T.Mesh(new T.SphereGeometry(1,32,22),new T.MeshStandardMaterial({color:col,roughness:.43}))
  o.scale.set(...size);o.position.set(...pos);parent.add(o)
  return o
}
const apple=new T.Group()
orb(apple,0xee3026,[.24,.24,.246],[0,0,0])
orb(apple,0x744128,[.026,.11,.023],[0,.252,0]).rotation.z=.36
orb(apple,0x5cae47,[.115,.049,.041],[.086,.29,0]).rotation.z=.45
const ball=new T.Group()
for(let i=0;i<6;i++){
  const seg=new T.SphereGeometry(.254,16,24,i*Math.PI/3,Math.PI/3)
  ball.add(new T.Mesh(seg,new T.MeshStandardMaterial({color:[0xf34939,0xfff2cc,0x258ee0,0xffc730,0x2dc495,0xfff2cc][i]})))
}
scene.add(apple,ball)
apple.visible=ball.visible=false

let time=0,action='',start=0,side=1, voice='idle', ready=false, muted=false
let toastId, animate, model, beat=-1, amplitude=0
function toast(msg,ms=0){
  clearTimeout(toastId)
  status.textContent=msg
  if(ms)toastId=setTimeout(()=>status.textContent='',ms)
}
function burst(x,y,glyph='♥',n=4) {
  for(let i=0;i<n;i++){
    const item=document.createElement('span')
    item.textContent=glyph
    item.style.left=x+'px';item.style.top=y+'px'
    if(glyph!=='♥')item.style.color=glyph==='♪'?'#ab77ff':'#ffbd32'
    $('#sparkles').append(item)
    item.animate([{transform:'scale(.38)',opacity:0},{opacity:1,offset:.18},
      {transform:'translate('+((Math.random()-.5)*155)+'px,-'+(64+Math.random()*82)+'px) rotate('+((Math.random()-.5)*44)+'deg) scale(1.23)',opacity:0}],
      {duration:1040,delay:i*116,fill:'both',easing:'ease-out'}).onfinish=()=>item.remove()
  }
}
function act(next,s=1){
  if(!ready)return
  if(voice!=='idle')stopVoice()
  if(action==='nap'&&next==='nap')next='wave'
  action=next;start=time;side=s;beat=-1;cue=0;idleAt=time+durations[next]+10
  nap.setAttribute('aria-pressed',String(action==='nap'))
  nap.querySelector('b').textContent=action==='nap'?'깨우기':'낮잠'
  if(next==='nap') tone(392,.64,.12,196)
  else if(next==='surprise') tone(260,.34,.16,1070)
  else if(next==='hop') tone(340,.24,.12,940)
  else if(next==='pet'||next==='tickle'){
    for(let j=0;j<4;j++)tone(610+j*41,.26,.11,820+j*78,j*.153)
  }
  else if(next!=='dance')tone(530,.26,.12,810)
}
document.addEventListener('voice',({detail:d})=>{
  voice=d.phase
  const message={request:'마이크 연결 중…',listen:'듣고 있어요!',repeat:'모루가 따라 해요!',process:'잠깐만요'}
  toast(d.note||message[voice]||'', d.note?3000:0)
  again.hidden=!d.replay||voice!=='idle'||!!d.note
  mic.setAttribute('aria-pressed',String(voice!=='idle'))
  mic.querySelector('b').textContent=voice==='idle'?'말하기':'멈추기'
})
function wake(){
  idleAt=time+10
  action=''
  nap.setAttribute('aria-pressed','false')
  nap.querySelector('b').textContent='낮잠'
  if(muted)$('#sound').click()
}
again.onclick=()=>{wake(); repeat()}
for(const button of document.querySelectorAll('nav button')){
  button.onclick=()=>{
    if(!ready)return
    const name=button.dataset.action
    if(name==='talk'){wake();talk()}
    else act(name)
  }
}
$('#sound').onclick=()=>{
  muted=!muted
  mute(muted)
  const b=$('#sound')
  b.querySelector('use').setAttribute('href',muted?'#muted':'#audio')
  b.title=muted?'소리 켜기':'소리 끄기'
  b.setAttribute('aria-label',b.title)
  if(!muted)tone(650)
}
$('#photo').onclick=()=>{
  if(!ready)return
  const photo=document.createElement('canvas')
  photo.width=stage.width;photo.height=stage.height
  const c=photo.getContext('2d')
  c.filter='blur('+Math.ceil(photo.height*.003)+'px)'
  c.drawImage(grove,-8,-8,photo.width+16,photo.height+16)
  c.filter='none'
  renderer.render(scene,camera)
  c.drawImage(stage,0,0)
  photo.toBlob(blob=>{
    if(!blob)return
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob);a.download='Moru-'+Date.now()+'.png'
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  })
  stage.animate([{filter:'brightness(3)'},{filter:'none'}],{duration:265})
  tone(1400,.09,.11,340)
}

let press, azimuth=0, desired=0, released=-10
const ray=new T.Raycaster()
function hit(e){
  if(!model)return
  ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera)
  return ray.intersectObject(model,true).find(h=>h.object.visible)
}
function track(e){
  target.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
}
stage.onpointerdown=e=>{
  if(!e.isPrimary||e.button>0||!ready)return
  track(e)
  const point=hit(e)?.point
  stage.setPointerCapture(e.pointerId)
  press={x:e.clientX,y:e.clientY,point,kind:'tap',last:0,from:azimuth}
  desired=azimuth
  idleAt=time+9
}
stage.onpointermove=e=>{
  if(!e.isPrimary)return
  track(e)
  if(!press)return
  const dx=e.clientX-press.x,dy=e.clientY-press.y
  if(press.kind==='tap'&&Math.hypot(dx,dy)>10){
    press.kind=Math.abs(dx)>Math.abs(dy)*1.08?'turn':'pet'
  }
  if(press.kind==='turn'){
    desired=T.MathUtils.clamp(press.from+dx/Math.min(320,innerWidth*.4)*.61,-.61,.61)
    target.set(0,0)
  }else if(press.kind==='pet'&&press.point&&(!press.last||time-press.last>.7)){
    press.last=time
    act(press.point.y>1.73?'pet':'tickle')
    burst(e.clientX,e.clientY,'♥',3)
  }
}
const taps={
  foot:['hop','spin','dance'], head:['pet','peek','wink'], belly:['tickle','clap','bow'],
  hand:['wave','kiss','clap'], nose:['surprise','sneeze','sniff'],tail:['wag','spin','hop']
}
const tapped={}
function endDrag(){
  released=time;press=undefined
  target.set(0,0)
}
stage.onpointerup=e=>{
  if(!e.isPrimary||!press)return
  if(press.kind==='tap'&&press.point){
    const {x,y}=press.point
    const zone=y<.65?'foot':Math.abs(x)>.99?'tail':y>2.86?'head':y>1.75?'nose':Math.abs(x)>.38?'hand':'belly'
    const keys=taps[zone]
    const key=action==='nap'?'stretch':keys[(tapped[zone]??0)%keys.length]
    tapped[zone]=(tapped[zone]??0)+1
    act(key,x>0?1:-1)
    burst(e.clientX,e.clientY,key==='pet'||key==='tickle'?'♥':'✦')
  }
  endDrag()
}
stage.onpointercancel=endDrag
stage.onlostpointercapture=()=>{if(press)endDrag()}
stage.onpointerleave=()=>{if(!press)target.set(0,0)}
function rhythm(age) {
  if(!poseTime(action,age))return
  const tick=Math.floor(age*({dance:5,snack:2.7,play:1.45,nap:.7}[action]||0))
  if(tick===beat)return
  beat=tick
  if(action==='dance'){
    const note=[523,659,784,988,880,784,659,440,494,587,698,880,784,698,587,392][tick%16]
    tone(note,.31,.14,note,0,'triangle')
    if(tick%2===0){tone(note/4,.27,.097);burst(innerWidth/2+Math.sin(age*4)*innerHeight*.22,innerHeight*.33,'♪',1)}
  }
  if(action==='snack'&&tick>=3&&tick<=6)tone(247,.112,.19,72,0,'triangle')
  if(action==='play')tone(288,.22,.16,82,.31)
  if(action==='nap')burst(innerWidth*.59,innerHeight*.42,'z',1)
}
const menu=$('#tricks')
const trickKeys=Object.keys(tricks)
for(const [name,label] of Object.entries(tricks)) {
  const button=document.createElement('button')
  button.type='button'
  button.setAttribute('aria-label',label)
  button.dataset.trick=name
  button.innerHTML='<svg aria-hidden="true"><use href="#do-'+name+'"/></svg>'
  button.onclick=()=>{
    const direction = trickKeys.indexOf(name)<6?-1:1
    act(name, direction)
  }
  menu.append(button)
}
let selectedTrick
function reflectAction(age) {
  const key=age<durations[action]&&tricks[action]?action:''
  if(selectedTrick===key)return
  selectedTrick=key
  for(const b of menu.children)b.classList.toggle('playing',b.dataset.trick===key)
}
let idleAt=9, idleIndex=0
const idleMoves=['sniff','wave','stretch','wink','peek','bow']
function perform(age) {
  if(!press&&time-released>1.35)desired=0
  if(time>idleAt&&voice==='idle'&&action!=='nap'&&!press&&Math.abs(azimuth)<.02) {
    action=idleMoves[idleIndex++%idleMoves.length]
    side=idleIndex%2===0?1:-1
    start=time;idleAt=time+13+Math.random()*4;beat=-1
  }
  if(voice!=='idle')idleAt=time+10
  if(age<lastAge) cue=0
  const item=cues[action]?.[cue]
  if(item&&age>=item[0]&&age<durations[action]){
    const [,note,emoji,offset]=item
    tone(note,.24,.1,note*1.27)
    if(emoji)burst(innerWidth/2+(offset||0)*innerHeight/units,innerHeight*.42,emoji,3)
    cue++
  }
  lastAge=age
}
let lastAge=0, cue=0
const cues={
  kiss:[[1.29,880,'♥'],[1.51,1047,'♥',.28]],
  wink:[[.48,990,'✦',.41]],peek:[[.94,530],[2.07,934,'✦',-.6]],
  spin:[[.55,612,'✦',.75],[1.62,816,'✦',-.7]],
  sneeze:[[.35,391],[1.2,195,'✦',.37]],clap:[[.36,411],[.76,521],[1.16,622],[1.56,782],[1.96,880,'♥']],
  hop:[[.3,554],[1.11,743,'✦']],wag:[[.89,505],[1.7,567],[2.52,661]],
}

// Sample the displayed pose on interruption, then ease into the next gesture.
// Quaternions keep a half-finished turn on the shortest route back.
function crossfade(model) {
  const parts=[]
  model.traverse(o=>{
    if(!/^(Moru|Head|Torso|Tail|(Shoulder|Elbow|Forearm|Wrist|Ear|Foot|Leg|Eye)[LR])$/.test(o.name))return
    parts.push({o,position:o.position.clone(),rotation:o.quaternion.clone(),scale:o.scale.clone()})
  })
  let state='',remaining=0
  return (next,dt,apply)=>{
    if(next!==state) {
      state=next
      remaining=.17
      for(const item of parts){
        item.position.copy(item.o.position)
        item.rotation.copy(item.o.quaternion)
        item.scale.copy(item.o.scale)
      }
    }
    apply()
    if(remaining<=0)return
    remaining=Math.max(0,remaining-dt)
    const f=remaining/.17, amount=f*f*(3-2*f)
    for(const item of parts) {
      item.o.position.lerp(item.position,amount)
      item.o.scale.lerp(item.scale,amount)
      item.o.quaternion.slerp(item.rotation,amount)
    }
  }
}
let blendPose
let previous=performance.now()
function frame(now){
  const dt=Math.min(.05,Math.max(0,(now-previous)*.001));previous=now;time+=dt
  if(!ready)return
  perform(time-start)
  reflectAction(time-start)
  const age=time-start
  look.lerp(target,1-Math.exp(-dt*6.5))
  amplitude=level()
  const narrow = Math.max(0, Math.min(1, (4.96 - units*innerWidth/innerHeight)/1.58))
  azimuth+=(desired-azimuth)*(1-Math.exp(-dt*(press?19:4)))
  model.rotation.y=azimuth
  const tail = model.getObjectByName('Tail')
  const tuck = T.MathUtils.clamp((5.6-units*innerWidth/innerHeight)/2,0,1)
  blendPose(action+start+voice,dt,()=>{
    animate(time,dt,action,age,look,voice,amplitude,side,narrow)
    // Keep the outward arc inside the two gesture rails on phones.
    const clearance = .32*Math.max(0,-tail.userData.sweep)
    tail.rotation.y = tail.rotation.y*(1-.94*tuck) + (1.257+clearance-azimuth)*tuck
    tail.rotation.z -= tuck*.102
  })
  const angle=azimuth+model.getObjectByName('Moru').rotation.y
  const reach=(1.13-.44*narrow)-.1*tail.userData.sweep
  tailShade.position.x=shadow.position.x+reach*Math.cos(angle)-.42*Math.sin(angle)
  tailShade.scale.x=(.76-.28*narrow)*shadow.scale.x
  tailShade.material.opacity=shadow.material.opacity*.48
  rhythm(age)
  renderer.render(scene,camera)
}
new GLTFLoader().load(import.meta.env.BASE_URL+'moru.glb',gltf=>{
  model=gltf.scene
  scene.add(model)
  model.traverse(o=>{
    if(o.isMesh&&o.material.name.includes('fur')){
      o.material.side=T.DoubleSide
    }
  })
  animate=rig(model,apple,ball,shadow)
  blendPose=crossfade(model)
  ready=true
  toast('')
  renderer.setAnimationLoop(frame)
},undefined,err=>{console.error(err);toast('모루 모델을 불러오지 못했어요')})
