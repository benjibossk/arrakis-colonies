# -*- coding: utf-8 -*-
from lib import *
PICK=["..#####.....","#########...","....##.##...","....##..##..","....##...##.","....##....#.","....##......","....##......","....##......","....##......"]
CHECK=["..........##","........####","......####..","##..####....","####.##.....","..####......","...##......."]
CHECK=["..........##",".........###","........###.","##.....###..","###...###...",".###.###....","..#####.....","...###......","....#......."]
BRUSH=["#.#.#.#.","bbbbbbbb","#.#.#.#.","aaaaaaaa","#.#.#.#.","cccccccc","#.#.#.#.","........"]
cards=[
 ('Builders',GOLD,'pick',"Buildings, forts and decor for each House"),
 ('Texture artists',BLUE,'brush',"Armour, weapons, inhabitants and banners"),
 ('Java developers',GREEN,'</>',"Mod code, raiders, armour, systems"),
 ('Quests',GOLD,'!',"Scenarios and missions in the Dune universe"),
 ('Translators',VIOLET,'Aa',"Game, docs and quest text"),
 ('Testers',GREEN,'check',"Play co-op, report bugs"),
 ("AI users",RED,'AI',"Your skills and agents are welcome"),
]
W=1600;CW=370;CH=250;G=24;M=(W-4*CW-3*G)//2;H=142+2*CH+G+60
img=sandbg(W,H,seed=31)
panel(img,(30,24,W-30,136),seed=5)
ptext(img,(60,32),'HOW TO HELP',16,4,GOLD,shadow=(60,30,10))
ptext(img,(60,100),"The project is open: everyone can add their stone, whatever their level.",8,2,WHITE)
for i,(t,col,ic,d) in enumerate(cards):
    r,c=divmod(i,4); n=4 if r==0 else 3
    off=0 if r==0 else (CW+G)//2*(4-3)
    x=M+c*(CW+G)+off; y=162+r*(CH+G)
    panel(img,(x,y,x+CW,y+CH),seed=20+i,accent=col)
    # icon tile
    tile=(x+22,y+24,x+22+84,y+24+84); dd=ImageDraw.Draw(img); dd.rectangle(tile,fill=(14,10,16),outline=col,width=3)
    cx,cy=tile[0]+42,tile[1]+42
    if ic=='pick': bitmap(img,(tile[0]+6,tile[1]+14),PICK,(190,190,200),6)
    elif ic=='brush': bitmap(img,(tile[0]+18,tile[1]+18),BRUSH,col,6)
    elif ic=='check': bitmap(img,(tile[0]+14,tile[1]+16),CHECK,GREEN,6)
    else:
        sz=9 if len(ic)<3 else 8; sc=5 if len(ic)<3 else 3
        w,h=measure(ic,16 if len(ic)<3 else 12,4 if len(ic)<3 else 3)
        ptext(img,(cx-w//2,cy-h//2+2),ic,16 if len(ic)<3 else 12,4 if len(ic)<3 else 3,col)
    ptext(img,(x+120,y+34),str(i+1).zfill(2),12,3,col)
    tsz=9
    tc={RED:(236,70,70),VIOLET:(180,120,230),BLUE:(90,160,230)}.get(col,col)
    ptext(img,(x+22,y+126),t,tsz,3,tc)
    para(img,(x+22,y+170),d,CW-44,8,2,WHITE,lh=26)
# 8th slot : tooltip
x=M+3*(CW+G)+0; 
img.save(IMG+'contribuer.png'); print(img.size)
