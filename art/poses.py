"""Attach a short, editable expression reel to a generated Moru scene."""
import bpy
from pathlib import Path


def animate_studio(scene):
    objects = scene.objects
    if not all(name in objects for name in ('Moru', 'EyeR', 'Smile', 'Head', 'Torso')):
        raise RuntimeError('Open the Moru studio first')
    scene.frame_start = 1
    scene.frame_end = 144
    scene.render.fps = 24
    for f, label in [(1, 'Calm'), (19, 'Hello'), (47, 'Talk'), (75, 'Smile'), (105, 'Sleep'), (137, 'Wake')]:
        scene.timeline_markers.new(label,frame=f)

    def key(o, attr, value):
        setattr(o,attr,value)
        o.keyframe_insert(data_path=attr, frame=frame)

    def morph(name, label, value):
        key(objects[name].data.shape_keys.key_blocks[label], 'value', value)

    # frame, head tilt, jaw, grin, rounding, wink, happiness, wave, wrist
    poses = [
        (1,0,.09,.25,0,0,0,0,0),
        (8,.05,.12,.32,0,1,0,0,0),
        (11,.07,.14,.34,0,0,0,.17,0),
        (19,.17,.51,.61,0,0,0,1,.55),
        (25,.15,.44,.61,0,0,0,1,-.56),
        (31,.12,.5,.65,0,0,0,1,.55),
        (39,-.02,.14,.35,0,0,0,.23,0),
        (43,-.04,.16,.35,0,0,0,0,0),
        (47,-.08,.91,.32,0,0,0,0,0),
        (51,-.08,.08,.14,.05,0,0,0,0),
        (56,-.1,.84,0,.98,0,0,0,0),
        (61,-.02,.12,.42,0,0,0,0,0),
        (65,.02,.65,.32,.16,0,0,0,0),
        (71,.1,.29,.65,0,0,.44,0,0),
        (75,.16,.87,.96,0,0,1,0,0),
        (83,-.06,.48,1,0,0,1,0,0),
        (91,-.11,.18,.42,0,0,0,0,0),
        (105,-.23,.03,.11,0,1,0,0,0),
        (118,-.26,.06,.12,0,1,0,0,0),
        (127,-.245,.03,.08,0,1,0,0,0),
        (137,.05,.37,.18,.53,0,0,0,0),
        (144,0,.09,.25,0,0,0,0,0),
    ]
    for frame,tilt,opening,smile,rounding,close,happy,wave,bend in poses:
        nap = close if frame>100 else 0
        key(objects['Head'],'rotation_euler',(.04+.16*nap-.09*opening,tilt,tilt*.42))
        key(objects['Tail'],'rotation_euler',(0,-.08-.09*happy,.18*tilt))
        for name in ('Smile','LipTop','LipBottom','Tongue'):
            for label,value in [('Open',opening),('Grin',smile),('Round',rounding)]:
                morph(name,label,value)
        for suffix,s in [('L',-1),('R',1)]:
            morph('Lid'+suffix,'Close',close)
            morph('Lid'+suffix,'Happy',happy)
            shut = max(close,happy)
            key(objects['Eye'+suffix],'scale',(1-.999*shut**5,1-.999*shut**4,1-.999*shut))
            key(objects['Ear'+suffix],'rotation_euler',(-nap*.12, s*(.06+.31*nap+.26*happy), 0))
            hello = wave if s==1 else 0
            key(objects['Shoulder'+suffix],'location',(s*(.49+.27*hello),-.018-.66*hello,.917+.09*hello))
            rest = 1-max(hello,nap)
            key(objects['Shoulder'+suffix],'rotation_euler',(.15*rest-hello*1.96-.48*nap, -s*.087*rest,-.12*s*rest))
            key(objects['Elbow'+suffix],'rotation_euler',((-.53+.13*s)*rest-.31*hello-.43*nap,.057*s*rest,0))
            key(objects['Wrist'+suffix],'rotation_euler',(.085*rest-.14*wave,.058*s*rest,s*.32*rest))
            key(objects['Gaze'+suffix],'rotation_euler',(-.036+.03*nap,0,-s*.121+.11*tilt))
            if s==1 and wave:
                key(objects['Wrist'+suffix],'rotation_euler',(-.18,-bend,0))
    # Two soft swishes per six-second reel. The tip trails the hips.
    from math import sin, pi
    for frame in [*range(1,144,3),144]:
        phase=(frame-1)*4*pi/143
        for i,label in enumerate(('Sweep','Curve','Flick')):
            a=phase-i*.92
            swing=.61*sin(a)+.15*sin(2*a+.38)
            for part in ('Plume','Plume.Down'):
                morph(part,label+'Left',max(0,-swing))
                morph(part,label+'Right',max(0,swing))
    scene.frame_set(1)
    print('Studio animation ready',scene.frame_end)

if __name__=='__main__':
    active = bpy.context.scene
    animate_studio(active)
    bpy.data.libraries.write(str(Path(__file__).with_name('Moru.blend')), {active}, fake_user=True,compress=True)
