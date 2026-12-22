// Painted backdrop. Regenerate at the viewport aspect only on resize.
export function paint(canvas) {
  let seed = 403785
  const rnd = () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0)/4294967296)
  const any = palette => palette[Math.floor(rnd()*palette.length)]
  const width = innerWidth/innerHeight*1000, mid = width/2
  const dpr = Math.min(2,devicePixelRatio,2400/innerWidth)
  canvas.width = Math.round(innerWidth*dpr)
  canvas.height = Math.round(innerHeight*dpr)
  const c = canvas.getContext('2d')
  c.scale(canvas.width/width,canvas.height/1000)
  function dot(x,y,w,h,fill,angle=0) {
    c.beginPath(); c.ellipse(x,y,w,h,angle,0,2*Math.PI); c.fillStyle=fill; c.fill()
  }
  function shape(points,fill) {
    c.beginPath(); c.moveTo(...points[0])
    for (const p of points.slice(1)) {
      if(p.length===2)c.lineTo(...p)
      else c.bezierCurveTo(...p)
    }
    c.fillStyle=fill;c.fill()
  }
  function wash(y,y2,...colors) {
    const g=c.createLinearGradient(0,y,0,y2)
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
    return g
  }
  function carpet(y,h,fill) {c.fillStyle=fill;c.fillRect(0,y,width,h)}
  carpet(0,1000,wash(0,600,'#69c5e7','#b1e7ea','#ffefbe'))
  function tuft(x,y,size,palette) {
    dot(x,y,size,size*.58,palette[0])
    for (let i=0;i<48;i++) {
      const a = rnd()*6.283, r = rnd()**.42
      const b = size*(.09+.22*rnd())
      const offset = Math.sin(a)*r
      dot(x+Math.cos(a)*r*size,y+offset*size*.57,b,b*.87,palette[Math.floor(Math.min(.999,(1-offset)*.35+rnd()*.32)*palette.length)])
    }
  }
  for(let i=0;i<9;i++) tuft(rnd()*width,70+rnd()*310,55+rnd()*123,['#fffcde99','#fff8e4ce','#fffdefcc'])
  for(let row=0;row<3;row++){
    const ridge=x=>385+row*79+52*Math.sin(.007*x+row*5)+24*Math.cos(.011*x-row*2)
    const line=[]
    for(let x=-60;x<width+80;x+=8)line.push([x,ridge(x)])
    const blue=['#91c6c0','#6cb6a2','#4d9c84'][row]
    shape([...line,[width+80,760],[-60,760]],wash(340+row*91,740,blue,'#c6dd91'))
    for(let x=-30;x<width+40;x+=8+rnd()*12){
      const y=ridge(x)+12, h=20+rnd()*72+row*18
      for(let j=0;j<3;j++){
        const q = (j+2)*h*.057
        shape([[x-q,y-h*(.4-.22*j)],[x+q,y-h*(.4-.22*j)],[x,y-h*(1-.21*j)]],blue)
      }
    }
  }
  const foliage=['#215e56','#35865b','#54a45c','#86bf55','#b6d958']
  for(let i=0;i<width/32;i++)tuft(rnd()*width,607+rnd()*59,50+rnd()*76,foliage)
  carpet(610,390,wash(610,1000,'#9ccc58','#d8df76','#89ba4d','#498c4b'))
  for(let i=0;i<width*.75;i++) {
    const x=rnd()*width,y=610+rnd()*390
    dot(x,y,8+rnd()*92,1+rnd()*11,any(['#faf99824','#ffed8b3b','#a1d04f2d','#4ca95c26']))
  }
  // Clearing and a soft, broken tree shadow around the playable area.
  dot(mid,801,Math.min(395,width*.53),88,wash(712,885,'#ffea965c','#ffe09bd4','#f9ce8177'))
  for(const sign of [-1,1]){
    c.save()
    if(sign===1){ c.translate(width,0); c.scale(-1,1) }
    const edge = Math.min(width/1440,1.3)
    c.scale(edge,1)
    for(let j=0;j<3;j++){
      const x=264-126*j
      const y=608+j*43
      const w=38+j*25
      dot(x,y,194,21,'#36704642')
      shape([[x-1.9*w,y],[x-w,y-58,x-2.6*w,317,x-1.4*w,-50],[x+w,-50],
        [x-1.2*w,418,x+1.1*w,y-44,x+1.96*w,y],[x+w,y-7],[x+.7*w,y+6]],
        wash(0,y,'#3b635b',j===2?'#77513e':'#70865b','#927445'))
      shape([[x+w*.12,395],[x+w*.8,197,x+112,237,x+233,38],[x+256,12],
        [x+163,252,x+w*.66,295,x+w*.29,448]],'#73694c')
      for(let k=0;k<7;k++)tuft(x+rnd()*202,24+rnd()*148-j*38,87+rnd()*115,foliage)
    }
    for(let j=0;j<9;j++)tuft(Math.pow(rnd(),2)*353,600+rnd()*87,68+rnd()*78,foliage)
    for(let j=0;j<5;j++)tuft(rnd()*213,956+rnd()*64,103+rnd()*121,foliage)
    c.restore()
  }
  for(let i=0;i<width*1.9;i++){
    const x = rnd()*width, y=638+rnd()*373
    if(Math.abs(x-mid)<Math.min(302,width*.37)&&y<880) continue
    const h=(.48+rnd())*(y-480)*.043
    shape([[x-4,y],[x-3,y-h*.6,x-10,y-h,x-11,y-h],[x+4,y],[x+6,y-1.23*h],[x+8,y]],
      any(['#468745','#79ab46','#bbd654','#f4e978']))
    if(rnd()<.084){
      const fill=any(['#fffde1','#fff8ea','#ffc438','#ff9576']),r=h*.31
      for(let j=0;j<5;j++)dot(x+Math.cos(j*1.257)*r,y-h+Math.sin(j*1.257)*r,r*.94,r*.66,fill,j*1.257)
      dot(x,y-h,r*.65,r*.6,'#ec9c26')
    }
  }
  const light=c.createRadialGradient(width*.32,64,0,width*.32,64,670)
  light.addColorStop(0,'#fffec885');light.addColorStop(1,'#fffec800')
  carpet(0,1000,light)
  for(let i=0;i<75;i++) {
    const x=rnd()*width
    shape([[x,-20],[x+rnd()*74,-20],[x-390,856],[x-485,855]],wash(0,780,'#ffffe309','#fff6ce00'))
  }
  for(let i=0;i<80;i++){
    const s=1+rnd()**3*10
    dot(rnd()*width,rnd()*790,s,s,'#fff5ac62')
  }
}
