# 0.8.33: takes the stepped dirt round the cockpit windows off all three paint sheets (it was only off the colour sheet). src/pre33 -> texture
from gl import *
from PIL import Image,ImageDraw,ImageFilter,ImageChops
Image.MAX_IMAGE_PIXELS=None
O='../base/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/texture/'
g=Gltf('pkg/EMB120ER');mk=Image.new('L',(2048,2048));dr=ImageDraw.Draw(mk);inner=Image.new('L',(2048,2048));di=ImageDraw.Draw(inner)
for n in('TRIPO_FUSELAGE','WINDOW_FRAMES'):
    q=g.prim(n)[0];V=g.acc(q['attributes']['POSITION']);UV=g.acc(q['attributes']['TEXCOORD_0']);J=g.acc(q['indices']).reshape(-1,3).astype(int);c=V[J].mean(1)
    for tr in UV[J[(c[:,2]>4.0)&(c[:,2]<6.5)&(c[:,1]>-.05)]]:dr.polygon([tuple(x*2048) for x in tr],fill=255,outline=255)
    for tr in UV[J[(c[:,2]>4.52)&(c[:,2]<6.4)&(c[:,1]>.2)]]:di.polygon([tuple(x*2048) for x in tr],fill=255)
area=mk.filter(ImageFilter.MaxFilter(5));bx=[v/2048 for v in area.getbbox()];print('area',bx)
G=4096;box=lambda S:tuple(int(round(v*S)) for v in bx)
rd=lambda f,m='RGB':np.asarray(Image.open(f).convert(m).resize((G,G),Image.BOX).crop(box(G)),np.float32)
base,og=rd('src/LIVERY_BASE.PNG'),rd(O+'EMB120_LIVERY.PNG')
d=(og.mean(-1)-base.mean(-1))/np.maximum(og.mean(-1),1);a=np.asarray(area.resize((G,G)).crop(box(G)))>0
r=Image.open('src/pre33/EMB120_LIVERY_COMP.PNG').convert('RGB').getchannel(0).resize((G,G),Image.BOX).crop(box(G));sp=np.asarray(r.filter(ImageFilter.MedianFilter(21)),np.float32)-np.asarray(r,np.float32)>18   # specks the baking left along the old patch edges
sp&=np.asarray(inner.resize((G,G)).crop(box(G)))>0;print('specks',int(sp.sum()));spm=Image.fromarray(sp.astype(np.uint8)*255).filter(ImageFilter.MaxFilter(5))
m=Image.fromarray(((d>.055)&a).astype(np.uint8)*255).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MaxFilter(7));m=ImageChops.lighter(m,spm);print('masked',(np.asarray(m)>0).mean().round(4),'of the box')
def fillin(a,hole):
    b=a.copy();k=~hole;b[hole]=a[k].mean(0)
    for h in(32,16,8,4,2,1):
        for _ in range(60):
            c=np.pad(b,((h,h),(h,h),(0,0)),mode='edge');c=(c[2*h:,h:-h]+c[:-2*h,h:-h]+c[h:-h,2*h:]+c[h:-h,:-2*h])/4;b[hole]=c[hole]
    return b
rng=np.random.default_rng(3)
for t in('','_COMP','_NORM'):
    im=np.array(Image.open(f'src/pre33/EMB120_LIVERY{t}.PNG'));S=im.shape[0];x0,y0,x1,y1=box(S);w=x1-x0;h=y1-y0;sm=m.resize((w,h),Image.BILINEAR);sf=np.asarray(sm.filter(ImageFilter.GaussianBlur(max(1,S/2048))),np.float32)[...,None]/255
    k=max(1,S//2048);lo=np.asarray(Image.fromarray(im[y0:y1,x0:x1,:3]).resize((w//k,h//k),Image.BOX),np.float32);hl=np.asarray(m.resize((w//k,h//k),Image.BILINEAR))>0;f=fillin(lo,hl);f=np.stack([np.asarray(Image.fromarray(f[...,c]).resize((w,h),Image.BICUBIC)) for c in range(3)],-1)
    p=im[y0:y1,x0:x1,:3].astype(np.float32);im[y0:y1,x0:x1,:3]=np.clip(p*(1-sf)+f*sf+rng.uniform(-.5,.5,p.shape)*(sf>0),0,255).round();Image.fromarray(im).save(f'texture/EMB120_LIVERY{t}.PNG',compress_level=3);print(t or 'colour',S,im.shape)
