"""Repeint les pillards MineColonies : barbares -> Harkonnen, norrois -> Sardaukar, et renomme les textes fr/en.
usage : pillards_dune.py <dossier textures+lang d'origine> <kubejs/assets/minecolonies> [...]"""
import sys,os,json,random
from PIL import Image
src,outs=sys.argv[1],sys.argv[2:]
R=random.Random(7)
def h(c): return tuple(int(c[i:i+2],16) for i in(0,2,4))
def sh(c,k): return tuple(max(0,min(255,int(v*k))) for v in c)
class T:
    def __init__(s,w,ht,im=None): s.i=im or Image.new('RGBA',(w,ht),(0,0,0,0)); s.p=s.i.load()
    def px(s,x,y,c,n=.05):
        if 0<=x<s.i.width and 0<=y<s.i.height: s.p[x,y]=(0,0,0,0) if c is None else sh(c,1+R.uniform(-n,n))+(255,)
    def rect(s,x,y,w,ht,c,n=.05):
        for a in range(x,x+w):
            for b in range(y,y+ht): s.px(a,b,c,n)
    def box(s,u,v,w,ht,d,c):
        """remplit les 6 faces, plus clair en haut, bords ombrés ; rend l'origine des faces"""
        F=dict(top=(u+d,v,w,d),bot=(u+d+w,v,w,d),right=(u,v+d,d,ht),front=(u+d,v+d,w,ht),left=(u+d+w,v+d,d,ht),back=(u+2*d+w,v+d,w,ht))
        for n,(x,y,fw,fh) in F.items():
            for a in range(fw):
                for b in range(fh):
                    k={'top':1.15,'bot':.6}.get(n,1.08-.3*b/fh)
                    if n not in('top','bot') and a in(0,fw-1): k*=.86
                    s.px(x+a,y+b,None if c is None else sh(c,k))
        return F
    def art(s,f,rows,pal,y0=0):
        for b,r in enumerate(rows):
            for a,ch in enumerate(r):
                if ch!='.': s.px(f[0]+a,f[1]+y0+b,pal[ch],.03)
def bande(t,F,y,c,ht=1):
    for n in('right','front','left','back'):
        x,yy,w,_=F[n]; t.rect(x,yy+y,w,ht,c)

# ---------- Harkonnen : armure noire a plaques, rouge sang ----------
N,G,A,RO,RV,PE,OM=map(h,('26262b','3d3d45','6a6a74','8e1b1b','e0301e','d9cfc6','a89c95'))
P={'n':N,'k':h('121215'),'g':G,'a':A,'r':RO,'v':RV,'p':PE,'o':OM,'w':h('f2ece6')}
def harko(chef):
    t=T(64,32)
    H=t.box(0,0,8,8,8,PE)
    if chef:   # crane chauve et pale, yeux cernes, col haut
        t.art(H['front'],["pppppppp","pppppppp","pppppppp","oooppooo","pkwppwkp","pppoOppp".replace('O','o'),"ppkooopp".replace('ko','oo'),"pppppppp"],P)
        for n in('right','left','back'):
            x,y,w,_=H[n]; t.rect(x,y+6,w,2,h('1a1a1e'))
        t.rect(H['front'][0],H['front'][1]+7,8,1,h('1a1a1e'))
    else:      # casque ferme : visiere rouge, crete, grille
        h2=t.box(0,0,8,8,8,N)
        C=t.box(32,0,8,8,8,None)
        t.art(h2['front'],["nnggggnn","ngnaangn","kkkaakkk","kvvkkvvk","gkkaakkg","ngkkkkgn","ngkgkgkn","nngkkgnn"],P)
        for n in('right','left'):
            t.art(h2[n],["nnnggnnn","nnggggnn","nggaaggn","ngakkagn","ngakkagn","nggaaggn","nnggggnn","kkkkkkkk"],P)
        t.art(h2['back'],["nnnaannn","nngaagnn","nngaagnn","ngkkkkgn","nggggggn","ngkkkkgn","nggggggn","kkkkkkkk"],P)
        t.rect(h2['top'][0]+3,h2['top'][1],2,8,A)
        # arete en relief sur la couche externe
        t.rect(C['top'][0]+3,C['top'][1],2,8,G); t.rect(C['back'][0]+3,C['back'][1],2,4,G); t.rect(C['front'][0]+3,C['front'][1],2,2,G)
        for n in('right','left','front','back'):
            x,y,w,_=C[n]; t.rect(x,y+7,w,1,G)
    B=t.box(16,16,8,12,4,N)
    pl="aggrrgga" if chef else "agggggga"
    t.art(B['front'],[pl,"gaarraag" if chef else "gaakkaag","gnnggnng","kgggaggk".replace('gggagg','gaggag'),"nkggggkn","ngkkkkgn","nnggggnn","nkkkkkkn","rrraarrr","kkkaakkk","ngnrrngn","ngnrrngn"],P)
    t.art(B['back'],["agggggga","gankknag","gankknag","gnnkknng","ngnkkngn","ngnggngn","nnkggknn","nkkkkkkn","rrrrrrrr","kkkkkkkk","ngnnnngn","ngnnnngn"],P)
    for n in('right','left'): t.art(B[n],["gggg","nggn","kkkk","ngng","kkkk","ngng","kkkk","nnnn","rrrr","kkkk","nggn","nggn"],P)
    M=t.box(40,16,4,12,4,N)
    bande(t,M,0,A); bande(t,M,1,G,2); bande(t,M,3,RO); bande(t,M,4,h('121215')); bande(t,M,7,A); bande(t,M,8,G,2); bande(t,M,10,h('121215'),2)
    t.rect(*M['top'],RO if chef else G)
    L=t.box(0,16,4,12,4,N)
    bande(t,L,4,A); bande(t,L,5,G); bande(t,L,6,h('121215')); bande(t,L,8,G,3); bande(t,L,11,h('121215')); t.rect(L['front'][0]+1,L['front'][1]+8,2,3,A)
    return t.i

# ---------- Sardaukar : combinaison ivoire, visiere sombre, or terni ----------
I,I2,GR,SO,OR,VI=map(h,('d8d4c8','b3aea1','7d7a72','35343a','b08a3c','15161c'))
Q={'i':I,'j':I2,'g':GR,'s':SO,'o':OR,'v':VI,'b':h('4a5668'),'h':h('8fa3b8')}
def casque(t,var=0):
    F=t.box(0,0,8,8,8,I)
    t.art(F['front'],["iijooj ii".replace(' ','')[:8],"ijssssji","jsvvvvsj","jvvhbvvj","jvvbvvvj","jsvvvvsj","ijggggji","jggssggj"],Q)
    for n in('right','left'): t.art(F[n],["iiiiiiii","ijjjjjji","ijiiiiji","ijiggiji","ijiggiji","ijiiiiji","jjjjjjjj","ggssssgg"],Q)
    t.art(F['back'],["iiiiiiii","iijjjjii","ijjggjji","ijgssgji","ijgssgji","ijjggjji","jjjjjjjj","ggssssgg"],Q)
    t.rect(F['top'][0]+3,F['top'][1],2,8,OR if var else I2)
def corps(t,bras_g,jambe_g,or_=False):
    B=t.box(16,16,8,12,4,I)
    k='o' if or_ else 'j'
    t.art(B['front'],["ggssssgg","iijssjii","ijijjiji","ij"+k*4+"ji","iijjjjii","jiijjiij","gjiiiijg","sggggggs","ssoooos s".replace(' ','')[:8],"sggssggs","iijggjii","iijggjii"],Q)
    t.art(B['back'],["ggssssgg","ijggggji","ijgssgji","ijgssgji","ijggggji","iijjjjii","jiiiiiij","sggggggs","ssssssss","sggggggs","iijiijii","iijiijii"],Q)
    for n in('right','left'): t.art(B[n],["gggg","ijji","ijji","jggj","ijji","jggj","ijji","sggs","ssss","sggs","ijji","ijji"],Q)
    for u,v in {(40,16),bras_g}:
        M=t.box(u,v,4,12,4,I); t.rect(*M['top'],I2)
        bande(t,M,2,OR if or_ else GR); bande(t,M,5,GR); bande(t,M,6,I2); bande(t,M,8,SO); bande(t,M,9,GR); bande(t,M,10,SO,2)
    for u,v in {(0,16),jambe_g}:
        L=t.box(u,v,4,12,4,I)
        bande(t,L,4,GR); bande(t,L,5,I2); bande(t,L,6,GR); bande(t,L,8,SO,4); t.rect(L['front'][0]+1,L['front'][1]+4,2,2,OR if or_ else I2)
def remap(t,x0,y0,x1,y1,sombre,clair):
    for x in range(x0,min(x1,t.i.width)):
        for y in range(y0,min(y1,t.i.height)):
            r,g,b,a=t.p[x,y]
            if a>20:
                k=(r*.3+g*.59+b*.11)/255; k=min(1,k*1.25)
                t.p[x,y]=tuple(int(s+(c-s)*k) for s,c in zip(sombre,clair))+(255,)
def efface(t,x,y,w,ht): t.rect(x,y,w,ht,None)
def archer(n):
    t=T(0,0,Image.open(f'{src}/norsemen_archer{n}.png').convert('RGBA'))
    for u,v,w,ht,d in((32,0,9,9,8),(16,32,8,12,4),(75,32,8,12,4),(40,32,4,12,4),(48,48,4,12,4),(0,32,4,12,4),(0,48,4,12,4)):
        if (u,v)==(32,0): efface(t,32,0,26,16)
        else: t.box(u,v,w,ht,d,None)
    remap(t,56,0,124,25,sh(SO,.8),GR)             # cape courte gris ardoise
    t.box(59,25,9,9,8,None)                        # capuche -> supprimee, casque nu
    remap(t,74,44,124,64,SO,I2)                    # carquois
    casque(t); corps(t,(32,48),(16,48)); return t.i
def vierge(n):
    t=T(0,0,Image.open(f'{src}/norsemen_shieldmaiden{n}.png').convert('RGBA'))
    efface(t,32,0,32,16)
    for u,v in((16,32),): t.box(u,v,8,12,4,None)
    for u,v in((40,32),(48,48),(0,32),(0,48)): t.box(u,v,4,12,4,None)
    for u,v,w,ht,d in((67,11,9,6,6),(67,0,8,6,5)):   # jupe : lames verticales, ourlet sombre
        F=t.box(u,v,w,ht,d,I)
        for k in('right','front','left','back'):
            x,y,fw,_=F[k]
            for a in range(2,fw,3): t.rect(x+a,y,1,ht-1,GR)
            t.rect(x,y+ht-1,fw,1,SO)
    efface(t,66,48,28,16)                          # poitrine en relief
    # bouclier : face ivoire frappee du sceau, revers sombre
    for u in(67,94):
        t.box(u,26,1,12,12,SO)
        for fx in(u,u+13):
            for a in range(12):
                for b in range(12):
                    d=((a-5.5)**2+(b-5.5)**2)**.5
                    c=SO if a in(0,11) or b in(0,11) else OR if d<1.8 or 3.6<d<4.6 else I if (a+b)%5 else I2
                    if min(a,11-a)+min(b,11-b)<2: c=None
                    t.px(fx+a,38+b,c)
    casque(t,n==2); corps(t,(32,48),(16,48)); return t.i
def chefn():
    t=T(0,0,Image.open(f'{src}/norsemen_chief.png').convert('RGBA'))
    remap(t,64,0,128,14,h('5a431a'),h('e6c878'))   # ceinturon dore
    efface(t,56,14,33,22)                          # barbe
    efface(t,0,49,22,15)                           # cornes
    efface(t,89,42,37,21); efface(t,45,36,12,10)   # heaume a cornes retire : casque peint dessous
    remap(t,58,42,89,64,h('241012'),h('7c2a26'))   # cape pourpre sombre
    remap(t,0,36,45,49,SO,OR); remap(t,22,49,58,64,SO,OR)
    efface(t,0,32,128,32); efface(t,64,0,64,64)     # fourrure, ceinturon, cape viking : le relief 3D les remplace
    casque(t,1); corps(t,(40,16),(0,16),True); return t.i

TX={'barbarian1':harko(False),'barbarianchief1':harko(True),'norsemen_archer1':archer(1),'norsemen_archer2':archer(2),
    'norsemen_shieldmaiden1':vierge(1),'norsemen_shieldmaiden2':vierge(2),'norsemen_chief':chefn()}

# ---------- textes ----------
NOM={'fr_fr':{'barbarian':'Soldat Harkonnen','archerbarbarian':'Tireur Harkonnen','chiefbarbarian':'Officier Harkonnen','shieldmaiden':'Garde Sardaukar','norsemenarcher':'Tireur Sardaukar','norsemenchief':'Bashar Sardaukar'},
     'en_us':{'barbarian':'Harkonnen Trooper','archerbarbarian':'Harkonnen Marksman','chiefbarbarian':'Harkonnen Officer','shieldmaiden':'Sardaukar Guard','norsemenarcher':'Sardaukar Marksman','norsemenchief':'Sardaukar Bashar'}}
MORT={'fr_fr':'%s a été abattu par : ','en_us':'%s was slain by: '}
OEUF={'barbarian':'barbarian','barbarcher':'archerbarbarian','barbarchief':'chiefbarbarian','barbarianchief':'chiefbarbarian','norsemenarcher':'norsemenarcher','norsemenchief':'norsemenchief','shieldmaiden':'shieldmaiden'}
FIN={'fr_fr':{'barbarian':["Les Harkonnen venus de %s ont été écrasés.","Les Harkonnen venus de %s se sont brisés sur vos défenses.","Les Harkonnen venus de %s battent en retraite. Le Baron ne l'oubliera pas."],
 'norsemen':["Les Sardaukar venus de %s sont tombés. L'Empereur niera tout.","Les Sardaukar venus de %s ont combattu jusqu'au dernier.","Les Sardaukar venus de %s ont été vaincus. Peu de mondes peuvent en dire autant."]},
 'en_us':{'barbarian':["The Harkonnen from the %s have been crushed.","The Harkonnen from the %s broke against your defenses.","The Harkonnen from the %s are retreating. The Baron will remember this."],
 'norsemen':["The Sardaukar from the %s have fallen. The Emperor will deny everything.","The Sardaukar from the %s fought to the last man.","The Sardaukar from the %s were defeated. Few worlds can say as much."]}}
LG={}
for l in NOM:
    o=json.load(open(f'{src}/{l}.json',encoding='utf8')); d={}
    for k in o:
        b=k.split('.')[-1]; c=b[4:] if b.startswith('camp') else b
        if k.startswith('entity.') and c in NOM[l]: d[k]=NOM[l][c]
        elif k.startswith('death.attack.entity.minecolonies.') and c in NOM[l]: d[k]=MORT[l]+NOM[l][c]
        elif k.startswith('item.minecolonies.') and b.endswith('egg') and b[:-3] in OEUF: d[k]=("Œuf : " if l=='fr_fr' else "Spawn Egg: ")+NOM[l][OEUF[b[:-3]]]
        elif '.raid.end.' in k and (b.startswith('barbarian') or b.startswith('norsemen')): d[k]=FIN[l]['barbarian' if b[0]=='b' else 'norsemen'][int(b[-1])]
    d['com.minecolonies.coremod.raid.barbarian.name']='Harkonnen'; d['com.minecolonies.coremod.raid.norsemen.name']='Sardaukar'
    LG[l]=d
for o in outs:
    a=o+'/textures/entity/raiders'; os.makedirs(a,exist_ok=True); os.makedirs(o+'/lang',exist_ok=True)
    for n,i in TX.items():
        s=Image.open(f'{src}/{n}.png').size; assert i.size==s,(n,i.size,s); i.save(f'{a}/{n}.png')
    for l,d in LG.items(): json.dump(d,open(f'{o}/lang/{l}.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
print(len(TX),'textures',{l:len(d) for l,d in LG.items()})
