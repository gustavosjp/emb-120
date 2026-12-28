import json,numpy as np
CT={5126:np.float32,5123:np.uint16,5125:np.uint32,5121:np.uint8,5122:np.float16,5120:np.int8,5122:np.int16};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def put(f,b):   # Windows sometimes holds a file for a moment (virus scanner, indexer)
    import time
    for k in range(20):
        try:
            with open(f,'wb') as o:o.write(b)
            return
        except OSError:
            if k==19:raise
            time.sleep(.5)
class Gltf:
    def __init__(s,f):s.d=json.load(open(f+'.gltf',encoding='utf-8'));s.B=open(f+'.bin','rb').read();s.new=[];s.nodes={n.get('name'):n for n in s.d['nodes']}
    def acc(s,i):
        a=s.d['accessors'][i]
        if 'arr' in a:return a['arr']
        b=s.d['bufferViews'][a['bufferView']];t=np.dtype(CT[a['componentType']]);n=NC[a['type']];o=b.get('byteOffset',0)+a.get('byteOffset',0);sz=t.itemsize*n;st=b.get('byteStride',sz)
        r=np.frombuffer(s.B,np.uint8,count=st*(a['count']-1)+sz,offset=o);r=np.lib.stride_tricks.as_strided(r,(a['count'],sz),(st,1)).copy().view(t).reshape(a['count'],n)
        if a.get('normalized'):r=r.astype(np.float32)/np.iinfo(t).max
        return r
    def add(s,arr,typ,target=34962,norm=False):
        c={v:k for k,v in CT.items()}[arr.dtype.type];a={'componentType':c,'count':len(arr),'type':typ,'arr':arr,'tgt':target}
        if norm:a['normalized']=True
        if typ=='VEC3' and arr.dtype==np.float32:a['min']=[float(x) for x in arr.min(0)];a['max']=[float(x) for x in arr.max(0)]
        s.d['accessors'].append(a);return len(s.d['accessors'])-1
    def prim(s,name):n=s.nodes[name];return s.d['meshes'][n['mesh']]['primitives']
    def save(s,f):
        import copy;used={}
        def use(i):
            if i not in used:used[i]=len(used)
            return used[i]
        d=copy.copy(s.d);d['meshes']=json.loads(json.dumps(s.d['meshes']))
        for m in d['meshes']:
            for p in m['primitives']:
                p['attributes']={k:use(v) for k,v in p['attributes'].items()};p['indices']=use(p['indices'])
        d['animations']=json.loads(json.dumps(s.d.get('animations',[])))
        for a in d['animations']:
            for q in a['samplers']:q['input']=use(q['input']);q['output']=use(q['output'])
        A=[];BV=[];out=bytearray()
        for i in used:
            a=dict(s.d['accessors'][i]);arr=a.pop('arr',None);t=a.pop('tgt',None)
            if arr is None:
                bv=s.d['bufferViews'][a['bufferView']];n=NC[a['type']]*np.dtype(CT[a['componentType']]).itemsize;st=bv.get('byteStride',n);o=bv.get('byteOffset',0)+a.get('byteOffset',0);raw=s.B[o:o+st*(a['count']-1)+n];b={k:v for k,v in bv.items() if k in('byteStride','target')};a.pop('byteOffset',None)
            else:raw=arr.tobytes();b={'target':t} if t else {}
            while len(out)%4:out.append(0)
            b.update(buffer=0,byteOffset=len(out),byteLength=len(raw));out+=raw;a['bufferView']=len(BV);BV.append(b);A.append(a)
        d['accessors']=A;d['bufferViews']=BV
        if not d['animations']:d.pop('animations')
        d['buffers']=[{'uri':f.replace('\\','/').split('/')[-1]+'.bin','byteLength':len(out)}]
        put(f+'.bin',out);put(f+'.gltf',json.dumps(d,separators=(',',':')).encode())
