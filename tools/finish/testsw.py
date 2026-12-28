"""Test switch of the emergency supply (nose compartment): click volumes instead of thin plates, names, sound, lamps that also work if the instruments are asleep.
Reads src/pre39c/EMB120ER.xml; run before pack.sh."""
import numpy as np,re
from gl import Gltf
g=Gltf('pkg/EMB120ER');d=g.d
J=np.array([[0,2,1],[1,2,3],[4,5,6],[5,7,6],[0,1,4],[1,5,4],[2,6,3],[3,6,7],[0,4,2],[2,4,6],[1,3,5],[3,7,5]])
def box(n,a,b):
    a,b=np.array(a,float),np.array(b,float);B=np.array([[(a,b)[i>>k&1][k] for k in range(3)] for i in range(8)],np.float32);T=B[J];N=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);J2=np.where(((N*(T.mean(1)-(a+b)/2)).sum(1)<0)[:,None],J[:,::-1],J);c=B-(a+b)/2
    q=g.prim(n)[0];q['attributes']={'POSITION':g.add(B,'VEC3'),'NORMAL':g.add((c/np.linalg.norm(c,axis=1,keepdims=True)).astype(np.float32),'VEC3'),'TEXCOORD_0':g.add(np.full((8,2),.5,np.float32),'VEC2')};q['indices']=g.add(J2.reshape(-1,1).astype(np.uint32),'SCALAR',34963)
box('ELEC_BAY_EPS_HIT_TEST',(.668,-.668,6.398),(.730,-.575,6.452));box('ELEC_BAY_EPS_HIT_CELLS',(.668,-.546,6.376),(.730,-.470,6.442))
# the six breakers keep their plates: seen from the side, deeper volumes take each other's clicks
g.save('pkg/EMB120ER')
x=open('src/pre39c/EMB120ER.xml',encoding='utf-8',newline='').read();nl='\r\n' if '\r\n' in x else '\n'
def sub(a,b,n=1):
    global x
    assert x.count(a)==n,(a,x.count(a));x=x.replace(a,b)
TST='(L:EMB120_SW_EPST_T, number) 0 &gt; (E:SIMULATION TIME, second) (L:EMB120_SW_EPST_T, number) - 5 &lt; and'
ASLEEP=f'(L:EMB120_EPS_V, number) 1 &lt; {TST} and'   # with the instruments awake the test never reads below 17 V
for v in('27','25','24','20'):
    o=f'(L:EMB120_EPS_V, number) {v} &gt;= 5 *';sub(o,o if int(v)>24 else f'(L:EMB120_EPS_V, number) {v} &gt;= {ASLEEP} or 5 *')
sub('(L:EMB120_EPS_HEAT, bool) 5 *',f'(L:EMB120_EPS_HEAT, bool) {ASLEEP} or 5 *')
sub('(E:SIMULATION TIME, second) (&gt;L:EMB120_SW_EPST_T, number) }','(E:SIMULATION TIME, second) (&gt;L:EMB120_SW_EPST_T, number) 3 (&gt;L:EMB120_SND_EXT, number) }')
sub('(L:EMB120_SW_EPSC, number) ! (&gt;L:EMB120_SW_EPSC, number) }','(L:EMB120_SW_EPSC, number) ! (&gt;L:EMB120_SW_EPSC, number) 3 (&gt;L:EMB120_SND_EXT, number) }')
L=dict(ELEC_BAY_EPS_LEVER='EMERGENCY POWER SUPPLY: TEST',ELEC_BAY_EPS_DIPS='EMERGENCY POWER SUPPLY: CELL TEST',**{f'ELEC_BAY_CB_{i+1}':'CIRCUIT BREAKER: '+t for i,t in enumerate(('DOOR EXT PWR','BATT','BATT EMER CNTOR','EXT PWR CONTROL','HOT BATT BUS','DOOR CNTOR BATT'))})
for n,t in L.items():
    h=f'\t\t\t\t<HIGHLIGHT_NODE_ID>{n}</HIGHLIGHT_NODE_ID>';sub(h,f'\t\t\t\t<TOOLTIPID>{t}</TOOLTIPID>{nl}\t\t\t\t<TOOLTIP_TITLE>{t}</TOOLTIP_TITLE>{nl}{h}')
m=re.search(r'\t\t<Component ID="EpsTESTClick".*?</Component>\r?\n',x,re.S);x=x.replace(m[0],m[0]+m[0].replace('EpsTESTClick','EpsLeverClick').replace('Node="ELEC_BAY_EPS_HIT_TEST"','Node="ELEC_BAY_EPS_LEVER"'))
open('pkg/EMB120ER.xml','w',encoding='utf-8',newline='').write(x);import xml.dom.minidom as M;M.parseString(x.encode());print('ok')
