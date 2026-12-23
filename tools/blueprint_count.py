"""Counts the blocks of blueprint files. Usage: python tools/blueprint_count.py file.blueprint ..."""
import sys,collections,re
import gzip,struct,io
def rd(f):
    d=io.BytesIO(gzip.open(f).read()); u=lambda s,n:struct.unpack('>'+s,d.read(n))[0]
    st=lambda:d.read(u('H',2)).decode('utf8','replace')
    def p(t):
        if t in(1,2,3,4,5,6): return u('bhiqfd'[t-1],(1,2,4,8,4,8)[t-1])
        if t==7: return d.read(u('i',4))
        if t==8: return st()
        if t==9:
            e=u('b',1);return [p(e) for _ in range(u('i',4))]
        if t==10:
            o={}
            while 1:
                k=u('b',1)
                if k==0:return o
                n=st();o[n]=p(k)
        n=u('i',4);w=4 if t==11 else 8;return [u('i' if w==4 else 'q',w) for _ in range(n)]
    d.read(1);st();return p(10)
def count(f):
    r=rd(f);x,y,z=r['size_x'],r['size_y'],r['size_z'];c=collections.Counter();n=x*y*z;v=[]
    for i in r['blocks']: v+=[(i>>16)&0xffff,i&0xffff]
    for k in v[:n]: c[r['palette'][k]['Name']]+=1
    return (x,y,z),c
if __name__=='__main__':
    for f in sys.argv[1:]:
        s,c=count(f);print(f.split('/')[-1],s);print('  ',', '.join(f'{k}:{v}' for k,v in c.most_common()))
