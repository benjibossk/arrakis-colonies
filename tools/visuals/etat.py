# -*- coding: utf-8 -*-
from lib import *
a=load('armure_harkonnen.png').crop((0,0,960,660))
cards=[
 ('fort_bannieres.png',GOLD,'Harkonnen village of Giedi',"23 buildings, 25 inhabitants, ramparts"),
 ('pillards.png',RED,'Harkonnen raiders and Sardaukar',"3D armour: before (base raiders) and after"),
 (a,RED,'Harkonnen 3D armour',"Soldier, archer and captain, by rank"),
 ('drapeaux.png',BLUE,'Banners and flagpoles',"One banner and one flag per House"),
 ('armes.png',GOLD,'Layered 3D weapons',"Rifles, knives and blades modelled in layers"),
 ('maisons_revue.png',GREEN,'Inhabitants by House',"Outfits unique to each of the 5 Houses"),
]
CW,CH,G=470,330,40; M=70
cols=3; rows=2; capH=92
W=M*2+cols*CW+(cols-1)*G
H=250+rows*(CH+capH+70)+20
img=sandbg(W,H,seed=11)
panel(img,(30,30,W-30,210),seed=2)
ptext(img,(70,56),'WHAT IS DONE',16,5,GOLD,shadow=(60,30,10))
para(img,(70,140),"Current state of the project: everything already playable, in game screenshots.",W-200,10,2,WHITE)
for i,(src,col,t,c) in enumerate(cards):
    im=load(src) if isinstance(src,str) else src
    bgc=(222,180,120) if src in('drapeaux.png','armes.png') else (30,26,28)
    im=fit(im,CW,CH,'contain' if src in('pillards.png','maisons_revue.png','drapeaux.png','armes.png') or not isinstance(src,str) else 'cover',bg=bgc)
    r,cc=divmod(i,cols); x=M+cc*(CW+G); y=250+r*(CH+capH+70)
    frame(img,im,(x,y),accent=col)
    box=(x-8,y+CH+22,x+CW+8,y+CH+22+capH)
    tooltip(img,box,[],size=9,scale=2,border=col)
    ptext(img,(x+8,box[1]+14),t if len(t)<30 else t,9,2,col)
    para(img,(x+8,box[1]+46),c,CW-10,8,2,WHITE,lh=24)
img.save(IMG+'etat.png'); print(img.size)
