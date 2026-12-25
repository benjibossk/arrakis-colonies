# -*- coding: utf-8 -*-
from lib import *
ROBOT=["...#...#...","...#...#...",".#########.","#..#####..#","#.#.###.#.#","#.#######.#","#..#####..#",".#########.","..##...##..","..##...##.."]
W,H=1600,320
img=sandbg(W,H,seed=44)
panel(img,(30,24,W-30,H-24),seed=9,accent=RED)
d=ImageDraw.Draw(img)
tile=(70,64,70+170,64+170); d.rectangle(tile,fill=(14,10,16),outline=RED,width=4)
bitmap(img,(tile[0]+30,tile[1]+30),[r.replace('#','#') for r in ROBOT],(236,70,70),10)
ptext(img,(280,60),"AI USERS",21,3,(236,70,70),shadow=(60,10,10))
ptext(img,(280,128),"Your skills and agents are welcome",16,2,GOLD)
lines=["Generate structures, textures, quests and translations",
       "Share your skills and agents in the repository",
       "Every contribution is reviewed before merging"]
for i,l in enumerate(lines):
    y=180+i*36
    d.rectangle((282,y+6,294,y+18),fill=GOLD)
    ptext(img,(312,y),l,15,2,WHITE)
img.quantize(256,method=Image.Quantize.MAXCOVERAGE,dither=Image.Dither.NONE).save(IMG+'ia.png',optimize=True); print(img.size)
