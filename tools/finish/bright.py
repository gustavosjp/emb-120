# 0.8.33: the simulator adds its own occlusion, so the baked one is halved; blacks never below what a real black plastic reflects; panel mid tones stay
import numpy as np,sys
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
O='../base/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/texture/'
W=sys.argv[1];ix=np.arange(256,dtype=np.float32)/255;lin=ix**2.2;toe=lambda l:l+.020*np.exp(-l/.05)
im=Image.open(f'src/pre33/EMB120_{W}_ALBD.PNG');al=im.getchannel('A') if im.mode=='RGBA' else None;a=np.asarray(im.convert('RGB'));o=np.asarray(Image.open(O+f'EMB120_{W}_ALBD.PNG').convert('RGB'))
floor=((lin*.88)**(1/2.2)*255).astype(np.uint8);t=np.clip(toe(lin)**(1/2.2)*255+.5,0,255).astype(np.uint8);pad=(a.max(2)==0)&(o.max(2)==0)
r=t[np.maximum(a,floor[o])];r[pad]=0;print(W,'pad %.2f'%pad.mean(),'mean',a[~pad][::50].mean(0).round(1),'->',r[~pad][::50].mean(0).round(1))
v=a[::4,::4].max(2)[~pad[::4,::4]].astype(int);w=r[::4,::4].max(2)[~pad[::4,::4]].astype(int)
for lo,hi in((0,20),(20,40),(40,80),(80,130),(130,256)):
    k=(v>=lo)&(v<hi);print('  tone',lo,hi,'share %.2f'%k.mean(),'shift %+.1f'%(w[k]-v[k]).mean())
q=Image.fromarray(r)
if al:q.putalpha(al)
q.save(f'texture/EMB120_{W}_ALBD.PNG',compress_level=3)
c=np.array(Image.open(f'src/pre33/EMB120_{W}_COMP.PNG').convert('RGB'));R=c[...,0].astype(np.float32);p=(R==0)&np.asarray(Image.fromarray(pad).resize(c.shape[1::-1]));c[...,0]=np.where(p,0,255-(255-R)*.5);print('  AO mean',R[~p].mean().round(),'->',c[...,0][~p].mean().round());Image.fromarray(c).save(f'texture/EMB120_{W}_COMP.PNG',compress_level=3)
