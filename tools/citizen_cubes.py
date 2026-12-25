#!/usr/bin/env python3
"""Cubes of the MineColonies citizen models that are not the body (beard, hat, apron, bag...), written to
tools/citizen_cubes.json for ci_checks.check_citizen_skins. Run again when MineColonies changes.

Usage:  python tools/citizen_cubes.py <minecolonies.jar> <javap>
"""
import json
import os
import re
import subprocess
import sys
import zipfile

# texOffs -> size of the body cube there (limbs: any width, arms are 3 or 4 wide)
BODY = {(0, 0): (8, 8, 8), (32, 0): (8, 8, 8), (16, 16): (8, 12, 4), (16, 32): (8, 12, 4)}
LIMBS = {(40, 16), (40, 32), (32, 48), (48, 48), (0, 16), (0, 32), (16, 48), (0, 48)}

def mesh(javap, jar, cls):
    """cubes of a LayerDefinition, read from the bytecode of createMesh(): [(part, pose, [(texOffs, box, grow, mirror)])]"""
    out=subprocess.run([javap,'-c','-p','-constants','-cp',jar,cls],capture_output=True,text=True,check=True).stdout
    body=out[out.index('createMesh()'):]
    body=body[:body.index('areturn')]
    st=[];part=None;tex=(0,0);res=[];mirror=False;size=None;cur=[];last=[]
    for line in body.splitlines():
        m=re.search(r':\s+(\S+)(.*)',line)
        if not m: continue
        op,rest=m[1],m[2]
        if op.startswith('ldc'):
            c=rest.split('//')[1].strip()
            if c.startswith('String'): st.append(c[7:])
            else: st.append(float(c.split()[1].rstrip('fd')))
        elif op.startswith('iconst'): st.append(int(op.split('_')[1].replace('m1','-1')))
        elif op.startswith('fconst'): st.append(float(op.split('_')[1]))
        elif op in('bipush','sipush'): st.append(int(rest.split()[0]))
        elif 'texOffs' in rest: tex=(st[-2],st[-1]); st=st[:-2]
        elif '.mirror' in rest: mirror=True
        elif 'CubeDeformation."<init>"' in rest: size=st.pop()
        elif 'addBox' in rest:
            sig=rest.split('addBox:')[1]
            if 'CubeDeformation' not in sig: size=0.0
            nums=[x for x in st if not isinstance(x,str)]
            b=nums[-6:]; st=st[:-6]
            cur.append((tex,b,size,mirror)); mirror=False; size=0.0
        elif 'PartPose' in rest and ('offset' in rest or 'rotation' in rest or 'ZERO' in rest):
            if 'ZERO' in rest: pose=((0,0,0),(0,0,0))
            elif 'offsetAndRotation' in rest: n=st[-6:];st=st[:-6];pose=(tuple(n[:3]),tuple(n[3:]))
            elif '.rotation' in rest: n=st[-3:];st=st[:-3];pose=((0,0,0),tuple(n))
            else: n=st[-3:];st=st[:-3];pose=(tuple(n),(0,0,0))
        elif 'addOrReplaceChild' in rest:
            name=st.pop()
            parent='?'
            res.append((name,pose,cur));cur=[]
        elif 'LayerDefinition.create' in rest: res.append(('TEX',st[-2],st[-1]))
        elif 'getChild' in rest: res.append(('getChild',st.pop()))
    return res


def main(jar, javap):
    found = {'male': set(), 'female': set()}
    with zipfile.ZipFile(jar) as z:
        names = [n[:-6] for n in z.namelist() if re.match(r'com/minecolonies/core/client/model/(Male|Female)\w+\.class$', n)]
    for name in sorted(names):
        sex = 'female' if name.rsplit('/', 1)[1].startswith('Female') else 'male'
        cubes, size = [], None
        for r in mesh(javap, jar, name.replace('/', '.')):
            if r[0] == 'TEX':
                size = (int(r[1]), int(r[2]))
            elif r[0] != 'getChild':
                for tex, box, _grow, _mirror in r[2]:
                    w, h, d = (int(v) for v in box[3:])
                    if not (BODY.get(tex) == (w, h, d) or tex in LIMBS and (h, d) == (12, 4) and w in (3, 4)):
                        cubes.append((tex[0], tex[1], w, h, d))
        found[sex].update(c + size for c in cubes)
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'citizen_cubes.json')
    with open(out, 'w', newline='\n') as f:
        json.dump({k: sorted(v) for k, v in found.items()}, f, separators=(',', ':'))
        f.write('\n')


if __name__ == '__main__':
    main(*sys.argv[1:3])
