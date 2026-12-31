# The seats' attach nodes (PILOT_0, PILOT_1 of aircraft.cfg) in the outside models too, at the place they have in the cockpit: without them the sim
# has nowhere to seat the pilots in the outside view. Called by final.py on every model; the interior already has them.
import copy,json
def crew(d,interior='pkg/EMB120ER_INTERIOR.gltf'):
    have={n['name'] for n in d['nodes']}
    if 'PILOT_0' in have:return 0
    with open(interior,encoding='utf-8') as f:I=json.load(f)
    s=[n for n in I['nodes'] if n['name'] in('PILOT_0','PILOT_1')];assert len(s)==2,s
    top=I['scenes'][I.get('scene',0)]['nodes']
    for n in s:
        assert I['nodes'].index(n) in top and set(n)<={'name','translation','extensions'},n   # no parent, turn or scale: the place is the airplane's own
        d['nodes'].append(copy.deepcopy(n));d['scenes'][d.get('scene',0)]['nodes'].append(len(d['nodes'])-1)
    return len(s)
if __name__=='__main__':   # python crew51.py <model folder>: the same on finished models, without a full run
    import sys
    for x in('','_LOD1','_LOD2','_LOD3'):
        p=f'{sys.argv[1]}/EMB120ER{x}.gltf'
        with open(p,encoding='utf-8',newline='') as f:d=json.load(f)
        k=crew(d,f'{sys.argv[1]}/EMB120ER_INTERIOR.gltf')
        if k:
            with open(p,'w',encoding='utf-8',newline='') as f:json.dump(d,f,separators=(',',':'))
        print(p,k)
