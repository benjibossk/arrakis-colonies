"""Named NPCs (Easy NPC) in the validated House style: one unique relief and one base texture per person.
usage: pnj_dune.py <assets/dune_pillards[,other]> <assets/minecolonies[,other]> [--preview out.png [yaw]]
The preset name carries the marker "dune:pnj/<job>" (tools/pnj_skins_dune.py); PnjRenderer draws the matching relief.
House people wear the clothes of their House with one personal sign; the others have their own palette. No beards: see docs/HOUSE_STYLE.md."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import habitants_dune as H, tetes_dune as T
import drape_fremen
from relief_pillards import R, MAT
P = H.P
MAT.update(cf_vin='5e1f2a', cf_vin2='431720', cf_sarc='1f5553', cf_ivoire='d5ccb4',
  gu_pale='b9b4a6', gu_blanc='d2cdbf', gu_gris='77736a', gu_fonce='3b3935',
  pl_vert='4a6047', pl_vert2='34452f', pl_sable='b39a6b', pl_toile='cdb98a',
  ws_bleu='2d5f86', ws_bleu2='1f4562', ws_sable='c4a873', ws_toile='dccb9f', ws_terre='9a5b38',
  na_brique='8a3a26', na_brique2='64291c', wm_brun='4b382a', wm_nuit='2f2822', wm_ocre='8a6238', ct_ardoise='46586a', ct_ardoise2='33414f',
  gy_cuir='5b4431', gy_encre='7a2438', gy_vert='3f5140', gy_vert2='2b392d', gy_bois='7a4a26', gy_bois2='4a2c18', ja_terre='7d6242', ja_terre2='54402c', fe_gris='6d6a70', fe_gris2='4b4850',
  me_ard='5b5638', me_nuit='38351f', me_clair='787250', me_sapho='3a0d14', me_toile='d8ccb0',
  fa_terre='8f7a5a', fa_terre2='5f4d38', fa_lin='b9a883', fa_mer='2f8f8a', fa_mer2='1f625f')
P.update(
  cf=dict(a='cf_vin', b='cf_sarc', c='k_or', m='a_laiton', s='sombre', l='lueur_o', t='cf_ivoire', p='peau_c', n='k_or'),
  gu=dict(a='gu_pale', b='gu_gris', c='gu_blanc', m='acier', s='gu_fonce', l='lueur_o', t='gu_blanc', p='peau_h', n='c_cuivre'),
  pl=dict(a='pl_sable', b='pl_vert', c='pl_vert2', m='f_tuyau', s='f_noir', l='lueur_b', t='pl_toile', p='peau_c', n='c_cuivre'),
  ws=dict(a='ws_sable', b='ws_bleu', c='ws_bleu2', m='ws_terre', s='f_noir', l='lueur_b', t='ws_toile', p='peau_f', n='c_cuivre'),
  wm=dict(P['fr'], a='wm_brun', b='f_distille', c='wm_ocre', t='wm_nuit'),
  na=dict(P['fr'], t='na_brique', c='na_brique2', n='c_cuivre'),
  cb=dict(P['ct'], b='ct_ardoise', t='ct_ardoise', c='ct_ardoise2'),
  gy=dict(P['ct'], a='gy_cuir', b='gy_vert', c='gy_vert2', n='gy_vert2'), ja=dict(P['fr'], a='ja_terre', c='ja_terre2', t='f_brun'), fe=dict(P['co'], a='fe_gris', b='fe_gris2', t='k_nuit'),
  me=dict(a='me_ard', b='me_nuit', c='me_clair', m='acier', s='f_noir', l='lueur_b', t='me_nuit', p='peau_c', n='acier'),
  fa=dict(P['fr'], a='fa_terre', c='fa_terre2', t='fa_lin'))

def tete(r, p, h):
    """a named NPC has one fixed face: nose, ears and Harkonnen brow, which the inhabitants get from the tetes_dune layers"""
    H.nez(r, p); H.oreilles(r, p)
    if h == 'hk': r.b('head', -3.2, -5.9, -4.6, 6.4, 1, 1, p['p'])
    H.tete(r, p, h)
def corps(r):
    """drop the helmet or hood of a House outfit: the person shows the face"""
    r.p = [q for q in r.p if q['o'] != 'head']
def capuche(r, m, bord):
    b = r.b
    b('head', -5, -9.6, -4.6, 10, 2.4, 10.2, m); r.lr('head', -5.2, -7.6, -4.4, 1.3, 8.4, 9.6, m); b('head', -4.9, -7.6, 4, 9.8, 9.2, 1.6, m)
    b('head', -4.8, -8.4, -5.3, 9.6, 1.1, 1.2, bord); r.lr('head', -5.3, -7.4, -5, 1.1, 7.8, 1, bord)
def tuyau(r, p):
    r.b('head', 1.1, -3.6, -5.6, .9, 3, .8, p['m']); r.b('body', 1.6, -1.2, -3.9, .9, 7.6, .8, p['m']); r.b('body', -2.4, 5.8, -3.9, 4.8, 1.4, .9, p['m'])
def krys(r):
    r.b('body', 3.7, 8.6, -3.3, 1.1, 2.4, 1.1, 'cuir', (0, 0, -14)); r.b('body', 3.5, 10.8, -3.2, 1.4, 4.6, .9, 'ivoire', (0, 0, -14))
def robe(r, m, bord):
    r.lr('right_leg', -2.9, 0, -2.9, 5.8, 8.4, 5.8, m); r.lr('right_leg', -3.1, 7, -3.1, 6.2, 4.4, 6.2, m, bord=bord)

def choam_factor(r):
    p = P['cf']; tete(r, p, 'co'); T.coupe(r, 0, 'cheveu')
    # flat merchant cap with a gold band
    r.b('head', -5.2, -10, -5, 10.4, 2, 10.6, p['b']); r.b('head', -4.8, -8.3, -4.8, 9.6, 1.1, 9.6, p['n']); r.b('head', -1.1, -10.4, -5.6, 2.2, 2.6, 1, p['n']); r.b('head', -.5, -9.6, -6, 1, 1, .7, p['l'])
    r.b('body', -2.6, .4, -2.9, 5.2, 9.4, .9, p['t']); r.lr('body', -4.8, .2, -3, 2.4, 10, 1.1, p['a'], bord=p['n'])
    r.b('body', -5.2, -2, -3.2, 10.4, 2.6, 6.6, p['a'], bord=p['n']); r.lr('body', -3.6, .4, -3.7, 1, 4, .8, p['n'], (0, 0, -24)); r.b('body', -1.4, 3.6, -4, 2.8, 2.8, 1, p['n']); r.b('body', -.7, 4.3, -4.4, 1.4, 1.4, .8, p['b'])
    r.b('body', -4.8, 8.2, -3.1, 9.6, 2.8, 6.2, p['b'], bord=p['n']); r.b('body', -4.4, 10.6, -3.6, 1.8, 6.4, .9, p['b'], anim='pan', force=.6, piv=(-3.4, 10.6, -3.2), bord=p['n'])
    r.lr('body', -4.9, 10.8, -2.9, 3.2, 10, .9, p['a'], anim='pan', force=.4, piv=(-3, 11, -2.6), bord=p['n']); H.cotes(r, p['a'], 10, p['n'])
    r.b('body', -5, 0, 2.6, 10, 20, .9, p['a'], (5, 0, 0), (0, 0, 2.8), 'cape', bord=p['n'])
    r.lr('right_arm', -4.4, -3.3, -3, 5.6, 2.6, 6, p['a'], (0, 0, -8), bord=p['n']); r.lr('right_arm', -3.8, 4.6, -3, 5.6, 4, 6, p['a'], bord=p['n']); r.lr('right_arm', -3.5, 8.4, -2.6, 5, 1.2, 5.2, p['t'])
    # ledger and purse
    r.b('body', 4, 9.6, -2.4, 2, 5.2, 4.4, 'cuir', (0, 0, -5)); r.b('body', 4.2, 10, -2, 2.2, 4.4, 3.6, 'ivoire', (0, 0, -5)); r.b('body', -6, 10.2, -1.6, 2, 3, 3, p['n'], (0, 0, 5)); H.bottes(r, p, 5)
def guild_agent(r):
    p = P['gu']; H.nez(r, p)
    # smooth tall cowl, ring collar, spice respirator fed by a back tank
    r.b('head', -4.9, -10.4, -4.4, 9.8, 3.4, 9.8, p['c']); r.b('head', -4.1, -11.6, -3.4, 8.2, 1.4, 8, p['c']); r.lr('head', -5.1, -7.4, -4.2, 1.2, 8, 9.2, p['a']); r.b('head', -4.8, -7.4, 4, 9.6, 8, 1.5, p['a'])
    r.b('head', -4.8, -7.9, -5, 9.6, 1, 1.2, p['b']); r.b('head', -.6, -11.9, -4.8, 1.2, 4.4, 9.8, p['b'])
    r.b('head', -2.6, -3, -5.5, 5.2, 3, 1.5, p['s']); r.b('head', -1.2, -2.4, -6.2, 2.4, 1.8, 1, p['m']); r.b('head', -.6, -1.9, -6.5, 1.2, .8, .6, p['l']); r.lr('head', -4.6, -2.4, -5.2, 2.4, 1.3, 1.3, p['m'])
    r.b('body', -5.6, -1.8, -4, 11.2, 1.6, 8, p['s']); r.b('body', -5.2, -.6, -3.7, 10.4, 1.8, 7.4, p['c'], bord=p['n'])
    r.b('body', -4.7, 1, -2.8, 9.4, 9.6, 5.6, p['a']); r.b('body', -1.8, 1.2, -3.3, 3.6, 10, .9, p['c'], bord=p['n']); r.b('body', -1.3, 2.2, -3.8, 2.6, 2.6, .9, p['n']); r.b('body', -.6, 2.9, -4.2, 1.2, 1.2, .7, p['l'])
    r.b('body', -4.9, 8.6, -3, 9.8, 1.6, 6, p['b']); H.pans(r, p['c'], None, 11, 4, p['n']); H.cotes(r, p['a'], 10, p['b']); robe(r, p['a'], p['b'])
    r.lr('right_arm', -4.8, -3.6, -3.2, 6, 2.6, 6.4, p['c'], (0, 0, -8), bord=p['n']); r.lr('right_arm', -3.8, -1.2, -2.8, 5, 6.4, 5.6, p['a']); r.lr('right_arm', -4.4, 5, -3.2, 6, 4.8, 6.4, p['a'], (0, 0, -3), bord=p['n']); r.lr('right_arm', -3.4, 9.6, -2.4, 4.8, 1.2, 4.8, p['s'])
    r.b('body', -2.8, .6, 2.6, 5.6, 8.6, 3.4, p['m']); r.b('body', -1.4, 2, 5.6, 2.8, 5, .9, p['l']); r.b('body', -3.1, 1.4, 2.5, 6.2, 1, 3.8, p['s']); r.b('body', -3.1, 7, 2.5, 6.2, 1, 3.8, p['s'])
def planetologist(r):
    p = P['pl']; tete(r, p, 'co'); T.coupe(r, 2, 'hr_chat'); H.lunettes(r, p, True); tuyau(r, p)
    # green hood lowered on the shoulders, field coat, sample tubes, probe and rolled map
    r.b('body', -5.2, -2, -3.4, 10.4, 2.8, 7, p['b'], (4, 0, 0), bord=p['c']); r.b('body', -3.8, -2.6, 2.6, 7.6, 4.4, 2, p['b'])
    r.lr('body', -4.7, .5, -2.9, 3.2, 9.4, 1, p['a']); r.b('body', -1.6, .5, -2.7, 3.2, 9, .8, p['b']); r.lr('body', -4.2, 2, -3.4, 2.2, 2.4, .9, p['t'])
    r.b('body', -.6, 0, -3.5, 1.2, 11.4, .8, 'cuir', (0, 0, -42), (0, 5.6, 0)); H.ceinture(r, p)
    for i in range(3): r.b('body', -3.4+i*1.3, 9.6, -4, .9, 2.6, .9, p['l'] if i != 1 else 'lueur_o'); r.b('body', -3.5+i*1.3, 9.1, -4.1, 1.1, .8, 1.1, p['s'])
    r.lr('body', -4.8, 10.8, -2.9, 3, 7.6, .9, p['a'], anim='pan', force=.5, piv=(-3, 11, -2.6), bord=p['c']); H.cotes(r, p['a'], 7.4, p['c']); r.b('body', -4.4, 11, 2.2, 8.8, 7.6, .9, p['a'], anim='cape', force=.5, piv=(0, 11, 2.4), bord=p['c'])
    H.manches(r, p); H.bottes(r, p); r.lr('right_leg', -2.5, 4.4, -3.3, 4.6, 2.4, 1.4, p['c'])
    r.b('body', -3.6, 2, 2.4, 7.2, 7, 3, 'cuir'); r.b('body', -3.9, 4.2, 2.3, 7.8, 1, 3.4, p['s']); r.b('body', -4.6, -.2, 3.4, 9.2, 2, 2, 'ivoire'); r.b('body', 3.4, -7, 4, .9, 17, .9, p['m'], (0, 0, 6)); r.b('body', 3.6, -8.8, 3.5, 1.8, 2, 1.8, p['l'], (0, 0, 6))
    r.b('left_arm', 2.6, 3.6, -2.4, 1.2, 3.2, 4.6, p['s']); r.b('left_arm', 3.2, 4.2, -1.6, .9, 2, 3, p['l'])
def water_seller(r):
    p = P['ws']; H.nez(r, p)
    # wide blue turban with a hanging end, yoke of water jars
    r.b('head', -5, -9.8, -4.9, 10, 2, 10.2, p['b'], (3, 0, 4)); r.b('head', -5.3, -8.3, -5.2, 10.6, 1.8, 10.6, p['c'], (0, 0, -4)); r.b('head', -4, -11, -3.8, 8, 1.6, 8, p['b'], (0, 0, 3)); r.b('head', -.9, -9.4, -5.8, 1.8, 1.8, 1, p['n'])
    r.lr('head', -4.9, -6.8, -3, 1.1, 6.6, 7.6, p['b']); r.b('head', -4.7, -7, 4, 9.4, 7.2, 1.3, p['b']); r.b('head', 2.6, -1.2, 4.2, 2.2, 7, .8, p['b'], (8, 0, -6), bord=p['t'])
    r.b('body', -4.9, -1.8, -3.5, 9.8, 2.8, 7, p['b'], (4, 0, 0)); r.lr('body', -4.7, .6, -2.9, 4.4, 9.4, 1, p['a']); r.b('body', -.7, .6, -3.1, 1.4, 9.4, .8, p['t'])
    r.b('body', -.6, 0, -3.5, 1.2, 11.4, .8, 'cuir', (0, 0, -42), (0, 5.6, 0))
    for i in range(3): r.b('body', -2.7+i*2, 6.2-i*2.2, -4.2, 1.5, 1.5, 1, p['n'])
    r.b('body', -4.8, 8.6, -3.1, 9.6, 2.4, 6.2, p['b'], bord=p['c']); r.b('body', 1.6, 10.8, -3.6, 2, 6.4, .9, p['b'], anim='pan', force=.6, piv=(2.6, 10.8, -3.2), bord=p['t'])
    H.pans(r, p['a'], p['a'], 10, 6.2, p['c']); H.cotes(r, p['a'], 9.4, p['c']); robe(r, p['a'], p['c']); H.manches(r, p, p['a'], p['t']); r.lr('right_leg', -2.6, 11, -3.6, 5, 1, 6.2, 'cuir')
    # shoulder yoke and two jars at the back, water skin at the hip
    r.b('body', -9, -.6, 3, 18, 1.2, 1.4, 'cuir'); r.lr('body', -4.6, 1.6, 2.6, 4.2, 6.6, 4, p['m']); r.lr('body', -4, .4, 3.2, 3, 1.4, 2.8, p['b']); r.lr('body', -4.8, 3.6, 2.5, 4.6, 1, 4.3, p['b'])
    r.lr('body', -9.4, .4, 2.8, 2.6, 4.8, 2.4, p['m'], bord=p['b']); r.lr('body', -8.9, -.2, 3.2, 1.6, 1, 1.6, p['l'])
    r.b('body', 4, 9.8, -2.2, 2.2, 4.4, 3.8, 'cuir', (0, 0, -6)); r.b('body', 4.6, 9, -.9, 1, 1.2, 1.2, p['n'], (0, 0, -6))
def worm_master(r):
    p = P['wm']; H.garde_fr(r, p); drape_fremen.poser(r, 'garde'); corps(r); H.nez(r, p)
    # sand rider: open face, tied scarf, goggles up, maker hooks and rope on the back
    r.b('head', -4.8, -9.4, -4.7, 9.6, 2.2, 9.8, p['a'], (3, 0, 0)); r.b('head', -5, -7.8, -5, 10, 1.1, 10.2, p['c']); r.lr('head', -4.9, -6.8, -2.6, 1.1, 5.4, 7, p['a']); r.b('head', -4.7, -7, 4, 9.4, 7.4, 1.3, p['a'])
    r.b('head', -4.9, -1.2, -5, 9.8, 2.2, 9.8, p['c'], (4, 0, 0)); H.lunettes(r, p, True)
    for s in (-1, 1): r.b('body', -.5, -9, 5+s*.5, 1, 22, 1, p['m'], (0, 0, 32*s), (0, 3, 5)); r.b('body', -.5 if s > 0 else -2.9, -9.6, 5+s*.5, 3.4, 1.2, 1, 'ivoire', (0, 0, 32*s), (0, 3, 5)); r.b('body', 2 if s > 0 else -2.9, -8.8, 5+s*.5, .9, 2.6, 1, 'ivoire', (0, 0, 32*s), (0, 3, 5))
    r.b('body', 3.6, 8, -3, 2.6, 5, 5, 'ivoire2', (0, 0, -8)); r.b('body', 4.1, 9.4, -3.3, 2.4, 2.2, 5.6, 'cuir', (0, 0, -8))
def fremen_naib(r):
    p = P['na']; H.noble(r, p, 'fr'); drape_fremen.poser(r, 'noble'); corps(r); H.nez(r, p); capuche(r, p['t'], p['c']); tuyau(r, p)
    r.b('body', -4.8, -1.4, -3.8, 9.6, 2.4, 4, p['a'], (4, 0, 0)); krys(r)
def smuggler_boss(r):
    p = P['ct']; H.soldat_ct(r, p); corps(r); H.nez(r, p); H.oreilles(r, p); T.coupe(r, 1, 'hr_noir')
    # eye patch, red neck scarf, long leather coat
    r.b('head', -4.6, -6.6, -4.7, 9.2, .9, 9.2, p['s'], (0, 0, 8)); r.b('head', 1, -5.2, -5, 2.8, 2.4, 1, p['s']); r.b('head', -4.9, -.8, -5, 9.8, 2.2, 9.8, 'na_brique', (6, 0, 0)); r.b('body', -3.4, .6, -4.2, 3, 3.4, .8, 'na_brique', (0, 0, 14))
    r.lr('body', -4.9, 10.8, -2.9, 3.2, 8.6, .9, p['a'], anim='pan', force=.4, piv=(-3, 11, -2.6), bord=p['c']); H.cotes(r, p['a'], 8.6, p['c'])
def smuggler_contact(r):
    p = P['cb']; H.civil(r, p, 'ct'); corps(r); H.nez(r, p); capuche(r, p['b'], p['c']); r.b('head', -4.6, -2.6, -5.1, 9.2, 3, 1, p['s'])
    r.b('body', -5.3, -2, -3.4, 10.6, 3.6, 7, p['b'], (3, 0, 0), bord=p['c']); r.b('body', -5, 0, 2.6, 10, 17, .9, p['b'], (5, 0, 0), (0, 0, 2.8), 'cape', bord=p['c'])
    r.lr('right_arm', -4.6, -3.4, -3.1, 5.6, 4.4, 6.2, p['b'], (0, 0, -8), bord=p['c']); r.b('body', -1, .4, -4, 2, 1.6, .9, 'c_cuivre')
def atreides_officer(r):
    p = P['at']; H.soldat_at(r, p); corps(r); H.nez(r, p); H.oreilles(r, p); T.coupe(r, 1, 'cheveu')
    r.b('body', -5, -2.4, -3, 10, 1.8, 6.4, p['a'], bord=p['n']); r.lr('right_arm', -5, -4, -3.5, 6.2, 1, 7, p['n'], (0, 0, -8)); r.b('body', -3.4, 1.4, -4.6, 1.6, 1.6, .8, p['n']); r.b('body', 1.4, 1.2, -4.8, 2.2, 1, .8, p['n'])
def harkonnen_officer(r):
    from relief_pillards import torse_h, bras_h, tabard, flancs, jambes_h, dos_h, cape_h
    p = P['hk']; torse_h(r); bras_h(r); dos_h(r); tabard(r); flancs(r); jambes_h(r); cape_h(r, 8.6, 18, z=5); corps(r); tete(r, p, 'hk')
    # rank: high collar, burgundy sash and lacquered throat plate
    r.b('body', -5.4, -3.6, 1.8, 10.8, 4, 1.1, p['a'], (-12, 0, 0), (0, 0, 2.4), bord=p['n']); r.lr('body', -5.6, -3, -1.6, 1.1, 3.6, 4.6, p['a'], (0, 0, -10), bord=p['n'])
    r.b('body', -.9, -1, -4.8, 1.9, 12.4, .8, p['n'], (0, 0, 40), (0, 4.8, 0)); r.b('body', -1.4, .2, -5.1, 2.8, 2, .9, p['m'])
def sardaukar_bashar(r):
    p = P['co']; H.soldat_co(r, p); corps(r); H.nez(r, p); H.oreilles(r, p); T.coupe(r, 0, 'hr_gris')
    # black officer cap with gold band, gold shoulder boards
    r.b('head', -5, -10.6, -4.8, 10, 2.6, 10, p['s']); r.b('head', -4.8, -8.2, -4.8, 9.6, 1, 9.6, p['n']); r.b('head', -4.4, -7.4, -6.6, 8.8, .8, 2.4, p['s']); r.b('head', -1, -10.4, -5.4, 2, 2.2, 1, p['n'])
    r.lr('right_arm', -4.8, -4.2, -3.3, 5.8, 1, 6.6, p['n'], (0, 0, -8)); r.b('body', -.8, -1, -4.8, 1.7, 12, .8, p['b'], (0, 0, -40), (0, 4.8, 0), bord=p['n'])
def reverend_mother(r): H.bg_robe(r, P['bg'], True); r.p = [q for q in r.p if q['m'] != 'lueur_b']; H.nez(r, P['bg'])
def sister_a(r): H.bg_robe(r, P['bg'])
def sister_b(r):
    p = P['bg']; H.bg_robe(r, p); r.p = [q for q in r.p if not (q['o'] == 'head' and q['m'] in (p['t'], p['c'], 'lueur_b'))]
    H.nez(r, p); r.lr('head', -4.5, -7.4, -4.7, 1.8, 5.6, 1.2, 'hr_auburn'); r.b('head', -4.4, -7.8, -4.8, 8.8, 1.3, 1.2, 'hr_auburn')

# ---------- people of the last acts (docs/VISION.md) ----------
def sobre(r, swap):
    """the same outfit in other materials"""
    for q in r.p:
        for k, v in q.items():
            if isinstance(v, str) and v in swap: q[k] = swap[v]


def gurney(r):
    p = P['gy']; H.soldat_ct(r, p); corps(r); sobre(r, dict(c_cuivre='gy_cuir', c_cuir='gy_cuir')); H.nez(r, p); H.oreilles(r, p); T.coupe(r, 0, 'hr_gris')
    # Atreides veteran in smuggler leather: inkvine scar on the jaw, old green mantle, baliset on the back
    r.b('head', 1.5, -2.6, -4.7, .8, 2.6, .8, 'gy_encre', (0, 0, 22)); r.b('head', 2.7, -1.6, -4.6, 1.7, .7, .8, 'gy_encre')
    r.b('body', -5.2, -2, -3.6, 10.4, 2.6, 7.2, p['b'], (3, 0, 0), bord=p['c']); r.b('body', -5, 0, 2.6, 6.6, 12, .9, p['b'], (5, 0, 0), (0, 0, 2.8), 'cape', bord=p['c'])
    r.b('body', -.5, -.4, -3.9, 1.2, 12, .8, 'cuir', (0, 0, -42), (0, 5.6, 0)); r.b('body', -3.6, 1.6, -4.4, 1.8, 1.8, .8, 'a_laiton')
    t, o = (0, 0, -30), (0, 5, 5)
    r.b('body', -2.6, 5, 3.8, 5.2, 6.4, 2.4, 'gy_bois', t, o, bord='gy_bois2'); r.b('body', -2, 3.6, 4, 4, 1.8, 2, 'gy_bois', t, o); r.b('body', -.7, -8, 4.3, 1.4, 12.4, 1.2, 'gy_bois2', t, o)
    r.b('body', -1.3, -10.4, 4.2, 2.6, 2.8, 1.4, 'gy_bois2', t, o); r.b('body', -.4, -8, 5.5, .8, 17, .6, 'ivoire', t, o); r.b('body', -1.1, 7, 5.9, 2.2, 2.2, .6, 'f_noir', t, o)
def jamis(r):
    p = P['ja']; H.garde_fr(r, p); drape_fremen.poser(r, 'garde'); corps(r); H.nez(r, p); H.oreilles(r, p); tuyau(r, p)
    # bare head, tight dark hair tied behind, headband, two crysknives: he fights with both hands
    r.b('head', -4.3, -8.6, -4.2, 8.6, 1.4, 8.4, 'hr_noir'); r.b('head', -4.3, -7.4, .4, 8.6, 4.4, 4, 'hr_noir'); r.b('head', -1.2, -7, 4.2, 2.4, 3.6, 1.8, 'hr_noir')
    r.b('head', -4.7, -6.9, -4.7, 9.4, 1, 9.6, p['c']); r.b('head', -4.9, -.9, -5, 9.8, 2, 9.8, p['t'], (4, 0, 0)); krys(r)
    r.b('body', -4.8, 8.6, -3.3, 1.1, 2.4, 1.1, 'cuir', (0, 0, 14)); r.b('body', -4.9, 10.8, -3.2, 1.4, 4.6, .9, 'ivoire', (0, 0, 14))
def farok(r):
    p = P['fa']; H.civil(r, p, 'fr'); drape_fremen.poser(r, 'civil'); corps(r); H.nez(r, p); H.oreilles(r, p); T.coupe(r, 0, 'hr_gris'); robe(r, p['a'], p['c'])
    # old veteran at home: grey hair, scarred brow, heavy mantle on one shoulder, and a scarf the colour of the sea he went to war for
    r.b('head', -3.2, -6.4, -4.6, .7, 3, .7, 'na_brique2', (0, 0, -16)); r.b('head', -4.9, -1.2, -5, 9.8, 2.4, 9.8, 'fa_mer', (4, 0, 0)); r.b('head', -4.7, .8, -4.8, 9.4, .8, 9.4, 'fa_mer2', (4, 0, 0))
    r.b('body', 1.4, 1, -4.1, 2.4, 9.4, .9, 'fa_mer', (0, 0, 4), bord='fa_mer2')
    r.b('body', -5.4, -1.6, -3.5, 6.2, 5.6, 7, p['c'], (0, 0, -8)); r.b('body', -5, 0, 2.6, 10, 19, .9, p['c'], (5, 0, 0), (0, 0, 2.8), 'cape', bord=p['t'])
    krys(r)
def rabban(r):
    from relief_pillards import torse_h, bras_h, tabard, flancs, jambes_h, dos_h, cape_h
    p = P['hk']; torse_h(r); bras_h(r, pointes=True); dos_h(r); tabard(r); flancs(r); jambes_h(r, True); cape_h(r, 12, 19, 'h_noir', 'bordeaux', z=5); corps(r); H.nez(r, p); H.oreilles(r, p)
    # the Beast: thick neck and brow, wide layered shoulders, broad belt
    r.b('head', -3.6, -5.9, -4.8, 7.2, 1.2, 1, p['p']); r.b('body', -3.8, -2.2, -2.6, 7.6, 2.8, 5.6, p['p'])
    r.lr('right_arm', -6, -5, -4, 7, 2, 8, p['a'], (0, 0, -10), bord=p['n']); r.lr('right_arm', -5.6, -2.8, -3.7, 3, 2.4, 7.4, p['m'], (0, 0, -6))
    r.b('body', -5.6, 8.6, -4.4, 11.2, 2.8, 8.8, p['a'], bord=p['c']); r.b('body', -1.8, 8.4, -5.1, 3.6, 3.2, .9, p['n'])
def baron(r):
    p = P['hk']; H.nez(r, p); H.oreilles(r, p)
    # huge body in one long black gown carried by suspensors, heavy jowls, high back collar
    r.b('head', -4.5, -2.6, -4.7, 9, 3.4, 8, p['p']); r.b('head', -3.4, -5.7, -4.6, 6.8, .9, .8, p['p']); r.b('body', -5.2, -5, 2.8, 10.4, 6, 1.2, p['a'], (-12, 0, 0), (0, 0, 3), bord=p['n'])
    r.b('body', -6.2, -1.2, -4.4, 12.4, 4.4, 9, p['a']); r.b('body', -7.8, 2.6, -6.8, 15.6, 3, 12.8, p['a']); r.b('body', -8.6, 5, -8, 17.2, 7, 14.6, p['a'])
    r.b('body', -8, 11.6, -7.2, 16, 6.4, 13.6, p['a']); r.b('body', -7.4, 17.6, -6.4, 14.8, 6, 12.4, p['a'], bord=p['c'])
    for y, z in ((3.2, -7.2), (6, -8.4), (8.8, -8.4), (13, -7.6)): r.b('body', -.6, y, z, 1.2, 1.4, .8, p['c'])
    r.b('body', -8.9, 9.8, -8.3, 17.8, 1.2, 15.2, p['s']); r.lr('body', -9.2, 9.2, -2, 1.2, 2.6, 4, 'acier'); r.lr('body', -9.6, 10, -1, .8, 1, 2, p['l']); r.b('body', -1.4, 9, -8.8, 2.8, 2.6, .9, p['n'])
    r.lr('right_arm', -5, -3, -3.4, 6, 5, 6.8, p['a']); r.lr('right_arm', -4.8, 1.6, -3.4, 5.6, 6.4, 6.8, p['a'], bord=p['c'])
def feyd(r):
    from relief_pillards import cape_h
    p = P['hk']; H.nez(r, p); H.oreilles(r, p)
    # na-Baron, lean fighter: ribbed black leather, bare throat, one shoulder plate, half cape, two blades
    r.b('head', -3.4, -5.8, -4.6, 6.8, .8, .8, p['p'])
    for i in range(5): r.b('body', -4.6+i*.18, 1+i*1.7, -2.9, 9.2-i*.36, 1.3, 5.8, p['b'] if i % 2 else p['a'])
    r.b('body', -.6, .8, -3.4, 1.2, 9, .8, p['m']); r.b('body', -4.8, -.8, -2.8, 9.6, 2, 5.8, p['a'], bord=p['c'])
    r.b('left_arm', -1.4, -3.6, -3.2, 5.8, 2.2, 6.4, p['m'], (0, 0, 8), bord=p['c']); r.b('left_arm', -1.2, -1.4, -3, 5.2, 2, 6, p['a'], bord=p['c']); r.lr('right_arm', -3.7, 3.4, -2.7, 5, 6, 5.4, p['a'], bord=p['c'])
    r.b('body', -4.7, 9.6, -3, 9.4, 1.8, 6, p['s']); r.b('body', -1, 9.4, -3.5, 2, 2.2, .8, p['n']); H.pans(r, p['a'], p['a'], 8, 4.6, p['n']); cape_h(r, 7, 17, 'h_noir', 'bordeaux', z=3)
    r.lr('right_leg', -2.6, 5, -2.8, 5.2, 7, 5.6, p['a'], bord=p['c']); r.lr('right_leg', -2.5, 4, -3.4, 4.8, 2.4, 1, p['m'])
    r.lr('body', -5.4, 9.4, -1, 1, 2.6, 1.4, 'cuir', (0, 0, 8)); r.lr('body', -5.3, 12, -.8, .8, 5, 1, 'acier', (0, 0, 8))
def fenring(r):
    p = P['fe']; H.noble(r, p, 'co'); corps(r); H.nez(r, p); H.oreilles(r, p); T.coupe(r, 2, 'hr_noir')
    # small grey courtier: narrow high collar, long plain coat, chain of office and a single glove for the blade
    r.b('body', -4.2, -2.8, 1.4, 8.4, 3.2, 1.2, p['a'], (-8, 0, 0), bord=p['n']); r.lr('body', -4.6, -2.4, -2.4, 1, 3, 4.6, p['a'], bord=p['n'])
    r.b('body', -3, 1, -4, 6, .9, .8, p['n']); r.b('body', -1.2, 1.6, -4.3, 2.4, 2.6, .9, p['n']); r.b('body', -.6, 2.3, -4.8, 1.2, 1.2, .6, 'na_brique'); H.cotes(r, p['a'], 10, p['c']); r.b('right_arm', -3.6, 6.4, -2.6, 4.9, 3.8, 5.2, p['s'])

def mentat_master(r):
    p = P['me']; H.nez(r, p); H.oreilles(r, p); T.coupe(r, 0, 'hr_gris')
    # human computer (Hawat in the 2021 film): dark sapho mark on the lower lip, plain olive tunic with a high collar,
    # black belt and shoulder strap, pale open parasol resting on the shoulder
    r.b('head', -.6, -1.7, -4.6, 1.2, 1.7, .8, 'me_sapho')
    r.b('body', -4.7, -1.8, -2.9, 9.4, 2.4, 5.8, p['a'], bord=p['c']); r.b('body', -5.2, .4, -3.2, 10.4, 9, 6.4, p['a'])
    r.b('body', -.5, .8, -3.8, 1, 8.4, .8, p['b']); r.b('body', 1.6, 2.6, -3.9, 2.4, .8, .9, p['m'])
    r.b('body', -1, -1.6, -4.2, 2, 12.6, 1, p['s'], (0, 0, 32), (0, 4.6, -3.6)); r.b('body', -1, -1.6, 3.1, 2, 12.6, .8, p['s'], (0, 0, -32), (0, 4.6, 3.4))
    r.b('body', -5.5, 8.8, -3.6, 11, 2, 7.2, p['s']); r.b('body', -1.5, 8.5, -4.2, 3, 2.6, .9, p['m'])
    r.lr('body', -5.2, 10.6, -3.5, 5, 7.2, 1.1, p['a'], anim='pan', force=.35, piv=(-2.6, 10.8, -3), bord=p['b']); H.cotes(r, p['a'], 7, p['b'])
    r.b('body', -5, 10.6, 2.6, 10, 7.4, 1, p['a'], (4, 0, 0), (0, 10.6, 3), 'cape', bord=p['b'])
    r.lr('right_arm', -4, -2.6, -2.9, 5.6, 2.6, 5.8, p['a'], bord=p['c']); r.lr('right_arm', -3.6, 0, -2.6, 4.8, 7.4, 5.2, p['a']); r.lr('right_arm', -3.9, 6.8, -2.9, 5.4, 2, 5.8, p['b'])
    # calculating slate at the belt
    r.b('body', 5, 10.4, -2.4, 1.4, 5, 4.4, p['m'], (0, 0, -5)); r.b('body', 6.3, 11.2, -1.7, .6, 3.2, 3, p['l'], (0, 0, -5))
    t, o = (-56, 0, 0), (0, 2, 4.4)
    r.b('body', -4.6, -10, 4, 1, 16, 1, 'gy_bois2', t, o)
    for w, d in ((20, 8.4), (8.4, 20), (15.4, 15.4)): r.b('body', -4.1 - w / 2, -9.2, 4.5 - d / 2, w, .8, d, 'me_toile', t, o, bord='gy_bois2')
    r.b('body', -8.6, -10, 0, 9, .9, 9, 'me_toile', t, o, bord='gy_bois2'); r.b('body', -4.9, -11.2, 3.7, 1.6, 1.4, 1.6, 'gy_bois2', t, o)
    H.bottes(r, p, 5)

# name of the preset -> (drawing, palette, class of the base paint, blue spice eyes, woman)
# ---------- the armsmaster: a hired blade teacher, nobody of the books or the films (docs: tools/pnj_dune.py) ----------
# One sign readable from afar: a long baldric with two blades and a single quilted sleeve on the left arm.
# The sash is the colour of the House that pays.
MAT.update(sm_ivoire='d2c8b0', sm_ecru='a89c86', sm_cuir='5b3a26', sm_cuir2='3a2418', sm_couture='9c917c', sm_matelas='c4b99f',
  sm_vert='3f6a47', sm_rouge='7a222b', sm_fourreau='2b211c', sm_acier='9a9ca0')
P.update(
  sm=dict(a='sm_ivoire', b='sm_cuir2', c='sm_vert', m='sm_acier', s='sm_fourreau', l='lueur_o', t='sm_ivoire', p='peau_c', n='sm_cuir'),
  smh=dict(a='sm_ecru', b='sm_fourreau', c='sm_rouge', m='sm_acier', s='sm_fourreau', l='lueur_o', t='sm_ecru', p='peau_c', n='sm_cuir'))
def maitre(r, key, hair):
    p = P[key]; a, sash = p['a'], p['c']
    H.nez(r, p); H.oreilles(r, p); T.coupe(r, 0, hair)
    # short hair tied at the back
    r.b('head', -1.3, -6.4, 4.2, 2.6, 2.4, 1.6, hair); r.b('head', -1.4, -5.4, 4.3, 2.8, .7, 1.7, 'sm_cuir'); r.b('head', -.8, -4.4, 4.5, 1.6, 2.8, 1, hair, (14, 0, 0))
    # close jacket with a straight collar and a row of studs
    r.b('body', -4.4, -1.1, -2.7, 8.8, 1.9, 5.4, a, bord='sm_cuir'); r.b('body', -4.3, .6, -2.7, 8.6, 8.4, .6, a); r.b('body', -4.3, .6, 2.1, 8.6, 8.4, .6, a)
    for y in (2.2, 4.4, 6.6): r.b('body', 2.2, y, -3, .9, .9, .5, 'sm_acier')
    # the sash of the House, knotted on the right, two tails
    r.b('body', -4.5, 8.9, -2.9, 9, 2.5, 5.8, sash); r.b('body', -4.2, 9, -3.6, 2, 2, .9, sash)
    r.b('body', -4.1, 10.8, -3.4, 1.6, 5.2, .6, sash, (0, 0, 5)); r.b('body', -2.5, 10.8, -3.3, 1.3, 3.8, .5, sash, (0, 0, -6))
    # the long baldric, left shoulder to right hip, and the strap of the back
    r.b('body', -1, -.9, -3.3, 2, 12.6, .7, 'sm_cuir', (0, 0, 41), (0, 5, -3)); r.b('body', -.8, 2.6, -3.7, 1.6, 1.8, .5, 'sm_acier', (0, 0, 41), (0, 5, -3))
    r.b('body', -1, -.9, 2.6, 2, 12.6, .7, 'sm_cuir', (0, 0, -41), (0, 5, 3))
    # long blade across the back, hilt over the right shoulder
    r.b('body', -.9, -1, 3.2, 1.8, 14, 1, 'sm_fourreau', (0, 0, -41), (0, 5, 3.6)); r.b('body', -2.2, -2, 3.2, 4.4, 1.1, 1.1, 'sm_acier', (0, 0, -41), (0, 5, 3.6))
    r.b('body', -.6, -5.6, 3.3, 1.2, 3.7, .9, 'sm_cuir2', (0, 0, -41), (0, 5, 3.6)); r.b('body', -.9, -6.8, 3.2, 1.8, 1.3, 1.1, 'sm_acier', (0, 0, -41), (0, 5, 3.6))
    r.b('body', -1, 11.8, 3.15, 2, 1.4, 1.1, 'sm_acier', (0, 0, -41), (0, 5, 3.6))
    # short blade hung at the left hip, in front of the arm so it reads from the front
    r.b('body', 2.6, 10.6, -3.65, 1.6, 7.4, .9, 'sm_fourreau', (0, 0, -22.5), (3.4, 10.6, -3.2)); r.b('body', 2, 9.7, -3.85, 2.8, .9, 1.3, 'sm_acier', (0, 0, -22.5), (3.4, 10.6, -3.2))
    r.b('body', 2.85, 7.2, -3.7, 1.1, 2.5, 1, 'sm_cuir2', (0, 0, -22.5), (3.4, 10.6, -3.2)); r.b('body', 2.7, 6.4, -3.85, 1.4, .9, 1.3, 'sm_acier', (0, 0, -22.5), (3.4, 10.6, -3.2))
    r.b('body', 2.45, 16.6, -3.8, 1.9, 1.5, 1.2, 'sm_acier', (0, 0, -22.5), (3.4, 10.6, -3.2))
    # the one quilted sleeve: left arm, one pixel thicker, stitched in rings, leather cap on the shoulder
    r.b('left_arm', -1.5, -2.4, -2.5, 5, 10.8, 5, 'sm_matelas')
    for y in (0, 2.3, 4.6, 6.9): r.b('left_arm', -1.65, y, -2.65, 5.3, .5, 5.3, 'sm_couture')
    r.b('left_arm', -1.7, -3.2, -2.8, 5.6, 1.8, 5.6, 'sm_cuir', (0, 0, 6))
    # right arm free, a leather wrist guard
    r.b('right_arm', -3.3, 5.6, -2.3, 4.6, 3, 4.6, 'sm_cuir')
    # high boots
    r.lr('right_leg', -2.35, 6, -2.35, 4.7, 6.1, 4.7, 'sm_cuir2'); r.lr('right_leg', -2.5, 6, -2.5, 5, 1.1, 5, 'sm_cuir')
def armsmaster(r): maitre(r, 'sm', 'cheveu')
def armsmaster_hk(r): maitre(r, 'smh', 'hr_gris')

# ---------- the Suk doctor of the player (dune_wikipeople_suk.js): long buttoned anthracite coat, straight collar, leather
# chest piece, pale medical belt with small cases, long black hair and the diamond of the School worn as a brooch on the
# collar (never a tattoo, never a ring). Films: the case belt of the 1984 doctor.
MAT.update(sk_drap='2b2a2e', sk_drap2='1f1c1c', sk_cuir='442d28', sk_cuir2='241b17', sk_sangle='a6afb1', sk_boitier='7d868a',
  sk_argent='d3d8da', sk_noir='16110f', sk_noir2='241b17', sk_losange='12161c')
P.update(sk=dict(a='sk_drap', b='sk_drap2', c='sk_cuir', m='sk_argent', s='sk_cuir2', l='lueur_o', t='sk_drap', p='peau_c', n='sk_sangle'))
def suk_doctor(r):
    p = P['sk']; a, edge = p['a'], p['b']
    H.nez(r, p); H.oreilles(r, p); T.coupe(r, 0, 'sk_noir')
    # long black hair: nape and temples down to the shoulders, one heavier lock in front of the left shoulder
    r.b('head', -4.6, -6.8, 3.3, 9.2, 9.2, 1.6, 'sk_noir'); r.lr('head', -4.9, -6.8, -2.2, 1.1, 7.4, 5.8, 'sk_noir')
    r.b('head', 3.2, -1, -3.6, 1.7, 5.2, 1.4, 'sk_noir', (0, 0, -6)); r.b('head', 3.5, 4, -3.7, 1.3, 2.6, 1.2, 'sk_noir2', (0, 0, -3))
    # straight high collar, closed
    r.b('body', -4.3, -1.3, -2.8, 8.6, 2.1, 5.6, a, bord=edge); r.b('body', -.2, -1.2, -3.1, .4, 2, .4, edge)
    # the diamond brooch on the collar: a silver rim around a dark stone
    r.b('body', -3.1, .35, -3.6, 1.9, 1.9, .7, 'sk_argent', (0, 0, 45), (-2.15, 1.3, -3.25)); r.b('body', -2.65, .8, -3.95, 1, 1, .45, 'sk_losange', (0, 0, 45), (-2.15, 1.3, -3.7))
    # coat body, buttoned off centre
    r.b('body', -4.3, .6, -2.7, 8.6, 8.8, .6, a); r.b('body', -4.3, .6, 2.1, 8.6, 8.8, .6, a); r.b('body', -4.45, .7, -2.6, .7, 8.6, 5.2, a); r.b('body', 3.75, .7, -2.6, .7, 8.6, 5.2, a)
    for y in (1.6, 3.4, 5.2, 7): r.b('body', 2.3, y, -3, .8, .8, .5, 'sk_argent')
    # leather chest piece with two straps
    r.b('body', -3.4, 2.9, -3.3, 5.4, 4.2, .8, 'sk_cuir', bord='sk_cuir2'); r.lr('body', -3.2, -.6, -3.15, 1, 3.7, .6, 'sk_cuir2')
    # the pale medical belt and its cases
    r.b('body', -4.7, 8.4, -3, 9.4, 1.6, 6, 'sk_sangle'); r.b('body', -.8, 8.2, -3.5, 1.6, 2, .7, 'sk_argent')
    for x in (-4.2, -2.4, 1.4, 3): r.b('body', x, 9.2, -3.9, 1.4, 2.6, 1.2, 'sk_boitier', bord='sk_argent')
    r.b('body', 4.5, 8.8, -1.6, 1.3, 3.4, 3.2, 'sk_cuir', (0, 0, -4), bord='sk_sangle')
    # long coat tails, open in front, and the back panel
    r.lr('body', -4.6, 10, -2.9, 4.3, 10.4, .9, a, anim='pan', force=.35, piv=(-2.4, 10, -2.6), bord=edge)
    r.b('body', -4.6, 10, 2.2, 9.2, 10.6, .9, a, (3, 0, 0), (0, 10, 2.6), 'cape', bord=edge); H.cotes(r, a, 9.4, edge)
    # sleeves with leather cuffs, high dark boots
    r.lr('right_arm', -3.45, -2.5, -2.45, 4.9, 9.4, 4.9, a); r.lr('right_arm', -3.6, 6.4, -2.6, 5.2, 2, 5.2, 'sk_cuir', bord='sk_cuir2')
    r.lr('right_leg', -2.35, 4.6, -2.35, 4.7, 7.5, 4.7, 'sk_drap2'); r.lr('right_leg', -2.55, 9.4, -2.8, 5.1, 2.7, 5.4, 'sk_cuir2')

GENS = dict(choam_factor=(choam_factor, 'cf', 'civil', 0, 0), guild_agent=(guild_agent, 'gu', 'civil', 1, 0), planetologist=(planetologist, 'pl', 'civil', 1, 0),
  water_seller=(water_seller, 'ws', 'civil', 1, 0), worm_master=(worm_master, 'wm', 'garde', 1, 0), fremen_naib=(fremen_naib, 'na', 'noble', 1, 0),
  smuggler_boss=(smuggler_boss, 'ct', 'garde', 0, 0), smuggler_contact=(smuggler_contact, 'cb', 'civil', 0, 0), atreides_officer=(atreides_officer, 'at', 'garde', 0, 0),
  harkonnen_officer=(harkonnen_officer, 'hk', 'garde', 0, 0), sardaukar_bashar=(sardaukar_bashar, 'co', 'garde', 0, 0),
  reverend_mother=(reverend_mother, 'bg', 'noble', 1, 1), sister_a=(sister_a, 'bg', 'civil', 0, 1), sister_b=(sister_b, 'bg', 'civil', 0, 1),
  gurney=(gurney, 'gy', 'garde', 0, 0), jamis=(jamis, 'ja', 'garde', 1, 0), farok=(farok, 'fa', 'civil', 1, 0), rabban=(rabban, 'hk', 'garde', 0, 0), baron=(baron, 'hk', 'noble', 0, 0),
  feyd=(feyd, 'hk', 'garde', 0, 0), fenring=(fenring, 'fe', 'noble', 0, 0), mentat_master=(mentat_master, 'me', 'civil', 0, 0),
  armsmaster=(armsmaster, 'sm', 'garde', 0, 0), armsmaster_hk=(armsmaster_hk, 'smh', 'garde', 0, 0),
  suk_doctor=(suk_doctor, 'sk', 'civil', 0, 0))
def sand_watcher(r):   # stillsuit under a jubba: the very boxes of the player (tenue_jubba.py)
    import tenue_jubba
    H.nez(r, P['fr']); tenue_jubba.porteur(r)
GENS['sand_watcher'] = (sand_watcher, 'fr', 'garde', 1, 0)

# The Keep of the Chapterhouse (tools/place_chk.py): three people of our own, named in no book. Cold slate cloth of the Keep,
# the archivist with a scroll case, the orchard keeper with a basket and shears, the gate guard helmeted with a long staff.
MAT.update(ck_ardoise='3f4a57', ck_ardoise2='2c3440', ck_lin='b7ad97', ck_cuir='6b4a2f', ck_cuir2='4a3220', ck_osier='a8834a', ck_osier2='7d5f33',
  ck_feuille='6d7d44', ck_fer='8b9299', ck_noir='14161a')
P.update(ck=dict(a='ck_ardoise', b='ck_ardoise2', c='ck_cuir', m='ck_fer', s='ck_noir', l='lueur_b', t='ck_lin', p='peau_c', n='ck_cuir2'))
def chk_manteau(r, m, bord, bas=10.4):
    r.b('body', -4.3, .2, -2.7, 8.6, 9.6, .6, m); r.b('body', -4.3, .2, 2.1, 8.6, 9.6, .6, m)
    r.lr('body', -4.6, 9.6, -2.9, 4.3, bas, .9, m, anim='pan', force=.35, piv=(-2.4, 9.6, -2.6), bord=bord)
    r.b('body', -4.6, 9.6, 2.2, 9.2, bas + .2, .9, m, (3, 0, 0), (0, 9.6, 2.6), 'cape', bord=bord)
def chk_archivist(r):
    p = P['ck']; H.nez(r, p); H.oreilles(r, p); T.coupe(r, 1, 'hr_gris'); capuche(r, p['a'], p['b'])
    chk_manteau(r, p['a'], p['b'], 11.6); H.cotes(r, p['a'], 9.6, p['b']); robe(r, p['a'], p['b'])
    r.lr('right_arm', -3.45, -2.5, -2.45, 4.9, 9.4, 4.9, p['a']); r.lr('right_arm', -3.9, 4.4, -3, 5.8, 4.2, 6, p['a'], bord=p['t'])
    r.b('body', -3.8, -.8, -3.2, 7.6, 2.2, .7, p['t']); r.b('body', -1.1, 1.2, -3.4, 2.2, 8.6, .6, p['t'], bord=p['c'])
    r.b('body', -4.7, 8.4, -3, 9.4, 1.4, 6, p['c']); r.b('body', 4.4, 9, -1.4, 1.2, 4.6, 2.8, p['n'], (0, 0, -5))
    # scroll case across the back, its strap over the chest, and the ends of the rolls
    r.b('body', -1.6, -1.6, 3.4, 3.2, 13.4, 3, p['c'], (0, 0, 32), (0, 5, 4.6), bord=p['n'])
    for x in (-1.3, .3): r.b('body', x, -3, 3.9, 1, 1.6, 1.4, p['t'], (0, 0, 32), (0, 5, 4.6))
    r.b('body', -.6, -1, -3.7, 1.1, 11.6, .5, p['n'], (0, 0, 40), (0, 5, 0))
def chk_gardener(r):
    p = P['ck']; H.nez(r, p); H.oreilles(r, p); T.coupe(r, 0, 'cheveu')
    # straw hat with a wide brim
    r.b('head', -6.8, -8.9, -6.8, 13.6, .9, 13.6, 'ck_osier', bord='ck_osier2'); r.b('head', -4.6, -11.2, -4.6, 9.2, 2.4, 9.2, 'ck_osier'); r.b('head', -4.8, -9.6, -4.8, 9.6, .8, 9.6, p['a'])
    r.b('body', -4.3, -.2, -2.7, 8.6, 9.4, .6, p['t']); r.b('body', -4.3, -.2, 2.1, 8.6, 9.4, .6, p['t'])
    # leather apron with a pocket of seeds
    r.b('body', -3.2, 1.6, -3.5, 6.4, 7.6, .7, p['c'], bord=p['n']); r.lr('body', -3.1, -.8, -3.1, .8, 2.6, .6, p['n'])
    r.b('body', -4.7, 8.6, -3.1, 9.4, 1.4, 6.2, p['n']); r.b('body', -3.8, 10, -3.6, 7.6, 7.4, .8, p['c'], anim='pan', force=.3, piv=(0, 10, -3), bord=p['n'])
    r.b('body', -2.4, 11.6, -4.3, 4.8, 3, .7, p['n']); r.b('body', -1.4, 11, -4.5, 1.2, 1, .8, 'ck_feuille')
    # rolled sleeves, shears at the belt, high boots
    r.lr('right_arm', -3.45, -2.5, -2.45, 4.9, 6, 4.9, p['t']); r.lr('right_arm', -3.7, 2.6, -2.7, 5.4, 1.6, 5.4, p['t'], bord=p['b'])
    r.b('body', 4.5, 9.2, -.8, .6, 5.4, .7, p['m'], (0, 0, -8)); r.b('body', 4.5, 9.2, .3, .6, 5.4, .7, p['m'], (0, 0, 8)); r.b('body', 4.4, 8.4, -1, 1, 1.6, 2.2, p['n'])
    r.lr('right_leg', -2.35, 5.4, -2.35, 4.7, 6.7, 4.7, p['b']); r.lr('right_leg', -2.55, 9.2, -2.8, 5.1, 2.9, 5.4, p['n'])
    # wicker basket on the back, with cuttings above its rim
    r.b('body', -3.6, .6, 3, 7.2, 8.4, 4.2, 'ck_osier', bord='ck_osier2'); r.b('body', -4, .2, 2.8, 8, 1.2, 4.8, 'ck_osier2')
    for y in (3.2, 5.8): r.b('body', -3.75, y, 2.9, 7.5, .6, 4.45, 'ck_osier2')
    for x, a, y in ((-2.8, -14, -3.2), (-.4, 4, -4.2), (1.8, 16, -2.6)): r.b('body', x, y, 4.6, .7, 4.2, .7, p['n'], (0, 0, a)); r.b('body', x - .7, y - .8, 4.2, 2.1, 1.6, 1.5, 'ck_feuille', (0, 0, a))
    r.lr('body', -3.2, -.7, -3.2, .9, 2.4, .5, p['n'], (0, 0, -10))
def chk_guard(r):
    p = P['ck']
    # closed helmet: flat crown, one long visor slit, chin guard and a low crest
    r.b('head', -4.9, -9.2, -4.9, 9.8, 10, 9.8, p['a'], bord=p['b']); r.b('head', -4.2, -10, -4.2, 8.4, 1, 8.4, p['b']); r.b('head', -.7, -11.2, -4.4, 1.4, 1.4, 8.8, p['m'])
    r.b('head', -3.8, -5.2, -5.4, 7.6, 1.1, .7, p['s']); r.b('head', -4.3, -6.2, -5.5, 8.6, 1, .8, p['m']); r.b('head', -2.2, -2.6, -5.5, 4.4, 3, .8, p['b'], bord=p['m'])
    r.lr('head', -5.4, -5.6, -2, .7, 5.4, 4.4, p['b']); r.b('body', -3.8, -1.4, -3, 7.6, 1.8, 6, p['b'])
    # short dark coat, pale sash, plated shoulders and forearms, tall boots
    chk_manteau(r, p['b'], p['a'], 7.4); H.cotes(r, p['b'], 7, p['a'])
    r.b('body', -3.6, 1.2, -3.4, 7.2, 5.4, .8, p['a'], bord=p['m']); r.b('body', -1.2, .4, -3.9, 2.2, 11.4, .6, p['c'], (0, 0, 40), (0, 5.6, 0)); r.b('body', -4.8, 8.2, -3.1, 9.6, 1.8, 6.2, p['c'], bord=p['n'])
    r.lr('right_arm', -4.4, -3.2, -3, 5.6, 3, 6, p['a'], (0, 0, -8), bord=p['m']); r.lr('right_arm', -3.45, -.4, -2.45, 4.9, 6.4, 4.9, p['b']); r.lr('right_arm', -3.7, 5.6, -2.7, 5.4, 3.6, 5.4, p['a'], bord=p['m'])
    r.lr('right_leg', -2.35, .2, -2.35, 4.7, 6, 4.7, p['b']); r.lr('right_leg', -2.55, 5.8, -2.8, 5.1, 6.3, 5.4, p['n'], bord=p['c'])
    # the long staff held across the back
    r.b('body', -.6, -9, 3.6, 1.2, 27, 1.2, p['c'], (0, 0, -24), (0, 5, 4.2)); r.b('body', -1, -10.6, 3.2, 2, 2.4, 2, p['m'], (0, 0, -24), (0, 5, 4.2)); r.b('body', -.9, 16.8, 3.3, 1.8, 1.8, 1.8, p['m'], (0, 0, -24), (0, 5, 4.2))
GENS.update(chk_archivist=(chk_archivist, 'ck', 'civil', 0, 1), chk_gardener=(chk_gardener, 'ck', 'civil', 0, 0), chk_guard=(chk_guard, 'ck', 'garde', 0, 0))

# The court of the Emperor's camp (tools/place_emperor.py). Faces and clothes are our own, after the books: no actor.
# Shaddam IV: a slim man with swept-back red hair and green eyes, a night-dark greatcoat over ivory, the lion on the breast.
MAT.update(sh_nuit='211c28', sh_nuit2='35303f', sh_roux='8a3d22', sh_roux2='6e2f1a', ir_perle='e2ddd0', ir_ombre='b9b2a4', ir_blond='a98450')
P.update(sh=dict(P['co'], a='sh_nuit', b='sh_nuit2'))
def shaddam(r):
    p = P['sh']; H.nez(r, p); H.oreilles(r, p)
    b, lr = r.b, r.lr
    # hair swept back from a high forehead, long on the nape
    b('head', -4.4, -8.8, -3.4, 8.8, 2.2, 7.9, 'sh_roux'); b('head', -2.6, -9.6, -3.9, 5.2, 1.2, 5.4, 'sh_roux', (-8, 0, 0))
    b('head', -4.5, -7, .4, 9, 4.6, 4.1, 'sh_roux2'); b('head', -4.2, -2.6, 3.2, 8.4, 2.4, 1.3, 'sh_roux2'); lr('head', -4.55, -7, -3.2, .8, 2.8, 3.6, 'sh_roux2')
    # tall standing collar over an ivory stock
    b('body', -1.9, -.6, -3.1, 3.8, 3.4, .9, 'k_ivoire'); b('body', -4.4, -2.4, 1.6, 8.8, 3, 1.1, p['a'], (-7, 0, 0), bord='k_or')
    lr('body', -4.5, -2, -2.8, 1.1, 2.6, 4.6, p['a'], bord='k_or'); lr('body', -3.6, -1.2, -3.2, 1.9, 1.9, .9, p['a'], bord='k_or')
    # the long greatcoat, closed by two gold edges
    lr('body', -4.5, .4, -2.9, 3, 9, 1, p['a']); lr('body', -1.9, 2.2, -3.2, .7, 7.2, .8, 'k_or')
    b('body', -1.3, 2.6, -2.8, 2.6, 6.8, .7, p['b'])
    # back and sides of the coat over the base skin
    b('body', -4.4, -.2, 1.6, 8.8, 10, .8, p['a']); lr('body', -4.45, .4, -2.2, .7, 9, 4.2, p['a'])
    # purple sash from the right shoulder, thin gold belt, the lion with its mane
    b('body', -.9, -.8, -3.7, 1.8, 11.6, .7, 'k_pourpre', (0, 0, -40), (0, 4.6, 0))
    b('body', -4.6, 9, -3.1, 9.2, 1, 6.2, 'k_or'); b('body', -.9, 8.6, -3.7, 1.8, 1.8, .8, 'k_or')
    b('body', 1.3, 2.2, -4.1, 2.4, 2.4, .7, 'k_or'); b('body', 1.3, 2.2, -4.15, 2.4, 2.4, .5, 'k_or', (0, 0, 45), (2.5, 3.4, -3.9)); b('body', 1.9, 2.8, -4.5, 1.2, 1.2, .6, 'ivoire2')
    # skirts of the coat to the shins, open in front, and the back panel
    lr('body', -4.7, 10, -2.9, 3.5, 11.6, .9, p['a'], anim='pan', force=.35, piv=(-3, 10, -2.6), bord='k_or')
    b('body', -4.7, 10, 2.1, 9.4, 11.8, .9, p['a'], (3, 0, 0), (0, 10, 2.5), 'cape', bord='k_or'); H.cotes(r, p['a'], 11, 'k_or')
    # narrow shoulder pieces, straight sleeves with deep cuffs, tall black boots
    lr('right_arm', -4.1, -3, -2.8, 5.1, 1.3, 5.6, p['a'], (0, 0, -6), bord='k_or'); lr('right_arm', -3.45, -1.8, -2.45, 4.9, 9, 4.9, p['a'])
    lr('right_arm', -3.6, 6, -2.6, 5.2, 2.8, 5.2, p['b'], bord='k_or')
    lr('right_leg', -2.3, 0, -2.3, 4.6, 7, 4.6, p['b']); lr('right_leg', -2.45, 6.6, -2.55, 4.9, 5.6, 5.1, 'sombre'); lr('right_leg', -2.55, 10.6, -3, 5.1, 1.5, 5.7, 'sombre')
# Irulan, eldest daughter: fair hair under a thin gold circlet and a short ivory veil, a pearl court gown with a purple front.
def irulan(r):
    p = P['co']; H.nez(r, p)
    b, lr = r.b, r.lr
    b('head', -4.4, -8.7, -4.3, 8.8, 2, 8.8, 'ir_blond'); b('head', -4.5, -7, .8, 9, 7.6, 3.9, 'ir_blond'); lr('head', -4.6, -7, -4.2, 1.1, 6.4, 5, 'ir_blond')
    b('head', -2.4, -7.8, 4.2, 4.8, 4.4, 2.4, 'ir_blond')
    b('head', -4.8, -8.1, -4.8, 9.6, .8, 9.6, 'k_or'); b('head', -.8, -8.8, -5.3, 1.6, 1.6, .8, 'k_or')
    b('head', -4.9, -9.2, 1.4, 9.8, 1.2, 3.8, 'ir_perle'); b('head', -5, -8.2, 4.6, 10, 11.4, .7, 'ir_perle', (7, 0, 0), (0, -8, 4.6), bord='k_or')
    # high-waisted bodice, purple front panel edged in gold, gold girdle
    b('body', -4.4, -1.4, -2.8, 8.8, 2.2, 5.6, 'ir_perle', bord='k_or'); lr('body', -4.3, .6, -2.9, 2.8, 5.4, .9, 'ir_perle')
    b('body', -1.5, .6, -2.8, 3, 9, .8, 'k_pourpre'); lr('body', -1.9, .6, -3.1, .6, 9, .7, 'k_or')
    b('body', -4.5, 6, -3, 9, 1.2, 6, 'k_or'); b('body', -.7, 2.2, -3.5, 1.4, 1.6, .7, 'k_or')
    # full skirt to the ground
    lr('right_leg', -2.6, 0, -2.6, 5.2, 7, 5.2, 'ir_perle'); lr('right_leg', -2.9, 6.6, -2.9, 5.8, 5.5, 5.8, 'ir_perle', bord='k_or')
    b('body', -1.6, 9.4, -3.3, 3.2, 12.4, .8, 'k_pourpre', anim='pan', force=.3, piv=(0, 9.4, -3), bord='k_or')
    b('body', -5.2, -.6, 2.7, 10.4, 21, .8, 'ir_ombre', (5, 0, 0), (0, 0, 2.8), 'cape', bord='k_or')
    # fitted upper sleeves opening wide at the wrist
    lr('right_arm', -3.3, -2.4, -2.3, 4.6, 6.4, 4.6, 'ir_perle'); lr('right_arm', -3.7, 3.8, -2.7, 5.4, 3, 5.4, 'ir_perle'); lr('right_arm', -4.1, 6.4, -3.1, 6, 2.4, 6.2, 'ir_perle', bord='k_or')
GENS.update(shaddam=(shaddam, 'co', 'noble', 0, 0), irulan=(irulan, 'co', 'noble', 0, 1))

# Chusuk and Ecaz (dune_chz.js): two craft people of our own, named in no book. Cuts from the board of the lot:
# a dark tunic, a small cap and a leather apron for the luthier; a draped cloth and a pale apron for the envoy.
MAT.update(cz_nuit='2b3040', cz_nuit2='1d212c', cz_cuir='8a5a32', cz_cuir2='5e3b20', cz_lin='b9a98c', cz_bois='6e4424', cz_fer='8e8f94',
  ez_sauge='6f7a62', ez_sauge2='4e5844', ez_prune='5f3f4e', ez_prune2='432c38', ez_lin='c9bea4', ez_ocre='a3783c')
P.update(cz=dict(a='cz_nuit', b='cz_cuir', c='cz_nuit2', m='cz_fer', s='cz_cuir2', l='lueur_o', t='cz_lin', p='peau_c', n='cz_bois'),
  ez=dict(a='ez_sauge', b='ez_prune', c='ez_prune2', m='ez_ocre', s='ez_sauge2', l='lueur_b', t='ez_lin', p='peau_c', n='ez_ocre'))
def chz_luthier(r):
    p = P['cz']; tete(r, p, 'cz'); T.coupe(r, 0, 'cheveu')
    # round cap, close to the head
    r.b('head', -4.7, -9.3, -4.6, 9.4, 1.8, 9.4, p['c']); r.b('head', -3.6, -10, -3.6, 7.2, .9, 7.4, p['a'])
    # standing collar, long dark tunic, rolled sleeves
    r.b('body', -3.4, -1.5, -2.9, 6.8, 1.8, 5.8, p['c'])
    r.b('body', -4.4, 0, -2.6, 8.8, 9, .6, p['a']); r.b('body', -4.4, 0, 2.1, 8.8, 9, .6, p['a'])
    r.b('body', -4.6, 9, -3.5, 9.2, 1.4, 6.6, p['s'])
    r.lr('right_leg', -2.6, 0, -2.6, 5.2, 4.6, 5.2, p['a'], bord=p['c'])
    r.lr('right_arm', -3.6, -2.3, -2.6, 5.2, 5.2, 5.2, p['a']); r.lr('right_arm', -3.8, 2.8, -2.8, 5.6, 1.6, 5.6, p['c'])
    r.lr('right_leg', -2.4, 6.6, -2.4, 4.8, 5.5, 4.8, p['s'], bord=p['c'])
    # leather apron with its straps and pocket, pegs and a tuning key in it
    r.b('body', -3.2, 2.4, -3.4, 6.4, 7.6, .8, p['b'], bord=p['s']); r.lr('body', -3.1, -.2, -3, .9, 2.8, .6, p['s'])
    r.b('body', -3.4, 9.8, -3.6, 6.8, 7.4, .8, p['b'], anim='pan', force=.3, piv=(0, 9.8, -3.4), bord=p['s'])
    r.b('body', -2.2, 6, -4, 4.4, 2.8, .7, p['s'])
    for x in (-1.6, -.4): r.b('body', x, 4.6, -4.1, .7, 1.8, .6, p['n'])
    r.b('body', 1, 4.2, -4.1, .6, 2.2, .6, p['m']); r.b('body', .5, 3.8, -4.1, 1.6, .6, .6, p['m'])
def chz_envoy(r):
    p = P['ez']; tete(r, p, 'ez'); T.coupe(r, 0, 'cheveu')  # flat cut: the noble one rises through the cloth
    # head cloth, tied low
    r.b('head', -4.9, -9.3, -4.7, 9.8, 2.2, 9.8, p['b']); r.b('head', -4.7, -7.4, 4, 9.4, 6.6, 1.4, p['b'], bord=p['m'])
    # high collar, long under-robe
    r.b('body', -3.2, -1.4, -2.8, 6.4, 1.7, 5.6, p['t'])
    r.b('body', -4.3, 0, -2.5, 8.6, 10, .5, p['a']); r.b('body', -4.3, 0, 2.1, 8.6, 10, .5, p['a'])
    r.lr('right_leg', -2.6, 0, -2.6, 5.2, 7, 5.2, p['a']); r.lr('right_leg', -2.8, 6.6, -2.8, 5.6, 5.4, 5.6, p['a'], bord=p['s'])
    r.lr('right_arm', -3.5, -2.3, -2.5, 5, 6.6, 5, p['a']); r.lr('right_arm', -3.9, 4.2, -2.9, 5.8, 3.4, 5.8, p['a'], bord=p['m'])
    # the drape: over the left shoulder, across the breast, gathered on the right hip, falling behind
    r.b('body', -1.8, -.6, -3.05, 3.6, 12, .7, p['b'], (0, 0, 38), (0, 5.2, -2.7)); r.b('body', -.5, -.4, -3.25, .8, 11.6, .4, p['c'], (0, 0, 38), (0, 5.2, -2.7))
    r.b('body', 1.5, -.7, -3.2, 3.9, 2.9, 6.4, p['b']); r.b('body', -4.9, 8.4, -3.2, 3, 3.2, 6.4, p['c'])
    r.b('body', -1.2, -1.4, 2.7, 6, 19, .8, p['b'], (5, 0, 0), (1.8, -1, 2.8), 'cape', bord=p['m'])
    # pale apron under a narrow belt
    r.b('body', -4.6, 9.2, -3, 9.2, 1.2, 6, p['m'])
    r.b('body', -3, 10.2, -3.5, 6, 9.6, .8, p['t'], anim='pan', force=.3, piv=(0, 10.2, -3.3), bord=p['m'])
GENS.update(chz_luthier=(chz_luthier, 'cz', 'civil', 0, 0), chz_envoy=(chz_envoy, 'ez', 'civil', 0, 1))

def job(nom): return nom.replace('_', '')  # the marker only accepts [a-z]+

def peau(nom):
    _, h, cl, bleu, fem = GENS[nom]
    if nom == 'sand_watcher':
        import tenue_distille; im = tenue_distille.peau()
    else: im = H.base('hk' if h == 'hk' else h, cl, 'a', bool(fem))
    if bleu:
        for x, c in ((10, (30, 88, 200)), (13, (30, 88, 200)), (9, (74, 130, 220)), (14, (74, 130, 220))): im.putpixel((x, 12), c+(255,))
    if nom == 'shaddam':  # green eyes
        for x in (10, 13): im.putpixel((x, 12), (62, 132, 76, 255))
    return im

def ecrire(reliefs, mc):
    """reliefs, base textures; returns the entry of _regles.json"""
    for nom, (f, *_) in GENS.items():
        r = R('pn_'+job(nom)); f(r); r.ecrit(reliefs); im = peau(nom)
        for d in mc:
            os.makedirs(f'{d}/textures/entity/citizen/pnj', exist_ok=True); im.save(f'{d}/textures/entity/citizen/pnj/{job(nom)}male1.png')
    return dict(defaut='pn_choamfactor', **{job(n): 'pn_'+job(n) for n in GENS})

if __name__ == '__main__':
    a = sys.argv[1:]; reliefs, mc = a[0].split(','), a[1].split(',')
    e = ecrire(reliefs, mc)
    for d in reliefs:
        f = d+'/relief/_regles.json'; g = json.load(open(f)); g['citoyens']['pnj'] = e; json.dump(g, open(f, 'w'), indent=1)
    if '--preview' in a:
        import numpy as np, apercu_relief as A
        from PIL import Image
        i = a.index('--preview'); yaws = [float(a[i+2])] if len(a) > i+2 else [28, 208]; o = lambda f: np.array(Image.open(f).convert('RGBA')); L = []
        for y in yaws:
            for n in GENS:
                k = 'pn_'+job(n); L.append(A.rendu(o(f'{mc[0]}/textures/entity/citizen/pnj/{job(n)}male1.png'), [(json.load(open(f'{reliefs[0]}/relief/{k}.json')), o(f'{reliefs[0]}/textures/relief/{k}.png'))], y, 8))
        w, h = L[0].size; s = Image.new('RGB', (w*7, h*((len(L)+6)//7)))
        for j, x in enumerate(L): s.paste(x, (j % 7*w, j//7*h))
        s.save(a[i+1])
