"""The photographs of the magazine, rendered with Cycles. python photos.py <name> <out.png> <width> <height> <samples>
Needs Blender as a module: pip install bpy. See README.md."""
import bpy,math,sys,time,random
from mathutils import Vector,Matrix
K,OUT,W,H,SPP=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]); random.seed({'microphone': 869, 'cymbal': 632, 'horns': 647, 'hands': 633, 'stage': 855, 'kit': 440, 'guitar': 535, 'vinyl': 856, 'amps': 531, 'corridor': 657, 'jack': 743, 'eclipse': 726, 'thorns': 436, 'silk': 419, 'monolith': 770, 'picks': 423}[K]) # fixed, so a scene always looks the same
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; D=bpy.data
S.world=D.worlds.new('w'); S.world.use_nodes=True; BG=S.world.node_tree.nodes['Background']; BG.inputs[0].default_value=(.01,.011,.013,1); BG.inputs[1].default_value=.6
rad=math.radians
def material(n,rgb=(.8,.8,.8),rough=.5,metal=0,emit=None,power=0,glass=0,aniso=0,coat=0,bump=None):
    m=D.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*rgb,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=(*emit,1); b.inputs['Emission Strength'].default_value=power
    if glass: b.inputs['Transmission Weight'].default_value=glass; b.inputs['IOR'].default_value=1.33
    if aniso: b.inputs['Anisotropic'].default_value=aniso
    if coat: b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.04
    if bump:
        N=m.node_tree.nodes; L=m.node_tree.links; t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=bump[0]; t.inputs['Detail'].default_value=6; u=N.new('ShaderNodeBump'); u.inputs['Strength'].default_value=bump[1]; c=N.new('ShaderNodeTexCoord'); L.new(c.outputs['Object'],t.inputs['Vector']); L.new(t.outputs[0],u.inputs['Height']); L.new(u.outputs[0],b.inputs['Normal'])
    return m
def wear(o,m,smooth=True):
    o.data.materials.append(m)
    if smooth:
        for f in o.data.polygons: f.use_smooth=True
    return o
def box(p,u,m,bevel=.02,turn=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p,rotation=turn); o=bpy.context.object; o.scale=u; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=4; return wear(o,m)
def tube(a,b,r,m,r2=None,sides=48,cap=True):
    a,b=Vector(a),Vector(b); d=b-a; bpy.ops.mesh.primitive_cone_add(radius1=r,radius2=r if r2 is None else r2,depth=d.length,vertices=sides,location=(a+b)/2); o=bpy.context.object; o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); wear(o,m); e=o.modifiers.new('e','EDGE_SPLIT'); e.split_angle=rad(40); return o
def ball(p,r,m,u=(1,1,1),sub=48): bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=p,segments=sub,ring_count=sub//2); o=bpy.context.object; o.scale=u; return wear(o,m)
def ring(p,R,r,m,turn=(0,0,0),n=96): bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,location=p,rotation=turn,major_segments=n,minor_segments=16); return wear(bpy.context.object,m)
def capsule(a,b,r,m): tube(a,b,r,m,sides=20); ball(a,r,m,sub=20); ball(b,r,m,sub=20)
def area(p,to,u,watts,rgb=(1,1,1)):
    l=D.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=u; l.energy=watts; l.color=rgb; o=D.objects.new('a',l); o.location=p; o.rotation_euler=(Vector(to)-Vector(p)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o); return o
def spot(p,to,watts,angle=22,rgb=(1,1,1),soft=.12,r=.04):
    l=D.lights.new('s','SPOT'); l.energy=watts; l.spot_size=rad(angle); l.spot_blend=soft; l.color=rgb; l.shadow_soft_size=r; o=D.objects.new('s',l); o.location=p; o.rotation_euler=(Vector(to)-Vector(p)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o); return o
def fog(p,u,density,aniso=.35):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p); o=bpy.context.object; o.scale=u; m=D.materials.new('k'); m.use_nodes=True; N=m.node_tree.nodes; N.clear(); v=N.new('ShaderNodeVolumePrincipled'); v.inputs['Density'].default_value=density; v.inputs['Anisotropy'].default_value=aniso; out=N.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(v.outputs[0],out.inputs['Volume']); o.data.materials.append(m); return o
def camera(p,to,lens,f=None,focus=None,tilt=0):
    c=D.cameras.new('c'); o=D.objects.new('c',c); S.collection.objects.link(o); S.camera=o; o.location=p; q=(Vector(to)-Vector(p)).to_track_quat('-Z','Y'); o.rotation_euler=(q.to_matrix()@Matrix.Rotation(rad(tilt),3,'Z')).to_euler(); c.lens=lens
    if f: c.dof.use_dof=True; c.dof.aperture_fstop=f; c.dof.focus_distance=(Vector(focus or to)-Vector(p)).length; c.dof.aperture_blades=0
    return o
def lamp(p,r,rgb,power): return ball(p,r,material('l',(0,0,0),emit=rgb,power=power),sub=20)
BLACK=material('black',(.012,.012,.013),.38); CHROME=material('chrome',(.86,.87,.88),.12,1); DARK=material('dark',(.02,.02,.022),.55); RUBBER=material('rubber',(.015,.015,.016),.7)
VOL=False
def melt(objs,vox,m,smooth=6):                                                # several parts become one body
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        bpy.context.view_layer.objects.active=o; o.select_set(True)
        for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name) if md.type!='EDGE_SPLIT' else o.modifiers.remove(md)
    bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); o=bpy.context.object; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=vox; q=o.modifiers.new('q','SMOOTH'); q.iterations=smooth; q.factor=.5; bpy.ops.object.modifier_apply(modifier='r'); bpy.ops.object.modifier_apply(modifier='q'); o.data.materials.clear(); return wear(o,m)
def added(fn):
    a=set(D.objects); fn(); return [o for o in D.objects if o not in a and o.type=='MESH']
skin=material('skin',(.020,.013,.010),.46,bump=(26,.10))
def hand(x,y,z,s,tilt,pose):
    R=Matrix.Rotation(rad(tilt),3,'Y')@Matrix.Rotation(rad(random.uniform(-16,16)),3,'Z'); P=Vector((x,y,z)); f=lambda v: P+R@(Vector(v)*s)
    def parts():
        tube(f((0,0,-3.2)),f((0,0,-.10)),.175*s,skin,.100*s,sides=24); ball(f((0,0,.0)),.115*s,skin,(1.1,.85,1),sub=18); capsule(f((-.115,0,.04)),f((-.125,0,.32)),.082*s,skin); capsule(f((-.04,0,.04)),f((-.042,0,.35)),.086*s,skin); capsule(f((.04,0,.04)),f((.042,0,.34)),.084*s,skin); capsule(f((.10,0,.05)),f((.122,0,.29)),.076*s,skin)
        for i,fx in enumerate((-.135,-.046,.045,.132)):
            up=pose=='horns' and i in(0,3) or pose=='open' or pose=='point' and i==0; length=(.36,.41,.38,.29)[i]; z0=(.33,.36,.35,.30)[i]
            if up: capsule(f((fx,0,z0)),f((fx*1.22,.0,z0+length*.55)),.047*s,skin); capsule(f((fx*1.22,0,z0+length*.55)),f((fx*1.34,-.02,z0+length)),.040*s,skin)
            else: capsule(f((fx,0,z0)),f((fx,-.15,z0+.02)),.052*s,skin); capsule(f((fx,-.15,z0+.02)),f((fx,-.13,z0-.17)),.046*s,skin)
        if pose=='open': capsule(f((-.12,0,.06)),f((-.30,.0,.24)),.050*s,skin); capsule(f((-.30,0,.24)),f((-.36,0,.40)),.042*s,skin)
        else: capsule(f((-.13,-.03,.05)),f((-.13,-.16,.20)),.052*s,skin); capsule(f((-.13,-.16,.20)),f((.03,-.20,.24)),.045*s,skin)
    melt(added(parts),.018*s,skin,5)
# ---------------------------------------------------------------------------------------------------------------------------
if K=='microphone':
    ax=Vector((.42,.10,.90)).normalized(); c=Vector((0,0,0)); core=material('foam',(.03,.03,.032),.9)
    ball(c,.262,core)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.283,segments=58,ring_count=36,location=c); g=bpy.context.object; g.rotation_euler=ax.to_track_quat('Z','Y').to_euler(); w=g.modifiers.new('w','WIREFRAME'); w.thickness=.0085; wear(g,material('mesh',(.70,.71,.73),.22,1),False)
    q=ax.to_track_quat('Z','Y').to_euler(); ring(c-ax*.012,.287,.020,CHROME,q); tube(c-ax*.20,c-ax*.30,.226,CHROME); tube(c-ax*.30,c-ax*1.75,.205,material('body',(.018,.018,.020),.30,.2,coat=.4),.13); ring(c-ax*.31,.207,.010,CHROME,q)
    area((1.6,1.5,.9),(0,0,-.1),(.35,1.4),130,(1,.94,.88)); area((-1.7,.9,.3),(0,0,-.2),(.25,1.6),60,(.72,.82,1)); area((-.4,-2.4,1.6),(0,0,0),(1.2,.6),7)
    for i in range(34): lamp((random.uniform(-3.4,3.4),random.uniform(4.2,8),random.uniform(-1.6,2.1)),random.uniform(.018,.05),random.choice([(1,.62,.35),(1,.78,.55),(1,.25,.12),(.75,.85,1)]),random.uniform(25,90))
    camera((-.55,-2.35,-.28),(.02,0,-.22),62,1.6,(-.05,-.27,.0))
elif K=='cymbal':
    bpy.ops.mesh.primitive_cone_add(vertices=220,radius1=1.5,radius2=.0,depth=.26,location=(0,0,0)); s=bpy.context.object; m=material('brass',(.92,.62,.26),.24,1,aniso=.75); N=m.node_tree.nodes; L=m.node_tree.links; t=N.new('ShaderNodeTexWave'); t.wave_type='RINGS'; t.rings_direction='Z'; t.inputs['Scale'].default_value=16; t.inputs['Distortion'].default_value=.6; c=N.new('ShaderNodeTexCoord'); u=N.new('ShaderNodeBump'); u.inputs['Strength'].default_value=.22; u.inputs['Distance'].default_value=.02; L.new(c.outputs['Object'],t.inputs['Vector']); L.new(t.outputs[0],u.inputs['Height']); L.new(u.outputs[0],N['Principled BSDF'].inputs['Normal'])
    wear(s,m); b=ball((0,0,.07),.30,m,(1,1,.55)); 
    for o in(s,b): o.rotation_euler=(rad(-13),rad(9),0)
    tube((0,0,-.1),(.05,.03,.55),.028,CHROME); ball((.04,.025,.36),.062,BLACK,(1,1,.6)); tube((0,0,-3),(0,0,-.1),.035,CHROME)
    water=material('water',(.95,.97,1),.0,0,glass=1)
    for i in range(300):
        a=random.uniform(0,math.tau); r=random.uniform(.25,1.7); z=abs(random.gauss(0,.42))*(1.25-r*.45)+.12; q=random.random()**3*.030+.006; ball((math.cos(a)*r,math.sin(a)*r,z-.05*math.sin(a)*r),q,water,(1,1,random.uniform(1,2.1)),sub=14)
    spot((-.8,4.2,2.3),(0,0,.2),2600,46,(1,.90,.78)); spot((2.6,3.2,1.1),(0,0,.25),1300,42,(.80,.88,1)); area((-2.6,-1.2,1.6),(0,0,0),(.8,.8),26)
    fog((0,1,1),(9,9,5),.018); VOL=True; camera((.25,-3.3,.78),(0,0,.20),58,2.8,(0,-.7,.1))
elif K in('horns','hands'):                                                              # hands in front of the lights
    if K=='horns': hand(-.10,0,.05,1.0,-5,'horns'); hand(1.22,1.0,-.30,.95,10,'horns'); hand(-1.42,.8,-.38,.95,-13,'open'); hand(.62,2.1,-.15,.9,4,'fist'); hand(-.82,2.5,.02,.9,-4,'horns'); hand(2.15,2.4,-.15,.95,15,'open'); hand(-2.35,2.2,-.3,.95,-12,'point'); hand(1.95,-.4,-1.0,1.05,12,'fist'); hand(.18,3.4,.12,.9,2,'open')
    else: hand(-.34,0,-.02,1.0,-7,'open'); hand(.62,.35,-.16,.98,9,'open'); hand(-1.30,.7,-.34,.95,-15,'fist'); hand(1.55,.9,-.30,.95,14,'point'); hand(.10,1.9,.02,.9,-2,'open'); hand(-.95,2.3,-.05,.9,-6,'open'); hand(2.25,2.3,-.12,.95,12,'open'); hand(-2.2,1.9,-.28,.95,-14,'horns'); hand(1.1,3.2,.05,.9,5,'horns')
    for i in range(30): ball((random.uniform(-3.4,3.4),random.uniform(.6,3.6),random.uniform(-1.75,-1.2)),.32,DARK,(.8,.9,1.08),sub=20)
    for x,rgb,d in (((-3.0,(1,.30,.14),5200),(-1.6,(1,.44,.22),5200),(.15,(1,.82,.66),7600),(1.9,(1,.44,.22),5200),(3.3,(1,.30,.14),5200)) if K=='horns' else ((-3.2,(.20,.42,1),5600),(-1.2,(.42,.64,1),5600),(.9,(.80,.90,1),7800),(2.9,(.30,.52,1),5600))): spot((x*1.25,9,3.0),(x*.25,-3,.1),d,15,rgb,.22); lamp((x*1.25,9.1,3.0),.085,rgb,70)
    fog((0,7.6,1),(20,13,10),.022,.62); VOL=True; camera((0,-3.5,-.20),(0,1,.40),48,2.0,(-.1,0,.4))
elif K in('stage','kit'):                                                            # seen from the crowd, a moment before the band walks on
    FLAT=material('flat',(.004,.004,.005),.9)
    box((0,11.2,-1.0),(17,6,1.0),BLACK,.02)
    # the drums on their riser
    box((0,11.6,-.35),(3.4,2.4,.34),BLACK,.02); z=-.18
    tube((0,10.9,z+.42),(0,11.35,z+.42),.40,BLACK,sides=64); ring((0,10.89,z+.42),.40,.022,CHROME,(rad(90),0,0))
    for x,y,h,r in((-.34,11.1,.92,.21),(.26,11.1,.94,.22)): tube((x,y,z+h),(x*1.05,y+.08,z+h+.24),r,BLACK); ring((x*1.05,y+.08,z+h+.24),r,.012,CHROME)
    tube((.86,11.5,z+.1),(.86,11.5,z+.62),.28,BLACK); ring((.86,11.5,z+.62),.28,.012,CHROME); tube((-.72,11.5,z+.50),(-.72,11.5,z+.66),.24,CHROME)
    brass=material('brass',(.92,.66,.32),.26,1)
    for y0 in(10.905,11.345): ring((0,y0,z+.42),.405,.024,BLACK,(rad(90),0,0))
    for i in range(8): a=math.tau*(i+.5)/8; q=(math.cos(a)*.412,11.12,z+.42+math.sin(a)*.412); box(q,(.030,.10,.045),CHROME,.008,(0,-a,0)); tube((math.cos(a)*.428,10.90,z+.42+math.sin(a)*.428),(math.cos(a)*.428,11.34,z+.42+math.sin(a)*.428),.006,CHROME,sides=8)
    for x in(-1,1): tube((x*.30,10.98,z+.18),(x*.52,10.80,z+.01),.013,CHROME,sides=10)
    tube((0,11.12,z+.80),(0,11.12,z+1.12),.022,CHROME,sides=12); tube((-.30,11.14,z+1.08),(.24,11.14,z+1.08),.016,CHROME,sides=12)
    for x0,x1 in((-.34,-.357),(.26,.273)):
        for i in range(6): a=math.tau*i/6; tube((x0+math.cos(a)*.222,11.1+math.sin(a)*.222,z+.92),(x1+math.cos(a)*.222,11.18+math.sin(a)*.222,z+1.18),.006,CHROME,sides=8); box((x0+math.cos(a)*.218,11.14+math.sin(a)*.218,z+1.04),(.03,.03,.07),CHROME,.006,(0,0,a))
        ring((x0,11.1,z+.925),.212,.011,CHROME)
    for i in range(8): a=math.tau*i/8; box((.86+math.cos(a)*.285,11.5+math.sin(a)*.285,z+.44),(.03,.03,.09),CHROME,.006,(0,0,a))
    for sx,sy in((-1.12,11.2),(1.18,11.2),(-1.36,11.7),(.62,12.0),(-.55,12.0)):
        for i in range(3): a=math.tau*i/3+.4; tube((sx,sy,z+.30),(sx+math.cos(a)*.24,sy+math.sin(a)*.24,z+.0),.009,CHROME,sides=8)
    for x,y,h,r,m1,m2 in((-1.12,11.2,1.42,.34,14,-10),(1.18,11.2,1.46,.38,12,12),(-1.36,11.7,.96,.25,3,-3),(.62,12.0,1.62,.32,-8,8),(-.55,12.0,1.66,.30,-10,-8)):
        bpy.ops.mesh.primitive_cone_add(vertices=64,radius1=r,radius2=0,depth=.055,location=(x,y,z+h)); o=bpy.context.object; o.rotation_euler=(rad(m1),rad(m2),0); wear(o,brass); tube((x,y,z),(x,y,z+h+.06),.013,CHROME,sides=12)
    # microphone stand, loudspeakers, monitors
    tube((.02,8.9,-.5),(.02,8.9,.92),.014,CHROME,sides=12); tube((.02,8.9,.90),(.02,8.60,1.06),.012,CHROME,sides=12); tube((.02,8.60,1.05),(.02,8.48,1.11),.026,BLACK); ball((.02,8.46,1.12),.036,BLACK,sub=18); tube((.02,8.9,-.5),(.02,8.9,-.47),.16,BLACK)
    for x in(-4.7,-3.55,3.55,4.7):
        for h in(0,1.02): box((x,12.4,h),(1.12,.5,.99),BLACK,.03)
    for x in(-4.1,4.1): box((x,12.62,.5),(2.2,.1,2.0),FLAT,.0)
    for x in(-2.4,2.4,-.9,.95): box((x,8.7,-.38),(.70,.42,.30),BLACK,.03,(rad(-24),0,0))
    for h in(4.62,4.95): tube((-7,12.6,h),(7,12.6,h),.035,BLACK,sides=12)
    for i in range(40): x=-7+.35*i; tube((x,12.6,4.62),(x+.35,12.6,4.95) if i%2 else (x+.35,12.6,4.62),.018,BLACK,sides=8)
    A=[(-5.4,(.34,.54,1)),(-3.6,(.50,.70,1)),(-1.8,(.82,.91,1)),(0,(1,1,1)),(1.8,(.82,.91,1)),(3.6,(.50,.70,1)),(5.4,(.34,.54,1))]
    for x,rgb in A: spot((x,12.5,4.45),(x*.42+random.uniform(-.4,.4),2.0,-1.0),17000,9.5,rgb,.20); lamp((x,12.6,4.45),.085,rgb,190); tube((x,12.75,4.5),(x,12.62,4.46),.14,BLACK)
    for x in(-3.2,-1.1,1.1,3.2): spot((x,12.6,-.2),(x*1.9,7.2,6.5),9000,9,(.62,.78,1),.16)
    area((0,13.4,.9),(0,8,.6),(12,2.4),900,(.72,.85,1))
    # the crowd: only raised hands, close to the camera and out of focus
    for x,y,z,u,m,g in((-1.06,-.95,-.98,.62,-9,'horns'),(-.55,-.3,-1.08,.60,5,'open'),(-1.45,.2,-1.0,.60,-6,'fist'),(.42,.9,-1.0,.58,3,'horns'),(-.20,1.7,-1.02,.58,-5,'fist'),(.66,-.75,-1.04,.64,8,'horns'),(1.18,-.1,-1.02,.66,14,'open'),(.12,.6,-1.10,.62,-3,'open'),(-1.75,.5,-.98,.64,-12,'open'),(1.95,.8,-1.0,.62,10,'fist'),(-.95,1.6,-.98,.6,-4,'point'),(.95,1.9,-.94,.6,6,'horns'),(2.6,2.0,-.9,.6,12,'open'),(-2.7,1.8,-.92,.6,-10,'horns')): hand(x,y,z,u,m,g)
    box((0,8.05,-1.7),(20,.2,2.0),FLAT,.0)
    fog((0,9.6,2.4),(24,12,10),.0135,.58); VOL=True
    if K=='stage': camera((.10,-3.0,-.62),(.05,9,.98),40,.9,(0,11,.4))
    else:
        camera((-2.35,7.7,-.02),(.12,11.4,.80),44,1.4,(-.2,11.0,.7),-3); spot((3.6,13.4,3.4),(.1,11,.6),5200,34,(1,.66,.40)); spot((-3.4,13.2,2.6),(0,11,.7),4200,34,(.62,.80,1))
elif K=='guitar':
    body=material('body',(.012,.012,.014),.10,0,coat=1); box((0,.0,-.08),(5,1.9,.26),body,.09); wood=material('board',(.045,.022,.014),.36); box((2.15,0,.115),(2.9,.56,.10),wood,.015)
    for i in range(12): x=.78+1.9*(1-2**(-i/12))*1.5; tube((x,-.27,.17),(x,.27,.17),.011,CHROME,sides=14)
    for x in(-.10,.50): box((x,0,.10),(.20,.74,.10),BLACK,.03); [tube((x+dx,-.225+.09*i,.14),(x+dx,-.225+.09*i,.168),.020,CHROME,sides=20) for i in range(6) for dx in(-.045,.045)]
    box((-.86,0,.085),(.34,.80,.07),CHROME,.02); [box((-.86,-.225+.09*i,.145),(.26,.070,.055),CHROME,.012) for i in range(6)]
    string=material('string',(.80,.78,.74),.18,1); [tube((-.86,-.225+.09*i,.196),(3.6,-.21+.084*i,.215),.0085-.0011*i,string,sides=12) for i in range(6)]
    for x,y in((-1.35,-.62),(-.80,-.74)): tube((x,y,.05),(x,y,.19),.105,CHROME); tube((x,y,.19),(x,y,.196),.09,BLACK)
    area((-1.2,2.6,1.1),(0,0,.1),(3.4,.35),95,(1,.96,.92)); area((2.2,-1.8,1.7),(.4,0,.1),(.5,1.6),30,(.7,.82,1)); area((-3.4,-.6,.9),(-.6,0,.1),(.3,1.2),26,(1,.40,.18))
    camera((-2.15,-1.35,.78),(.18,.02,.10),46,2.0,(-.42,-.05,.18),4)
elif K=='vinyl':
    m=material('vinyl',(.010,.010,.011),.22,.0,aniso=.0); N=m.node_tree.nodes; L=m.node_tree.links; t=N.new('ShaderNodeTexWave'); t.wave_type='RINGS'; t.rings_direction='Z'; t.inputs['Scale'].default_value=34; t.inputs['Distortion'].default_value=.12; c=N.new('ShaderNodeTexCoord'); u=N.new('ShaderNodeBump'); u.inputs['Strength'].default_value=.55; u.inputs['Distance'].default_value=.01; L.new(c.outputs['Object'],t.inputs['Vector']); L.new(t.outputs[0],u.inputs['Height']); L.new(u.outputs[0],N['Principled BSDF'].inputs['Normal'])
    tube((0,0,0),(0,0,.022),1.5,m,sides=256); tube((0,0,.022),(0,0,.026),.50,material('label',(.70,.70,.68),.6),sides=128); tube((0,0,.0),(0,0,.10),.036,CHROME); ring((0,0,.0225),1.485,.006,m); tube((0,0,-.12),(0,0,-.01),1.58,BLACK,sides=128)
    p=Vector((.93,-.42,.060)); box(p+Vector((.0,-.02,.055)),(.13,.26,.045),CHROME,.015,(0,0,rad(24))); box(p+Vector((0,.05,.02)),(.085,.13,.05),BLACK,.01,(0,0,rad(24))); tube(p+Vector((.04,-.12,.07)),p+Vector((.62,-1.75,.16)),.026,CHROME)
    area((-1.4,2.8,1.5),(0,0,0),(2.6,.5),150,(1,.95,.88)); area((2.9,1.0,.9),(.4,0,0),(.4,1.6),50,(.62,.78,1)); area((.6,-3,2.2),(.8,-.4,0),(.7,.7),12)
    camera((1.55,-2.10,1.02),(.60,-.10,.02),50,2.2,(.93,-.42,.08),-5)
elif K=='amps':
    cloth=material('cloth',(.022,.022,.024),.95,bump=(180,.5)); skin=material('leather',(.016,.016,.017),.62,bump=(90,.35)); plate=material('plate',(.60,.60,.60),.30,1)
    for j,x in enumerate((-2.06,0,2.06)):
        for t,z in enumerate((0,1.62)):
            box((x,.06*random.random(),z),(1.96,.9,1.55),skin,.05); box((x,-.455,z),(1.74,.03,1.33),cloth,.01)
        box((x,0,2.86),(1.96,.72,.74),skin,.05); box((x,-.37,2.94),(1.72,.02,.34),plate,.006)
        for i in range(8): q=(x-.70+.165*i,-.385,2.94); tube(q,(q[0],-.45,q[2]),.050,BLACK,.043,sides=28); 
        lamp((x+.76,-.40,2.94),.030,(1,.10,.04),50)
    spot((-3.6,-3.6,5.2),(0,0,1.6),900,46,(1,.86,.70)); spot((4.4,-1.8,3.6),(1.2,0,2),700,40,(.50,.68,1)); area((0,2.4,5.2),(0,0,2.8),(6,.4),120,(1,.45,.22))
    fog((0,0,2),(16,10,9),.012); VOL=True; camera((-2.3,-4.3,1.75),(.05,0,2.05),44,2.4,(-.5,-.4,2.6))
elif K=='corridor':
    floor=material('floor',(.03,.03,.032),.14,bump=(2.2,.16)); wall=material('wall',(.07,.07,.072),.8,bump=(5,.4)); box((0,9,-1.55),(5,26,.1),floor,.0); box((-1.95,9,0),(.1,26,3.2),wall,0); box((1.95,9,0),(.1,26,3.2),wall,0); box((0,9,1.6),(5,26,.1),wall,0)
    for i in range(6): y=2.4+i*3.4; box((0,y,1.50),(.16,1.5,.05),material('neon',(0,0,0),emit=(.80,.90,1) if i!=1 else (1,.16,.08),power=26 if i!=1 else 40),.01)
    for x in(-1.8,1.8): tube((x,-3,1.25),(x,22,1.25),.07,DARK)
    x,y,z=.10,7.4,-1.5                                                        # a figure in a cloak
    def parts():
        tube((x,y,z),(x,y,z+1.42),.44,DARK,.20,sides=40); ball((x,y,z+1.42),.27,DARK,(1.15,.8,.62)); ball((x,y,z+1.72),.165,DARK,(1,1.05,1.22)); tube((x,y,z+1.45),(x,y+.02,z+1.98),.21,DARK,.02,sides=30); capsule((x-.24,y,z+1.36),(x-.31,y-.02,z+.80),.085,DARK); capsule((x+.24,y,z+1.36),(x+.31,y-.02,z+.80),.085,DARK)
    melt(added(parts),.022,DARK,6)
    spot((0,20,.6),(0,0,-.2),5200,50,(.75,.86,1)); fog((0,10,0),(3.9,30,3.1),.050,.5); VOL=True; camera((-.15,-.9,-.70),(.05,8,-.30),40,2.8,(0,7.4,-.3))
elif K=='jack':
    box((0,0,-.1),(14,14,.1),material('gloss',(.010,.010,.011),.10),0)
    def plug(x,y,s):
        R=Matrix.Rotation(rad(s),3,'Z'); f=lambda a,z=.075: Vector((x,y,z))+R@Vector((a,0,0)); tube(f(0),f(.44),.072,CHROME); tube(f(.44),f(.98),.052,CHROME); tube(f(.98),f(1.02),.040,BLACK); tube(f(1.02),f(1.16),.052,CHROME); tube(f(1.16),f(1.24),.036,CHROME,.058); tube(f(1.24),f(1.36),.058,CHROME,.012); tube(f(-.62),f(0),.105,material('g',(.018,.018,.02),.34),.105); tube(f(-.62),f(-.70),.105,CHROME,.07); return f(-.7)
    A=[plug(-.35,-.30,18),plug(.10,.62,-28)]
    for i,a in enumerate(A):
        c=D.curves.new('k','CURVE'); c.dimensions='3D'; c.bevel_depth=.062; c.bevel_resolution=8; s=c.splines.new('BEZIER'); T=[a,a+Vector((-1.1,-.5+i*.9,0)),a+Vector((-1.4+i*.5,1.5-i*.4,0)),a+Vector((.5,2.1+i*.3,.02)),a+Vector((3.2,1.4+i,.0))]; s.bezier_points.add(len(T)-1)
        for q,v in zip(s.bezier_points,T): q.co=v; q.handle_left_type=q.handle_right_type='AUTO'
        o=D.objects.new('k',c); S.collection.objects.link(o); c.materials.append(RUBBER)
    area((-1.5,3.2,1.2),(0,0,0),(3.2,.3),110,(1,.96,.92)); area((2.8,-.4,.8),(.3,0,0),(.3,1.8),40,(.60,.78,1)); area((-2.4,-1.6,.6),(0,0,0),(.3,.9),16,(1,.34,.14))
    camera((.95,-2.35,.72),(.34,.10,.05),58,2.0,(.55,-.12,.08))
elif K=='eclipse':
    ball((0,0,0),1,material('g',(.004,.004,.005),.95),sub=128); spot((0,9,0),(0,0,0),0); 
    b=ball((0,3.4,0),1.72,material('corona',(0,0,0),emit=(1,.93,.86),power=5),sub=96); fog((0,2,0),(14,8,14),.060,.75); VOL=True; box((0,0,-2.4),(30,30,.1),material('water',(.004,.004,.005),.10,bump=(1.3,.35)),0); camera((0,-6.2,-.25),(0,0,-.05),50)
elif K=='thorns':
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7,radius=.80); o=bpy.context.object; wear(o,material('liquid',(.90,.91,.93),.05,1))
    import mathutils
    G=(1+5**.5)/2; spikes=[Vector((math.cos(math.tau*i/G)*math.sqrt(1-(1-2*(i+.5)/34)**2),math.sin(math.tau*i/G)*math.sqrt(1-(1-2*(i+.5)/34)**2),1-2*(i+.5)/34)) for i in range(34)]
    for v in o.data.vertices:
        n=v.co.normalized(); t=max(n.dot(a) for a in spikes); v.co=n*(.80+.06*mathutils.noise.noise(n*2.1)+.95*max(0,(t-.80)/.20)**4.2)
    N=S.world.node_tree.nodes; L=S.world.node_tree.links; t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=1.5; r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.46; r.color_ramp.elements[0].color=(.004,.004,.006,1); r.color_ramp.elements[1].position=.60; r.color_ramp.elements[1].color=(.9,.93,1,1); c=N.new('ShaderNodeTexCoord'); L.new(c.outputs['Generated'],t.inputs['Vector']); L.new(t.outputs[0],r.inputs[0]); lp=N.new('ShaderNodeLightPath'); mx=N.new('ShaderNodeMixShader'); bg2=N.new('ShaderNodeBackground'); bg2.inputs[0].default_value=(.004,.004,.005,1); L.new(r.outputs[0],BG.inputs[0]); BG.inputs[1].default_value=1.1; out=N['World Output']; L.new(lp.outputs['Is Camera Ray'],mx.inputs[0]); L.new(BG.outputs[0],mx.inputs[1]); L.new(bg2.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],out.inputs[0])
    area((-3,-1.4,3.4),(0,0,0),(2,1.2),160); area((3.4,.6,1),(0,0,0),(.3,3),120,(.80,.90,1)); area((0,2.8,-2.6),(0,0,0),(4,.4),160,(1,.42,.20)); camera((0,-5.4,.2),(0,0,0),58)
elif K=='silk':
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=260,y_subdivisions=260,size=6); o=bpy.context.object; import mathutils
    for v in o.data.vertices: x,y=v.co.x,v.co.y; v.co.z=.42*math.sin(x*1.6+1.3*mathutils.noise.noise(Vector((x*.5,y*.5,0))))+.28*mathutils.noise.noise(Vector((x*.9,y*.35,2)))+.10*math.sin((x+y*.35)*5+3*mathutils.noise.noise(Vector((x*.7,y*.7,5))))
    wear(o,material('satin',(.035,.034,.036),.26,.0,aniso=.4,coat=.5)); area((-3.6,1.6,1.7),(0,0,0),(.8,4.4),420,(1,.95,.9)); area((3.4,-2,1.9),(0,0,0),(.6,3.6),170,(.55,.74,1)); camera((0,-1.2,4.4),(0,0,0),42)
elif K=='monolith':
    box((0,0,.9),(.9,.34,2.9),material('stone',(.012,.012,.013),.42,bump=(7,.22)),.015); box((0,0,-.62),(40,40,.1),material('water',(.004,.005,.006),.07,bump=(1.6,.28)),0); spot((0,9,2.2),(0,0,.8),5200,40,(1,.94,.88)); spot((-5,4,5),(0,0,1),1600,34,(.52,.70,1)); fog((0,4,2),(30,22,8),.034,.6); VOL=True; camera((-1.1,-6.4,-.12),(.05,0,.82),46)
elif K=='picks':
    glass=material('glass',(.010,.010,.012),.10,0,coat=1); box((0,0,-.1),(14,14,.1),material('gloss',(.014,.014,.015),.20,bump=(40,.10)),0)
    T=[]
    for i in range(96):
        a=math.tau*i/96; q=Vector((0,0)); 
        r=.40/(max(math.cos(a-math.pi/2+math.pi),math.cos(a-math.pi/2+math.pi+math.tau/3),math.cos(a-math.pi/2+math.pi-math.tau/3))**.55*1.32); T.append((r*math.cos(a)*.95,r*math.sin(a)*1.06))
    for i in range(13):
        c=D.curves.new('p','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=.012; c.bevel_depth=.014; c.bevel_resolution=3; s=c.splines.new('POLY'); s.points.add(95); s.use_cyclic_u=True
        for q,(x,y) in zip(s.points,T): q.co=(x,y,0,1)
        o=D.objects.new('p',c); S.collection.objects.link(o); o.location=(random.uniform(-1.6,1.7),random.uniform(-.8,2.0),.03+.030*i); o.rotation_euler=(rad(random.uniform(-6,6)),rad(random.uniform(-6,6)),random.uniform(0,6.28)); c.materials.append(random.choice([glass,CHROME,material('t',(.55,.55,.54),.35),glass]))
    area((-1.6,3.2,1.4),(0,0,0),(3.0,.4),120,(1,.96,.92)); area((2.8,-.6,1.0),(.2,0,0),(.3,1.8),44,(.62,.80,1)); camera((.3,-2.5,1.55),(.05,.24,.05),50,2.2,(.1,.0,.2))
# ---------------------------------------------------------------------------------------------------------------------------
S.render.engine='CYCLES'; C=S.cycles; C.device='CPU'; C.samples=SPP; C.use_adaptive_sampling=True; C.adaptive_threshold=.05; C.use_denoising=True; C.denoiser='OPENIMAGEDENOISE'; C.max_bounces=7; C.diffuse_bounces=3; C.glossy_bounces=5; C.transmission_bounces=6; C.volume_bounces=0; C.sample_clamp_indirect=5
if VOL: C.volume_step_rate=2; C.volume_max_steps=96
S.render.resolution_x=W; S.render.resolution_y=H; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=.35; S.render.image_settings.file_format='PNG'; S.render.filepath=OUT
t=time.time(); bpy.ops.render.render(write_still=True); print(K,round(time.time()-t,1),'s')
