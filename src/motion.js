// All lengths are seconds. The envelope returns each joint to its idle pose.
export const tricks = {
  peek: '까꿍', spin: '빙글빙글', kiss: '손키스', stretch: '기지개',
  wag: '꼬리춤', wink: '윙크', clap: '박수', bow: '꾸벅',
  hop: '폴짝폴짝', sneeze: '에취', wave: '손인사', sniff: '킁킁'
}
export const durations = {
  snack:3.2,play:4.65,dance:6.4,nap:Infinity,wave:2.35,pet:2.1,tickle:2.2,
  surprise:1.46,hop:2.25,peek:3.2,spin:2.85,kiss:2.8,stretch:3.55,
  wag:3.85,wink:2.32,clap:2.85,bow:2.55,sneeze:2.47,sniff:3.65
}

const {sin, cos, PI} = Math
const sat = x => Math.max(0,Math.min(1,x))
const smooth = x => (x=sat(x),x*x*(3-2*x))
const blend = (x,y,w) => x+(y-x)*w

// Values are offsets from the authored hip, shoulder and head pivots.
// Use independent anticipation, contact and follow-through for each motion.
export function motion(name,t,w,side,time,voice,volume) {
  const ramp = (a,b) => smooth((t-a)/(b-a))
  const hold = (a,b,c,d) => ramp(a,b)-ramp(c,d)
  const jump = (a,b) => { const u=sat((t-a)/(b-a)); return 4*u*(1-u) }
  const hit = (center,width) => Math.exp(-(((t-center)/width)**2))
  const sc = sin(t*PI*2.5)
  const p = {
    x:0, y:0, squat:0, lean:0, roll:0, turn:0, spin:0, zoom:0,
    nod:0, tilt:0, gaze:0, ears:0, wag:0, blink:0, wink:0,
    jaw:0, grin:0, round:0, reach:0, spread:0, cover:0, clap:0, kick:0,
    swing:0, near:0, salute:0, pawHeight:0
  }
  switch (name) {
    case 'peek': {
      const cover=hold(.04,.55,1.92,2.19)
      const peep=hold(.76,.96,1.3,1.59)
      p.cover=cover
      p.salute=-peep
      p.squat=.17*cover+.06*hit(2.63,.12)
      p.lean=.09*cover
      p.tilt=side*(.24*peep-.23*ramp(1.89,2.41))
      p.roll=.13*side*peep
      p.y=.24*jump(1.99,2.64)
      p.reach=1.52*jump(1.96,2.88)
      p.spread=1.36*jump(2,2.93)
      p.blink=cover-peep
      p.jaw=.57*ramp(1.9,2.23)
      p.grin=.67
      p.ears=-.41*cover+.2*hit(2.24,.15)
      break
    }
    case 'spin': {
      const wind=hold(0,.33,.33,.78)
      const twirl=ramp(.32,1.42)+ramp(1.35,2.38)
      p.spin=side*(2*PI*twirl-.43*wind+.17*w*hit(2.43,.16))
      p.y=.41*jump(.37,1.38)+.27*jump(1.42,2.38)
      p.squat=.15*hit(.28,.12)+.095*hit(1.4,.095)+.12*hit(2.4,.115)
      p.kick=side*(jump(.39,1.36)-jump(1.42,2.36))
      p.spread=1.41*hold(.18,.58,2.23,2.59)
      p.roll=.13*side*sin(t*5.4)
      p.turn=side*.39*cos(t*5.7)
      p.tilt=side*.27*hit(2.43,.18)
      p.ears=-.32
      p.jaw=.41
      p.blink=hold(1.44,1.62,2.34,2.5)
      break
    }
    case 'kiss': {
      const tuck=hold(0,.64,1.18,1.67)
      const send=hold(1.18,1.58,2.01,2.64)
      p.clap=tuck
      p.pawHeight=.23*tuck
      p.zoom=.1*tuck+.058*send
      p.lean=.11*tuck-.12*send
      p.nod=.035*tuck-.13*send
      p.tilt=.13*side
      p.blink=hold(.68,.84,1.44,1.67)
      p.round=tuck
      p.jaw=.34*send
      p.reach=1.36*send
      p.spread=1.2*send
      p.grin=.73*send
      p.ears=-.25*tuck
      break
    }
    case 'stretch': {
      const lift=hold(.38,1.18,2.39,3.11)
      const down=hold(0,.32,.42,.9)+.47*hit(2.97,.174)
      p.squat=.155*down-.082*lift
      p.roll=sin((t-1.07)*4.4)*.14*lift
      p.nod=.23*down-.24*lift
      p.lean=.24*down-.14*lift
      p.spread=2.21*lift
      p.reach=.28*lift
      p.swing=.15*sin(6*t)
      p.jaw=.81*hold(.54,1.16,1.84,2.54)
      p.round=.57*lift
      p.blink=hold(.23,.45,2.56,2.86)
      p.ears=-.49*lift
      p.wag=.35*lift
      break
    }
    case 'wag': {
      const back=hold(.18,.79,2.98,3.62)
      const sway=sin(10.25*t)
      p.spin=side*2.48*back
      p.turn=-side*.98*back
      p.tilt=-.2*back
      p.lean=.17*back
      p.roll=.155*sway*back
      p.x=side*.29*back+.17*sway*back
      p.squat=.11*back*(.68+.32*cos(t*20.5))
      p.wag=back*(.41+.42*sway)
      p.spread=.57*back
      p.kick=.44*sway*back
      p.swing=back*sway
      p.grin=.65
      break
    }
    case 'wink':
    case 'wave': {
      const wink=name==='wink'
      p.wink=hold(.47,.61,1.42,1.61)
      p.roll=-side*(wink?.14:.085)
      p.tilt=-side*(wink?.29:.17)
      p.x=-side*.155
      p.salute=wink?hold(0,.52,1.56,1.98):0
      p.kick=side*(wink?.7:.37)*hold(.17,.49,1.52,1.91)
      p.wag=.32*sin(t*7)
      p.ears=.21*p.wink
      p.grin=.65
      p.jaw=wink?.29:0
      break
    }
    case 'clap': {
      const meet=.5+.5*cos(t*PI*5)
      p.clap=1
      p.spread=(1-meet)*.78
      p.pawHeight=-.17
      p.squat=.059*meet
      p.nod=meet*.125
      p.tilt=.19*sin(t*3.7)
      p.ears=.16*sin(t*PI*5-.35)
      p.jaw=.2+.31*meet
      p.grin=.63
      p.blink=hold(.55,.66,1.29,1.4)
      break
    }
    case 'bow': {
      const down=hold(.21,.77,1.45,2.1)
      p.lean=.61*down-.09*hit(2.1,.12)
      p.squat=.13*down
      p.nod=.31*down
      p.blink=hold(.36,.55,1.73,1.99)
      p.clap=down
      p.pawHeight=-.27*down
      p.ears=-.27*down
      p.wag=.51*down
      p.tilt=-side*.12*hit(2.14,.17)
      break
    }
    case 'sneeze': {
      const inhale=hold(.08,1.03,1.04,1.27)
      const achoo=hit(1.31,.14)
      p.lean=-.16*inhale+.36*achoo
      p.nod=-.31*inhale+.41*achoo
      p.tilt=.09*inhale*sin(t*26)+.12*side*ramp(1.61,1.98)
      p.squat=.16*achoo
      p.y=.13*jump(1.35,1.73)
      p.reach=1.24*achoo
      p.ears=-.52*achoo+.16*inhale
      p.blink=hold(.97,1.08,1.63,1.78)
      p.jaw=.5*inhale+.66*achoo
      p.round=inhale
      break
    }
    case 'sniff': {
      const close=hold(.04,.84,2.63,3.22)
      const search=side*(hold(.32,.8,1.39,1.83)-hold(1.39,1.86,2.48,2.93))
      p.zoom=.125*close
      p.lean=.21*close
      p.turn=.43*search
      p.nod=-.17*close+.047*sin(t*19)*close
      p.tilt=.24*search
      p.x=.24*search
      p.gaze=search*.029
      p.ears=.17*cos(t*16)
      p.round=.68*close
      p.reach=.62*close
      p.squat=.1*close
      break
    }
    case 'hop': {
      const left=jump(.26,.93), right=jump(1.09,1.87)
      p.y=.41*left+.52*right
      p.squat=.14*hit(.19,.12)+.16*hit(.99,.13)+.165*hit(1.91,.12)
      p.x=side*.53*hold(.26,.93,1.09,1.87)
      p.kick=side*(left-right)
      p.tilt=.16*p.kick
      p.spread=1.68*(left+right)
      p.blink=hit(1,.10)
      p.jaw=.56*(left+right)
      p.ears=-.31*sin(7*t)
      break
    }
    case 'play': {
      const phase=t*PI*1.45
      const follow=cos(phase)
      p.x=.49*cos(phase-.74)
      p.kick=-.89*sin(phase-.74)
      p.y=.11*Math.abs(sin(phase))
      p.turn=.29*follow
      p.nod=.12+.09*Math.abs(sin(phase))
      p.roll=-.13*follow
      p.gaze=.032*follow
      p.ears=-.16*sin(phase*2)
      p.swing=follow*.49
      p.jaw=.3
      p.grin=.33
      break
    }
    case 'dance': {
      const spin=side*2*PI*ramp(2.28,3.33)
      const finish=hold(4.81,5.24,5.86,6.2)
      p.spin=spin
      p.x=.22*sc
      p.kick=.48*sin(PI*t*2.5-.48)+.52*finish
      p.roll=-.15*sc
      p.turn=.21*cos(t*PI*2.5)
      p.squat=.064*(1-Math.abs(sc))
      p.y=.32*jump(2.22,3.36)+.26*jump(4.87,5.56)
      p.spread=.91*finish
      p.wink=finish
      p.wag=.28*cos(t*PI*2.5)
      p.jaw=.35*finish
      break
    }
    case 'tickle':
      p.lean=.22*sin(7*t)
      p.squat=.107*(.5+.5*sin(15*t))
      p.clap=.84
      p.pawHeight=-.34
      p.wag=.3*sin(17*t)
      break
    case 'pet':
      p.lean=-.12
      p.tilt=.15*sin(t*4)
      p.squat=.081+.033*sin(t*6)
      p.kick=.42*side
      p.clap=.75
      p.grin=.15
      break
    case 'surprise':
      p.squat=.095*hit(.51,.12)
      p.lean=-.18*hit(.45,.2)
      p.spread=.85
      break
  }
  for(const k in p)if(k!=='spin')p[k]*=w
  if(voice==='listen'||voice==='repeat'){
    const listen=voice==='listen'
    p.lean=listen?.11:-.07*volume
    p.zoom=listen?.055:.04*volume
    p.salute=listen?.85:0
    p.swing=listen?0:.9*volume*sin(time*6)
    p.reach=listen?.13:.38+.81*volume
    p.roll=.056*sin(time*5)*volume
    p.ears=.09+.15*volume
    p.squat=.043*volume
  }
  return p
}

export function poseLimbs(p,s,side,arm,wrist,leg,foot) {
  const lift=Math.max(0,p.kick*s)
  leg.rotation.x-=lift*1.04
  leg.rotation.z=s*lift*.49
  foot.rotation.x=lift*.62
  foot.rotation.z-=s*lift*.14
  arm.rotation.x-=p.reach+s*p.swing
  arm.rotation.z+=s*p.spread
  const cover=p.cover+(p.salute<0&&s===side?p.salute:0)
  const salute=p.salute>0&&s===side?p.salute:0
  arm.scale.y=1+.37*cover
  const pinch=Math.max(p.clap,cover,salute)
  const face=Math.max(cover,salute)
  if(pinch>.001){
    arm.position.x=blend(arm.position.x,s*(face?.46:.32),pinch)
    arm.position.y+=.125*p.clap+.31*face+.235*cover+p.pawHeight
    arm.position.z+=.57*p.clap+.78*face+.13*cover
    arm.rotation.x=blend(arm.rotation.x,face?-2.43:-1.72,pinch)
    arm.rotation.y=blend(arm.rotation.y,s*(face?-.27:-.67),pinch)
    arm.rotation.z=blend(arm.rotation.z,s*(face?.06:.12-p.spread),pinch)
    wrist.rotation.x=blend(wrist.rotation.x,face?-.38:-.74,pinch)
    wrist.rotation.z+=s*(.33*cover-.87*salute)
    arm.position.x+=s*.34*salute
  }
}

// A loose stance keeps a planted foot while the hips settle over it. Elbows
// carry the forearms forward, with the palm facing the leg instead of camera.
export function settle(n,time,e,action,voice) {
  const transfer = Math.tanh(1.37*sin(time*.694+.87)+.22*sin(time*1.25))
  const breath = sin(time*2.28)
  const rest = (1-e)*(voice==='idle'?1:.16)
  n.Torso.position.x = rest*.073*transfer
  n.Torso.rotation.z += rest*(.036*transfer+.007*breath)
  n.Torso.rotation.y += rest*.075*transfer
  n.Head.rotation.z -= rest*.055*transfer
  n.Head.rotation.y -= rest*.048*transfer
  n.Head.position.x = .035*transfer*rest
  for(const [k,s] of [['L',-1],['R',1]]) {
    const arm=n['Shoulder'+k], elbow=n['Elbow'+k], wrist=n['Wrist'+k]
    const foot=n['Foot'+k],leg=n['Leg'+k]
    const loose=rest*(.52-.48*s*transfer)
    const swing=sin(time*1.6+s*.81)
    arm.position.y-=.036*rest+.043*loose
    arm.position.z+=rest*(.042+.038*s)+.021*loose
    arm.rotation.x+=rest*(.235+.047*swing)+.074*loose
    arm.rotation.z+=s*(.128*rest-.025*loose)
    arm.rotation.y-=s*rest*.092
    if (elbow) {
      elbow.rotation.x=-.07+rest*(-.635+.075*s+.048*swing)+.32*loose
      elbow.rotation.z=-s*(rest*.105+.014*loose)
      // Keep the raised paws near the muzzle when elbows are flexed.
      wrist.position.y=-.269+.158*(1-rest)
      wrist.position.z=.049+.013*(1-rest)
      // The lower arm ends at the wrist crease as the paw turns toward us.
      const cuff=n['Forearm'+k]
      if(cuff){
        const fold=1-rest
        cuff.position.y=cuff.userData.origin.y+.079*fold
        cuff.scale.set(1-.12*fold,1-.48*fold,1-.16*fold)
      }
    }
    // Keep the fur side facing out, letting the tip follow the forearm.
    wrist.rotation.x+=rest*(.13+.033*sin(time*1.34+s))
    wrist.rotation.y=s*(.26*rest+.12*loose)
    wrist.rotation.z-=s*(.15*rest+.024*loose)
    leg.rotation.y=s*(rest*.138+.058*loose)
    foot.position.z=.128+rest*s*.067
    foot.rotation.y=s*.054*rest
  }
}