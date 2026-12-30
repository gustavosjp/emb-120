# Click areas and names of the controls: run after patch_ck.py / patch_ext.py. Writes pkg/*.gltf again and pkg/EMB120ER*.xml.
import shutil,html
for a,b in(('i2','EMB120ER_INTERIOR'),('e3','EMB120ER')):
    for q in('gltf','bin'):shutil.copy(f'src/{a}.{q}',f'pkg/{b}.{q}')
exec(open('hits.py').read());f32=lambda a:np.ascontiguousarray(a,np.float32)
def idx(I,n):I=I.reshape(-1,1);return I.astype(np.uint16 if n<65536 else np.uint32)
M='../base/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/model/'
N={}
def nm(s):
    for l in s.strip().split('\n'):
        k,v=l.split('=',1);N[k.strip()]=v.strip()
nm('''INV1=INVERTER 1
INV2=INVERTER 2
VSEL=AC VOLTMETER SELECTOR
AUXG1=AUX GEN 1: OFF / ON / RESET
AUXG2=AUX GEN 2: OFF / ON / RESET
TIE1=BUS TIE 1
TIE2=BUS TIE 2
GEN1=GEN 1: OFF / ON / RESET
GEN2=GEN 2: OFF / ON / RESET
EMERG=ELECTRICAL EMERGENCY
EMERG_LID=ELECTRICAL EMERGENCY guard
SELECT=POWER SELECT: EXT PWR / OFF / BATT
ALARM=ALARM LIGHTS: DIM / BRT / TEST
NOSMK=NO SMOKING: OFF / AUTO / ON
BELTS=FASTEN BELTS
CKPT=COCKPIT LIGHTS
CABLT=CABIN LIGHTS: OFF / DIM / BRT
EMLT=EMERGENCY LIGHTS: OFF / ARM / ON
LDG1=LANDING LIGHT 1
LDG2=LANDING LIGHT 2
TAXI=TAXI LIGHTS
NAV=NAVIGATION LIGHTS
BCN=BEACON
STRB=STROBE LIGHTS
INSP=WING INSPECTION LIGHTS
LOGO=LOGO LIGHTS
APUSOV=APU FUEL SHUT-OFF: OPEN / CLOSE / EXTG
APUSOV_LID=APU FUEL SHUT-OFF guard
PMP_LF=LEFT FUEL PUMP, FRONT
PMP_LR=LEFT FUEL PUMP, REAR
PMP_RR=RIGHT FUEL PUMP, REAR
PMP_RF=RIGHT FUEL PUMP, FRONT
XFEED=FUEL CROSSFEED
FTHR1=ELECTRIC FEATHER 1
FTHR2=ELECTRIC FEATHER 2
FTHR1_LID=ELECTRIC FEATHER 1 guard
FTHR2_LID=ELECTRIC FEATHER 2 guard
AFTHR=AUTOFEATHER
AFT1=AUTOFEATHER TEST 1
AFT2=AUTOFEATHER TEST 2
PSYNC=PROPELLER SYNCHRONIZER
EEC1=EEC 1
EEC2=EEC 2
START1=START 1: ABORT / OFF / START
START2=START 2: ABORT / OFF / START
IGN1=IGNITION 1: OFF / AUTO / ON
IGN2=IGNITION 2: OFF / AUTO / ON
RUD1=RUDDER POWER 1
RUD2=RUDDER POWER 2
ASK_O=ANTISKID, OUTBOARD
ASK_I=ANTISKID, INBOARD
HYD1=GREEN HYDRAULIC ELECTRIC PUMP: OFF / AUTO / ON
HYD2=BLUE HYDRAULIC ELECTRIC PUMP: OFF / AUTO / ON
FLPOVR_LID=FLAP OVERRIDE guard
FLPOVR_O=FLAP OVERRIDE, OUTBOARD
FLPOVR_N=FLAP OVERRIDE, NACELLE
FLPOVR_I=FLAP OVERRIDE, INBOARD
LETMR=LEADING EDGE DEICING TIMER
LEHVY=LEADING EDGE DEICING: LIGHT / HEAVY
PRTMR=PROPELLER DEICING TIMER
PRCOLD=PROPELLER DEICING: NORM / COLD
INL1=ENGINE AIR INLET DEICING 1
INL2=ENGINE AIR INLET DEICING 2
MON=DEICING MONITOR
TAT=TAT PROBE HEATING
PIT1=PITOT/STATIC HEATING 1
PIT2=PITOT/STATIC HEATING 2
PITX=PITOT/STATIC HEATING AUX
SLIP=SIDESLIP SENSOR HEATING
AOA1=AOA SENSOR HEATING, LEFT
AOA2=AOA SENSOR HEATING, RIGHT
WSH1=WINDSHIELD HEATING, LEFT
WSH2=WINDSHIELD HEATING, RIGHT
WSTEST=WINDSHIELD HEATING TEST
SMKDET=SMOKE DETECTION
WIP1=WINDSHIELD WIPER, LEFT
WIP2=WINDSHIELD WIPER, RIGHT
TEMP1=COCKPIT TEMPERATURE
TEMP2=CABIN TEMPERATURE
TMODE1=COCKPIT TEMPERATURE MODE
TMODE2=CABIN TEMPERATURE MODE: CAB AT / MAN / AUTO
WSDEF=WINDSHIELD DEFOG
GASP=GASPER: OFF / AUTO / MIX
RECIRC1=RECIRCULATION FAN 1
RECIRC2=RECIRCULATION FAN 2
PACK1=PACK 1
PACK2=PACK 2
BLD1=BLEED 1
BLD2=BLEED 2
XBLD=CROSS BLEED
RAM=RAM AIR INLET
BATTT=BATTERY TEMPERATURE TEST
ICETEST=ICE DETECTOR TEST
BRKT_O=BRAKE TEST, OUTBOARD
BRKT_I=BRAKE TEST, INBOARD
SLPS1=SECONDARY LOW PITCH STOP TEST 1
SLPS2=SECONDARY LOW PITCH STOP TEST 2
NPOS1=NP OVERSPEED TEST 1
NPOS2=NP OVERSPEED TEST 2
PAUX1=PROPELLER AUXILIARY PUMP 1
PAUX2=PROPELLER AUXILIARY PUMP 2
APU_SW_MASTER=APU MASTER: OFF / ON / START
APU_STOP=APU STOP
APU_SW_GEN=APU GENERATOR
APU_SW_BLEED=APU BLEED''')
O={}
def on(s):
    for l in s.strip().split('\n'):
        k,v=l.split('=',1);O[k.strip()]=v.strip()
on(r'''AIL_DISC_HIT=AILERON DISCONNECT
ELEV_DISC_HIT=ELEVATOR DISCONNECT
AIL_TRIM_HIT=AILERON TRIM
RUD_TRIM_HIT=RUDDER TRIM
ALARM_CANCEL=ALARM CANCEL
TOT_FCTN_HIT=FUEL TOTALIZER, FCTN: FUEL USED / FUEL REMAINING
TOT_KNOB_HIT=FUEL TOTALIZER, PULL TO SET: hold 3 s / turn
ALT_KNOB_HIT=SET ALTITUDE
AP_DN_HIT=AUTOPILOT PITCH WHEEL, DOWN
AP_UP_HIT=AUTOPILOT PITCH WHEEL, UP
AP_ENG_HIT=AUTOPILOT ENGAGE
AP_YAW_HIT=YAW DAMPER ENGAGE
AP_HB_HIT=HALF BANK
AP_SR_HIT=SOFT RIDE
AP_TURN_KNOB=AUTOPILOT TURN
GA_HIT_1=GO-AROUND
GA_HIT_2=GO-AROUND
AP_XFR[LR]_HIT=AUTOPILOT TRANSFER
ATD_CALL_[LR]=ATTENDANT CALL
CAB_CALL_[LR]=CABIN CALL
ATTMON_HIT=ATTITUDE MONITOR TEST
BAG_TEST_HIT=BAGGAGE SMOKE TEST
BKB_HIT_[UD]=BACK-UP BATTERY: OFF / ARM / TEST
CAT2_HIT_[12]=CAT 2
CKPT_DOOR_MESH=COCKPIT DOOR
DCP_(HIT_CRS1P|KNOB_CRS1)=COURSE 1
DCP_(HIT_CRS2P|KNOB_CRS2)=COURSE 2
DCP_(HIT_HDGP|KNOB_HDG)=HEADING
DCP_HIT_CTL[12]=COURSE TRANSFER
DCP_HIT_ET[12]=ELAPSED TIME
DCP_HIT_NAV[12]=NAV DATA
DOWN_LOCK_REL=LANDING GEAR DOWN LOCK RELEASE
FEATHER_STOP_HIT=FEATHER / FUEL CUT-OFF STOP
FF_GUARD_MESH=GEAR ELECTRICAL OVERRIDE guard
FF_SW_MESH=GEAR ELECTRICAL OVERRIDE: NORMAL / DOORS / GEAR DOORS
FF_LID_MESH=EMERGENCY GEAR EXTENSION compartment
FF_LEVER_MESH=FREE FALL LEVER (stowed)
FF_(SOCK|LEV)_SEL_MESH=FREE FALL SELECTOR: NORMAL / EMERGENCY
FF_(SOCK|LEV)_NOSE_MESH=FREE FALL, NOSE GEAR
FF_(SOCK|LEV)_L_MESH=FREE FALL, LEFT GEAR
FF_(SOCK|LEV)_R_MESH=FREE FALL, RIGHT GEAR
FIRE_HANDLE_1_HIT=ENGINE 1 FIRE HANDLE
FIRE_HANDLE_2_HIT=ENGINE 2 FIRE HANDLE
FLP_BIT_HIT=FLAP COMPUTER TEST
FLP_BRT_HIT=FLAP COMPUTER BRIGHTNESS
FLP_CFD_HIT=FLAP COMPUTER CONFIRM
FLP_RST_HIT=FLAP COMPUTER RESET
GPWS_TEST_HIT=GPWS TEST
GS_INH_HIT=GLIDESLOPE INHIBIT
LAMP_TEST_GEAR_[AB]=LANDING GEAR LIGHTS TEST
LAMP_TEST_GLARE=LAMP TEST
LS_TEST_HIT=LOW SPEED ALARM TEST
LT_CHART_[LR]_HIT=CHART LIGHT
LT_FLOOD_[LR]_HIT=FLOOD LIGHT
LT_MAP_[LR]_HIT=MAP LIGHT
LT_PANEL_[LR]_HIT=PANEL LIGHTS
PANEL_LT_HIT=OVERHEAD PANEL LIGHTS
MASK_TEST_[LR]_HIT=OXYGEN MASK TEST
MASTER_ACK_C[LR]=MASTER CAUTION
MASTER_ACK_W[LR]=MASTER WARNING
MIC_VOL_HIT=MICROPHONE VOLUME
O2_FLOW_HIT=OXYGEN FLOW
O2_PRESS_HIT=OXYGEN PRESS TO TEST
PARK_BRAKE_HIT=EMERGENCY / PARKING BRAKE
PAX_OXY_HIT=PASSENGER OXYGEN
PRESS_ALT_HIT=CABIN ALTITUDE
PRESS_DN_HIT=MANUAL CABIN PRESSURE, DOWN
PRESS_UP_HIT=MANUAL CABIN PRESSURE, UP
PRESS_RATE_HIT=CABIN RATE
PRESS_SYS_HIT_[UD]=PRESSURIZATION SYSTEM
RM_HIT_E=RADIO MASTER, EMERGENCY
RM_HIT_N=RADIO MASTER, NORMAL
SIDE_WIN_L_HIT=CAPTAIN SIDE WINDOW
SIDE_WIN_R_HIT=FIRST OFFICER SIDE WINDOW
STALL_TEST_1=STALL WARNING TEST 1
STALL_TEST_2=STALL WARNING TEST 2
SW_ATTX[12]_HIT=ATTITUDE TRANSFER
SW_COMP[12]_[UD]_HIT=EFIS COMPOSITE: EADI / OFF / EHSI
SW_DEVLIN[12]_HIT=DEVIATION: LINEAR / ANGULAR
SW_DSPX[12]_HIT=DISPLAY TRANSFER
SW_HDGX[12]_HIT=HEADING TRANSFER
SW_HOT_MIC_HIT=HOT MICROPHONE
SW_O2_MASK_HIT=OXYGEN MASK
SW_O2_TEST_HIT=OXYGEN TEST
SW_SPKR_HIT=SPEAKER
YK_[LR]_APDISC=AUTOPILOT DISCONNECT
YK_[LR]_APSYNC=AUTOPILOT SYNC
YK_[LR]_TRIM_D=PITCH TRIM, NOSE UP
YK_[LR]_TRIM_U=PITCH TRIM, NOSE DOWN
POWER_LEVER_1=POWER LEVER 1
POWER_LEVER_2=POWER LEVER 2
CONDITION_LEVER_1=CONDITION LEVER 1
CONDITION_LEVER_2=CONDITION LEVER 2
FLAP_LEVER=FLAP LEVER
GEAR_LEVER=LANDING GEAR LEVER
GUST_LOCK=GUST LOCK
CB_PANEL_X=''')
CB=json.load(open('src/cb.json'))
def title(node):
    b=re.sub(r'_TEX$','',node)
    if b.startswith('CB_') and b[3:] in CB:return 'CB '+b[3:]+': '+CB[b[3:]]
    if b.startswith('FMC_KEY_'):return 'FMC key '+b[8:].replace('_',' ')
    if b.startswith('MFD_HIT_'):return 'MFD '+b[8:].replace('_',' ')
    if b.startswith('OH_'):
        k=b[3:]
        for q in(k,re.sub('_[UD]$','',k)):
            if q in N:return N[q]
    for k,v in O.items():
        if re.fullmatch(k,b):return v
no=[nd for _,nd in click if not title(nd)];print('without a name:',no)
def tip(nd,t='\t\t\t\t'):
    s=html.escape(title(nd) or '',quote=False);return f'<TOOLTIPID>{s}</TOOLTIPID>\n{t}<TOOLTIP_TITLE>{s}</TOOLTIP_TITLE>' if s else ''
# ---- geometry
hb=next(i for i,m in enumerate(d['materials']) if 'Hitbox' in m['name'])
def setmesh(p,P_,I_):
    P_=f32(P_);nn=np.zeros_like(P_);T=P_[I_];fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])
    for k in range(3):np.add.at(nn,I_[:,k],fn)
    nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-12);keep={k:v for k,v in p.items() if k not in('attributes','indices')};p.clear();p.update(keep)
    p['attributes']={'POSITION':g.add(P_,'VEC3'),'NORMAL':g.add(f32(nn),'VEC3'),'TEXCOORD_0':g.add(f32(np.zeros((len(P_),2))),'VEC2')};p['indices']=g.add(idx(I_,len(P_)),'SCALAR',34963)
def tube(o,a,prof,seg=10):
    a=a/np.linalg.norm(a);u=np.cross(a,[1.,0,0]);u=u/np.linalg.norm(u) if np.linalg.norm(u)>.1 else np.array([0,1.,0]);v=np.cross(a,u);t=np.linspace(0,2*np.pi,seg,endpoint=False);P_=[o+a*h+r*(np.cos(x)*u+np.sin(x)*v) for h,r in prof for x in t];I_=[]
    for k in range(len(prof)-1):
        for q in range(seg):A,B=k*seg+q,k*seg+(q+1)%seg;I_+=[[A,B,A+seg],[B,B+seg,A+seg]]
    return np.array(P_),np.array(I_)
pads=grips=knobs=0;GR=[]
ROT={'VSEL','EEC1','EEC2','SMKDET','WIP1','WIP2','TEMP1','TEMP2','PACK1','PACK2'}
def hitnodes(key):return [k for k in H if re.fullmatch(key+r'(_[UD])?(_HIT)?',k)]
jobs=[(n['name'],n['name'][:-5]) for n in d['nodes'] if re.match(r'(OV_|APU_SW_|RM_SW_|EFS_).*_MESH$',n.get('name','')) and 'mesh' in n]
for mesh,b in jobs:
    if b.startswith('EFS_'):q=re.match(r'EFS_(\w+)_(\d)$',b);hs=[k for k in H if re.fullmatch(rf'SW_{q[1]}{q[2]}(_[UD])?_HIT',k)];key=None
    elif b.startswith('RM_SW_'):hs=['RM_HIT_'+b[6:]]
    elif b.startswith('APU_SW_'):hs=[k for k in H if re.fullmatch('OH_'+b+'(_[UD])?',k)]
    else:hs=[k for k in H if re.fullmatch('OH_'+b[3:]+'(_[UD])?',k)]
    if not hs:continue
    if b.endswith('_LID'):
        pp=[]
        for q in d['meshes'][d['nodes'][ix[mesh]]['mesh']]['primitives']:pr={'material':hb};setmesh(pr,g.acc(q['attributes']['POSITION']).astype(float),g.acc(q['indices']).reshape(-1,3).astype(int));pp.append(pr)
        d['meshes'].append({'name':b+'_GRIP','primitives':pp});d['nodes'].append({'name':b+'_GRIP','mesh':len(d['meshes'])-1,'translation':[0,0,0]});d['nodes'][ix[mesh]].setdefault('children',[]).append(len(d['nodes'])-1);GR.append((b+'_GRIP',hs));grips+=1;continue
    mi=ix[mesh];piv=world(mi,np.zeros((1,3)))[0];v=tri(mi).reshape(-1,3)-piv
    box=H[hs[0]];fn=np.cross(box[:,1]-box[:,0],box[:,2]-box[:,0]);fn/=np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-15);out=v[np.linalg.norm(v,axis=1)>.5*np.linalg.norm(v,axis=1).max()].mean(0);nrm=fn[(fn@out).argmax()];top=(v@nrm).max()
    rot=b.startswith('OV_') and b[3:] in ROT
    for h in hs:
        n=d['nodes'][ix[h]];p=d['meshes'][n['mesh']]['primitives'][0];a=g.acc(p['attributes']['POSITION']).astype(float);w=world(ix[h],a);sh=w-a;I_=g.acc(p['indices']).reshape(-1,3).astype(int);r=w-piv
        if rot:
            e=np.cross(nrm,[1.,0,0]);e/=np.linalg.norm(e);rr=np.hypot(v[:,0],v@e);hh=v@nrm;lo=(r@nrm).min();cut=np.linspace(max(hh.min(),0),top,6);prof=[(lo,None)]
            # profile of the drawn knob; the narrow way of a bar-shaped one counts for half, so that its corner does not hide the next knob
            for z0,z1 in zip(cut[:-1],cut[1:]):
                m=(hh>=z0-1e-6)&(hh<=z1+1e-6)
                if m.any():prof.append((z1,rr[m].max()*(.86 if b[3:] in('WIP1','WIP2','EEC1','EEC2') else .985)))
            prof[0]=(lo,prof[1][1]);prof[-1]=(top+.0003,prof[-1][1]);s=np.sign(r[:,0].mean()) or 1;t=np.linspace(-np.pi/2,np.pi/2,9);ring=lambda k:[np.array([s*np.cos(x)*k,0,0])+np.sin(x)*k*e for x in t];Q=[q+piv+nrm*z for z,k in prof for q in ring(k)];J=[];K=len(prof)-1
            for c in range(K):
                for k in range(9):q=(k+1)%9;A=c*9;J+=[[A+k,A+q,A+k+9],[A+q,A+q+9,A+k+9]]
            for k in range(1,8):J+=[[K*9,K*9+k,K*9+1+k]]
            setmesh(p,np.array(Q)-sh[0],np.array(J));knobs+=1
        else:
            hgt=r@nrm;w2=w-np.outer(np.maximum(hgt-.005,0),nrm);setmesh(p,w2-sh,I_);pads+=1
    if not rot:
        i=par[mi];L=np.linalg.norm(v,axis=1).max();ax=v[np.linalg.norm(v,axis=1)>.93*L].mean(0)
        # local frame of the moving pivot: its rest rotation is undone
        Rw=np.stack([world(i,np.eye(3)[k:k+1])[0]-world(i,np.zeros((1,3)))[0] for k in range(3)],1);r_=max(.003,np.abs(np.delete(v@np.stack([np.cross(nrm,[1.,0,0]),np.array([1.,0,0])],1),[],0))[:,1].max()+.0003);P_,I_=tube(np.zeros(3),Rw.T@ax,[(0,.0032),(L*.5,.0034),(L*.9,r_),(L+.0012,r_*.7),(L+.0013,.0002)])
        pr={'material':hb};d['meshes'].append({'name':b+'_GRIP','primitives':[pr]});setmesh(pr,P_,I_);d['nodes'].append({'name':b+'_GRIP','mesh':len(d['meshes'])-1,'translation':[0,0,0]});d['nodes'][i].setdefault('children',[]).append(len(d['nodes'])-1);GR.append((b+'_GRIP',sorted(hs)));grips+=1
for k in('BATTT','ICETEST','BRKT_O','BRKT_I','SLPS1','SLPS2','NPOS1','NPOS2','PAUX1','PAUX2'):
    h='OH_'+k
    if h not in ix:continue
    n=d['nodes'][ix[h]];p=d['meshes'][n['mesh']]['primitives'][0];a=g.acc(p['attributes']['POSITION']).astype(float);w=world(ix[h],a);c=w-w.mean(0);nn=np.linalg.svd(c)[2];zz=[c@q for q in nn];q=nn[int(np.argmin([abs(abs(o@np.array([0,-1,-.3]))-1) for o in nn]))];q=q if q[1]<0 else -q;hh=c@q;w2=w-np.outer(np.maximum(hh-hh.min()-.008,0),q);setmesh(p,w2-(w-a),g.acc(p['indices']).reshape(-1,3).astype(int));pads+=1
print('pads',pads,'grips',grips,'half knobs',knobs)
# ---- behaviours
comp=lambda k:re.search(r'\t\t<Component ID="[^"]+" Node="%s">\s*<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">\s*<LEFT_SINGLE_CODE>(.*?)</LEFT_SINGLE_CODE>\s*</UseTemplate>\s*</Component>'%re.escape(k),x,re.S)
code={k:comp(k)[1] for _,k in click if comp(k)};add=[]
def both(k,mine,up,dn):   # a half of a switch or knob: click = its own step, wheel = one step either way; same thing in both interaction modes
    ev=lambda first:f"(M:Event) '{first}' scmi 0 == if{{ {mine} }} els{{ (M:Event) 'WheelUp' scmi 0 == if{{ {up} }} els{{ (M:Event) 'WheelDown' scmi 0 == if{{ {dn} }} }} }}"
    return f'\t\t<Component ID="{k}" Node="{k}">\n\t\t\t<UseTemplate Name="ASOBO_GT_MouseRect">\n\t\t\t\t{tip(k)}\n\t\t\t\t<CURSOR>Hand</CURSOR>\n\t\t\t\t<DISABLE_INTERACTION_LOCK>True</DISABLE_INTERACTION_LOCK>\n\t\t\t\t<MOUSEFLAGS_DEFAULT_IM>LeftSingle+WheelUp+WheelDown</MOUSEFLAGS_DEFAULT_IM>\n\t\t\t\t<MOUSEFLAGS_DRAG_IM>Lock+WheelUp+WheelDown</MOUSEFLAGS_DRAG_IM>\n\t\t\t\t<CALLBACKCODE_DEFAULT_IM>{ev("LeftSingle")}</CALLBACKCODE_DEFAULT_IM>\n\t\t\t\t<CALLBACKCODE_DRAG_IM>{ev("Lock")}</CALLBACKCODE_DRAG_IM>\n\t\t\t</UseTemplate>\n\t\t</Component>'
for nd,hs in GR:
    t=hs[0]
    if len(hs)==1:add.append(f'\t\t<Component ID="{nd}" Node="{nd}">\n\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">\n\t\t\t\t{tip(t)}\n\t\t\t\t<LEFT_SINGLE_CODE>{code[t]}</LEFT_SINGLE_CODE>\n\t\t\t</UseTemplate>\n\t\t</Component>')
    else:
        D,U=hs;ax='X' if 'WSTEST' in nd else 'Y';R=f'(M:Relative{ax})';u_,d_=code[U],code[D]
        # legacy: click above or below the middle of the handle. Modern: drag it, or click it without dragging, same halves. Wheel in both.
        W=lambda rest:f"(M:Event) 'WheelUp' scmi 0 == if{{ {u_} }} els{{ (M:Event) 'WheelDown' scmi 0 == if{{ {d_} }} els{{ {rest} }} }}"
        leg=W(f"(M:Event) 'LeftSingle' scmi 0 == if{{ {R} 0 &gt; if{{ {u_} }} els{{ {d_} }} }}")
        mod=W(f"(M:Event) 'Lock' scmi 0 == if{{ {R} (&gt;O:_Start) {R} (&gt;O:_Last) 0 (&gt;O:_Moved) }} els{{ (M:Event) 'LeftDrag' scmi 0 == if{{ {R} (O:_Last) - abs 0.05 &gt; if{{ 1 (&gt;O:_Moved) {R} (O:_Last) - 0 &gt; if{{ {R} (&gt;O:_Last) {u_} }} els{{ {R} (&gt;O:_Last) {d_} }} }} }} els{{ (M:Event) 'Unlock' scmi 0 == (O:_Moved) 0 == and if{{ (O:_Start) 0 &gt; if{{ {u_} }} els{{ {d_} }} }} }} }}")
        add.append(f'\t\t<Component ID="{nd}" Node="{nd}">\n\t\t\t<UseTemplate Name="ASOBO_GT_MouseRect">\n\t\t\t\t{tip(t)}\n\t\t\t\t<CURSOR>Hand</CURSOR>\n\t\t\t\t<MOUSEFLAGS_DEFAULT_IM>LeftSingle+WheelUp+WheelDown</MOUSEFLAGS_DEFAULT_IM>\n\t\t\t\t<MOUSEFLAGS_DRAG_IM>LeftAll+WheelUp+WheelDown+Lock+Unlock</MOUSEFLAGS_DRAG_IM>\n\t\t\t\t<CALLBACKCODE_DEFAULT_IM>{leg}</CALLBACKCODE_DEFAULT_IM>\n\t\t\t\t<CALLBACKCODE_DRAG_IM>{mod}</CALLBACKCODE_DRAG_IM>\n\t\t\t</UseTemplate>\n\t\t</Component>')
y=x;pairs=0
for k in list(code):
    m=re.fullmatch(r'(.*_)([UD])(_HIT)?',k)
    if not m or not k.startswith(('OH_','SW_COMP','BKB_','PRESS_SYS')):continue
    u,q=m[1]+'U'+(m[3] or ''),m[1]+'D'+(m[3] or '')
    if u in code and q in code:c=comp(k)[0];y=y.replace(c,both(k,code[k],code[u],code[q]),1);pairs+=1
def named(m):
    b=m[0];nd=re.search(r'Node="([^"]+)"',b)[1]
    if 'TOOLTIPID' in b or not title(nd):return b
    return re.sub(r'(<UseTemplate Name="ASOBO_GT_Interaction_[^"]+">)\s*',lambda q:q[1]+'\n\t\t\t\t'+tip(nd)+'\n\t\t\t\t',b,count=1)
y=re.sub(r'<Component ID="[^"]+" Node="[^"]+">(?:(?!</Component>).)*</Component>',lambda m:named(m) if 'ASOBO_GT_Interaction_' in m[0] else m[0],y,flags=re.S)
i=y.index('\t\t<Component ID="OH_');y=y[:i]+'\n'.join(add)+'\n'+open('seat.xml').read()+y[i:]
g.save('pkg/EMB120ER_INTERIOR');open('pkg/EMB120ER_INTERIOR.xml','w',encoding='utf-8',newline='').write(y);print('halves with wheel',pairs,'grip components',len(add),'names',y.count('<TOOLTIPID>'))
# ---- outside: the lever of the hydraulic compartment gets a volume of its own, and the wall behind it does the same
z=open(M+'EMB120ER.xml',encoding='utf-8').read();h=Gltf('pkg/EMB120ER');g=h;d=h.d
if not any(n['name']=='HYD_LEVER_HIT' for n in d['nodes']):
    hm=next(i for i,m in enumerate(d['materials']) if m['name']=='EMB120_ExtHitbox');a,b=np.array([-.86,-.56,6.135]),np.array([-.60,-.27,6.32]);P_=np.array([[(a,b)[i>>k&1][k] for k in range(3)] for i in range(8)]);I_=np.array([[0,2,1],[1,2,3],[4,5,6],[5,7,6],[0,1,4],[1,5,4],[2,6,3],[3,6,7],[0,4,2],[2,4,6],[1,3,5],[3,7,5]]);pr={'material':hm};d['meshes'].append({'name':'HYD_LEVER_HIT','primitives':[pr]});setmesh(pr,P_,I_);d['nodes'].append({'name':'HYD_LEVER_HIT','mesh':len(d['meshes'])-1,'translation':[0,0,0]});d['scenes'][0]['nodes'].append(len(d['nodes'])-1);h.save('pkg/EMB120ER')
LV='(L:EMB120_GEAR_DOOR_VALVE, bool) ! (&gt;L:EMB120_GEAR_DOOR_VALVE, bool) 1 (&gt;L:EMB120_SND_EXT, number)'
OPEN='(A:SIM ON GROUND, bool) (A:GROUND VELOCITY, knots) 1 &lt; and if{ 1 (&gt;L:EMB120_HYD_HATCH, bool) 1 (&gt;L:EMB120_SND_EXT, number) }'
def hyd(node,cid):return f'\t\t<Component ID="{cid}" Node="{node}">\n\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">\n\t\t\t\t<TOOLTIPID>GEAR DOORS GROUND VALVE: OPERATION / MAINTENANCE</TOOLTIPID>\n\t\t\t\t<TOOLTIP_TITLE>GEAR DOORS GROUND VALVE: OPERATION / MAINTENANCE</TOOLTIP_TITLE>\n\t\t\t\t<HIGHLIGHT_NODE_ID>HYD_LEVER_YELLOW</HIGHLIGHT_NODE_ID>\n\t\t\t\t<LEFT_SINGLE_CODE>(L:EMB120_HYD_HATCH, bool) if{{ {LV} }} els{{ {OPEN} }}</LEFT_SINGLE_CODE>\n\t\t\t</UseTemplate>\n\t\t</Component>'
for nd in('HYD_BAY_WALL','HYD_BAY_LIME','HYD_LEVER_YELLOW','HYD_LEVER_BLACK','HYD_LEVER_PIN'):
    z,k=re.subn(r'\t\t<Component ID="([^"]+)" Node="%s">(?:(?!</Component>).)*Interaction(?:(?!</Component>).)*</Component>'%nd,lambda m:hyd(nd,m[1])+('\n'+hyd('HYD_LEVER_HIT','HydLeverHit') if nd=='HYD_LEVER_PIN' else ''),z,flags=re.S);assert k==1,(nd,k)
open('pkg/EMB120ER.xml','w',encoding='utf-8',newline='').write(z)
