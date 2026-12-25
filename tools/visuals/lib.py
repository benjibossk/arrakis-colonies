import os, random, numpy as np
from PIL import Image, ImageDraw, ImageFont
IMG=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','docs','img','')
FONT='C:/Windows/Fonts/consolab.ttf'
OCRE=(214,168,98); SAND=(232,196,130); DARK=(24,22,24); STONE=(44,42,46)
RED=(196,32,40); BLUE=(60,130,200); GREEN=(70,170,100); GOLD=(240,200,90); WHITE=(240,232,216); VIOLET=(130,70,170); BROWN=(150,100,60)
_fc={}
def font(sz):
    if sz not in _fc: _fc[sz]=ImageFont.truetype(FONT,sz)
    return _fc[sz]
def measure(s,size=10,scale=2):
    f=font(size); b=f.getbbox(s); return (b[2])*scale, (f.getmetrics()[0]+f.getmetrics()[1])*scale
def ptext(img,xy,s,size=10,scale=2,fill=WHITE,shadow=(0,0,0),w_center=None):
    f=font(size); asc,desc=f.getmetrics(); w=int(f.getlength(s))+2; h=asc+desc+2
    m=Image.new('L',(w,h),0); d=ImageDraw.Draw(m); d.fontmode='1'; d.text((0,0),s,font=f,fill=255)
    m=m.resize((w*scale,h*scale),Image.NEAREST)
    x,y=xy
    if w_center: x=x+(w_center-int(f.getlength(s))*scale)//2
    x=int(x); y=int(y)
    if shadow:
        img.paste(Image.new('RGB',m.size,shadow),(x+scale,y+scale),m)
    img.paste(Image.new('RGB',m.size,fill),(x,y),m)
    return int(f.getlength(s))*scale, h*scale
def wrap(s,width,size,scale):
    out=[];cur=''
    for wd in s.split():
        t=(cur+' '+wd).strip()
        if measure(t,size,scale)[0]<=width: cur=t
        else: out.append(cur);cur=wd
    if cur: out.append(cur)
    return out
def para(img,xy,s,width,size=10,scale=2,fill=WHITE,lh=None,shadow=(0,0,0),center=False):
    x,y=xy; lh=lh or (font(size).getmetrics()[0]+font(size).getmetrics()[1]+3)*scale
    for ln in wrap(s,width,size,scale):
        ptext(img,(x,y),ln,size,scale,fill,shadow,w_center=width if center else None); y+=lh
    return y
def rich(img,xy,parts,size=10,scale=2,shadow=(0,0,0)):
    x,y=xy
    for s,c in parts:
        w,_=ptext(img,(x,y),s,size,scale,c,shadow); x+=w
    return x
def sandbg(W,H,seed=1,sky=((250,222,160),(226,170,96))):
    rnd=np.random.RandomState(seed); P=4; w,h=W//P+1,H//P+1
    a=np.zeros((h,w,3),float)
    for y in range(h):
        t=y/h; a[y,:]=[sky[0][i]*(1-t)+sky[1][i]*t for i in range(3)]
    xs=np.arange(w)
    cols=[(214,160,90),(198,140,74),(178,118,60),(150,92,46)]
    for k,c in enumerate(cols):
        base=h*(0.45+0.14*k); ph=rnd.rand()*6
        ridge=base+ (h*0.07)*np.sin(xs/(18+6*k)+ph)+(h*0.03)*np.sin(xs/(7+2*k)+ph*2)
        for x in range(w):
            y0=int(ridge[x]); a[y0:,x]=c
            # light face
            a[y0:y0+2,x]=np.minimum(255,np.array(c)*1.15)
    a+=rnd.randn(h,w,1)*7
    im=Image.fromarray(np.clip(a,0,255).astype('uint8')).resize((w*P,h*P),Image.NEAREST)
    return im.crop((0,0,W,H))
def stone(W,H,seed=3,base=STONE):
    rnd=np.random.RandomState(seed); P=4; w,h=W//P+1,H//P+1
    a=np.zeros((h,w,3),float); bh=6;bw=12
    for r in range(0,h,bh):
        off=(r//bh%2)*(bw//2)
        for c in range(-bw,w+bw,bw):
            t=rnd.randn()*5
            a[r:r+bh-1,max(0,c+off):max(0,c+off+bw-1)]=np.array(base)+t
            a[r+bh-1:r+bh, :]=np.array(base)*0.55
            if c+off>=0 and c+off<w: a[r:r+bh,c+off]=np.array(base)*0.55
    a+=rnd.randn(h,w,1)*4
    im=Image.fromarray(np.clip(a,0,255).astype('uint8')).resize((w*P,h*P),Image.NEAREST)
    return im.crop((0,0,W,H))
def panel(img,box,seed=3,accent=OCRE):
    x0,y0,x1,y1=box; st=stone(x1-x0,y1-y0,seed)
    d=ImageDraw.Draw(st); w,h=st.size
    d.rectangle((0,0,w-1,h-1),outline=(10,9,10),width=4)
    d.rectangle((4,4,w-5,h-5),outline=accent,width=2)
    d.rectangle((6,6,w-7,h-7),outline=(10,9,10),width=2)
    sh=Image.new('RGB',(w,h),(0,0,0)); 
    img.paste(Image.new('RGB',(w,h),(60,36,20)),(x0+8,y0+8)); img.paste(st,(x0,y0))
def frame(img,im,xy,accent=OCRE):
    x,y=xy; w,h=im.size
    ImageDraw.Draw(img).rectangle((x+8,y+8,x+w+16,y+h+16),fill=(70,42,24))
    ImageDraw.Draw(img).rectangle((x-8,y-8,x+w+7,y+h+7),fill=(12,10,12))
    ImageDraw.Draw(img).rectangle((x-6,y-6,x+w+5,y+h+5),outline=accent,width=3)
    img.paste(im,(x,y))
def fit(im,w,h,mode='cover',bg=(16,14,16)):
    r=max(w/im.width,h/im.height) if mode=='cover' else min(w/im.width,h/im.height)
    n=im.resize((max(1,round(im.width*r)),max(1,round(im.height*r))),Image.LANCZOS)
    if mode=='cover':
        l=(n.width-w)//2;t=(n.height-h)//2; return n.crop((l,t,l+w,t+h))
    c=Image.new('RGB',(w,h),bg); c.paste(n,((w-n.width)//2,(h-n.height)//2)); return c
def load(n): return Image.open(IMG+n).convert('RGB')
def tooltip(img,box,lines,size=10,scale=2,border=OCRE):
    x0,y0,x1,y1=box; d=ImageDraw.Draw(img)
    d.rectangle(box,fill=(14,10,16)); d.rectangle((x0+2,y0+2,x1-2,y1-2),outline=border,width=3)
    d.rectangle((x0+6,y0+6,x1-6,y1-6),outline=(60,40,30),width=2)
    y=y0+16
    for parts in lines:
        if isinstance(parts,str): parts=[(parts,WHITE)]
        rich(img,(x0+18,y),parts,size,scale); y+=(font(size).getmetrics()[0]+font(size).getmetrics()[1]+5)*scale
def bitmap(img,xy,rows,col,scale=4):
    x,y=xy; d=ImageDraw.Draw(img)
    for j,r in enumerate(rows):
        for i,ch in enumerate(r):
            if ch!='.':
                c=col if ch=='#' else {'a':GOLD,'b':RED,'c':WHITE,'d':(120,80,40)}.get(ch,col)
                d.rectangle((x+i*scale,y+j*scale,x+(i+1)*scale-1,y+(j+1)*scale-1),fill=c)
