# keep the window cut-outs and put back the original wherever the bake left a dead pixel
from PIL import Image,ImageFilter;import numpy as np
Image.MAX_IMAGE_PIXELS=None;O='../base/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/texture/'
o=Image.open(O+'EMB120_LIVERY.PNG');a=o.split()[3];m=Image.open('src/LIVERY_MUL.png').convert('RGB');mm=np.asarray(m).copy();bad=mm.max(2)<40
B=Image.fromarray((bad*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3));mm[np.asarray(B)>0]=255;print('dead pixels',bad.sum());M=np.asarray(Image.fromarray(mm).resize(o.size,Image.BICUBIC));x=np.asarray(o.convert('RGB'));r=np.empty_like(x)
for y in range(0,x.shape[0],1024):r[y:y+1024]=np.clip(((x[y:y+1024]/255.)**2.2*(M[y:y+1024]/255.))**(1/2.2)*255+.5,0,255)   # the bake is linear light
D=np.asarray(Image.open('src/LIVERY_DUST.png').convert('L').resize(o.size,Image.BICUBIC),np.float32)[...,None]/255
for y in range(0,x.shape[0],1024):e=D[y:y+1024];r[y:y+1024]=r[y:y+1024]*(1-e)+np.float32([134,128,118])*e+.5   # dust, bugs and scuffs on the rubber boots
n=Image.fromarray(r);n.putalpha(a);n.save('texture/EMB120_LIVERY.PNG',compress_level=3)
for k in('COMP','NORM'):
    c=Image.open(f'texture/EMB120_LIVERY_{k}.PNG').convert('RGB');o=np.asarray(Image.open(O+f'EMB120_LIVERY_{k}.PNG').convert('RGB').resize(c.size));x=np.asarray(c).copy();b=(x[...,1]<8) if k=='COMP' else x[...,2]<140
    b=(np.asarray(Image.fromarray((b*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)))>0)|(np.asarray(B.resize(c.size))>0);x[b]=o[b];print(k,b.sum());Image.fromarray(x).save(f'texture/EMB120_LIVERY_{k}.PNG')
