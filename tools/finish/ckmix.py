import numpy as np,sys
from PIL import Image
Image.MAX_IMAGE_PIXELS=None;O='../base/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/texture/'
for W in sys.argv[1:]:
    q=.18 if W=='PARTS' else .45   # how much of the baked wear stays: at full strength it was blotches on the door and the walls, worse in the simulator, which sharpens the picture
    op=lambda f:Image.open(f)
    mul=op(f'src/ck_{W}_mul.png').convert('RGB');msk=op(f'src/ck_{W}_mask.png').convert('RGB');A=op(O+f'EMB120_{W}_ALBD.PNG');md=A.mode;al=A.split()[3] if md=='RGBA' else None;A=np.asarray(A.convert('RGB'),np.float32)/255;n=A.shape[0]
    m=np.asarray(mul.resize((n,n),Image.BICUBIC),np.float32)/255;k=np.asarray(msk.resize((n,n),Image.BICUBIC),np.float32)/255
    u=m.min(2)<.995;m=np.where(u[...,None],np.minimum(m/np.median(m[u][::97],0)*.97,1.12),1).astype(np.float32);m=1-(1-m)*q   # keep the approved panel colours: only the variation around them changes
    lum=A.max(2,keepdims=True);e=k[...,:1]*q*(.55 if W=='PARTS' else .30)*(lum<.75);r=(A**2.2*m)**(1/2.2);r=r*(1-e)+e*(np.float32([.56,.55,.52])*.55+A*.45);r=Image.fromarray((np.clip(r,0,1)*255+.5).astype(np.uint8))
    if al:r.putalpha(al)
    r.save(f'texture/EMB120_{W}_ALBD.PNG')
    C=np.asarray(op(O+f'EMB120_{W}_COMP.PNG').convert('RGB'),np.float32)/255;n=C.shape[0];k=np.asarray(msk.resize((n,n)),np.float32)/255
    C=np.stack([C[...,0]*k[...,2],np.clip(C[...,1]+(k[...,1]-.5)*q*(.8 if W=='PARTS' else .7)-(.07 if W=='PARTS' else 0),.12,1),np.maximum(C[...,2],k[...,0]*q*(.35 if W=='PARTS' else .1))],-1);Image.fromarray((np.clip(C,0,1)*255+.5).astype(np.uint8)).save(f'texture/EMB120_{W}_COMP.PNG')
    N=np.asarray(op(O+f'EMB120_{W}_NORM.PNG').convert('RGB'),np.float32)/127.5-1;d=np.asarray(op(f'src/ck_{W}_nrm.png').convert('RGB').resize((n,n)),np.float32)/127.5-1
    lm=np.asarray(op(O+f'EMB120_{W}_ALBD.PNG').convert('L').resize((n,n)),np.float32)[...,None]/255;w=(np.where(lm<.22,.12,.40) if W=='PARTS' else .5);d[...,:2]*=w*q
    N=np.stack([N[...,0]+d[...,0],N[...,1]-d[...,1]*(1),np.maximum(N[...,2],.05)*np.maximum(d[...,2],.05)],-1);N/=np.linalg.norm(N,axis=-1,keepdims=True);Image.fromarray(((N*.5+.5)*255+.5).astype(np.uint8)).save(f'texture/EMB120_{W}_NORM.PNG');print(W,'ok')
