"""Fabrique le style MineColonies "Harkonnen" à partir de "Space Wars" (mêmes plans, matériaux noir/rouge).
usage : python -I -X utf8 tools/style_harkonnen.py <minecolonies.jar> <domum.jar> <minecraft client.jar> <neoforge universal.jar> <dossier sortie>"""
import sys,struct,zipfile,collections,gzip,json,re,os,shutil
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import nbtrw
from bannieres_plan import toile
MC,DO,VAN,NEO,OUT=sys.argv[1:6]; SRC='blueprints/minecolonies/spacewars/'
# familles : préfixe source -> préfixe cible ; les suffixes de forme sont conservés
STONE={'smooth_sandstone':'polished_deepslate','cut_sandstone':'polished_blackstone','sandstone':'polished_blackstone_brick',
 'smooth_red_sandstone':'red_nether_brick','cut_red_sandstone':'red_nether_brick','red_sandstone':'red_nether_brick',
 'polished_diorite':'deepslate_tile','diorite':'deepslate_tile','smooth_quartz':'polished_deepslate','quartz':'polished_deepslate',
 'cobblestone':'cobbled_deepslate','mossy_cobblestone':'cobbled_deepslate','stone_brick':'deepslate_brick','mossy_stone_brick':'deepslate_brick',
 'stone':'blackstone','smooth_stone':'polished_blackstone','polished_andesite':'polished_blackstone','andesite':'blackstone',
 'polished_granite':'red_nether_brick','granite':'red_nether_brick','brick':'red_nether_brick','end_stone_brick':'polished_blackstone_brick',
 'prismarine_brick':'deepslate_brick','dark_prismarine':'polished_blackstone','prismarine':'blackstone','purpur':'red_nether_brick'}
FULL={'polished_blackstone_brick':'polished_blackstone_bricks','red_nether_brick':'red_nether_bricks','deepslate_tile':'deepslate_tiles','deepslate_brick':'deepslate_bricks'}
FULLSRC={'stone_bricks':'stone_brick','bricks':'brick','end_stone_bricks':'end_stone_brick','quartz_block':'quartz','purpur_block':'purpur',
 'prismarine_bricks':'prismarine_brick','mossy_stone_bricks':'mossy_stone_brick','cracked_stone_bricks':'stone_brick','end_stone':'end_stone_brick'}
WOOD={'birch':'mangrove','acacia':'mangrove','oak':'dark_oak','spruce':'dark_oak','jungle':'dark_oak'}
ONE={'chiseled_sandstone':'chiseled_polished_blackstone','chiseled_red_sandstone':'chiseled_nether_bricks','chiseled_quartz_block':'chiseled_deepslate',
 'chiseled_stone_bricks':'chiseled_deepslate','quartz_pillar':'polished_basalt','purpur_pillar':'polished_basalt','quartz_bricks':'deepslate_bricks',
 'glass':'red_stained_glass','glass_pane':'red_stained_glass_pane','glowstone':'shroomlight','sea_lantern':'shroomlight','verdant_froglight':'shroomlight',
 'terracotta':'black_terracotta','lapis_block':'redstone_block','gold_block':'netherite_block','iron_block':'netherite_block','emerald_block':'redstone_block',
 'honeycomb_block':'red_concrete','honey_block':'red_concrete','clay':'deepslate_tiles'}
HOT={'yellow','orange','lime','pink','magenta','red','brown'}
COL='white|light_gray|gray|black|brown|red|orange|yellow|lime|green|cyan|light_blue|blue|purple|magenta|pink'
CU=re.compile(r'(waxed_)?(exposed_|weathered_|oxidized_)?(cut_)?copper(_block|_stairs|_slab)?$')
DOM={'cactus_extra':'black_brick_extra','green_cactus_extra':'red_brick_extra','paper_extra':'gray_brick_extra','white_paper_extra':'gray_brick_extra',
 'brick_extra':'red_brick_extra','green_brick_extra':'red_brick_extra','white_brick_extra':'gray_brick_extra','cobblestone_extra':'black_brick_extra',
 'green_cobblestone_extra':'red_brick_extra','sand_stone_bricks':'polished_blackstone_bricks','sand_bricks':'deepslate_bricks','cream_bricks':'deepslate_tiles','cream_stone_bricks':'deepslate_tiles','beige_bricks':'deepslate_tiles','beige_stone_bricks':'deepslate_tiles'}
def conv(n):
    ns,b=n.split(':',1)
    if ns=='domum_ornamentum' and b in DOM:
        t=DOM[b]; return ('domum_ornamentum:' if t.endswith('extra') else 'minecraft:')+t
    if ns!='minecraft': return n
    if b.startswith('potted_') or b in('redstone_wire',): return n
    if b in ONE: return 'minecraft:'+ONE[b]
    m=CU.match(b)
    if m: s=m[4] if m[4] in('_stairs','_slab') else ''; return 'minecraft:red_nether_brick'+(s or 's')
    m=re.match('('+COL+')_(concrete|concrete_powder|terracotta|glazed_terracotta|stained_glass|stained_glass_pane|wool|carpet|bed|banner|wall_banner|candle|shulker_box)$',b)
    if m:
        c,k=m[1],m[2]
        if 'glass' in k: c='black' if c in('black','gray','purple','blue') else 'red'
        else: c='red' if c in HOT else 'black'
        return f'minecraft:{c}_{k}'
    if b in FULLSRC: t=STONE[FULLSRC[b]]; return 'minecraft:'+FULL.get(t,t)
    for suf in('_stairs','_slab','_wall',''):
        if b.endswith(suf) and b[:len(b)-len(suf)] in STONE:
            t=STONE[b[:len(b)-len(suf)]]; return 'minecraft:'+(t+suf if suf else FULL.get(t,t))
    m=re.match(r'(stripped_)?(birch|acacia|oak|spruce|jungle)_(planks|log|wood|stairs|slab|fence|fence_gate|door|trapdoor|leaves|sign|wall_sign|hanging_sign|wall_hanging_sign|button|pressure_plate)$',b)
    if m: return f"minecraft:{m[1] or ''}{WOOD[m[2]]}_{m[3]}"
    return n
# --- contrôles : le bloc cible existe, et reste un matériau autorisé là où l'était l'original
van=zipfile.ZipFile(VAN); exist={'minecraft:'+x.split('/')[-1][:-5] for x in van.namelist() if x.startswith('assets/minecraft/blockstates/')}
do=zipfile.ZipFile(DO); exist|={'domum_ornamentum:'+x.split('/')[-1][:-5] for x in do.namelist() if x.startswith('assets/domum_ornamentum/blockstates/')}
def tags(z,ns): return {ns+':'+x.split('tags/block/')[1][:-5]:json.loads(z.read(x))['values'] for x in z.namelist() if x.startswith(f'data/{ns}/tags/block/') and x.endswith('.json')}
T={**tags(van,'minecraft'),**tags(do,'domum_ornamentum'),**tags(zipfile.ZipFile(NEO),'c')}; unk=set()
def flat(t,s=()):
    r=set()
    for v in T.get(t,[]) if t in T else (unk.add(t) or []):
        v=v['id'] if isinstance(v,dict) else v
        r|= flat(v[1:]) if v[0]=='#' else {v if ':' in v else 'minecraft:'+v}
    return r
MAT={t:flat(t) for t in T if t.startswith('domum') and ('materials' in t or t.split(':')[1] in('default','shingles_cover','shingles_roof','shingles_support','timber_frames_center','timber_frames_frame','framed_light_center','paper_wall_center','paper_wall_frame','timber_frames_frame'))}
stat=collections.Counter(); perdu=collections.defaultdict(set); absent=set(); garde=collections.Counter()
# Fortress seulement : les colombages de bois deviennent pierre noire et basalte, pas d'eau ni de verdure
FORT=False
SEC={'scaffolding':'nether_brick_fence','dirt':'packed_mud','coarse_dirt':'packed_mud','dirt_path':'smooth_basalt','large_fern':'air','tall_grass':'air','rose_bush':'air','peony':'air','lilac':'air','sunflower':'air','water':'smooth_basalt','water_cauldron':'cauldron','vine':'air','azalea':'air','flowering_azalea':'air','grass_block':'packed_mud','short_grass':'dead_bush','fern':'dead_bush','farmland':'packed_mud','hay_block':'polished_basalt'}
def noir(t):
    b=t.split(':')[1]
    if t.startswith('minecraft:'):
        if b in SEC: return 'minecraft:'+SEC[b]
        if b.endswith('_leaves'): return 'minecraft:air'
        k=re.match(r'(stripped_)?dark_oak_(planks|log|wood|stairs|slab|fence)$',b)
        if k: return 'minecraft:'+{'planks':'polished_blackstone','log':'polished_basalt','wood':'polished_basalt','stairs':'polished_blackstone_stairs','slab':'polished_blackstone_slab','fence':'nether_brick_fence'}[k[2]]
    return t
def m(n):
    t=conv(n)
    if FORT: t=noir(t)
    if t not in exist and t.split(':')[0] in('minecraft','domum_ornamentum'): absent.add(n+' > '+t); return n
    return t
def walk(t,v):
    if t==10:
        for k,x in v.items():
            if k=='textureData' and x[0]==10:
                for y in x[1].values():
                    a=y[1]; y[1]=m(a); stat[a+' > '+y[1]]+=1
                    for tg,s in MAT.items():
                        if a in s and y[1] not in s: perdu[a+' > '+y[1]].add(tg.split(':')[1])
            elif x[0]==8 and k=='pack' and x[1] in('Spacewars','Space Wars','Fortress'): x[1]='Harkonnen'
            else: walk(*x)
    elif t==9:
        for x in v[1]: walk(v[0],x)
# escaliers et murets Domum : leurs tags refusent les matériaux qui ont déjà leur version vanilla -> premier repli autorisé
FORME={'domum_ornamentum:vanilla_stairs_compat':'domum_ornamentum:stairs_materials','domum_ornamentum:vanilla_wall_compat':'domum_ornamentum:wall_materials'}
REPLI={'minecraft:polished_blackstone':['minecraft:blackstone','minecraft:polished_blackstone_bricks'],'minecraft:polished_blackstone_bricks':['minecraft:polished_blackstone','minecraft:blackstone'],
 'minecraft:deepslate_tiles':['minecraft:deepslate_bricks','minecraft:polished_deepslate'],'minecraft:deepslate_bricks':['minecraft:deepslate_tiles','minecraft:polished_deepslate'],
 'minecraft:chiseled_deepslate':['minecraft:polished_deepslate'],'minecraft:red_nether_bricks':['domum_ornamentum:red_brick_extra','minecraft:red_terracotta']}
fait=collections.Counter(); reste=collections.Counter()
def repli(d):
    sx,sz=d['size_x'][1],d['size_z'][1]; pal=[e['Name'][1] for e in d['palette'][1][1]]; r=d['blocks'][1]; b=struct.unpack('>%dH'%(len(r)//2),r)
    for t in d['tile_entities'][1][1]:
        if 'textureData' not in t: continue
        x,y,z=(t[c][1] for c in 'xyz'); tg=FORME.get(pal[b[y*sz*sx+z*sx+x]])
        if not tg: continue
        for v in t['textureData'][1].values():
            if v[1] in MAT[tg]: continue
            ok=[c for c in REPLI.get(v[1],[])+['minecraft:black_concrete'] if c in MAT[tg] and c in exist]
            if ok: fait[tg.split(':')[1]+' '+v[1]+' > '+ok[0]]+=1; v[1]=ok[0]
            else: reste[v[1]]+=1
# niveau du sol = dernière couche dont le pourtour est surtout du bloc "substitution" ; au-dessus, la roche du plan devient noire
SOL={}; ROCHE=['minecraft:blackstone','minecraft:deepslate','minecraft:smooth_basalt','minecraft:blackstone']; roches=collections.Counter()
def sol(d,nom):
    sx,sy,sz=(d['size_'+c][1] for c in 'xyz'); lt,pal=d['palette'][1]; r=d['blocks'][1]; b=list(struct.unpack('>%dH'%(len(r)//2),r)); n=sx*sz
    sub={i for i,e in enumerate(pal) if e['Name'][1]=='structurize:blocksolidsubstitution'}
    ring=[z*sx+x for z in range(sz) for x in range(sx) if x in(0,sx-1) or z in(0,sz-1)]
    gl=max([y for y in range(sy) if sum(b[y*n+i] in sub for i in ring)*2>len(ring)],default=-1)
    a=d['optional_data'][1]['structurize'][1]['primary_offset'][1]['y'][1] if 'optional_data' in d else 0
    if FORT and gl<0: gl=0   # Fortress : la couche 0 est la dalle, les portes sont en couche 1
    if FORT and re.search('/hospital',nom): gl=1
    SOL[nom]=[gl,a]
    if gl<0: return
    ids=None
    for i in range((gl+1)*n,len(b)):
        if b[i] in sub:
            if ids is None: ids=[len(pal)+k for k in range(len(ROCHE))]; pal.extend({'Name':(8,c)} for c in ROCHE)
            y,q=divmod(i,n); zz,x=divmod(q,sx); b[i]=ids[(x//2*73856093^y//2*19349663^zz//2*83492791)%7%len(ROCHE)]; roches[nom.split('/')[-1]]+=1
    d['blocks']=(d['blocks'][0],struct.pack('>%dH'%len(b),*b))
if os.path.exists(OUT): shutil.rmtree(OUT)
z=zipfile.ZipFile(MC); n=0
# hôtel de ville, logements, services et écoles : silhouettes massives du style Fortress, à la place des patios enterrés de Space Wars
SRC2='blueprints/minecolonies/fortress/'
PRIS=re.compile(r'(fundamentals/(alt)?(residence|hospital)|fundamentals/(townhall|cook|builder|tavern)|education/\w+?|craftsmanship/masonry/stonesmeltery|craftsmanship/carpentry/sawmill)\d\.blueprint$')
noms=z.namelist(); f2=[f for f in noms if f.startswith(SRC2) and PRIS.match(f[len(SRC2):])]; pris={f[len(SRC2):] for f in f2}
for f in [f for f in noms if f.startswith(SRC) and f[len(SRC):] not in pris]+f2:
    FORT=f.startswith(SRC2); SRC=SRC2 if FORT else 'blueprints/minecolonies/spacewars/'
    if f.endswith('/') or '..' in f: continue
    p=os.path.join(OUT,f[len(SRC):]); os.makedirs(os.path.dirname(p),exist_ok=True); b=z.read(f)
    if f.endswith('.blueprint'):
        d=nbtrw.load(gzip.decompress(b)); n+=1
        for e in d['palette'][1][1]:
            a=e['Name'][1]; e['Name'][1]=m(a)
            if a==e['Name'][1] and a.startswith('minecraft'): garde[a[10:]]+=1
        for k in('tile_entities','entities'):
            if k in d: walk(*d[k])
        repli(d); sol(d,f[len(SRC):-10])
        toile(d,'harkonnen')
        b=gzip.compress(nbtrw.dump(d),6,mtime=0)
    elif f.endswith('/pack.json'):
        o=json.loads(b); o['name']='Harkonnen'; o['desc']="Forteresses Harkonnen : pierre noire, acier et verre rouge. D'après le style Space Wars de JohnReiher & Raycoms et Fortress d'Aravan."; b=json.dumps(o,ensure_ascii=False,indent=1).encode()
    open(p,'wb').write(b)
json.dump(SOL,open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'style_sol.json'),'w'),indent=0); print('ROCHE',roches.most_common(12),'SANS SOL',sum(v[0]<0 for v in SOL.values()))
print(n,'plans ->',OUT); print('REPLIS',dict(fait)); print('SANS REPLI',dict(reste)); print('ABSENTS',absent); print('MATERIAU REFUSÉ'); [print(' ',k,stat[k],sorted(v)) for k,v in perdu.items()]
print('tags inconnus',unk); print('GARDÉS',' '.join(k for k,_ in garde.most_common()))
