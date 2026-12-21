"""Remplace les bannieres d'origine deja construites (motifs Space Wars) par la toile d'une Maison.
usage : bannieres_monde.py <dossier region> x0 z0 x1 z1 [maison]   sans maison : liste seulement. Imprime les commandes setblock."""
import sys,os,struct,zlib,gzip,collections
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import nbtrw
def blocs(reg,x0,z0,x1,z1):
    for rx in range(x0>>9,(x1>>9)+1):
        for rz in range(z0>>9,(z1>>9)+1):
            p=f'{reg}/r.{rx}.{rz}.mca'
            if not os.path.exists(p): continue
            b=open(p,'rb').read()
            for i in range(1024):
                o=struct.unpack_from('>I',b,i*4)[0]>>8
                if not o: continue
                n,c=struct.unpack_from('>IB',b,o*4096); r=b[o*4096+5:o*4096+4+n]
                d=nbtrw.load(zlib.decompress(r) if c==2 else gzip.decompress(r) if c==1 else r)
                be=[t for t in d.get('block_entities',(9,(10,[])))[1][1] if t['id'][1]=='minecraft:banner']
                if not be: continue
                sec={s['Y'][1]:s for s in d['sections'][1][1]}
                for t in be:
                    x,y,z=(t[k][1] for k in 'xyz')
                    if not(x0<=x<=x1 and z0<=z<=z1): continue
                    bs=sec[y>>4]['block_states'][1]; pal=bs['palette'][1][1]; k=0
                    if 'data' in bs:
                        w=max(4,(len(pal)-1).bit_length()); a=bs['data'][1]; j=(y&15)<<8|(z&15)<<4|x&15; per=64//w
                        k=struct.unpack_from('>Q',a,j//per*8)[0]>>(j%per*w)&((1<<w)-1)
                    e=pal[k]; pr={q:v[1] for q,v in e.get('Properties',(10,{}))[1].items()}
                    m=tuple((v['pattern'][1],v['color'][1]) for v in t['patterns'][1][1]) if 'patterns' in t else ()
                    yield (x,y,z),e['Name'][1],pr,m
def cmd(pos,nom,pr,maison):
    b='white_wall_banner' if 'wall' in nom else 'white_banner'
    return 'execute in dune:arrakis run setblock %d %d %d minecraft:%s[%s]{patterns:[{color:"white",pattern:"dune:maison_%s_toile"}]}'%(*pos,b,','.join(f'{k}={v}' for k,v in pr.items()),maison)
if __name__=='__main__':
    l=list(blocs(sys.argv[1],*map(int,sys.argv[2:6])))
    if len(sys.argv)<7:
        for k,v in collections.Counter((n,m) for _,n,_,m in l).most_common(): print(v,k)
    else:
        for p,n,pr,m in l:
            if not any(q.startswith('dune:') for q,_ in m): print(cmd(p,n,pr,sys.argv[6]))
