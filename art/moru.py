"""Moru, an original red panda cub. Units are metres, front is -Y, up +Z."""
from math import pi, sin, cos, exp, sqrt, atan2
from random import Random

rng = Random(8473)
TAU = 2 * pi

def clamp(x):
    return max(0, min(1, x))

def smooth(x):
    t = clamp(x)
    return t * t * (3 - 2 * t)

def mix(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))

def tint(col, k):
    return tuple(min(1, x * k) for x in col)

def color(h):
    return tuple((int(h[i:i+2], 16) / 255)**2.2 for i in (0, 2, 4))

russet, ginger, ivory, cream, cocoa, velvet, coffee, ink, salmon, white = map(color,
    ['aa4028','eb702b','fff4db','ffdbab','602d26','432328','291924','1a1019','fa8a7b','fffefa'])

def falloff(x, z, a, b):
    return exp(-((x/a)**2 + (z/b)**2))

def mask(x, z, a, b, feather=.09):
    return smooth((1 - (x/a)**2 - (z/b)**2) / feather + .5)

def sculpt(x, z):
    # Broad cheeks, paired cheek pads and the short bridge of the nose.
    u = abs(x)
    return (.146 * falloff(u-.165, z+.31, .31, .22)
          + .071 * falloff(x, z+.14, .19, .24)
          + .048 * falloff(u-.78, z+.27, .33, .22)
          - .058 * falloff(u-.502, z+.018, .30, .35))

def width(z):
    return 1.22 * (1 - .07*z + .062 * exp(-((z+.26)/.27)**2))

def front(x, z):
    return -.92 * sqrt(max(.0001, 1 - (x/width(z))**2 - (z/1.025)**2)) - sculpt(x, z)

def face(a, v):
    z = 1.025 * sin(v)
    x = width(z) * sin(a) * cos(v)
    y = -.92 * cos(a) * cos(v) - sculpt(x, z)*smooth(3*cos(a))
    return x, y, z

def coat(x, y, z):
    u = abs(x)
    # Ochre guard hairs, darker cap and a pale cheek ruff.
    c = mix(ginger, russet, .26+.46*smooth(z+.12)+.26*smooth(y+.4))
    c = mix(c, color('ff943f'), .42 * falloff(x, z-.23,.38,.46))
    if y > .12:
        return c
    k = smooth((.12 - y)*3.4)
    edge = -.48 + .50*u - .13*sin(u*3.35) + .025*sin(u*11)
    ruff = smooth((edge-z)/.108 + .45) * smooth((u-.39)/.33)
    bib = mask(x,z+.368,.526,.312,.34)
    c = mix(c, mix(cream, ivory, .78*smooth((z+.76)*2)), k*max(ruff,bib))
    # Dark tear marks turn down at the outer corners.
    dx = u-.495+.25*(z+.04)
    c = mix(c, cocoa, mask(dx,z+.04,.354,.405,.58)*k*.93)
    c = mix(c, russet, mask(u-.7+.34*(z+.33),z+.334,.105,.24,.78)*k*.75)
    c = mix(c, velvet, mask(u-.495,z+.018,.305,.329,.30)*k)
    c = mix(c, ivory, mask(x,z+.32,.462,.218,.4)*k)
    c = mix(c, color('ff9d80'), falloff(u-.887,z+.282,.188,.095)*.55*k)
    return c

def ear(a, r):
    # Rounded triangle with a concave pinna, soft rim and deep inner fur.
    z = .155 + .525 * cos(a)*r
    x = .425 * sin(a) * r * (1 - .36*cos(a)*r) + .24*z
    y = .055 - .224 * exp(-((r-.78)/.195)**2) + .04*r*cos(a)
    return x, y, z

def tailpath(t):
    return (.135+1.85*sin(1.79*t), .327+.49*sin(pi*t)-.43*t*t, .655-.207*sin(t*pi)+.956*t**3)

def tailcolor(t):
    v = smooth(.5+5.4*cos(t*pi*9.4))
    base = mix(color('9e3521'), color('fa8b43'), v)
    return mix(base, cream, smooth((t-.917)*32))

def mouth(t, opened, grin, rounding):
    x = t*(.185 + .062*grin - .071*rounding)
    center = -.421 + .016*grin
    gap = max(0, 1-t*t)**.76
    up = center + .036*t*t*(1+grin) - .024*sin(pi*abs(t))
    up += .032*opened*gap
    bottom = up - (.014 + .195*opened)*gap
    return x, up, bottom

import bpy
from mathutils import Vector
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public'
OUT.mkdir(parents=True, exist_ok=True)
scene = bpy.data.scenes.new("Moru • Studio")
bpy.context.window.scene = scene
scene.world = bpy.data.worlds.new("Honey skylight")
scene.world.color = (.47,.48,.54)
scene.view_settings.view_transform = 'Standard'
mat_cache = {}

def material(kind):
    if kind in mat_cache:
        return mat_cache[kind]
    m = bpy.data.materials.new('Moru.'+kind)
    m.use_nodes = True
    ns = m.node_tree.nodes
    bs = next(n for n in ns if n.type == 'BSDF_PRINCIPLED')
    attr = ns.new("ShaderNodeVertexColor")
    attr.layer_name = 'Tint'
    m.node_tree.links.new(attr.outputs[0], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = dict(eye=.25, nose=.31, glint=.2, brass=.29).get(kind, .84)
    if 'Specular IOR Level' in bs.inputs:
        bs.inputs['Specular IOR Level'].default_value = .14 if kind in ('fur','wool') else .34
    if kind == 'brass':
        bs.inputs['Metallic'].default_value = .46
    if kind == 'glint' and 'Emission Color' in bs.inputs:
        bs.inputs['Emission Color'].default_value = (1,1,.98,1)
        bs.inputs['Emission Strength'].default_value = .76
    mat_cache[kind] = m
    return m

def obj(name, parent, pos=(0,0,0), data=None):
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    o.parent = parent
    o.location = pos
    if data is None:
        o.empty_display_size = .06
    return o

def mesh(name, parent, verts, faces, colors, kind='fur', pos=(0,0,0)):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    data.polygons.foreach_set('use_smooth', [True]*len(faces))
    layer = data.color_attributes.new(name="Tint", type='FLOAT_COLOR', domain='POINT')
    layer.data.foreach_set('color', [v for c in colors for v in (*c,1.)])
    data.materials.append(material(kind))
    return obj(name, parent, pos, data)

def grid(name, parent, fn, col, n=48, m=24, kind='fur', pos=(0,0,0), closed=True, flip=False):
    vs, cs, fs = [], [], []
    w = n if closed else n+1
    for j in range(m+1):
        for i in range(w):
            u, v = i/n, j/m
            p = fn(u, v)
            vs.append(p)
            cs.append(col(u,v,p) if callable(col) else col)
            if i<n and j<m:
                a = j*w+i
                b = j*w+(i+1)%w
                f = (a,b,b+w,a+w)
                fs.append(f[::-1] if flip else f)
    return mesh(name,parent,vs,fs,cs,kind,pos)

def ball(name, parent, pos, size, col, kind='fur', n=32, m=20):
    def f(u,v):
        a, b = TAU*u, pi*(v-.5)
        return size[0]*sin(a)*cos(b), -size[1]*cos(a)*cos(b), size[2]*sin(b)
    return grid(name,parent,f,col,n,m,kind,pos)

def ribbon(name, parent, path, rad, col, n=32, m=10, kind='fur'):
    def fn(u,v):
        axis = (Vector(path(min(1,v+.001)))-Vector(path(max(0,v-.001)))).normalized()
        side = axis.cross(Vector((0,1,0)) if abs(axis.y)<.94 else Vector((1,0,0))).normalized()
        other = axis.cross(side)
        return Vector(path(v)) + (side*cos(TAU*u)+other*sin(TAU*u)) * rad(v)
    return grid(name, parent, fn, col, m, n, kind)

def morph(o, name, coords):
    if not o.data.shape_keys:
        o.shape_key_add(name='Basis')
    key = o.shape_key_add(name=name, from_mix=False)
    key.data.foreach_set("co", [v for p in coords for v in p])
    return key

def hairs(o, count, length, flow, omit=lambda p:False, stations=None):
    # Tapered guard hairs combed in the local tangent plane. Normal transfer
    # makes the tips shade continuously with the underlying coat.
    source = o.data
    layer = source.color_attributes['Tint'].data
    faces = source.polygons
    vs, cs, ns, fs = [], [], [], []
    for _ in range(count):
        f = faces[rng.randrange(len(faces))]
        if len(f.vertices)!=4:continue
        a,b,c,d = f.vertices
        u,v = rng.random(),rng.random()
        def sample(prop):
            return getattr(source.vertices[a],prop).lerp(getattr(source.vertices[b],prop),u).lerp(
                getattr(source.vertices[d],prop).lerp(getattr(source.vertices[c],prop),u),v)
        p = sample('co')
        if omit(p):
            continue
        if stations is not None:
            src,dst=stations
            t=src[a]+v*(src[d]-src[a])
            dst.extend([t,t,t])
        normal = sample('normal').normalized()
        brush = Vector(flow(p))
        tangent = (brush - normal*brush.dot(normal)).normalized()
        side = normal.cross(tangent)
        le = length*rng.uniform(.54,1.38)
        base = p - normal*.002
        offset = (normal*rng.uniform(.18,.51)+tangent+side*rng.uniform(-.24,.24))*le
        w = le*rng.uniform(.043,.092)
        vs.extend([base-side*w, base+side*w, base+offset])
        i = len(vs)-3
        fs.append((i+1,i,i+2))
        c = tint(layer[a].color[:3],rng.uniform(.76,1.19))
        cs.extend([c,c,tint(c,1.14)])
        ns.extend([tuple(normal)]*3)
    hair = mesh(o.name+'.Down',o,vs,fs,cs)
    hair.data.normals_split_custom_set_from_vertices(ns)
    return hair

# A cub's paw has one continuous silhouette. Model the pads in the palmar
# surface so no disconnected toes or pad edges can show between the digits.
def forepaw(wrist, suffix):
    pad_color = color('56322e')
    fur_tip = color('351f27')
    def relief(x,z):
        # One broad metacarpal pad and a shallow arc of three toe pads.
        pad = ((abs(x)-.03)/.066)**2 + ((z+.127)/.064)**2
        bridge = (x/.079)**2 + ((z+.163)/.066)**2
        middle = (x/.043)**2 + ((z+.298)/.049)**2
        outer = ((abs(x)-.101)/.04)**2 + ((z+.269)/.046)**2
        return min(pad,bridge,middle,outer)

    def seam(x,z):
        return exp(-((abs(x)-.066)/.015)**2) * smooth((-z-.24)/.136)

    def surface(u,v):
        a, b = TAU*u, pi*(v-.5)
        h = sin(b)
        radius = max(0,cos(b))**.82
        x = .212 * radius * (1-.17*h) * sin(a)
        z = -.13 + .275*h
        y = -.022 - .172*radius*cos(a) + .012*h
        fold = seam(x,z)
        z += .013*fold
        y += .012*fold*max(0,cos(a))
        if cos(a)<0:
            y += .013*smooth(1.3-relief(x,z))
        return x,y,z

    def coat_at(u,v,p):
        x,y,z = p
        c = mix(fur_tip,velvet,smooth((z+.34)/.28))
        c = tint(c,1-.30*seam(x,z))
        return mix(c,pad_color,smooth((1.08-relief(x,z))/.23)) if y>.02 else c

    paw=grid('Paw'+suffix,wrist,surface,coat_at,104,60)
    hairs(paw,3900,.035,lambda p:(.36*p.x,-.07,-1),
          lambda p:p.y>.013 and relief(p.x,p.z)<1.18)

root = obj("Moru",None)
torso = obj("Torso",root,(0,0,.54))
head = obj("Head",torso,(0,-.12,2.105))
cheeks = grid('Ruff',head,lambda u,v: face(TAU*u,pi*(v-.5)), lambda u,v,p:coat(*p), 192,116)
hairs(cheeks,58000,.068,lambda p:(p.x*1.3, .12, .5 if p.z>.22 else -.52),
    lambda p: p.y<-.45 and ((abs(p.x)<.47 and -.65<p.z<-.11) or (abs(abs(p.x)-.495)<.3 and abs(p.z)<.295)))
for side,suffix in [(-1,'L'),(1,'R')]:
    earbase = obj('Ear'+suffix,head,(side*.754,.012,.617))
    def pinna(u,v):
        x,y,z = ear(TAU*u,v)
        return side*x,y,z
    def earpaint(u,v,p):
        return mix(mix(color('ea9484'),cocoa,smooth(v*1.53)),mix(ivory,ginger,smooth(6*(v-.83))),smooth((v-.56)*8))
    outer = grid('Pinna'+suffix,earbase,pinna,earpaint,64,22,flip=(side<0))
    def back(u,v):
        x,y,z = pinna(u,v)
        return x,y+(1-v*v)*.235,z
    grid('EarBack'+suffix,earbase,back,russet,64,16,flip=(side>0))
    hairs(outer,4200,.05,lambda p:(-p.x,-.23,-p.z+.15))
    # Independently posed cream brows.
    brow = obj('Brow'+suffix,head,(side*.515,front(.515,.394)-.012,.394))
    brow.rotation_euler[1] = side*.24
    brow.rotation_euler[2] = side*.32
    patch = ball('BrowPatch'+suffix,brow,(0,0,0),(.183,.059,.084),ivory)
    hairs(patch,860,.025,lambda p:(side,.1,.14))
    # Eyes use a glossy dome with radially striated hazel irises.
    socket = obj('Socket'+suffix,head,(side*.482,-.806,-.013))
    eye = obj('Eye'+suffix,socket)
    ball('Liner'+suffix,eye,(0,.016,.009),(.282,.170,.314),coffee,'wool')
    ball('Sclera'+suffix,eye,(0,0,0),(.266,.189,.290),color('ffecd9'),'eye',56,32)
    # Rotate on the unit sphere before applying eye aspect. This preserves
    # clearance between the colored iris and the sclera for every gaze angle.
    socket_scale = obj('EyeSurface'+suffix,eye)
    socket_scale.scale = (.266,.189,.290)
    pupil = obj('Gaze'+suffix,socket_scale)
    pupil.scale=(1/.266,1/.189,1/.290)
    pupil.rotation_euler=( -.036,0,-side*.121)
    def iris(u,v):
        a = TAU*u
        return .236*sin(a)*v,-.041-.169*sqrt(max(0,1-.856*v*v)), .257*cos(a)*v
    def amber(u,v,p):
        gold = .27+.67*(1-cos(TAU*u))*.5+.095*sin(615*u)+.056*cos(849*u)
        brown = mix(ink,tint(color('cd722e'),gold),smooth((v-.61)*31))
        return mix(brown,ink,smooth((v-.86)*9))
    grid('Iris'+suffix,pupil,iris,amber,128,36,'eye')
    ball('Glint'+suffix,pupil,(-.075,-.203,.095),(.058,.02,.06),white,'glint',24,12)
    ball('Spark'+suffix,pupil,(.064,-.221,.037),(.022,.012,.022),white,'glint',16,10)
    ball('Bounce'+suffix,pupil,(.075,-.169,-.158),(.037,.009,.015),color('ffbc60'),'eye',20,10)
    # Eyelid margins have two closed shapes, resting and smiling.
    def lid_curve(t,closed=0,happy=0):
        x = .282*cos(pi*t)
        z = (.306*(1-closed) + happy*.089 - (closed-happy)*.042)*sin(pi*t)
        y = min(front(x+side*.482,z-.013)+.786,-.02) - .019
        return x,y,z
    lid = ribbon('Lid'+suffix,socket,lid_curve,lambda t:.006+.017*sin(pi*t),coffee,40,8,'wool')
    for key,joy in [('Close',0),('Happy',1)]:
        morph(lid,key,[v.co + Vector(lid_curve((i//8)/40,1,joy))-Vector(lid_curve((i//8)/40)) for i,v in enumerate(lid.data.vertices)])
    for j in range(3):
        def whisker(t):
            x=.365+.57*t+.075*j
            z=-.345-.048*j+.13*t*(1-j*.74)-.05*t*t
            return side*x, front(.365,-.345-.048*j)-.008-.044*t+.13*t*t, z
        ribbon('Whisker'+suffix+str(j),head,whisker,lambda t:.0055*(1-t**2),cream,16,5)
        ball('Freckle'+suffix+str(j),head,whisker(0),(.016,.009,.014),color('aa6240'),'fur',12,8)

# Bridge, leather nose, nostrils and philtrum.
def nose(u,v):
    a,b = u*TAU,(v-.5)*pi
    return .136*(1+.38*sin(b))*cos(b)*sin(a),-.09*cos(b)*cos(a),.09*sin(b)
grid('Nose',head,nose,ink,44,24,'nose',pos=(0,-1.09,-.255))
for s in (-1,1):
    ball('Nostril'+str(s),head,(s*.071,-1.161,-.264),(.032,.013,.019),color('08050b'),'wool',16,10)
ribbon('Philtrum',head,lambda t:(0,front(0,-.323-.105*t)-.01,-.323-.105*t),lambda t:.011,coffee,14,8)

# Three blend shapes move the lips, oral cavity and tongue together.
for part in ['Smile','Tongue','LipTop','LipBottom']:
    def lip(u,v,opened=0,grin=0,rounding=0):
        t = u*2-1
        if part=='Tongue':
            t *= .74
        x,up,bottom = mouth(t,opened,grin,rounding)
        depth = .018
        z = up + (bottom-up)*v
        if part=='Tongue':
            arch = (1-(t/.74)**2)**.8
            z = bottom + arch*(up-bottom)*.43*(1-v)
            depth = .011+.019*opened
        if part.startswith('Lip'):
            z = (up if part=='LipTop' else bottom) + .012*cos(TAU*v)
            depth = .016+.012*sin(TAU*v)
        return x,front(x,z)-depth,z
    n,m = 42,12
    o = grid(part,head,lip,salmon if part=='Tongue' else ink if part=='Smile' else coffee,n,m,'wool',closed=False,flip=True)
    for key,val in [('Open',(1,0,0)),('Grin',(0,1,0)),('Round',(0,0,1))]:
        morph(o,key,[lip(i/n,j/m,*val) for j in range(m+1) for i in range(n+1)])

def pear(u,v):
    a,b = u*TAU,(v-.5)*pi
    r = cos(b)*(1-.19*sin(b))
    return .682*r*sin(a),-.560*r*cos(a),.563+.854*sin(b)
body = grid("Bib",torso,pear,lambda u,v,p:mix(velvet,cocoa,smooth(p[2])),72,52)
hairs(body,15600,.066,lambda p:(p.x*.42,0,-1))
for s,k in [(-1,'L'),(1,'R')]:
    leg = obj('Leg'+k,root,(s*.335,0,.63))
    ball('Thigh'+k,leg,(0,0,-.194),(.268,.286,.375),velvet)
    foot = obj('Foot'+k,leg,(0,-.128,-.385))
    ball('Sock'+k,foot,(0,-.06,-.018),(.302,.394,.228),coffee)
    for j in range(3):
        ball('Toe'+k+str(j),foot,((j-1)*.152,-.323+.03*(j-1)**2,-.059),(.131,.16,.141),velvet)
    shoulder = obj('Shoulder'+k,torso,(s*.49,-.018,.917))
    arm = ball('Arm'+k,shoulder,(s*.098,-.043,-.193),(.222,.239,.355),cocoa)
    arm.rotation_euler[1] = -s*.38
    hairs(arm,3400,.047,lambda p:(0,-.1,-1))
    # The ulna and radius pivot independently of the upper arm. A slightly
    # overlapping fur cuff hides the crease as the forearm bends.
    elbow = obj('Elbow'+k,shoulder,(s*.144,-.067,-.337))
    lower = ball('Forearm'+k,elbow,(s*.012,-.023,-.132),(.193,.198,.248),
        lambda u,v,p:mix(velvet,cocoa,smooth((p[2]+.2)/.4)))
    hairs(lower,1800,.041,lambda p:(0,-.08,-1))
    wrist = obj('Wrist'+k,elbow,(s*.014,-.049,-.269))
    shoulder.rotation_euler[0]=.14
    elbow.rotation_euler[0]=-.42 if s==1 else -.62
    wrist.rotation_euler[2]=s*.32
    forepaw(wrist,k)

# A closed, tapered sweep. Only the two poles are single vertices. Each
# ring has a material coordinate shared by the skin and its guard hairs.
tail = obj('Tail',root,tailpath(0))
def build_plume():
    sides,rows=44,100
    start=Vector(tailpath(0))
    path=lambda t:Vector(tailpath(t))-start
    vs,cs,fs,stations=[],[],[],[]
    for j in range(1,rows):
        t=j/rows
        axis=(path(t+.001)-path(t-.001)).normalized()
        normal=axis.cross(Vector((0,1,0))).normalized()
        binormal=axis.cross(normal)
        radius=(.178+.167*sin(pi*t*.94))*sqrt((1-(1-t)**27)*(1-t**13))
        for i in range(sides):
            a=i*TAU/sides
            vs.append(path(t)+radius*(normal*cos(a)+binormal*sin(a)))
            cs.append(tailcolor(t))
            stations.append(t)
            if j<rows-1:
                l=(j-1)*sides+i
                r=(j-1)*sides+(i+1)%sides
                fs.append((l,r,r+sides,l+sides))
    last=len(vs)
    for t in (0.,1.):
        vs.append(path(t))
        stations.append(t)
        cs.append(tailcolor(t))
    for i in range(sides):
        r=(i+1)%sides
        fs.append((last,r,i))
        fs.append((last+1,last-sides+i,last-sides+r))
    skin=mesh('Plume',tail,vs,fs,cs)
    fur_t=[]
    fur=hairs(skin,17800,.085,lambda p:(.87-.48*p.z,0,.06+.52*p.x),
              stations=(stations,fur_t))

    # Smooth rotation through each section. Positions are offsets from the
    # sacrum. The three controls overlap so a bend has no hard joint line.
    controls=[
        ('Sweep',.075,.36,(-.20,-.27,.94),.134),
        ('Curve',.433,.35,(-.825,-.52,.22),.241),
        ('Flick',.721,.235,(-.75,-.63,.15),.395)]
    for label,base,span,direction,angle in controls:
        axis=Vector(direction).normalized()
        pivot=path(base)
        for part,params in [(skin,stations),(fur,fur_t)]:
            for sign,suffix in [(-1,'Left'),(1,'Right')]:
                def bend(p,t):
                    if t<=base:return p
                    a=angle*sign*smooth((t-base)/span)
                    d=p-pivot
                    return pivot + d*cos(a)+axis.cross(d)*sin(a)+axis*(axis.dot(d)*(1-cos(a)))
                coords=[bend(v.co,t) for v,t in zip(part.data.vertices,params)]
                key=morph(part,label+suffix,coords)
                key.value=0.0
    return skin
tailmesh=build_plume()

# Wool neckerchief with folded border, running stitch and a brass star pin.
green = color('12928b')
def scarf(u,v):
    a = u*TAU
    tri = max(0,cos(a-.11))**6
    r = (.642+.044*sin(v*pi) + .024*v)
    return r*sin(a),-.91*r*cos(a)-.054,1.175-.185*v-.235*tri*v+.034*sin(a)
grid('Kerchief',torso,scarf,lambda u,v,p: mix(green,color('0a6e75'),smooth(v)*.56),100,16,'wool',flip=True)
for i,v in enumerate([0,1]):
    ribbon('Seam'+str(i),torso,lambda t:scarf(t,v),lambda t:.023,color('36b9a6'),100,8,'wool')
for i in range(-10,11):
    ribbon('Stitch'+str(i),torso,lambda t:Vector(scarf((i+t*.58)/56,.82))+Vector((0,-.009,0)),lambda t:.006,ivory,3,5,'wool')
pin = obj("Pin",torso,(.078,-.699,.953))
ball('Medallion',pin,(0,0,0),(.123,.036,.123),color('f3a83c'),'brass')
ball('Enamel',pin,(0,-.029,0),(.10,.02,.10),color('ffcf52'),'brass')
for i in range(5):
    a = i*TAU/5
    ray=ball('Star'+str(i),pin,(.033*sin(a),-.051,.033*cos(a)),(.022,.012,.046),ivory,'wool',16,10)
    ray.rotation_euler[1]=a

def aim(o,point):
    o.rotation_euler = (Vector(point)-o.location).to_track_quat('-Z','Y').to_euler()

def light(name,loc,power,size,c):
    data = bpy.data.lights.new(name,'AREA')
    data.energy = power
    data.shape = 'DISK'
    data.size = size
    data.color = c
    o = obj(name,None,loc,data)
    aim(o,(0,0,2))
light('Window',(-4,-5,7),620,4.4,(1,.87,.75))
light('Sky',(4,-4,4),360,4,(.79,.9,1))
light('Honey',(2,2,5.5),730,3,(1,.76,.45))
cam = obj('Portrait',None,(0,-10,3.1),bpy.data.cameras.new("85 mm"))
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 4.75
aim(cam,(.26,0,2.06))
scene.camera = cam
scene.render.resolution_x = 960
scene.render.resolution_y = 960
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = str(ROOT/'art'/'portrait.png')
scene.render.engine = 'CYCLES'
scene.cycles.samples = 10
scene.cycles.use_denoising = True
def refine(scene):
    for s,k in [(-1,'L'),(1,'R')]:
        eye = scene.objects['Eye'+k]
        eye.location.y = .024
        eye.rotation_euler.z = s*.166
        scene.objects['Brow'+k].rotation_euler.y = s*.13
        scene.objects['Brow'+k].scale = (1,.85,.89)
    for name in ('LidL','LidR','Smile','LipTop','LipBottom','Tongue'):
        for key in scene.objects[name].data.shape_keys.key_blocks[1:]:
            key.value = {'Grin':.26, 'Open':.215}.get(key.name,0.0)

refine(scene)
bpy.context.view_layer.update()

# A library containing only our scene keeps the user's other scenes out of the file.
# Export neutral morph targets before adding the Blender preview actions.
opts = {p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
settings = dict(filepath=str(OUT/'moru.glb'),export_format='GLB',
    use_active_scene=True,export_animations=False,export_morph=True,export_morph_normal=False,
    export_cameras=False,export_lights=False,export_vertex_color='ACTIVE',
    export_all_vertex_colors=False,export_normals=True)
print(bpy.ops.export_scene.gltf(**{k:v for k,v in settings.items() if k in opts}))
pose_script = ROOT / 'art' / 'poses.py'
ns = {'__file__':str(pose_script),'__name__':'studio'}
exec(compile(pose_script.read_text(encoding='utf-8'),str(pose_script),'exec'),ns,ns)
ns['animate_studio'](scene)
bpy.data.libraries.write(str(ROOT/'art'/'Moru.blend'), {scene}, fake_user=True, compress=True)
print("Moru", len(scene.objects),"objects,",sum(len(o.data.polygons) for o in scene.objects if o.type=='MESH'),"faces")
for area in bpy.context.screen.areas if bpy.context.screen else []:
    if area.type == 'VIEW_3D':
        space=area.spaces.active
        space.region_3d.view_perspective='CAMERA'
        space.overlay.show_overlays=False
        space.shading.type='SOLID'
        space.shading.color_type='VERTEX'
