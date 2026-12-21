import glob, sys
from PIL import Image, ImageDraw, ImageFont
R='refs/raw/'
def F(s,b=False): return ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf' if b else 'C:/Windows/Fonts/segoeui.ttf', s)
def sheet(title, groups, out, cw=440, ch=260, cols=4):
    rows=sum((len(f)+cols-1)//cols for _,f in groups)
    H=100+len(groups)*50+rows*(ch+12)+20; W=30*2+cols*cw+(cols-1)*12
    im=Image.new('RGB',(W,H),(32,27,23)); d=ImageDraw.Draw(im)
    d.text((30,22),title,font=F(40,True),fill=(240,222,190)); y=90
    for lab,files in groups:
        d.text((30,y),lab,font=F(18,True),fill=(230,190,120)); y+=34
        for i,f in enumerate(files):
            try: p=Image.open(f).convert('RGB')
            except Exception: continue
            p.thumbnail((cw,ch)); x=30+(i%cols)*(cw+12)
            if i and i%cols==0: y+=ch+12
            im.paste(p,(x+(cw-p.width)//2,y+(ch-p.height)//2))
        y+=ch+28
    im.crop((0,0,W,y)).save(out); print(out,im.size)
g=lambda p: sorted(glob.glob(R+p))
sheet('ORNITHOPTÈRE — références',[('Films (Dune 2021 / Part Two)',g('film_Ornithopter_*')),('Builds Minecraft Create Aeronautics existants',g('dune-ornithopter-*'))],'shots/refs-ornithopter.png')
sheet('MOISSONNEUSE — références',[('Films (Dune 2021 / Part Two)',g('film_Harvester_*'))],'shots/refs-harvester.png')
sheet('PORTEUR — références',[('Films (Dune 2021 / Part Two)',g('film_Carryall_*')),('Dirigeables Create Aeronautics (ballons / enveloppes)',[f for i,f in enumerate(g('air_*')) if i not in (1,8)][:12])],'shots/refs-carryall.png')
