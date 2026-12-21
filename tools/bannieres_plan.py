"""Bannieres des plans MineColonies : motif ou rouge uni -> toile de la Maison (forme vanilla). Les noires unies restent des tentures.
usage : python -I -X utf8 tools/bannieres_plan.py <dossier de plans> <maison>"""
import sys,os,struct,gzip,copy
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import nbtrw
def toile(d,maison):
    if 'tile_entities' not in d: return 0
    pal=d['palette'][1][1]; sx,sz=d['size_x'][1],d['size_z'][1]
    raw=d['blocks'][1]; b=list(struct.unpack('>%dH'%(len(raw)//2),raw)); neuf={}; n=0
    for t in d['tile_entities'][1][1]:
        if t.get('id',(8,''))[1]!='minecraft:banner': continue
        x,y,z=(t[k][1] for k in 'xyz'); h=y*sz*sx+z*sx+x; i=b[h]; e=pal[i]; nom=e['Name'][1]
        assert 'banner' in nom,(nom,x,y,z)
        m=t['patterns'][1][1] if 'patterns' in t else []
        if not m and 'red' not in nom: continue
        if m and m[0]['pattern'][1]==f'dune:maison_{maison}_toile': continue
        if i not in neuf:
            c=copy.deepcopy(e); c['Name'][1]='minecraft:white_'+('wall_banner' if 'wall' in nom else 'banner'); neuf[i]=len(pal); pal.append(c)
        b[h]=neuf[i]; t.pop('Patterns',None); n+=1
        t['patterns']=[9,(10,[{'color':[8,'white'],'pattern':[8,f'dune:maison_{maison}_toile']}])]
    d['blocks'][1]=struct.pack('>%dH'%len(b),*b)
    return n
if __name__=='__main__':
    tot=0
    for r,_,fs in os.walk(sys.argv[1]):
        for f in fs:
            if not f.endswith('.blueprint'): continue
            p=os.path.join(r,f); d=nbtrw.load(gzip.decompress(open(p,'rb').read())); n=toile(d,sys.argv[2])
            if n: open(p,'wb').write(gzip.compress(nbtrw.dump(d),6,mtime=0)); tot+=n; print(n,f)
    print(tot,'bannieres')
