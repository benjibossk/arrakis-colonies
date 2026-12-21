# -*- coding: utf-8 -*-
# Houses, start worlds and travel, from docs/VISION.md
from lib import *
HS=[('HARKONNEN','Giedi Prime','Industrial, dark, hard',RED),
    ('ATREIDES','Caladan','Sea, green, calm start',GREEN),
    ('CORRINO','Kaitain','Palace, politics, Sardaukar',VIOLET),
    ('FREMEN','Arrakis, sietch','Deep desert survival',BLUE),
    ('SMUGGLERS','Arrakis free port','Trade, fast craft  [proposal]',GOLD),
    ('BENE GESSERIT','Wallach IX','Knowledge, influence  [proposal]',WHITE)]
W,H=1600,1000
img=sandbg(W,H,seed=33)
panel(img,(30,30,W-30,200),seed=5)
ptext(img,(70,50),'ONE WORLD PER HOUSE',16,5,GOLD,shadow=(60,30,10))
para(img,(70,130),"The House you pick decides where you spawn. Arrakis is where every House ends up, for the spice.",W-140,10,2,WHITE)
CW,CH,G=440,170,40; M=(W-3*CW-2*G)//2
for i,(h,wd,idea,col) in enumerate(HS):
    r,cc=divmod(i,3); x=M+cc*(CW+G); y=240+r*(CH+40)
    panel(img,(x,y,x+CW,y+CH),seed=50+i,accent=col)
    ptext(img,(x+22,y+20),h,10,2,col)
    ptext(img,(x+22,y+62),'start: '+wd if len(wd)<24 else 'start: '+wd[:22],8,2,WHITE)
    para(img,(x+22,y+100),idea,CW-40,8,2,(200,180,150),lh=26)
# hub
y0=240+2*(CH+40)+10
panel(img,(M,y0,W-M,y0+260),seed=90,accent=GOLD)
ptext(img,(M+30,y0+24),'ARRAKIS, THE COMMON GROUND',12,3,GOLD)
rows=[('Travel by ship: ',"build a craft with Create Aeronautics, leave the surface, jump to another world."),
      ('The Spacing Guild: ',"pay spice for portals and safe routes."),
      ('Without the Guild: ',"flight is free but dangerous (raids, worms, storms)."),
      ('Order of work: ',"Arrakis first, then Caladan and Giedi Prime, then the rest.")]
y=y0+84
for a,b in rows:
    x=rich(img,(M+30,y),[(a,GOLD)],8,2)
    para(img,(x,y),b,W-2*M-60-(x-M-30),8,2,WHITE,lh=26) ; y+=44
img.save(IMG+'worlds.png'); print(img.size)
