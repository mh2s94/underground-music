"""A round button of the lift.
usage: python3 button.py <news|bands|radio|charts|menu|merek> <mati|nyala|tekan> <out.png> <size> <samples>
       mati = off, nyala = lit, tekan = pressed, merek = the mark of the site   (needs: bpy)"""
import os; HERE=os.path.dirname(os.path.abspath(__file__)); WORK=os.path.join(HERE,"work"); T=os.path.join(WORK,"tex","")
os.makedirs(WORK,exist_ok=True)
import bpy,math,sys,json,time
K,ST,OUT,U,SPP=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]),int(sys.argv[5])
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=bpy.data
W={'news':(.80,.055,.02),'bands':(.012,.33,.16),'radio':(.03,.13,.62),'charts':(.93,.55,.008),'menu':(.86,.83,.74),'merek':(.80,.055,.02)}[K]
S.world=C.worlds.new('w'); S.world.use_nodes=True; N=S.world.node_tree; bg=N.nodes['Background']; g=N.nodes.new('ShaderNodeTexGradient'); 
r=N.nodes.new('ShaderNodeValToRGB'); tc=N.nodes.new('ShaderNodeTexCoord'); mp=N.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,math.radians(90),0); N.links.new(tc.outputs['Generated'],mp.inputs[0]); N.links.new(mp.outputs[0],g.inputs[0]); N.links.new(g.outputs[0],r.inputs[0]); r.color_ramp.elements[0].color=(.05,.055,.06,1); r.color_ramp.elements[1].color=(.55,.56,.57,1); N.links.new(r.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.45
def bahan(n,rgb,kasar=.4,logam=0,pancar=0,jernih=0):
    m=C.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*rgb,1); b.inputs['Roughness'].default_value=kasar; b.inputs['Metallic'].default_value=logam; b.inputs['Coat Weight'].default_value=jernih; b.inputs['Coat Roughness'].default_value=.12
    if pancar: b.inputs['Emission Color'].default_value=(*rgb,1); b.inputs['Emission Strength'].default_value=pancar
    return m
def putar(n,profil,m,ruas=128):
    me=C.meshes.new(n); V=[];F=[]; k=len(profil)
    for i in range(ruas):
        a=2*math.pi*i/ruas
        for r_,z in profil: V.append((r_*math.cos(a),r_*math.sin(a),z))
    for i in range(ruas):
        j=(i+1)%ruas
        for q in range(k-1): F.append((i*k+q,j*k+q,j*k+q+1,i*k+q+1))
    me.from_pydata(V,[],F); me.update(); o=C.objects.new(n,me); o.data.materials.append(m); S.collection.objects.link(o)
    for p in me.polygons: p.use_smooth=True
    return o
def lengkung(a,b,n=8): return [(a[0]+(b[0]-a[0])*math.sin(math.pi/2*i/n),a[1]+(b[1]-a[1])*(1-math.cos(math.pi/2*i/n))) for i in range(n+1)]
krom=bahan('krom',(.78,.79,.80),.16,1); gelap=bahan('gelap',(.012,.012,.012),.6)
tutup=bahan('tutup',tuple(c*(.62 if ST=='mati' and K!='menu' else .8) for c in W),.30,0,0,.55)
if ST!='mati':                                                                # lampu di balik tutup: terang di tengah
    t=tutup.node_tree; g2=t.nodes.new('ShaderNodeTexCoord'); v=t.nodes.new('ShaderNodeVectorMath'); v.operation='LENGTH'; sp=t.nodes.new('ShaderNodeVectorMath'); sp.operation='MULTIPLY'; sp.inputs[1].default_value=(1,1,0); r2=t.nodes.new('ShaderNodeValToRGB'); e=r2.color_ramp.elements; pusat=tuple(min(1,c+.10) for c in W); e[0].position=.0; e[0].color=(*pusat,1); e[1].position=.78; e[1].color=(*W,1)
    t.links.new(g2.outputs['Object'],sp.inputs[0]); t.links.new(sp.outputs[0],v.inputs[0]); t.links.new(v.outputs['Value'],r2.inputs[0]); b=t.nodes['Principled BSDF']; t.links.new(r2.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1.15 if K!='menu' else .55
z0={'mati':.17,'nyala':.17,'tekan':.045}[ST]
putar('cincin',[(1.0,0),(1.0,.05)]+[(1.0-.06*(1-math.cos(math.pi/2*i/6)),.05+.07*math.sin(math.pi/2*i/6)) for i in range(7)]+[(.86,.125),(.835,.10),(.825,-.25)],krom)
putar('celah',[(.83,-.05),(.70,-.05)],gelap)
putar('tutup',[(.785,-.2),(.785,z0-.05)]+[(.785-.06*(1-math.cos(math.pi/2*i/8)),z0-.05+.05*math.sin(math.pi/2*i/8)) for i in range(9)]+[(.62,z0-.012),(.4,z0-.030),(.2,z0-.040),(0.0001,z0-.043)],tutup)
# piktogram, sedikit timbul
import xml.sax.saxutils as X; J=json.load(open(os.path.join(HERE,'icons.json')))[K]; open(os.path.join(WORK,'icon.svg'),'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path fill-rule="evenodd" d="{J}"/></svg>')
bpy.ops.import_curve.svg(filepath=os.path.join(WORK,'icon.svg')) if hasattr(bpy.ops.import_curve,'svg') else None
ob=[o for o in C.objects if o.type=='CURVE']
gel=K in('charts','menu'); im=bahan('ik',(.02,.02,.02) if gel else (.95,.94,.90),.35,0,0 if gel else {'mati':0,'nyala':1.1,'tekan':1.0}[ST])
for o in ob:
    o.data.materials.clear(); o.data.materials.append(im); bb=[o.matrix_world@__import__('mathutils').Vector(c) for c in o.bound_box]; u=max(o.dimensions.x,o.dimensions.y); sk=.90/u; o.scale=(o.scale.x*sk,o.scale.y*sk,o.scale.z*sk); o.data.extrude=.008/sk; bpy.context.view_layer.update(); bb=[o.matrix_world@__import__('mathutils').Vector(c) for c in o.bound_box]; cx=sum(v.x for v in bb)/8; cy=sum(v.y for v in bb)/8; o.location.x-=cx; o.location.y-=cy; o.location.z=z0-.018
def lampu(p,u,daya,rgb=(1,.95,.86)):
    l=C.lights.new('l','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=u; l.energy=daya; l.color=rgb; o=C.objects.new('l',l); o.location=p; o.rotation_euler=(__import__('mathutils').Vector((0,0,0))-__import__('mathutils').Vector(p)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o)
lampu((0,3.2,3.2),(3.4,.5),150 if ST=='mati' else 105); lampu((-2.6,-1.6,3),(1,1),24)
cam=C.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=2.32; co=C.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; co.location=(0,-1.05,6); co.rotation_euler=(math.radians(9.9),0,0)
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.denoiser='OPENIMAGEDENOISE'; S.render.film_transparent=True; S.render.resolution_x=S.render.resolution_y=U; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Punchy'; S.view_settings.exposure=.1
t=time.time(); S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print('dtk',round(time.time()-t,1),'kurva',len(ob))
