"""Player outfits: the armour a player wears IS the outfit of an NPC, same volumes and same pixels.

tenues_joueur.py <assets/dune_pillards[,other]>                 rewrite relief/tenue_<faction>.json and its textures
tenues_joueur.py --check <assets/dune_pillards>                 every slot alone: nothing floats, no hole
tenues_joueur.py --preview <assets/dune_pillards> <assets/minecolonies> <player skins dir> <output dir>

Nothing is drawn here. Each faction points at one NPC of habitants_dune.py (the bare stillsuit of dunemm, worn by no NPC
yet, comes from tenue_distille.py); its relief is cut into the four armour
slots and the clothes painted on the NPC skin become a thin shell, without the NPC's own skin, nose, ears or eyes.
Called by habitants_dune.py, so a full regeneration keeps players and NPCs identical. See docs/HOUSE_STYLE.md.
"""
import json, os, sys, tempfile
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# faction of dune:<faction>_<piece> (dunemm:stillsuit_<piece> for the last one) -> (relief of the NPC, texture folder of its House, job of its texture)
REFS = dict(
    atreides=('at_garde', 'atreides', 'knight'), harkonnen=('hk_garde', 'harkonnen', 'knight'), corrino=('co_garde', 'corrino', 'knight'),
    fremen=('fr_garde', 'fremen', 'knight'), fremen_war=('fw_garde', 'fremenwar', 'knight'), smugglers=('ct_garde', 'contrebande', 'knight'),
    bene_gesserit=('bg_noble', 'benegesserit', 'noble'), stillsuit=('ds_porteur', None, None))
# troops of the late eras (errants_dune.py): dune:<job>_<piece>, costumes sold by the caravans once their mission is won
ERRANTS = ('fishspeaker', 'fishcommander', 'facedancer', 'tleilaxu', 'matre', 'matretrooper', 'rakispriest', 'tegveteran',
           'nursery', 'signaller', 'skywatcher', 'weigher')   # our own people (late_faces_dune.py)
REFS.update({j: ('er_'+j, 'errants', j) for j in ERRANTS})
REFS['swordmaster'] = ('pn_armsmaster', 'pnj', 'armsmaster')   # the hired armsmaster of pnj_dune.py, sold by nobody: given to a pupil
REFS['swordmaster_hk'] = ('pn_armsmasterhk', 'pnj', 'armsmasterhk')
REFS['suk_doctor'] = ('pn_sukdoctor', 'pnj', 'sukdoctor')      # the coat of the Suk School (recipe: dune_props4.js)
REFS['emperor'] = ('pn_shaddam', 'pnj', 'shaddam')          # the coat cut like the Emperor's own, given after an audience
REFS.update(kaitain=('co_kaitain', 'corrino', 'kaitainguard'), salusa=('co_salusa', 'corrino', 'salusaguard'))   # sardaukar_tenues.py
CHZ = ('chz_luthier', 'chz_envoy')                       # the two craft people of dune_chz.js: reward, never crafted
REFS.update({n: ('pn_'+n.replace('_', ''), 'pnj', n.replace('_', '')) for n in CHZ})
import paliers_dune                                      # House tiers: recruit, trooper, elite, champion (tier 3 = the guard above)
PALIERS = tuple(paliers_dune.PALIERS)
REFS.update({n: (nom, maison, nom[3:]+'guard') for n, (nom, maison, _) in paliers_dune.PALIERS.items()})
COLS = ('er_facedancer', 'er_matre')                       # bare heads: the hood thrown back or the high collar is the head piece
SLOTS = ('helmet', 'chestplate', 'leggings', 'boots')
TROIS = ('helmet', 'chestplate', 'leggings')
ICONES = dict(atreides=TROIS, harkonnen=TROIS, corrino=TROIS, smugglers=TROIS, bene_gesserit=('helmet',), stillsuit=SLOTS, swordmaster=SLOTS, swordmaster_hk=SLOTS, suk_doctor=SLOTS, emperor=SLOTS, kaitain=SLOTS, salusa=SLOTS, **{j: SLOTS for j in ERRANTS + CHZ + PALIERS})   # icons taken from the outfit; armures_dune.py draws the others
PEAUX = ('peau', 'peau_h', 'peau_c', 'peau_f')            # NPC skin: nose, ears
GROW = .33                                                # shell: just above the outer layer of a player skin (.25)
FERMES = ('atreides', 'harkonnen', 'corrino', 'fishcommander', 'kaitain', 'salusa') + paliers_dune.FERMES   # closed helmets: the outer head layer of the skin is hidden
TAILLE, BOTTE = 8.9, 5.9                                  # a body part starting lower hangs from the belt; a leg part starting lower is the boot


def piece(nom, q):
    """armour slot of one relief part, None = belongs to the NPC's own head"""
    if q['m'] in PEAUX or (nom.startswith('bg_') and q['m'] == 'lueur_b'): return None            # nose, ears, painted eyes
    if nom.startswith('er_'):
        import habitants_dune as H, errants_dune as E
        if q['o'] != 'body' and q['m'] in (H.P[E.METIERS[nom[3:]][1]]['p'], 'er_ras', 'er_iris'): return None      # painted skin, cropped hair, orange eyes
        if nom in COLS and q['o'] == 'body' and q['y'] < -1: return 'helmet'
    if nom.startswith('pn_'):                                  # hair and face stay the wearer's: the straight collar is the head piece
        if q['o'] == 'head': return 'helmet' if q['m'].startswith(('cz_', 'ez_')) else None   # the cap and the head cloth
        if q['o'] == 'body' and q['piv']:
            if q['piv'][2] == -3.2: return 'leggings'          # the short blade hangs from the belt, whole
            if q['piv'][2] == 3.6: return 'chestplate'         # the long blade of the back, whole
        if q['o'] == 'body' and q['y'] < -1: return 'helmet'
    if q['o'] == 'head': return 'helmet'
    if q['o'].endswith('arm'): return 'chestplate'
    if q['o'] == 'body':
        if q['y'] < TAILLE or nom.startswith('bg_'): return 'chestplate'                         # a robe keeps its cord
        return 'chestplate' if nom in ('co_garde', 'at_champion', 'hk_champion') and q['a'] == 'cape' else 'leggings'   # cape hung from the shoulders, whole
    return 'leggings' if q['y'] < BOTTE or nom.startswith('bg_') else 'boots'                    # hem of the robe


def mince(q, e):
    """the same part on a slim arm (3 px): what sticks out keeps its depth, what covers the arm narrows"""
    s = -1 if 'left' in q['o'] else 1
    f = lambda x: s*(lambda v: v+1 if v <= -3 else v if v >= 1 else 1+(v-1)*.75)(s*x)
    x0, x1 = sorted((f(q['x']), f(q['x']+q['w']))); w = e['boxes'][0]['size'][0]
    pv = f(q['piv'][0]) if q['piv'] else (x0+x1)/2 if any(q['r']) else 0
    g = (x1-x0-w)/2; b = e['boxes'][0]
    return dict(pos=[round(pv, 3)]+e['pos'][1:], **{'from': [round(x0+g-pv, 3)]+b['from'][1:]}, grow=[round(g, 3)]+b['grow'][1:])


def coque(peau, v):
    """painted clothes of the NPC skin -> shell boxes on a 16 px strip; the hands stay the wearer's"""
    im = Image.new('RGBA', (128, 16)); parts = []; cx = 0
    def boite(os_, slot, w, h, src, fr, grow, faces):
        nonlocal cx
        u, y = src
        zones = dict(haut=(4, 0, w, 4), bas=(4+w, 0, w, 4), cotes=(0, 4, 2*w+8, h))
        for z in faces:
            zx, zy, zw, zh = zones[z]; dy = {'botte': 8}.get(slot, 0) if z == 'cotes' else 0
            im.paste(peau.crop((u+zx, y+zy+dy, u+zx+zw, y+zy+dy+zh)), (cx+zx, zy))
        e = dict(bone=os_, slot={'botte': 'boots'}.get(slot, slot), pos=[0., 0., 0.], rot=[0., 0., 0.], shell=True,
                 boxes=[dict(uv=[cx, v], **{'from': fr}, size=[w, h, 4], grow=grow)])
        if 'arm' in os_:
            x = -2.5 if 'right' in os_ else -1.5
            e['slim'] = dict(pos=[0., 0., 0.], **{'from': [x, fr[1], fr[2]]}, grow=[round(GROW-.5, 3), grow[1], grow[2]])
        parts.append(e); cx += 2*w+8
    boite('body', 'chestplate', 8, 12, (16, 16), [-4., 0., -2.], [GROW, 0., GROW], ('haut', 'bas', 'cotes'))
    boite('right_arm', 'chestplate', 4, 12, (40, 16), [-3., -2., -2.], [GROW]*3, ('haut', 'cotes'))
    boite('left_arm', 'chestplate', 4, 12, (32, 48), [-1., -2., -2.], [GROW]*3, ('haut', 'cotes'))
    j = GROW-.01                                          # never in the same plane as the torso
    for o, s in (('right_leg', (0, 16)), ('left_leg', (16, 48))): boite(o, 'leggings', 4, 8, s, [-2., 0., -2.], [j, 0., j], ('haut', 'cotes'))
    for o, s in (('right_leg', (0, 16)), ('left_leg', (16, 48))): boite(o, 'botte', 4, 4, s, [-2., round(8+j/2, 3), -2.], [j, round(j/2, 3), j], ('bas', 'cotes'))
    return im, parts


def decoupe(r, src, peau):
    """r = generator object of the NPC, src = assets holding its files, peau = its skin texture"""
    nom = r.nom; rel = json.load(open(f'{src}/relief/{nom}.json')); L, H = rel['texture']; parts = []
    assert len(rel['parts']) == len(r.p), nom
    for q, e in zip(r.p, rel['parts']):
        s = piece(nom, q)
        if not s: continue
        e = dict(e, slot=s)
        if 'arm' in q['o']: e['slim'] = mince(q, e)
        parts.append(e)
    im = Image.open(f'{src}/textures/relief/{nom}.png').convert('RGBA'); bas = im.getbbox()[3]
    H2 = H
    while H2 < bas+16: H2 *= 2
    bande, vet = coque(peau, bas)
    t = Image.new('RGBA', (L, H2)); t.paste(im, (0, 0)); t.paste(bande, (0, bas))
    lu = f'{src}/textures/relief/{nom}_lueur.png'; gl = None
    if os.path.exists(lu): gl = Image.new('RGBA', (L, H2)); gl.paste(Image.open(lu).convert('RGBA'), (0, 0))
    return dict(source=nom, texture=[L, H2], parts=vet+parts), t, gl


def modeles(seuls=None):
    """faction -> (generator object, NPC skin); seuls = only these sets"""
    import habitants_dune as H, tenue_guerre_fremen as G, tenue_distille as D, errants_dune as E
    import drape_fremen
    from relief_pillards import R
    out = {}
    for fac, (nom, _, _) in REFS.items():
        if seuls and fac not in seuls: continue
        h, cl = nom.split('_'); r = R(nom)
        if h == 'fw': getattr(G, cl)(r, G.PAL); peau = G.peau(cl)
        elif h == 'er': dessin, p, *_ = E.METIERS[cl]; dessin(r); peau = H.base(p, 'garde', 'a', False)   # the wide arms of the skin, also for a woman
        elif h == 'ds': D.corps(r); drape_fremen.poser(r, 'stillsuit'); peau = D.peau()
        elif h == 'pn':
            import pnj_dune as N
            g = next(n for n in N.GENS if N.job(n) == cl); N.GENS[g][0](r); peau = N.peau(g)
        elif cl in ('kaitain', 'salusa'):
            import sardaukar_tenues as S; r, peau = S.modele(cl)
        elif fac in PALIERS: r, peau = paliers_dune.modele(nom)
        else:
            H.bg_robe(r, H.P[h], cl in H.BG_CL) if h == 'bg' else H.CL[cl](r, H.P[h], h)
            peau = H.base(h, cl, 'a', False)
        out[fac] = r, peau
    return out


def ecrire(reliefs, seuls=None):
    for fac, (r, peau) in modeles(seuls).items():
        if REFS[fac][1]: j, t, gl = decoupe(r, reliefs[0], peau)
        else:                                             # no NPC wears it: its uncut relief is not shipped
            with tempfile.TemporaryDirectory() as tmp: r.ecrit([tmp]); j, t, gl = decoupe(r, tmp, peau)
            import tenue_distille; tenue_distille.ecarte(j)
        j['closed'] = fac in FERMES
        for d in reliefs:
            json.dump(j, open(f'{d}/relief/tenue_{fac}.json', 'w')); t.save(f'{d}/textures/relief/tenue_{fac}.png')
            if gl: gl.save(f'{d}/textures/relief/tenue_{fac}_lueur.png')
    print('player outfits', len(seuls or REFS))


# ---------------------------------------------------------------- what the mod does with the file, for checks and previews
def repli(fac):
    """flat fallback of a late era set (shown only if its relief is missing): the clothes painted on the skin of the NPC"""
    import habitants_dune as H, errants_dune as E
    import pnj_dune                                            # registers the palette of the armsmaster
    import sardaukar_tenues                                    # and of the court and Salusa Sardaukar
    pal = dict(swordmaster='sm', swordmaster_hk='smh', suk_doctor='sk', emperor='sh', kaitain='sdk', salusa='sds', chz_luthier='cz', chz_envoy='ez', **{n: p for n, (_, _, p) in paliers_dune.PALIERS.items()}).get(fac) or E.METIERS[fac][1]; peau = H.base(pal, 'garde', 'a', False); l1, l2 = Image.new('RGBA', (64, 32)), Image.new('RGBA', (64, 32))
    for z in ((16, 16, 40, 32), (40, 16, 56, 27)): l1.paste(peau.crop(z), z[:2])
    l1.paste(peau.crop((0, 28, 16, 32)), (0, 28)); l2.paste(peau.crop((0, 16, 16, 28)), (0, 16)); l2.paste(peau.crop((16, 28, 40, 32)), (16, 28))
    tissu = H.rgb(E.MAT[H.P[pal]['a']])+(255,)
    for z in ((8, 0, 16, 8), (0, 8, 32, 10), (0, 10, 8, 16), (16, 10, 32, 16)): l1.paste(tissu, z)
    return l1, l2


def porte(j, slots=SLOTS, slim=False):
    """the parts drawn for these worn pieces: same filter and same slim override as TenueJoueur.java"""
    parts = []
    for p in j['parts']:
        if p['slot'] not in slots: continue
        if slim and 'slim' in p:
            s = p['slim']; p = dict(p, pos=s['pos'], boxes=[dict(p['boxes'][0], **{'from': s['from'], 'grow': s['grow']})])
        parts.append(p)
    return dict(texture=j['texture'], parts=parts)


OS_MINCE = dict(right_arm=(-5, 2, 0, -2, -2, -2, 3, 12, 4, 40, 16), left_arm=(5, 2, 0, -1, -2, -2, 3, 12, 4, 32, 48))


def controle(ar):
    """each slot worn alone: a part must touch the body or a chain of parts of the same piece that touches it"""
    import apercu_relief as A
    mal = []
    for fac in REFS:
        j = json.load(open(f'{ar}/relief/tenue_{fac}.json'))
        for slim in (False, True):
            corps = dict(A.OS, **OS_MINCE) if slim else A.OS
            for slot in SLOTS:
                ps = porte(j, (slot,), slim)['parts']; vol = []
                for p in ps:
                    b = p['boxes'][0]; g = np.array(b['grow']); a = np.array(b['from'])-g; c = a+np.array(b['size'])+2*g
                    vol.append((p['bone'], np.array(p['pos']), A.rot(p['rot']), a, c))
                def grille(v):
                    _, pos, M, a, c = v
                    t = [np.linspace(a[i], c[i], max(3, int((c[i]-a[i])*4))) for i in range(3)]
                    return np.stack(np.meshgrid(*t, indexing='ij'), -1).reshape(-1, 3)@M.T+pos
                def dans(pts, v, m=.12):
                    _, pos, M, a, c = v; q = (pts-pos)@M
                    return bool(((q >= a-m)&(q <= c+m)).all(1).any())
                G = [grille(v) for v in vol]
                tient = {i for i, v in enumerate(vol) if dans(G[i], (0, np.zeros(3), np.eye(3), np.array(corps[v[0]][3:6]), np.array(corps[v[0]][3:6])+np.array(corps[v[0]][6:9])))}
                while True:
                    n = {i for i in range(len(vol)) if i not in tient and any(vol[k][0] == vol[i][0] and (dans(G[i], vol[k]) or dans(G[k], vol[i])) for k in tient)}
                    if not n: break
                    tient |= n
                mal += [(fac, slot, 'slim' if slim else 'wide', ps[i]['bone'], ps[i]['pos'], ps[i]['boxes'][0]) for i in range(len(vol)) if i not in tient]
                if not ps: mal.append((fac, slot, 'empty'))
    for m in mal: print('FLOATS', *m)
    print('check', 'FAILED' if mal else 'ok', len(REFS)*len(SLOTS), 'pieces, wide and slim')
    return not mal


def icone(ar, fac, slot):
    """32x32 inventory icon: the piece itself, seen from the front left, with a dark outline"""
    import apercu_relief as A
    j = json.load(open(f'{ar}/relief/tenue_{fac}.json')); t = np.array(Image.open(f'{ar}/textures/relief/tenue_{fac}.png').convert('RGBA'))
    bo = 1.4 if slot == 'boots' and fac in PALIERS else 0      # the two boots side by side
    pose = dict(A.OS, **{o: (x, 12)+A.OS[o][2:] for o, x in (('right_leg', -2.9-bo), ('left_leg', 2.9+bo))}) if slot == 'leggings' or bo else A.OS   # legs apart
    fond = np.zeros((64, 64, 4), 'uint8')
    if (fac, slot) == ('harkonnen_recruit', 'helmet'): fond[:16, :32] = (13, 12, 13, 255)      # the cowl shows a dark hollow, not its own cloth
    a = np.array(A.rendu(fond, [(porte(j, (slot,)), t)], 10 if slot == 'leggings' else 52 if bo else 24, 9, pose)).astype(float)
    plein = (np.abs(a-a[0, 0]).sum(2) > 0).astype(float); ys, xs = np.nonzero(plein)
    a, plein = a[ys.min():ys.max()+1, xs.min():xs.max()+1], plein[ys.min():ys.max()+1, xs.min():xs.max()+1]
    h, w = plein.shape; k = 30/max(h, w); n = max(1, round(w*k)), max(1, round(h*k))
    red = lambda c: np.array(Image.fromarray(c.astype('float32')).resize(n, Image.BOX))
    al = red(plein); rgb = np.stack([red(a[..., i]*plein)/np.maximum(al, 1e-6) for i in range(3)], -1)
    im = np.zeros((32, 32, 4), 'uint8'); y, x = (32-n[1])//2, (32-n[0])//2; ok = al > .5
    im[y:y+n[1], x:x+n[0]][ok] = np.dstack([np.clip((rgb-110)*1.12+116, 0, 255), np.full(al.shape, 255)])[ok]
    m = im[..., 3] > 0; b = np.pad(m, 1); bord = (b[:-2, 1:-1]|b[2:, 1:-1]|b[1:-1, :-2]|b[1:-1, 2:])&~m
    im[bord] = (18, 16, 20, 255)
    return Image.fromarray(im)


def planches(ar, am, peaux, sortie):
    """boards: NPC on the left, player on the right; one piece at a time; the seven players"""
    import apercu_relief as A
    from PIL import ImageDraw
    ouvre = lambda f: np.array(Image.open(f).convert('RGBA')); os.makedirs(sortie, exist_ok=True)
    steve, alex = ouvre(f'{peaux}/wide/steve.png'), ouvre(f'{peaux}/slim/alex.png'); mince_ = dict(A.OS, **OS_MINCE)
    ch = lambda n: (json.load(open(f'{ar}/relief/{n}.json')), ouvre(f'{ar}/textures/relief/{n}.png'))
    S = 9
    def joueur(fac, yaw, slots=SLOTS, slim=False):
        j, t = ch('tenue_'+fac)
        return A.rendu(alex if slim else steve, [(porte(j, slots, slim), t)], yaw, S, mince_ if slim else A.OS)
    def grille(nom, lignes, titres):
        w, h = lignes[0][0].size; m = 22; s = Image.new('RGB', (w*max(map(len, lignes)), (h+m)*len(lignes)), (40, 36, 32)); d = ImageDraw.Draw(s)
        for y, l in enumerate(lignes):
            for x, i in enumerate(l): s.paste(i, (x*w, y*(h+m)+m)); d.text((x*w+8, y*(h+m)+5), titres[y][x], fill=(240, 230, 210))
        s.save(f'{sortie}/{nom}.png')
    V = (('front', 0), ('three quarters', 35), ('back', 180), ('back three quarters', 215)); tous = []; seuls = []
    for fac, (nom, maison, job) in REFS.items():
        if not maison: continue                           # boards of tenue_distille.py
        peau = ouvre(f'{am}/textures/entity/citizen/{maison}/{job}male1_a.png')
        grille(fac, [[A.rendu(peau, [ch(nom)], y, S) for _, y in V], [joueur(fac, y) for _, y in V], [joueur(fac, y, slim=True) for _, y in V]],
               [[f'{t} {fac}, {v}' for v, _ in V] for t in ('NPC', 'player (wide)', 'player (slim)')])
        seuls.append([joueur(fac, y, (p,)) for p in SLOTS for y in (30, 210)]); tous.append(joueur(fac, 28))
    grille('one_piece_at_a_time', seuls, [[f'{f} {p}' for p in SLOTS for _ in 'ab'] for f in REFS if REFS[f][1]]); grille('seven_players', [tous], [[f for f in REFS if REFS[f][1]]])


if __name__ == '__main__':
    if sys.argv[1] == '--check': sys.exit(not controle(sys.argv[2]))
    if sys.argv[1] == '--preview': planches(*sys.argv[2:6])
    else: ecrire(sys.argv[1].split(','))
