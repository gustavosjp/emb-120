"""Cuts the renders of render.py to the sizes of the SDK page: python tools/thumbs/cut.py assets/thumbnail [tag of the renders]"""
import os,sys
from PIL import Image,ImageDraw,ImageFilter
import numpy as np
T=sys.argv[1];G=sys.argv[2] if len(sys.argv)>2 else 'th';os.makedirs(T,exist_ok=True);o=lambda k:Image.open(f'build/thumbs/out/jan-{G}-{k}.png').convert('RGBA')
def back(W,H):   # studio: grey blue wall, light horizon, floor
    y=np.linspace(0,1,H)[:,None];x=np.linspace(-1,1,W)[None];t=np.array([[122,132,160],[150,168,205],[84,106,150]],float)
    h=.45;a=np.clip(y/h,0,1)[...,None]**2;b=np.clip((y-h)/(1-h),0,1)[...,None]**.6
    c=np.where((y<h)[...,None],t[0]*(1-a)+t[1]*a,t[1]*(1-b)+t[2]*b);c=np.broadcast_to(c,(H,W,3))*(1-.28*(x**2)[...,None]);return Image.fromarray(c.clip(0,255).astype('uint8')).convert('RGBA')
g=o('g');W,H=g.size;b=back(W,H);b.alpha_composite(g);full=b
save=lambda im,n,**k:(im.save(f'{T}/{n}',**k),print(n,im.size,im.mode))
save(full.convert('RGB').resize((720,344),Image.LANCZOS),'thumbnail.png')
def fit(im,W,H,m):
    im=im.crop(im.getbbox());r=min((W-2*m)/im.width,(H-2*m)/im.height);im=im.resize((round(im.width*r),round(im.height*r)),Image.LANCZOS);c=Image.new('RGBA',(W,H));c.alpha_composite(im,((W-im.width)//2,(H-im.height)//2));return c
save(fit(o('f'),830,260,4),'thumbnail_button.png');save(fit(o('s'),930,340,20),'thumbnail_side.png')
def wide(w,h,n):
    r=w/h;hh=round(W/r);y=max(0,min(H-hh,round(H*.53-hh/2)));save(full.crop((0,y,W,y+hh)).convert('RGB').resize((w,h),Image.LANCZOS),n,quality=92)
wide(1618,582,'thumbnail.JPG');wide(600,216,'thumbnail_small.JPG')
