"""Textured isometric render of Structurize blueprints (2x2x2 sub-voxels, Domum Ornamentum textures).
Environment: DUNE_CLIENT_DIR (client with versions/1.21.1/1.21.1.jar), DUNE_MODS (folder of the server mods).
Usage: python -X utf8 bp_iso.py out.png title jar style path1 path2 ...   (sheets: blueprint_sheet.py)"""
import sys,os,io,zipfile,gzip,struct,glob,collections
from PIL import Image,ImageDraw,ImageFont
MODS=os.environ['DUNE_MODS']+'/mods/'
def nbt(b):
    f=io.BytesIO(b); r=f.read
    def u(s): return struct.unpack('>'+s,r(struct.calcsize('>'+s)))[0]
    def st(): return r(u('H')).decode('utf8','replace')
    def p(t):
        if t==1:return u('b')
        if t==2:return u('h')
        if t==3:return u('i')
        if t==4:return u('q')
        if t==5:return u('f')
        if t==6:return u('d')
        if t==7:return r(u('i'))
        if t==8:return st()
        if t==9:
            k=u('b');n=u('i');return [p(k) for _ in range(n)]
        if t==10:
            d={}
            while True:
                k=u('b')
                if k==0:return d
                n=st();d[n]=p(k)
        if t==11:n=u('i');return struct.unpack('>%di'%n,r(4*n))
        if t==12:n=u('i');return struct.unpack('>%dq'%n,r(8*n))
    t=u('b');st();return p(t)
TX={}
for j in [os.environ['DUNE_CLIENT_DIR']+'/versions/1.21.1/1.21.1.jar']+[j for j in glob.glob(MODS+'*.jar') if any(k in j.lower() for k in ('blockui','domum','minecolonies','multipiston','structurize','stylecolonies','dunemm','createdeco'))]:
    z=zipfile.ZipFile(j)
    for n in z.namelist():
        p=n.split('/')
        if n.endswith('.png') and len(p)>4 and p[0]=='assets' and p[2]=='textures' and p[3]=='block': TX.setdefault((p[1],'/'.join(p[4:])[:-4]),(z,n))
BASE={}
for k in TX: BASE.setdefault(k[1].split('/')[-1],k)
SUF=('_slab','_stairs','_wall','_fence_gate','_fence','_trapdoor','_pressure_plate','_button','_pane','_carpet')
SP={'grass_block':'grass_block_top','water':'water_still','lava':'lava_still','chest':'barrel_side','snow':'snow','smooth_sandstone':'sandstone_top','smooth_red_sandstone':'red_sandstone_top','smooth_quartz':'quartz_block_bottom','quartz_block':'quartz_block_side','magma_block':'magma','dried_kelp_block':'dried_kelp_side','smooth_quartz_slab':'quartz_block_bottom','quartz_slab':'quartz_block_side'}
unk=collections.Counter()
def find(n,face):
    ns,b=n.split(':',1) if ':' in n else('minecraft',n)
    b=b.replace('waxed_','').replace('infested_','')
    c=[SP[b]] if b in SP else []
    st=[b]
    for s in SUF:
        if b.endswith(s):
            r=b[:-len(s)]; st+=[r,r+'s',r+'_planks',r+'_block',r.replace('brick','bricks'),r.replace('tile','tiles')]+([r+'_wool'] if s=='_carpet' else [])
            if r in SP:c.append(SP[r])
    if b.endswith('_wood'): st.append(b[:-5]+'_log')
    if b.endswith('_hyphae'): st.append(b[:-7]+'_stem')
    if b.endswith('_bed'): st.append(b[:-4]+'_wool')
    for s in st:
        c+=[s+'_top',s,s+'_side'] if face=='t' else [s+'_side',s,s+'_front',s+'_bottom',s+'_top']
    for x in c:
        for k in((ns,x),('minecraft',x)):
            if k in TX:return k
    for x in c:
        if x in BASE:return BASE[x]
TINT={'leaves':(110,160,70),'grass_block_top':(140,180,90),'vine':(100,150,60),'water_still':(70,110,220),'fern':(110,160,70),'grass':(120,170,80),'lily':(60,130,50)}
tc={}
def tex(n,face):
    k=(n,face)
    if k in tc:return tc[k]
    f=find(n,face)
    if not f: unk[n]+=1; im=Image.new('RGBA',(16,16),(150,140,130,255))
    else:
        im=Image.open(io.BytesIO(TX[f][0].read(TX[f][1]))).convert('RGBA'); w=im.width; im=im.crop((0,0,w,min(w,im.height))).resize((16,16),0)
        for t,c in TINT.items():
            if t in f[1] and 'cherry' not in f[1] and 'azalea' not in f[1]: im=Image.merge('RGBA',[ch.point(lambda v,q=q:v*q//255) for ch,q in zip(im.split()[:3],c)]+[im.split()[3]]);break
        px=[p for p in im.getdata() if p[3]>100] or [(128,128,128,255)]
        a=tuple(sum(p[i] for p in px)//len(px) for i in range(3))
        bg=Image.new('RGBA',(16,16),tuple(v*7//10 for v in a)+(255,)) if 'glass' not in f[1] else Image.new('RGBA',(16,16),tuple(v*9//10 for v in a)+(255,))
        bg.alpha_composite(im); im=bg
    tc[k]=im;return im
S=4 # demi-bloc : losange 16x8, hauteur 8
def warp(t,face,q):
    k=t.crop((q[0]*8,q[1]*8,q[0]*8+8,q[1]*8+8)); o=Image.new('RGBA',(16,16)); O=o.load(); K=k.load()
    for y in range(16):
        for x in range(16):
            X=x+.5;Y=y+.5
            if face=='t': a=(X-8)/2+Y; b=Y-(X-8)/2; a/=1;m=1.0      # losange (8,0)-(16,4)-(8,8)-(0,4)
            elif face=='l':
                if x>=8: continue
                a=X; b=Y-4-X/2; m=.68
            else:
                if x<8: continue
                a=X-8; b=Y-8+(X-8)/2; m=.84
            if 0<=a<8 and 0<=b<8:
                p=K[int(a),int(b)]; O[x,y]=(int(p[0]*m),int(p[1]*m),int(p[2]*m),255)
    return o
sc={}
def spr(mat,face,q):
    k=(mat,face,q)
    if k not in sc:
        n,fr=mat; t=tex(n,face)
        if fr:
            f=tex(fr,face);t=t.copy()
            for r in((0,0,16,3),(0,13,16,16),(0,0,3,16),(13,0,16,16)): t.paste(f.crop(r),r[:2])
        sc[k]=warp(t,face,q)
    return sc[k]
SKIP=('air','torch','lever','button','pressure_plate','rail','tripwire','redstone_wire','structure_void','flower','tulip','poppy','dandelion','banner','sign','ladder','light','barrier','decorationcontroller','chain','cobweb','rope','item_frame','candle','short_grass','bush','fern','blocksubstitution','blocksolidsubstitution','blockfluidsubstitution','tagsubstitution','blockwaypoint','sapling','potted','head','skull','rod')
DIR={'north':(0,-1),'south':(0,1),'west':(-1,0),'east':(1,0)}
def cells(n,p):
    b=n.split(':')[1]; A=[(x,y,z) for x in(0,1) for y in(0,1) for z in(0,1)]
    if b.endswith('slab') or 'slab_compat' in b:
        t=p.get('type','bottom'); return A if t=='double' else [c for c in A if c[1]==(t=='top')]
    if b.endswith('stairs') or 'stairs' in b or b.startswith('shingle'):
        h=p.get('half','bottom')=='top'; dx,dz=DIR.get(p.get('facing','north'),(0,-1)); sh=p.get('shape','straight')
        lx,lz=dz,-dx  # gauche de la direction
        out=[]
        for c in A:
            if (c[1]==1)==h: out.append(c);continue
            X,Z=c[0]*2-1,c[2]*2-1
            f=X*dx+Z*dz>0; l=X*lx+Z*lz>0
            ok={'straight':f,'outer_left':f and l,'outer_right':f and not l,'inner_left':f or l,'inner_right':f or not l}.get(sh,f)
            if ok: out.append(c)
        return out
    if 'trapdoor' in b or b=='panel':
        if p.get('open')=='true':
            dx,dz=DIR.get(p.get('facing','north'),(0,-1)); return [c for c in A if (c[0]*2-1)*dx+(c[2]*2-1)*dz<0]
        return [c for c in A if c[1]==(p.get('half')=='top')]
    if b.endswith('carpet') or b in('snow','rack') : return [c for c in A if c[1]==0]
    if 'door' in b and 'trap' not in b:
        dx,dz=DIR.get(p.get('facing','north'),(0,-1)); return [c for c in A if (c[0]*2-1)*dx+(c[2]*2-1)*dz<0]
    if b.endswith('_bed'): return [c for c in A if c[1]==0]
    if b.endswith('fence') or b.endswith('bars') or b.endswith('pane') or b.endswith('wall') or 'wall_compat' in b or 'fence_' in b:
        # poteau 1 cellule + bras
        s={(0,y,0) for y in(0,1)}
        if p.get('east') not in(None,'false','none'): s|={(1,y,0) for y in(0,1)}
        if p.get('south') not in(None,'false','none'): s|={(0,y,1) for y in(0,1)}
        return list(s)
    return A
def render(jar,style,path,ang=0):
    z=zipfile.ZipFile(jar); n=[n for n in z.namelist() if n.endswith(f'/{style}/{path}.blueprint')][0]
    d=nbt(gzip.decompress(z.read(n))); sx,sy,sz=d['size_x'],d['size_y'],d['size_z']
    h=b''.join(struct.pack('>i',v) for v in d['blocks']); ids=struct.unpack('>%dh'%(len(h)//2),h)[:sx*sy*sz]
    te={(t['x'],t['y'],t['z']):t.get('textureData') for t in d['tile_entities'] if t.get('textureData')}
    pal=d['palette']; V={}
    for i,s in enumerate(ids):
        P=pal[s]; nm=P['Name']; b=nm.split(':')[1]
        if nm.startswith('structurize:') or any(b==k or b.endswith('_'+k) or (len(k)>6 and k in b) for k in SKIP): continue
        x=i%sx; zz=i//sx%sz; y=i//(sx*sz); m=(nm,None)
        T=te.get((x,y,zz))
        if T:
            T={k.split('/')[-1]:v for k,v in T.items()}; o=T.get('oak_planks')
            if 'shingle' in b: m=(T.get('clay') or o or list(T.values())[0],None)
            elif T.get('dark_oak_planks') and 'door' not in b: m=(T['dark_oak_planks'],o)
            else: m=(o or list(T.values())[0],None)
        elif nm.startswith('minecolonies:') and 'hut' in b: m=('minecraft:barrel',None)
        for c in cells(nm,P.get('Properties',{})):
            X,Y,Z=x*2+c[0],y*2+c[1],zz*2+c[2]
            a,bb=2*sx,2*sz
            for _ in range(ang): X,Z=bb-1-Z,X; a,bb=bb,a
            V[(X,Y,Z)]=m
    mx=max(k[0] for k in V)+1; mz=max(k[2] for k in V)+1; my=max(k[1] for k in V)+1
    im=Image.new('RGBA',((mx+mz)*8+16,(mx+mz)*4+my*8+16)); ox=mz*8; oy=my*8
    for (x,y,zz) in sorted(V,key=lambda k:(k[0]+k[2],k[1])):
        m=V[(x,y,zz)]; px=ox+(x-zz)*8-8+8; py=oy+(x+zz)*4-8
        py-=y*8-8
        if (x,y+1,zz) not in V: im.alpha_composite(spr(m,'t',(x%2,zz%2)),(px,py))
        if (x,y,zz+1) not in V: im.alpha_composite(spr(m,'l',(x%2,1-y%2)),(px,py))
        if (x+1,y,zz) not in V: im.alpha_composite(spr(m,'r',(1-zz%2,1-y%2)),(px,py))
    return im.crop(im.getbbox())
if __name__=='__main__':
    out,title,jar,style,*ps=sys.argv[1:]
    ang=0
    if ps[0].startswith('@'): ang=int(ps.pop(0)[1:])
    ims=[render(jar,style,p,ang) for p in ps]
    H=700; ims=[i.resize((max(1,int(i.width*k)),max(1,int(i.height*k))),Image.LANCZOS) for i in ims for k in [min(H/i.height,760/i.width,1)]]
    f=ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf',34); g=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',20)
    W=sum(i.width for i in ims)+30*(len(ims)+1); o=Image.new('RGB',(W,H+110),(226,200,160)); dr=ImageDraw.Draw(o); dr.text((30,12),title,fill=(60,35,15),font=f)
    x=30
    for i,p in zip(ims,ps): o.paste(i,(x,70+H-i.height),i); dr.text((x,H+76),p.split('/')[-1],fill=(60,35,15),font=g); x+=i.width+30
    o.save(out); print(out,o.size,'inconnus:',unk.most_common(8))
