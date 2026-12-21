import sys,colorsys,os
from PIL import Image
src,dst=sys.argv[1],sys.argv[2]
os.makedirs(dst,exist_ok=True)
for n in ['pillager','vindicator','evoker','ravager']:
    im=Image.open(f'{src}/{n}.png').convert('RGBA'); px=im.load()
    for y in range(im.height):
        for x in range(im.width):
            r,g,b,a=px[x,y]
            if a==0: continue
            h,s,v=colorsys.rgb_to_hsv(r/255,g/255,b/255)
            skin = s<0.22 and v>0.45 and n!='ravager' and y<20
            if skin:   # peau blafarde Harkonnen
                L=int(150+v*95); px[x,y]=(L,L,int(L*0.97),a)
            elif s>0.45 and v>0.35 and (h<0.12 or h>0.9):  # accents -> rouge sang
                px[x,y]=(int(120+v*90),int(20+v*20),15,a)
            else:      # armure noire / anthracite
                L=int(12+v*55); px[x,y]=(L,L,int(L*1.05),a)
    im.save(f'{dst}/{n}.png')
