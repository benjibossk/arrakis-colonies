from lib import *
W,H=1600,500
img=sandbg(W,H,seed=5)
panel(img,(30,30,830,470),seed=7)
x=64
w,_=ptext(img,(x,56),'ARRAKIS',16,6,GOLD,shadow=(60,30,10))
ptext(img,(x,150),'COLONIES',16,6,RED,shadow=(10,0,0))
# underline pixel line
d=ImageDraw.Draw(img); d.rectangle((x,250,x+700,254),fill=OCRE); d.rectangle((x,256,x+700,257),fill=(120,80,40))
para(img,(x,272),"found a colony, build, travel the worlds",730,15,2,WHITE)
para(img,(x,314),"unofficial fan project",730,15,2,(190,170,140))
tooltip(img,(x-6,358,800,456),[
 [('Houses: ',WHITE),('Harkonnen',RED),(' Atreides',GREEN)],
 [('Fremen',BLUE),(' Corrino',VIOLET),(' Smugglers',GOLD),(' Bene Gesserit',WHITE)],
],size=15,scale=2)
cap=fit(load('tour_ships.jpg').crop((40,0,756,396)),670,380,'cover')
frame(img,cap,(880,60))
# badge
tooltip(img,(930,452-0,1500,490),[],size=8,scale=2) if False else None
img.quantize(256,method=Image.Quantize.MAXCOVERAGE,dither=Image.Dither.NONE).save(IMG+'banner.png',optimize=True); print(os.path.getsize(IMG+'banner.png')//1024)
