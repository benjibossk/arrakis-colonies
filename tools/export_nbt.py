import re, sys, os
sys.argv=['x']; sys.path.insert(0,'tools')
import build_vehicles as bv
from nbtlib import File, Compound, List, Int, String
def parse(b):
    m=re.match(r'([^\[]+)(?:\[(.*)\])?',b); props={}
    if m.group(2):
        for kv in m.group(2).split(','): k,v=kv.split('='); props[k]=String(v)
    n=m.group(1) if ':' in m.group(1) else 'minecraft:'+m.group(1)
    return n,props
groups={'ornithopter':(-20,20),'spice_harvester':(20,50),'carryall':(50,90)}
out='datapacks/arrakis/data/dune/structure'; os.makedirs(out,exist_ok=True)
for name,(a,b) in groups.items():
    vs={k:v for k,v in bv.V.items() if a<=k[0]<b}
    mn=[min(k[i] for k in vs) for i in range(3)]; mx=[max(k[i] for k in vs) for i in range(3)]
    pal=[];idx={};blocks=[]
    for (x,y,z),s in vs.items():
        if s not in idx:
            n,p=parse(s); idx[s]=len(pal); pal.append(Compound({'Name':String(n),**({'Properties':Compound(p)} if p else {})}))
        blocks.append(Compound({'pos':List[Int]([Int(x-mn[0]),Int(y-mn[1]),Int(z-mn[2])]),'state':Int(idx[s])}))
    f=File({'DataVersion':Int(3955),'size':List[Int]([Int(mx[i]-mn[i]+1) for i in range(3)]),'palette':List[Compound](pal),'blocks':List[Compound](blocks),'entities':List[Compound]([])},gzipped=True)
    f.save(f'{out}/{name}.nbt'); print(name,len(blocks),[mx[i]-mn[i]+1 for i in range(3)])
