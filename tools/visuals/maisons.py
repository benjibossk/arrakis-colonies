# -*- coding: utf-8 -*-
from lib import *
from ui_style import flag
ban=load('bannieres.png')
bseg=[(30,270),(300,540),(570,810),(840,1080),(1110,1350)]
PENNANTS=['harkonnen','atreides','fremen','corrino','contrebande']
houses=[
 ('HARKONNEN',RED,[(24,22,24),(196,32,40),(110,16,22)],"Giedi Prime","Black stone fort, red banner and chevrons",'hab_harkonnen.png'),
 ('ATREIDES',GREEN,[(20,80,60),(70,170,100),(230,230,220)],"Caladan","White eagle on green, loyal house",'hab_atreides.png'),
 ('FREMEN',BLUE,[(60,130,200),(200,150,70),(222,190,120)],"Arrakis","Desert people, sand and blue outfits",'hab_fremen.png'),
 ('CORRINO',VIOLET,[(90,40,130),(240,200,90),(230,230,220)],"Imperial House","Golden lion on purple, red claws",'hab_corrino.png'),
 ('SMUGGLERS',BROWN,[(70,50,40),(160,110,60),(230,220,200)],"Free traders","Crossed blades on brown",'hab_contrebandiers.png'),
]
CW=290;G=20;M=35;W=M*2+5*CW+4*G;H=800
img=sandbg(W,H,seed=21)
panel(img,(30,24,W-30,130),seed=4)
ptext(img,(60,40),'THE 5 HOUSES',16,4,GOLD,shadow=(60,30,10))
ptext(img,(60,100),"Each House has its colours, banner, flag and inhabitants.",8,2,WHITE)
for i,(n,col,sw,sub,desc,res) in enumerate(houses):
    x=M+i*(CW+G); y=160
    panel(img,(x,y,x+CW,H-30),seed=10+i,accent=col)
    hc=(236,70,70) if col==RED else (150,100,210) if col==VIOLET else (210,150,100) if col==BROWN else col
    nsz=11 if len(n)<12 else 9
    ptext(img,(x+16,y+18),n,nsz,2,hc,w_center=CW-32)
    ptext(img,(x+16,y+54),sub,8,2,(200,180,150),w_center=CW-32)
    b=ban.crop(bseg[i][0]-4,0,bseg[i][1]+4,540) if False else ban.crop((bseg[i][0]-4,0,bseg[i][1]+4,540))
    b=b.resize((int(b.width*0.4),int(b.height*0.4)),Image.NEAREST)
    p=flag('fanion_'+PENNANTS[i]); f=Image.new('RGB',(p.width+4,p.height+4),(222,180,120)); f.paste(p,(2,2),p)
    f=f.resize((f.width*2,f.height*2),Image.NEAREST)
    bx=x+34; frame(img,b,(bx,y+90),accent=col)
    frame(img,f,(x+CW-30-f.width,y+120),accent=col)
    ptext(img,(x+CW-30-f.width-2,y+120+f.height+14),'flag',8,2,(200,180,150))
    # swatches
    sy=y+90+b.height+24
    for k,c in enumerate(sw):
        ImageDraw.Draw(img).rectangle((x+30+k*46,sy,x+30+k*46+36,sy+24),fill=c,outline=(10,9,10),width=3)
    para(img,(x+16,sy+42),desc,CW-32,8,2,WHITE,lh=24,center=True)
    r=load(res).crop((0,0,600,427)); r=fit(r,CW-60,110,'cover')
    frame(img,r,(x+30,y+462),accent=col)
img.save(IMG+'maisons.png'); print(img.size)
