# Cameras, light and screens shared by every v0.6 preview render
from common import *
import os
def G(p): return Vector((p[0],-p[2],p[1]))
VIEWS=dict(aft=((.02,.10,4.95),(.0,-.235,5.10)),aftp=((-.25,.05,5.02),(.0,-.235,5.13)),quad=((.17,.22,5.05),(-.01,-.16,5.42)),quad2=((-.20,.12,5.10),(.0,-.17,5.40)),canto=((.30,.62,5.00),(.80,.50,5.55)),cantod=((-.30,.62,5.00),(-.80,.50,5.55)),pedais=((.41,.10,5.02),(.41,-.46,5.80)),pedalperto=((.62,-.16,5.42),(.41,-.48,5.80)),painel=((0,.40,5.22),(0,.17,5.80)),trem=((-.24,.22,5.52),(-.235,.16,5.80)),dir=((-.41,.60,5.10),(-.48,.16,5.80)),piloto=((.41,.64,5.05),(.22,.16,5.82)),centro=((0,.54,4.92),(0,.14,5.80)),pedestal=((0,.48,5.02),(0,-.06,5.56)),fmc=((-.0765,.17,5.36),(-.0765,-.095,5.652)),overhead=((0,.50,4.93),(0,.995,4.905)),teto=((0,.50,5.16),(0,.93,4.30)),porta=((0,.62,5.30),(0,.42,4.15)),lateral=((-.25,.70,5.10),(.9,.15,5.25)),tras=((.0,.75,4.50),(0,.1,5.8)),poste=((.0,.62,5.05),(0,.58,5.9)),manche=((.41,.50,5.12),(.41,.16,5.52)),ref2=((.02,.415,4.60),(.02,.025,5.80)))
# square-on close-ups of the overhead, at (u, d): d = distance from its front edge along the 12 deg line; w = camera distance
def _oh(u,d,w,k=0):   # k = camera moved forward along the line, to look up at the legends as the photos do
    c,q=math.cos(math.radians(12)),math.sin(math.radians(12)); x,z=5.085-d*c,.955+d*q
    return ((-u,z-w*c-k*q,x-w*q+k*c),(-u,z,x))
OH=dict(oh_gelo=(.2595,.275,.34),oh_pneu=(.2595,.075,.30),oh_hid=(.0865,.10,.34),oh_flap=(.0865,.27,.34),oh_apu=(-.0865,.245,.36),oh_motor=(-.0865,.105,.36),oh_eletr=(-.2595,.235,.36),oh_luzes=(-.2595,.060,.30),oh_disj=(.17,.60,.45),oh_tudo=(0,.181,.60),cmp1=(.2595,.240,.365,.07),cmp2=(.2595,.108,.365,.07),cmp3=(.0865,.178,.56,.11),cmp4=(-.0865,.178,.56,.11),cmp5=(-.2595,.178,.56,.11))
RES=dict(cmp1=(1086,1350),cmp2=(1068,1350),cmp3=(800,1350),cmp4=(760,1350),cmp5=(700,1350),cmp7=(1350,834))
VIEWS['cmp7']=((-.0,.26,5.32),(-.0,-.105,5.635))
VIEWS.update({k:_oh(*v) for k,v in OH.items()})
def gpu():
    p=bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX','CUDA'):
        try: p.compute_device_type=t; break
        except Exception: pass
    p.get_devices()
    for d in p.devices: d.use=(d.type!='CPU')
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='GPU'; return sc
def setup(samples=96):
    sc=gpu(); sc.cycles.samples=samples; sc.cycles.use_denoising=True; sc.cycles.max_bounces=6; sc.cycles.use_adaptive_sampling=True
    w=bpy.data.worlds.new('W'); sc.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']
    tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); cr=nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'],sp.inputs[0]); nt.links.new(sp.outputs['Z'],cr.inputs[0]); nt.links.new(cr.outputs[0],bg.inputs[0])
    e=cr.color_ramp.elements; e[0].position=.0; e[0].color=(.30,.32,.33,1); e[1].position=.9; e[1].color=(.30,.36,.45,1)
    for p,c in ((.03,(.34,.36,.37,1)),(.05,(.75,.85,.95,1)),(.3,(.58,.66,.78,1))): x=e.new(p); x.color=c
    bg.inputs[1].default_value=1.5
    s=bpy.data.lights.new('sun','SUN'); s.energy=4.2; s.angle=math.radians(1.2); s.color=(1,.95,.87); so=bpy.data.objects.new('sun',s); link(so); so.rotation_euler=G((-.35,-.62,-.55)).to_track_quat('-Z','Y').to_euler()
    for p,e,sz in (((0,.25,4.52),7,.6),((0,.80,4.46),16,.5),((.0,.35,4.46),24,.5),((0,.18,5.02),2.6,.6),((.41,-.22,5.30),1.0,.3),((-.41,-.22,5.30),1.0,.3)):
        a=bpy.data.lights.new('fill','AREA'); a.energy=e; a.size=sz; a.color=(1,.97,.92); ao=bpy.data.objects.new('fill',a); link(ao); ao.location=G(p); ao.rotation_euler=(G((0,1.10,4.42) if e==7 else (0,1.0,4.90) if e==2.6 else (p[0],-.45,5.85) if e==1.0 else (0,.1,5.5))-G(p)).to_track_quat('-Z','Y').to_euler()
        ao.visible_camera=False; ao.visible_glossy=False
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.42
    cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); link(co); sc.camera=co; cam.clip_start=.02; cam.sensor_fit='VERTICAL'; cam.angle=math.radians(68)
    for m in bpy.data.materials:
        if m.name.startswith('$EMB120_'):
            m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); i=nt.nodes.new('ShaderNodeTexImage'); f=CK+f"screens/{m.name.split('_')[1].split('.')[0]}.png"; i.image=bpy.data.images.load(f)
            b=nt.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Roughness'].default_value=.12; b.inputs['Base Color'].default_value=(.005,.005,.005,1); nt.links.new(i.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1.0; o=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(b.outputs[0],o.inputs[0])
        elif 'lass' in m.name:
            m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); t=nt.nodes.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value=(.86,.91,.92,1); o=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(t.outputs[0],o.inputs[0])
    return sc
def sharp_corners():   # exterior: hull between the traced and the redrawn lower inner corner of each windshield cut away, glass filled in (make-cockpit.mjs, sharpCorner)
    import json; K=json.load(open(W+'_preview/corner.json')); c=K['plane']
    def inside(P,x,y):
        r=False; j=len(P)-1
        for i in range(len(P)):
            if (P[i][1]>y)!=(P[j][1]>y) and x<(P[j][0]-P[i][0])*(y-P[i][1])/(P[j][1]-P[i][1])+P[i][0]: r=not r
            j=i
        return r
    for n,P in K.items():
        if n=='plane': continue
        h=next(o for o in bpy.data.objects if o.name.startswith('TRIPO_FUSELAGE')); M=h.matrix_world; Mi=M.inverted(); gl=lambda v:(v.x,v.z,-v.y)
        x0,x1=min(p[0] for p in P)-(.04 if P[0][0]>0 else .10),max(p[0] for p in P)+(.10 if P[0][0]>0 else .04); y0,y1=min(p[1] for p in P)-.045,max(p[1] for p in P)+.20
        bm=bmesh.new(); bm.from_mesh(h.data)
        def near():
            o=[]
            for f in bm.faces:
                q=[gl(M@v.co) for v in f.verts]
                if max(a[0] for a in q)<x0 or min(a[0] for a in q)>x1 or max(a[1] for a in q)<y0 or min(a[1] for a in q)>y1: continue
                if all(abs(a[2]-(c[0]+c[1]*abs(a[0])+c[2]*a[1]))>.75 for a in q): continue
                o.append(f)
            return o
        for _ in range(7):
            e={e for f in near() for e in f.edges if (M@e.verts[0].co-M@e.verts[1].co).length>.005}
            if not e: break
            bmesh.ops.subdivide_edges(bm,edges=list(e),cuts=1,use_grid_fill=True); bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
        D=[]
        for f in near():
            q=gl(M@f.calc_center_median())
            z=q[2]-(c[0]+c[1]*abs(q[0])+c[2]*q[1])
            if inside(P,q[0],q[1]) or (q[1]>.430 and z>(.03 if abs(q[0])<.078 else .008 if q[1]>.455 else .05)): D.append(f)   # second: folds of the nose skin standing in front of the glass
        print('CORNER',n,len(D)); bmesh.ops.delete(bm,geom=D,context='FACES'); bm.to_mesh(h.data); bm.free()
        g=next(o for o in bpy.data.objects if o.name.startswith(n)); me=bpy.data.meshes.new('GLASS_CORNER'); b=bmesh.new(); b.faces.new([b.verts.new(G(p)) for p in P]); bmesh.ops.triangulate(b,faces=b.faces); b.to_mesh(me); b.free(); me.materials.append(g.data.materials[0]); link(bpy.data.objects.new('GLASS_CORNER',me))
def shoot(names,prefix,res=(1920,1080)):
    sc=bpy.context.scene; co=sc.camera; sc.render.resolution_x,sc.render.resolution_y=res
    for n in names:
        p,t=VIEWS[n]; co.location=G(p); d=G(t)-G(p); co.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
        if n=='overhead' or n in OH:   # keep the legends upright: image up = aft
            z=-d.normalized(); up=Vector((0,1,0)); x=up.cross(z).normalized(); y=z.cross(x); co.rotation_euler=Matrix((x,y,z)).transposed().to_euler()
        co.data.angle=math.radians(50 if n=='ref2' else 38 if n in OH else 46 if n=='cmp7' else 68)
        sc.render.resolution_x,sc.render.resolution_y=(1536,1042) if n=='ref2' else RES.get(n,res)
        sc.render.filepath=f"{prefix}{n}.png"; bpy.ops.render.render(write_still=True)
