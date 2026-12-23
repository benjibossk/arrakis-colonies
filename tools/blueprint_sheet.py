"""Contact sheet of MineColonies huts: one row per hut, one column per level (1-5).
Angle 90 shows the front (street side), 0 the back. Blocks without a texture are printed: map them in b.SP.
Environment: DUNE_CLIENT_DIR, DUNE_MODS (see bp_iso.py).
Usage: python -X utf8 tools/blueprint_sheet.py <blueprints folder> <style id> <out.png> <angle> fundamentals/townhall ..."""
import sys,os,zipfile
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import bp_iso as b
from PIL import Image,ImageDraw,ImageFont
b.SKIP=tuple(k for k in b.SKIP if k not in('banner',)); b.SP['white_wall_banner']='green_wool'; b.SP['mesquite_door']='mesquite_door_top'; b.SP['blue_iron_lamp']='sea_lantern'
b.SP['smooth_sandstone_stairs']=b.SP['smooth_sandstone_slab']='sandstone_top'
oc=b.cells
def cells(n,p):
    if 'banner' in n:
        dx,dz=b.DIR[p['facing']]; return [c for c in [(x,y,z) for x in(0,1) for y in(0,1) for z in(0,1)] if (c[0]*2-1)*dx+(c[2]*2-1)*dz<0]
    if 'lamp' in n: return [(0,0,0),(1,0,0),(0,0,1),(1,0,1)]
    return oc(n,p)
_c0=cells
def cells(n,p): return _c0(n+'s' if n.endswith('_stair') else n,p)
b.cells=cells
b.SUF=b.SUF+('_stair',); b.SP['rocksand_stair']='rocksand'; b.SP['green_wall_banner']='green_wool'
src,style,out,ang=sys.argv[1:5]; zp=out+'.zip'
with zipfile.ZipFile(zp,'w') as z:
    for r,_,fs in os.walk(f'{src}/{style}'):
        for f in fs: p=os.path.join(r,f); z.write(p,'x/'+os.path.relpath(p,src).replace('\\','/'))
rows=[]
for h in sys.argv[5:]:
    rows.append([b.render(zp,style,f'{h}{l}',int(ang)) for l in range(1,6)])
k=.62; ft=ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf',22)
rows=[[i.resize((int(i.width*k),int(i.height*k)),Image.LANCZOS) for i in r] for r in rows]
W=max(sum(i.width+24 for i in r) for r in rows)+24; H=sum(max(i.height for i in r)+44 for r in rows)+10
o=Image.new('RGB',(W,H),(226,200,160)); d=ImageDraw.Draw(o); y=8
for h,r in zip(sys.argv[5:],rows):
    m=max(i.height for i in r); x=24
    for l,i in enumerate(r): o.paste(i,(x,y+m-i.height+34),i); d.text((x,y),f'{h.split("/")[1]} {l+1}',fill=(60,35,15),font=ft); x+=i.width+24
    y+=m+44
o.save(out); print(o.size,b.unk.most_common(8)); os.remove(zp)
