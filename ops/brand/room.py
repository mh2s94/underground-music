"""One floor of the building, seen from the lift.
usage: python3 room.py <news|bands|radio|charts|office|merek> <out.png> <width> <height> <samples> [pc] [gelap]
       pc = wide view for laptops, gelap = lamps off, merek = the wall of the share picture   (needs: bpy)"""
import os; HERE=os.path.dirname(os.path.abspath(__file__)); WORK=os.path.join(HERE,"work"); T=os.path.join(WORK,"tex","")
import bpy,math,sys,time,random
K,OUT,W,H,SPP=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]); PC='pc' in sys.argv[6:]; GELAP='gelap' in sys.argv[6:]
random.seed(3)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=bpy.data
S.world=C.worlds.new('w'); S.world.use_nodes=True; S.world.node_tree.nodes['Background'].inputs[0].default_value=(.02,.022,.025,1); S.world.node_tree.nodes['Background'].inputs[1].default_value=.35
WARNA={'news':(.74,.10,.045),'bands':(.015,.30,.17),'radio':(.035,.12,.52),'charts':(.90,.56,.015),'office':(.055,.052,.05),'merek':(.74,.10,.045)}[K]
def bahan(n,gbr=None,rgb=None,kasar=.8,tonjol=None,kuat=.25,logam=0,basah=False,skala=(1,1)):
    m=C.materials.new(n); m.use_nodes=True; t=m.node_tree; N=t.nodes; L=t.links; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=kasar; b.inputs['Metallic'].default_value=logam
    if rgb: b.inputs['Base Color'].default_value=(*rgb,1)
    uv=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(*skala,1); L.new(uv.outputs['UV'],mp.inputs['Vector'])
    if gbr: i=N.new('ShaderNodeTexImage'); i.image=C.images.load(T+gbr,check_existing=True); L.new(mp.outputs[0],i.inputs[0]); L.new(i.outputs[0],b.inputs['Base Color'])
    if tonjol:
        i=N.new('ShaderNodeTexImage'); i.image=C.images.load(T+tonjol,check_existing=True); i.image.colorspace_settings.name='Non-Color'; L.new(mp.outputs[0],i.inputs[0]); u=N.new('ShaderNodeBump'); u.inputs['Strength'].default_value=kuat; u.inputs['Distance'].default_value=.02; L.new(i.outputs[0],u.inputs['Height']); L.new(u.outputs[0],b.inputs['Normal'])
    if basah:                                                                 # genangan: kasar kecil di tempat rendah
        g=N.new('ShaderNodeTexCoord'); n1=N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=.85; n1.inputs['Detail'].default_value=5; n1.inputs['Roughness'].default_value=.55; L.new(g.outputs['Object'],n1.inputs['Vector']); r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.46; r.color_ramp.elements[0].color=(.055,.055,.055,1); r.color_ramp.elements[1].position=.60; r.color_ramp.elements[1].color=(.52,.52,.52,1); L.new(n1.outputs[0],r.inputs[0]); L.new(r.outputs[0],b.inputs['Roughness'])
    return m
def kotak(n,p,u,m,uv=None,tumpul=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p); o=bpy.context.object; o.name=n; o.scale=u; bpy.ops.object.transform_apply(scale=True)
    if tumpul: b=o.modifiers.new('b','BEVEL'); b.width=tumpul; b.segments=3
    o.data.materials.append(m); return o
def bidang(n,sudut,m,ulang=(1,1)):
    me=C.meshes.new(n); me.from_pydata(sudut,[],[(0,1,2,3)]); u=me.uv_layers.new(); 
    for i,(a,b) in enumerate(((0,0),(1,0),(1,1),(0,1))): u.data[i].uv=(a*ulang[0],b*ulang[1])
    o=C.objects.new(n,me); o.data.materials.append(m); S.collection.objects.link(o); return o
def pipa(a,b,r,m,ruas=20):
    import mathutils; a,b=mathutils.Vector(a),mathutils.Vector(b); d=b-a; bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=d.length,location=(a+b)/2,vertices=ruas); o=bpy.context.object; o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
X=4.4 if PC else 2.75; Y1=6.6; Z=2.95                                            # setengah lebar, dalam, tinggi ruang
beton=bahan('beton','beton.png',tonjol='beton_z.png',kasar=.82); lang=bahan('langit','beton.png',tonjol='beton_z.png',kasar=.9)
dind=bahan('dinding',f'dinding_{K}.png',tonjol=f'dinding_{K}_z.png',kasar=.5,kuat=.35); lant=bahan('lantai',f'lantai_{K}.png',tonjol='lantai_z.png',kuat=.16,basah=True)
baja=bahan('baja',rgb=(.42,.43,.43),kasar=.38,logam=1); hitam=bahan('hitam',rgb=(.02,.02,.02),kasar=.45); merah=bahan('merah',rgb=(.50,.035,.02),kasar=.35); cat=bahan('cat',rgb=WARNA,kasar=.42)
wl=(X-2.75); bidang('belakang',[(-3.05,Y1,0),(3.05,Y1,0),(3.05,Y1,2.86),(-3.05,Y1,2.86)],dind)
bidang('belakang2',[(-X-3,Y1+.02,0),(X+3,Y1+.02,0),(X+3,Y1+.02,Z+.2),(-X-3,Y1+.02,Z+.2)],beton,((2*X+6)/3,1))
bidang('kiri',[(-X,-4,0),(-X,Y1,0),(-X,Y1,Z),(-X,-4,Z)],beton,(3.5,1)); bidang('kanan',[(X,Y1,0),(X,-4,0),(X,-4,Z),(X,Y1,Z)],beton,(3.5,1))
L0=1.0 if K=='merek' else 3.2 if PC else 2.5                                                              # where the painted floor starts: the arrow has to fit into a low, wide hall
bidang('lantai',[(-2.75,L0,0),(2.75,L0,0),(2.75,6.6,0),(-2.75,6.6,0)],lant); bidang('lantai2',[(-9,-5,-.003),(9,-5,-.003),(9,Y1,-.003),(-9,Y1,-.003)],bahan('lantai2','beton.png',kasar=.5,tonjol='lantai_z.png',kuat=.16,basah=True),(5,3.4)); 
def gelapkan(m,f):                                                            # the same concrete, as dark as the painted floor
    t=m.node_tree; b=t.nodes['Principled BSDF'].inputs['Base Color']; v=t.nodes.new('ShaderNodeVectorMath'); v.operation='MULTIPLY'; v.inputs[1].default_value=f; t.links.new(b.links[0].from_socket,v.inputs[0]); t.links.new(v.outputs[0],b)
gelapkan(C.materials['lantai2'],(.24,.245,.258))
bidang('langit',[(-9,Y1,Z),(9,Y1,Z),(9,-5,Z),(-9,-5,Z)],lang,(5,3.4))
for y in(1.55,3.55,5.55): kotak(f'balok{y}',(0,y,Z-.11),(2*X+4,.34,.26),lang,tumpul=.012)
def sabuk(xs,dari,ke):                                                        # sabuk cat di dinding samping
    for x in xs: kotak('sabuk',(x,(dari+ke)/2,.60),(.012,ke-dari,1.20),cat)
sabuk((-X+.004,X-.004),-4,Y1)
def tiang(x,y):
    o=kotak('tiang',(x,y,Z/2),(.52,.52,Z),C.materials['tiang'],tumpul=.018); me=o.data; u=me.uv_layers.active
    for f in me.polygons:
        for li in f.loop_indices:
            v=me.vertices[me.loops[li].vertex_index].co; a=(v.x-x if abs(f.normal.y)>.5 else v.y-y); u.data[li].uv=(a/.52+.5,v.z/Z)
bahan('tiang',f'tiang_{K}.png',kasar=.6,tonjol='beton_z.png',kuat=.12)
for x in((-2.46,2.46) if not PC else (-3.6,3.6)):
    for y in(2.55,4.75): tiang(x,y)
pipa((-1.42,-4,Z-.36),(-1.42,Y1,Z-.36),.062,merah); pipa((-1.62,-4,Z-.36),(-1.62,Y1,Z-.36),.030,baja); pipa((1.62,-4,Z-.40),(1.62,Y1,Z-.40),.10,baja)
for y in(.6,2.5,4.5,6.2): kotak('kl',(-1.5,y,Z-.30),(.42,.03,.035),baja); kotak('kl',(1.62,y,Z-.30),(.26,.03,.035),baja)
LAMPU=[]
def lampu(x,y,kuat):
    kotak('rumah',(x,y,Z-.33),(.17,1.36,.05),bahan('rl',rgb=(.75,.75,.72),kasar=.35),tumpul=.01)
    m=C.materials.new('nyala'); m.use_nodes=True; n=m.node_tree.nodes; n.clear(); e=n.new('ShaderNodeEmission'); e.inputs[0].default_value=(1,.93,.80,1); e.inputs[1].default_value=kuat; o=n.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0],o.inputs[0]); pipa((x,y-.62,Z-.385),(x,y+.62,Z-.385),.021,m,12); LAMPU.append(e)
for y in(.55,2.55,4.55): lampu(.62 if not PC else 0,y,120)
if PC:
    for x in(-3.9,3.9): lampu(x,2.6,30)
def bidanglampu(p,arah,u,daya,rgb=(1,.86,.68)):
    l=C.lights.new('isi','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=u; l.energy=daya; l.color=rgb; o=C.objects.new('isi',l); o.location=p; o.rotation_euler=arah; S.collection.objects.link(o); return l
ISI=bidanglampu((0,-1.3,2.75),(math.radians(62),0,0),(3.2,.5),120)
# ---- what stands on each floor
def cakram(x,y,z,profil,m,ruas=48,arah='Y'):
    """benda putar menghadap kamera (sumbu -Y); profil = (jari2, maju)"""
    me=C.meshes.new('c'); V=[];F=[]; k=len(profil)
    for i in range(ruas):
        a=2*math.pi*i/ruas
        for r_,d in profil: V.append((x+r_*math.cos(a),y-d,z+r_*math.sin(a)) if arah=='Y' else (x+r_*math.cos(a),y+r_*math.sin(a),z+d))
    for i in range(ruas):
        j=(i+1)%ruas
        for q in range(k-1): F.append((i*k+q,i*k+q+1,j*k+q+1,j*k+q))
    me.from_pydata(V,[],F); me.update(); o=C.objects.new('c',me); o.data.materials.append(m); S.collection.objects.link(o)
    for p in me.polygons: p.use_smooth=True
    return o
G=1 if not PC else 1.32
if K=='news':
    kertas=bahan('kertas',rgb=(.30,.275,.225),kasar=.95); N_=kertas.node_tree.nodes; L_=kertas.node_tree.links; tc=N_.new('ShaderNodeTexCoord'); mp=N_.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(2.2,2.2,64); nz=N_.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1.0; nz.inputs['Detail'].default_value=3; rp=N_.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position=.34; rp.color_ramp.elements[0].color=(.13,.115,.09,1); rp.color_ramp.elements[1].position=.62; rp.color_ramp.elements[1].color=(.50,.46,.38,1); L_.new(tc.outputs['Generated'],mp.inputs['Vector']); L_.new(mp.outputs[0],nz.inputs['Vector']); L_.new(nz.outputs[0],rp.inputs[0]); L_.new(rp.outputs[0],N_['Principled BSDF'].inputs['Base Color']); atas=bahan('koran','koran.png',kasar=.85); tali=bahan('tali',rgb=(.03,.03,.03),kasar=.4); kayu=bahan('kayu',rgb=(.30,.19,.10),kasar=.85)
    def ikat(x,y,z,a):
        import mathutils; M=mathutils.Matrix.Translation((x,y,0))@mathutils.Matrix.Rotation(a,4,'Z')@mathutils.Matrix.Translation((-x,-y,0))
        o=kotak('ikat',(x,y,z+.085),(.50,.37,.17),kertas,tumpul=.006); o.matrix_world=M@o.matrix_world; t=bidang('muka',[(-.25,-.185,0),(.25,-.185,0),(.25,.185,0),(-.25,.185,0)],atas); t.location=(x,y,z+.1712); t.rotation_euler.z=a
        for u in((.012,.376,.176),(.506,.012,.176)): q=kotak('tali',(x,y,z+.085),u,tali); q.matrix_world=M@q.matrix_world
    def palet(x,y,n):
        for i in range(5): kotak('p',(x,y-.36+i*.18,.135),(1.12,.12,.022),kayu,tumpul=.004)
        for i in(-.48,0,.48): kotak('p',(x+i,y,.066),(.09,.80,.10),kayu,tumpul=.004)
        for i,(dx,dy) in enumerate(((-.27,-.19),(.27,-.19),(-.27,.20),(.27,.20))):
            for j in range(n[i]): ikat(x+dx+random.uniform(-.015,.015),y+dy,.147+j*.172,random.uniform(-.07,.07))
    palet(-1.66*G,4.0,(1,2,3,3)); palet(1.70*G,3.9,(2,1,2,3))
    if PC: palet(-2.95,5.2,(3,4,4,5)); palet(3.0,5.3,(4,3,5,4))
elif K in('bands','merek'):
    tol=bahan('tolex',rgb=(.014,.014,.015),kasar=.55); kis=bahan('kisi','kisi.png',kasar=.95,skala=(5,5)); pip=bahan('piping',rgb=(.75,.73,.66),kasar=.5); emas=bahan('emas',rgb=(.62,.42,.14),kasar=.3,logam=1); kn=bahan('kenop',rgb=(.02,.02,.02),kasar=.3); led=bahan('led',rgb=(.9,.03,.01)); led.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=(1,.05,.02,1); led.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=14
    def kabinet(x,y,z,h=.76):
        kotak('kab',(x,y,z+h/2),(.77,.37,h),tol,tumpul=.018); f=bidang('kisi',[(x-.345,y-.1862,z+.045),(x+.345,y-.1862,z+.045),(x+.345,y-.1862,z+h-.045),(x-.345,y-.1862,z+h-.045)],kis)
        for a,b in(((x-.35,z+.04),(x+.35,z+.04)),((x-.35,z+h-.04),(x+.35,z+h-.04)),((x-.35,z+.04),(x-.35,z+h-.04)),((x+.35,z+.04),(x+.35,z+h-.04))): pipa((a[0],y-.189,a[1]),(b[0],y-.189,b[1]),.006,pip,8)
        for dx in(-.17,.17):
            for dz in(.21,h-.21): cakram(x+dx,y-.1866,z+dz,[(.150,0),(.146,.0008),(.12,.0008),(.0001,.0006)],bahan('ker',rgb=(.032,.032,.034),kasar=.9))
    def kepala(x,y,z):
        kotak('kep',(x,y,z+.135),(.74,.28,.27),tol,tumpul=.016); kotak('pn',(x,y-.142,z+.085),(.66,.008,.085),emas); 
        for i in range(8): cakram(x-.27+i*.068,y-.146,z+.085,[(.017,0),(.017,.022),(.013,.027),(.0001,.027)],kn,20)
        cakram(x+.305,y-.146,z+.085,[(.010,0),(.009,.007),(.0001,.010)],led,16); bidang('kk',[(x-.33,y-.1408,z+.145),(x+.33,y-.1408,z+.145),(x+.33,y-.1408,z+.245),(x-.33,y-.1408,z+.245)],kis)
    kabinet(-1.80*G,4.12,.02); kepala(-1.80*G,4.14,.80); kabinet(1.82*G,4.0,.02); kepala(1.82*G,4.02,.80); 
    if PC: kabinet(-3.2,5.3,.02); kabinet(-3.2,5.3,.79); kepala(-3.2,5.32,1.57); kabinet(3.2,5.2,.02); kabinet(3.2,5.2,.79); kepala(3.2,5.22,1.57)
elif K=='radio':
    kot=bahan('kot',rgb=tuple(c*.75 for c in WARNA),kasar=.42); ker=bahan('ker',rgb=(.045,.045,.047),kasar=.8); tepi=bahan('tepi',rgb=(.02,.02,.02),kasar=.5); alu=bahan('alu',rgb=(.75,.76,.77),kasar=.28,logam=1)
    def suara(x,y,z,l,h,r,n=1):
        kotak('s',(x,y,z+h/2),(l,.50,h),kot,tumpul=.014); f=y-.2502
        for dx in((0,) if n==1 else (-l/4,l/4)):
            cakram(x+dx,f,z+h/2,[(r*1.16,0),(r*1.16,.010),(r*1.10,.046),(r*1.02,.050),(r*1.0,.040)],alu)
            cakram(x+dx,f,z+h/2,[(r*1.01,.036),(r*.97,.050),(r*.92,.052),(r*.88,.040),(r*.84,.036),(r*.34,.006),(r*.33,.010),(r*.26,.026),(r*.14,.034),(.0001,.036)],ker)
    def tumpuk(x,y):
        suara(x,y,.02,.76,.78,.300); suara(x,y,.81,.76,.44,.150,2); suara(x,y,1.26,.76,.30,.100)
    tumpuk(-1.74*G,3.75); tumpuk(1.76*G,3.65)
    if PC: tumpuk(-3.25,5.2); tumpuk(3.25,5.2)
elif K=='charts':
    kun=bahan('drum',rgb=(.82,.50,.012),kasar=.36); hit=bahan('drum2',rgb=(.02,.02,.02),kasar=.4); put=bahan('drum3',rgb=(.72,.70,.64),kasar=.4); bes=bahan('bes',rgb=(.34,.35,.35),kasar=.35,logam=1)
    def drum(x,y,z,m):
        r=.292; h=.87; pr=[(.0001,h-.02),(r-.02,h-.02),(r-.016,h),(r,h),(r,h-.012)]
        for zz in(.60,.29): pr+=[(r,zz+.02),(r+.012,zz+.008),(r+.012,zz-.008),(r,zz-.02)]
        pr+=[(r,.012),(r,0)]; cakram(x,y,z,pr,m,56,'Z'); cakram(x+.14,y-.08,z+h-.02,[(.036,0),(.036,.012),(.0001,.012)],bes,20,'Z')
    for x,y,n in((-1.60*G,3.66,1),(-1.93*G,4.30,2),(1.62*G,3.62,2),(1.95*G,4.26,3)):
        for j in range(n): drum(x+random.uniform(-.01,.01),y,.004+j*.872,(kun,hit,put,kun,hit)[(j+n)%5])
    if PC:
        for x,y,n in((-3.35,5.3,3),(3.4,5.3,2)):
            for j in range(n): drum(x,y,.004+j*.872,(kun,hit,put,kun,hit)[(j+n+1)%5])
elif K=='office':
    lem=bahan('lemari',rgb=(.17,.20,.19),kasar=.38,logam=.0); gag=bahan('gagang',rgb=(.75,.76,.77),kasar=.25,logam=1); lab=bahan('lab',rgb=(.8,.78,.7),kasar=.7); ij=bahan('kap',rgb=(.60,.05,.03),kasar=.3); kayu=bahan('meja',rgb=(.25,.15,.08),kasar=.5)
    def lemari(x,y,n=4,l=.47):
        kotak('l',(x,y,n*.165),(l,.62,n*.33),lem,tumpul=.006)
        for i in range(n): z=.165+i*.33; kotak('d',(x,y-.314,z),(l-.03,.012,.305),lem,tumpul=.004); kotak('g',(x,y-.328,z-.03),(.13,.022,.014),gag,tumpul=.004); kotak('t',(x,y-.322,z+.055),(.11,.006,.05),lab)
    lemari(-2.03*G,4.1,4); lemari(-2.03*G+.478,4.1,2)
    kotak('meja',(1.98*G,4.0,.735),(1.25,.66,.045),kayu,tumpul=.006); 
    for dx in(-.56,.56): kotak('kaki',(1.98*G+dx,4.0,.355),(.05,.58,.71),lem,tumpul=.004)
    pipa((1.98*G-.32,4.05,.76),(1.98*G-.32,4.05,1.14),.011,gag); cakram(1.98*G-.32,4.05,.758,[(.09,0),(.09,.015),(.02,.028),(.0001,.028)],gag,32,'Z'); cakram(1.98*G-.32,4.05,1.10,[(.15,0),(.148,.004),(.055,.115),(.0001,.118)],ij,40,'Z')
    l=C.lights.new('kap','POINT'); l.energy=26; l.color=(1,.80,.52); l.shadow_soft_size=.03; o=C.objects.new('kap',l); o.location=(1.98*G-.32,4.05,1.085); S.collection.objects.link(o)
    kotak('kertas',(1.98*G+.12,3.87,.765),(.30,.22,.02),lab)
cam=C.cameras.new('c'); co=C.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; co.location=(0,-1.05,1.52); co.rotation_euler=(math.radians(88.2 if not PC else 89.2),0,0); cam.sensor_fit='HORIZONTAL'; cam.sensor_width=36; cam.lens=37 if not PC else 23 if K!='merek' else 29; cam.shift_y=.051 if not PC else -.055
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=.045; S.cycles.use_denoising=True; S.cycles.denoiser='OPENIMAGEDENOISE'; S.cycles.max_bounces=7; S.cycles.diffuse_bounces=5; S.cycles.sample_clamp_indirect=6; S.render.threads_mode='AUTO'
S.render.resolution_x=W; S.render.resolution_y=H; S.render.image_settings.file_format='PNG'; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=.55
if GELAP:                                                                     # lampu mati: hanya cahaya dari lift
    for e in LAMPU: e.inputs[1].default_value=.02
    ISI.energy=95; ISI.color=(1,.80,.60); S.world.node_tree.nodes['Background'].inputs[0].default_value=(.02,.03,.05,1); S.world.node_tree.nodes['Background'].inputs[1].default_value=1.1
if __name__=='__main__':
    t=time.time(); S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print('dtk',round(time.time()-t,1))
