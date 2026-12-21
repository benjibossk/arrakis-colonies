# NBT typé, lecture + écriture. compound = dict nom->[type,valeur]; liste = (type,[...])
import struct,io
def load(b):
    f=io.BytesIO(b); r=f.read
    def u(s): return struct.unpack('>'+s,r(struct.calcsize('>'+s)))[0]
    def st(): return r(u('H'))
    def p(t):
        if t in F: return u(F[t])
        if t==7:return r(u('i'))
        if t==8:return st().decode('utf8','surrogateescape')
        if t==9:
            k=u('b');n=u('i');return (k,[p(k) for _ in range(n)])
        if t==10:
            d={}
            while True:
                k=u('b')
                if k==0:return d
                n=st().decode('utf8','surrogateescape');d[n]=[k,p(k)]
        if t==11:return r(4*u('i'))
        if t==12:return r(8*u('i'))
        raise ValueError(t)
    t=u('b');n=st();return p(t)
F={1:'b',2:'h',3:'i',4:'q',5:'f',6:'d'}
def dump(root):
    o=bytearray()
    def s(x): x=x.encode('utf8','surrogateescape'); o.extend(struct.pack('>H',len(x))+x)
    def w(t,v):
        if t in F:o.extend(struct.pack('>'+F[t],v))
        elif t==7:o.extend(struct.pack('>i',len(v))+v)
        elif t==8:s(v)
        elif t==9:
            o.extend(struct.pack('>bi',v[0],len(v[1])))
            for x in v[1]:w(v[0],x)
        elif t==10:
            for k,(a,b) in v.items(): o.append(a);s(k);w(a,b)
            o.append(0)
        elif t==11:o.extend(struct.pack('>i',len(v)//4)+v)
        elif t==12:o.extend(struct.pack('>i',len(v)//8)+v)
    o.append(10);s('');w(10,root);return bytes(o)
