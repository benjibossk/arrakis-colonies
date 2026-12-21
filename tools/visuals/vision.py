# -*- coding: utf-8 -*-
# Pillars and core loop, from docs/VISION.md
from lib import *
P=[('1','CO-OP FIRST','Shared colony and team. Solo works too. PvE only.',BLUE),
   ('2','COLONY LOOP','MineColonies is the spine: citizens, guards, tribute.',GOLD),
   ('3','HOUSE IDENTITY','The House changes look, buildings, skills, quests.',RED),
   ('4','MACHINES, FLIGHT','Create for spice, water, power. Aeronautics for craft.',OCRE),
   ('5','SEVERAL WORLDS','Arrakis is home. Other worlds by ship and Guild.',VIOLET),
   ('6','MINECRAFT DUNE','Same themes, built from Minecraft rules.',GREEN),
   ('7','PEOPLE FIRST','AI saves time. It never replaces real artists.',WHITE)]
LOOP=['Survive','Found colony','Gather spice','Tribute, trade','Unlock','Defend','Build craft','New world','House quest']
W,H=1600,1130
img=sandbg(W,H,seed=21)
panel(img,(30,30,W-30,215),seed=4)
ptext(img,(70,52),'THE VISION',16,5,GOLD,shadow=(60,30,10))
para(img,(70,132),"Found a colony for a Great House on Arrakis, grow it, build machines and craft, and travel between the worlds of Dune, the Minecraft way.",W-140,10,2,WHITE)
CW,CH,G=360,215,40; M=(W-4*CW-3*G)//2
for i,(n,t,c,col) in enumerate(P):
    r,cc=divmod(i,4); x=M+cc*(CW+G)
    if r==1: x=M+(CW+G)//2+cc*(CW+G)
    y=250+r*(CH+36)
    panel(img,(x,y,x+CW,y+CH),seed=10+i,accent=col)
    ptext(img,(x+22,y+22),n,16,3,col)
    ptext(img,(x+80,y+30),t,9,2,col)
    para(img,(x+22,y+96),c,CW-44,8,2,WHITE,lh=26)
ptext(img,(M,760),'THE LOOP',16,4,GOLD,shadow=(60,30,10))
bw,bh,g=250,78,32; per=5
for i,s in enumerate(LOOP):
    r,cc=divmod(i,per); n=per if r==0 else len(LOOP)-per
    tot=n*bw+(n-1)*g; x0=(W-tot)//2; x=x0+cc*(bw+g); y=830+r*130
    col=GOLD if i not in(7,8) else VIOLET
    panel(img,(x,y,x+bw,y+bh),seed=30+i,accent=col)
    ptext(img,(x,y+28),s,8,2,WHITE,w_center=bw)
    if cc<n-1:
        ptext(img,(x+bw+4,y+22),'>',16,3,OCRE)
ptext(img,(W-440,1048),'then back to the colony',8,2,(190,170,140))
img.save(IMG+'vision.png'); print(img.size)
