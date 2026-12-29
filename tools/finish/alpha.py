# paint sheets as drawn by generate-livery.mjs: colour with the window cut-outs in the alpha; gloss and relief at the same time (the base keeps the relief with DirectX green, these models use OpenGL's)
from PIL import Image;import numpy as np,shutil
Image.MAX_IMAGE_PIXELS=None;O='../base/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/texture/'
shutil.copy(O+'EMB120_LIVERY.PNG','texture/EMB120_LIVERY.PNG')
for k in('COMP','NORM'):
    x=np.array(Image.open(O+f'EMB120_LIVERY_{k}.PNG').convert('RGB'))
    if k=='NORM':x[...,1]=255-x[...,1]
    Image.fromarray(x).save(f'texture/EMB120_LIVERY_{k}.PNG')
