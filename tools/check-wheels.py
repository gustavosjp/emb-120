"""Wheels: they must roll forward about their own axle, stand on the ground at any angle, and the nose fork must turn right for a positive angle.
python tools/check-wheels.py <folder with EMB120ER.gltf>"""
import json,sys,numpy as np
d=sys.argv[1]; g=json.load(open(d+'/EMB120ER.gltf')); b=open(d+'/'+g['buffers'][0]['uri'],'rb').read(); T={'SCALAR':1,'VEC3':3,'VEC4':4}
def acc(i):
    a=g['accessors'][i]; v=g['bufferViews'][a['bufferView']]; n=T[a['type']]
    return np.ndarray((a['count'],n),'<f4',b,v.get('byteOffset',0)+a.get('byteOffset',0),(v.get('byteStride',4*n),4)).astype(float)
N={n.get('name'):i for i,n in enumerate(g['nodes'])}; bad=0
def rot(q,v): u=q[:3]; return v+2*np.cross(u,np.cross(u,v)+q[3]*v)
def key(name,f):
    a=next(a for a in g['animations'] if a['name']==name); s=a['samplers'][0]; t=acc(s['input'])[:,0]*24; o=acc(s['output']); k=int(np.argmin(abs(t-f))); assert abs(t[k]-f)<.01; return o[k],t
def ok(c,m):
    global bad; print('ok ' if c else 'BAD',m); bad+=not c
for w in ('NOSE','MAIN_L','MAIN_R'):
    r=f'GEAR_{w}_ROLL'; q,t=key(r,30); top=rot(q,np.array([0,1.,0])); o=acc(next(a for a in g['animations'] if a['name']==r)['samplers'][0]['output'])
    ok(t[0]==0 and t[-1]==360,f'{r}: 0 to 360 frames'); ok(top[2]>.4 and abs(top[0])<1e-6,f'{r}: rolls forward {np.round(top,2)}')
    ok(all((o[k]*o[k+1]).sum()>.9 for k in range(len(o)-1)),f'{r}: no jump between keys')
    names=[g['nodes'][c]['name'] for c in g['nodes'][N[r]]['children']]; ok({f'GEAR_{w}_{k}' for k in('TYRES','HUBS','CAPS','WHEEL_DARK')}==set(names),f'{r}: {names}')
    P=acc(g['meshes'][g['nodes'][N[f'GEAR_{w}_TYRES']]['mesh']]['primitives'][0]['attributes']['POSITION']); R=np.hypot(P[:,1],P[:,2]); c=[(P[:,k].min()+P[:,k].max())/2 for k in(1,2)]
    ok(max(map(abs,c))<.0015,f'{r}: tyre centred on the axle within {max(map(abs,c))*1000:.1f} mm, radius {R.max():.3f} m')
for f,s in((100,-1),(50,1)):
    q,_=key('GEAR_NOSE_STEER',f); v=rot(q,np.array([0,0,1.])); ok(v[0]*s>.4 and abs(v[1])<1e-6,f'GEAR_NOSE_STEER frame {f}: nose wheel points to the {"right" if s<0 else "left"}')
sys.exit(bad)
