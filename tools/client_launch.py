# Lanceur client hors ligne (dossier DUNE_CLIENT_DIR) : télécharge libs/assets manquants puis lance NeoForge.
import json, os, sys, subprocess, urllib.request, hashlib, zipfile
import os
G = os.environ.get('DUNE_CLIENT_DIR') or sys.exit('DUNE_CLIENT_DIR absente'); JAVA = os.environ.get('JAVAW') or sys.exit('JAVAW (chemin de javaw) absente')
def get(url, path, sha=None):
    if os.path.exists(path) and (not sha or hashlib.sha1(open(path,'rb').read()).hexdigest()==sha): return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    urllib.request.urlretrieve(url, path + '.part'); os.replace(path + '.part', path)
def ver(v): return json.load(open(f'{G}/versions/{v}/{v}.json'))
nf, van = ver('neoforge-21.1.268'), ver('1.21.1')
def allowed(lib):
    ok = True
    for r in lib.get('rules', []):
        m = r.get('os', {}).get('name') in (None, 'windows')
        if m: ok = r['action'] == 'allow'
        elif r['action'] == 'allow' and 'os' in r: ok = False
    return ok
cp, jobs = [], []
for lib in van['libraries'] + nf['libraries']:
    if not allowed(lib): continue
    a = lib.get('downloads', {}).get('artifact')
    if a:
        p = f"{G}/libraries/{a['path']}"; cp.append(p)
        if a.get('url'): jobs.append((a['url'], p, a.get('sha1')))
cl = van['downloads']['client']; jobs.append((cl['url'], f'{G}/versions/1.21.1/1.21.1.jar', cl['sha1']))
ai = van['assetIndex']; idx = f"{G}/assets/indexes/{ai['id']}.json"; get(ai['url'], idx, ai['sha1'])
for o in json.load(open(idx))['objects'].values():
    h = o['hash']; jobs.append((f'https://resources.download.minecraft.net/{h[:2]}/{h}', f'{G}/assets/objects/{h[:2]}/{h}', None))
with ThreadPoolExecutor(16) as ex: list(ex.map(lambda j: get(*j), jobs))
print('fichiers OK', len(jobs))
seen, cpu = set(), []
for p in cp:
    if p not in seen: seen.add(p); cpu.append(p)
nat = f'{G}/natives'; os.makedirs(nat, exist_ok=True)
for p in cpu:
    if 'natives-windows' in p and 'arm64' not in p and 'x86' not in p.replace('x86_64',''):
        with zipfile.ZipFile(p) as z:
            for n in z.namelist():
                if n.endswith('.dll'): open(f'{nat}/{os.path.basename(n)}','wb').write(z.read(n))
import shutil; nj = f'{G}/versions/neoforge-21.1.268/neoforge-21.1.268.jar'; shutil.copy(f'{G}/versions/1.21.1/1.21.1.jar', nj); cpu.append(nj)
sub = {'natives_directory': nat, 'launcher_name': 'dune', 'launcher_version': '1', 'classpath': os.pathsep.join(cpu),
       'library_directory': f'{G}/libraries', 'classpath_separator': os.pathsep, 'version_name': 'neoforge-21.1.268',
       'auth_player_name': sys.argv[1] if len(sys.argv)>1 else 'Claude', 'game_directory': G, 'assets_root': f'{G}/assets',
       'assets_index_name': ai['id'], 'auth_uuid': __import__('uuid').UUID(bytes=bytes([b if i not in (6,8) else ((b&0x0f)|0x30 if i==6 else (b&0x3f)|0x80) for i,b in enumerate(hashlib.md5(('OfflinePlayer:'+(sys.argv[1] if len(sys.argv)>1 else 'Claude')).encode()).digest())])).hex, 'auth_access_token': '0',
       'clientid': '0', 'auth_xuid': '0', 'user_type': 'legacy', 'version_type': 'release'}
def args(lst):
    out = []
    for a in lst:
        if isinstance(a, str): out.append(a)
        elif allowed(a) and not a.get('rules', [{}])[0].get('features'):
            v = a['value']; out += v if isinstance(v, list) else [v]
    for k, v in sub.items(): out = [x.replace('${%s}' % k, v) for x in out]
    return out
cmd = [JAVA, '-Xmx6G'] + args(van['arguments']['jvm']) + args(nf['arguments']['jvm']) + [nf['mainClass']] \
      + args(van['arguments']['game']) + args(nf['arguments']['game']) + ['--width', '1600', '--height', '900'] + (['--quickPlayMultiplayer', os.environ['QP']] if os.environ.get('QP') else [])
p = subprocess.Popen(cmd, cwd=G, stdout=open(f'{G}/client.log','w'), stderr=subprocess.STDOUT, creationflags=0x00000008 | 0x00000200)
print('PID', p.pid)
