"""Habitants des Maisons : reliefs 3D par metier, vetements de base, regles du mod dune_pillards, noms.
usage: habitants_dune.py <textures citizen/default d'origine> <assets/dune_pillards[,autre]> <assets/minecolonies[,autre]> [dossier citizennames]"""
import sys, os, re, json, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from relief_pillards import R, MAT
from PIL import Image
def rgb(h): return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def mul(c, k): return tuple(max(0, min(255, int(v*k))) for v in c[:3])
MAT.update(cheveu1='6b4a2c', cheveu2='b89a5e', cheveu3='8c8a86', peau_h='d9cfc6', peau_c='c99f7d', peau_f='9a6f4d', cheveu='2e211a',
  rouille='5a4038', blouse='8f8d8a', tablier='9c9484', bordeaux='4e1518',
  a_vert='2f4034', a_nuit='22292a', a_clair='4d6152', a_laiton='8f7a4e', a_blanc='bdb8a6', a_beige='8d8674', a_gris='6d736c', a_grisf='454b48',
  f_sable='b0925f', f_brun='6b5138', f_gris='5a554b', f_distille='69654d', f_toile='c9b083', f_noir='332c25', f_tuyau='4a443b', f_pierre='6f6455', f_pierre2='857762',
  k_ivoire='d9d3bf', k_or='c49a3a', k_pourpre='4c2a5e', k_nuit='241a30', k_blanc='ece7da',
  bg_noir='1c1820', bg_violet='3a2a48', bg_gris='4a4650', bg_argent='9a9aa4', bg_or='a98b4a',
  c_cuir='6a4527', c_toile='7f7350', c_bleu='34495a', c_noir='29241f', c_cuivre='b06a3a')

# a = tissu principal, b = secondaire, c = accent, m = metal, s = sombre, l = lueur, t = toile claire, p = peau, n = parure
P = dict(
  hk=dict(a='h_noir', b='h_coque', c='h_arete', m='h_laque', s='h_sous', l='verre', t='tablier', p='peau_h', n='bordeaux'),
  at=dict(a='a_vert', b='a_beige', c='a_gris', m='acier', s='sombre', l='lueur_b', t='a_blanc', p='peau_c', n='a_laiton'),
  fr=dict(a='f_sable', b='f_distille', c='f_brun', m='f_tuyau', s='f_noir', l='lueur_b', t='f_toile', p='peau_f', n='c_cuivre'),
  co=dict(a='k_ivoire', b='k_pourpre', c='k_or', m='ivoire2', s='k_nuit', l='lueur_b', t='k_blanc', p='peau_c', n='k_or'),
  bg=dict(a='bg_noir', b='bg_violet', c='bg_argent', m='acier', s='sombre', l='lueur_b', t='bg_gris', p='peau_c', n='bg_or'),
  ct=dict(a='c_cuir', b='c_toile', c='c_cuivre', m='acier', s='c_noir', l='lueur_o', t='ivoire2', p='peau_c', n='c_cuivre'))

# ---------------------------------------------------------------- pieces communes
def bottes(r, p, haut=4.6):
    r.lr('right_leg', -2.7, 12-haut, -2.7, 5.2, haut-1, 5.4, p['s'])
    r.lr('right_leg', -2.9, 12-haut-.7, -2.9, 5.6, 1.2, 5.8, p['b'])
    r.lr('right_leg', -2.8, 10.6, -3.9, 5.4, 1.5, 6.8, p['s'])
def ceinture(r, p, sacs=True, boucle=None):
    r.b('body', -4.6, 9.6, -2.7, 9.2, 1.7, 5.4, p['s'])
    r.b('body', -1.2, 9.3, -3.2, 2.4, 2.2, 1, boucle or p['c'])
    if sacs:
        r.lr('body', -5, 9.9, -3.6, 2.4, 2.8, 1.6, 'cuir')
        r.b('body', -5.6, 10, -.8, 1.6, 3.2, 3, 'cuir')
def pans(r, avant, arriere=None, long=8, larg=6.4, bord=None):
    r.b('body', -larg/2, 11, -3, larg, long, .9, avant, anim='pan', force=.6, piv=(0, 11, -2.8), bord=bord)
    if arriere: r.b('body', -4, 11, 2.2, 8, long, .9, arriere, anim='cape', force=.5, piv=(0, 11, 2.4), bord=bord)
def cotes(r, m, long=6, bord=None):
    r.lr('body', -5, 10.8, -2.6, 1, long, 5.2, m, (0, 0, 5), piv=(-4.5, 10.8, 0), bord=bord)
def manches(r, p, m=None, bas=None):
    r.lr('right_arm', -3.6, -2.7, -2.7, 5, 3.4, 5.4, m or p['b'], (0, 0, -5))
    r.lr('right_arm', -3.5, 6.2, -2.6, 5, 1.2, 5.2, p['c'])
    r.lr('right_arm', -3.5, 7.3, -2.6, 5, 2.9, 5.2, bas or p['s'])
def oreilles(r, p): r.lr('head', -4.7, -4.9, -.9, .9, 2.3, 1.8, p['p'])
def nez(r, p): r.b('head', -.7, -4, -4.8, 1.4, 1.9, 1, p['p'])
def bouteilles(r, p, l=True):
    r.lr('body', -3.6, .2, 2.3, 3, 8.6, 2.8, p['m']); r.lr('body', -3.2, -.8, 2.8, 2.2, 1.4, 1.8, p['s'])
    r.b('body', -4, 2, 2.2, 8, 1, 3.3, p['s']); r.b('body', -4, 6, 2.2, 8, 1, 3.3, p['s'])
    if l: r.b('body', -.5, 3.6, 5, 1, 2, .8, p['l'])
def lunettes(r, p, front=False):
    y = -7.9 if front else -5.4
    r.b('head', -4.5, y+.4, -4.5, 9, 1.4, 9, p['s'])
    r.lr('head', -3.7, y-.2, -5.5, 3.1, 2.6, 1.6, p['m']); r.lr('head', -3.1, y+.4, -5.9, 1.9, 1.4, .9, p['l'])
def tablier(r, p, m=None):
    m = m or p['t']
    r.b('body', -3.2, 1.6, -3.1, 6.4, 8.6, .9, m); r.lr('body', -3.1, -.2, -2.9, 1, 2, .8, p['s'])
    pans(r, m, long=7.5, larg=7.4)
    r.b('body', -1.8, 4.6, -3.7, 3.6, 2.4, .9, p['s'])

# ---------------------------------------------------------------- tetes et bustes propres a chaque Maison
def tete(r, p, h, coiffe=True, cheveux=0):
    # neutral body: only the pieces of the House. Face, nose, ears, hair, marks and House cap = layers of tetes_dune (NV variants)
    if h == 'hk':
        r.b('head', -1.4, -6.4, 3.6, 2.8, 4.6, 1.2, p['m']); r.b('head', -.5, -4.8, 4.2, 1, 1.4, .9, p['l'])
    elif h == 'fr':
        r.b('head', -4.9, -9, -4.4, 9.8, 2, 9.6, p['t']); r.b('head', -4.9, -7.4, -4, 1.2, 7.2, 9, p['t']); r.b('head', 3.7, -7.4, -4, 1.2, 7.2, 9, p['t'])
        r.b('head', -4.6, -7.4, 4, 9.2, 7.8, 1.3, p['t']); r.b('head', -4.7, -2.3, -4.8, 9.4, 2.4, 4.6, p['a'])
        r.b('head', -4.7, -7.7, -5.2, 9.4, 1.3, 1.2, p['a'])
        r.b('head', 2.2, -3.1, -5.2, 2.6, .7, .8, p['m'], (0, 0, 20))
def buste(r, p, h, leger=False):
    if h == 'hk':
        r.b('body', -4.6, -1.9, -3.2, 9.2, 2.4, 6.6, p['a'], bord=p['c'])
        if not leger:
            r.lr('body', -4.5, .6, -2.9, 3.6, 4, 1, p['b'], (0, 5, 0)); r.b('body', -.6, .4, -3.1, 1.2, 9.2, .9, p['c'])
            r.lr('body', -4.2, 5.2, -2.7, 3, 3.6, .8, p['a'])
    elif h == 'at':
        r.b('body', -4.5, -1.6, -2.9, 9, 2.1, 6, p['a'])
        if not leger:
            r.lr('body', -4.4, .4, -2.9, 3, 9, 1, p['a']); r.b('body', -1.5, .4, -2.6, 3, 9, .8, p['b'])
            r.lr('body', -2.4, -.4, -3.3, 1.2, 5, .8, p['c'], (0, 0, -16)); r.b('body', 2, 3, -3.4, 1.4, 1, .8, p['t'])
            r.lr('body', -4.2, 6, -3.4, 2.4, 2.4, 1, p['a'])
    elif h == 'fr':
        r.b('body', -4.8, -1.6, -3.4, 9.6, 2.6, 6.8, p['t'], (4, 0, 0))
        if not leger:
            for y in (1.6, 3.7, 5.8): r.lr('body', -4.2, y, -2.8, 3.8, 1.7, .9, p['b'])
            r.b('body', -.6, 1, -3.2, 1.2, 8, 1, p['m']); r.b('body', .5, 2.4, -3.4, 3.6, .8, .8, p['m'], (0, 0, 24))
            r.b('body', -4.4, 0, 2, 8.8, 10.5, .9, p['a'], anim='cape', force=.4, piv=(0, 0, 2.2))
    elif h == 'co':
        r.b('body', -4.7, -2.2, -2.6, 9.4, 2.6, 5.6, p['a'], bord=p['c'])
        if not leger:
            r.b('body', -2.6, .4, -3, 5.2, 9, .9, p['b']); r.b('body', -.6, .4, -3.5, 1.2, 9, .8, p['c'])
            r.lr('body', -4.5, .3, -2.9, 1.7, 9.2, .9, p['a'])
    else:
        r.b('body', -4.7, -1.3, -3.4, 9.4, 1.9, 6.6, p['c'])
        if not leger:
            r.lr('body', -4.6, .4, -2.9, 3, 9.6, 1, p['a']); r.lr('body', -2, .4, -3.2, 1, 4, .9, p['t'], (0, 0, 14))
            r.b('body', -.6, 0, -3.3, 1.2, 11.4, .8, p['s'], (0, 0, -42), (0, 5.6, 0))
def bas(r, p, h):
    bottes(r, p, 4.6 if h != 'at' else 6)
    if h == 'hk': pans(r, p['b'], None, 6.5, 4.4, p['c']); cotes(r, p['a'], 4.6, p['c'])
    elif h == 'at': cotes(r, p['a'], 5); r.lr('right_leg', -2.6, 1, -2.9, 5, 3.4, 1.2, p['a'])
    elif h == 'fr': pans(r, p['a'], p['a'], 7.5, 5.6); cotes(r, p['a'], 7)
    elif h == 'co': pans(r, p['b'], p['a'], 9, 5, p['c']); cotes(r, p['a'], 8, p['c'])
    else: cotes(r, p['a'], 5); pans(r, p['b'], p['a'], 5, 3)

# ---------------------------------------------------------------- metiers
def civil(r, p, h): tete(r, p, h); buste(r, p, h); ceinture(r, p); manches(r, p); bas(r, p, h)
def ouvrier(r, p, h):
    tete(r, p, h, False); buste(r, p, h, True); tablier(r, p, 'cuir'); ceinture(r, p, True, p['m']); bottes(r, p)
    manches(r, p, p['m'], 'cuir'); bouteilles(r, p, False)
    if h != 'fr':
        r.b('head', -5, -9.4, -5, 10, 2.8, 10, p['c'] if h != 'hk' else p['b']); r.b('head', -5.3, -7, -6.4, 10.6, .9, 11.6, p['s'])
        r.b('head', -1, -10.4, -4.6, 2, 1.4, 9.2, p['m']); r.b('head', -1.2, -9, -6.2, 2.4, 2, 1.6, p['l'])
    else: lunettes(r, p, True)
    r.b('head', -2.2, -2.9, -5.6, 4.4, 2.8, 1.8, p['m']); r.lr('head', -3.6, -2.4, -5.8, 1.6, 1.9, 2, p['s'])
    r.b('body', 3.6, 9.4, -1.8, 1.8, 5.2, 1.2, p['m'], (0, 0, -8)); r.b('body', 3, 8.8, -2.2, 3, 1.6, 2, p['s'], (0, 0, -8))
def technicien(r, p, h):
    tete(r, p, h, False, 2); buste(r, p, h); lunettes(r, p); ceinture(r, p); bas(r, p, h); manches(r, p, None, p['m'])
    r.b('body', -3.6, .4, 2.2, 7.2, 8, 3, p['b']); r.b('body', -2.6, 1.6, 4.8, 5.2, 3, 1, p['m']); r.b('body', -1.8, 2.3, 5.3, 3.6, 1.5, .9, p['l'])
    r.b('body', 2.4, -7.5, 5, .8, 8.5, .8, p['m']); r.b('body', 1.9, -8.6, 4.5, 1.8, 1.4, 1.8, p['c'])
    r.b('left_arm', 2.6, 3.4, -2.4, 1.3, 3.4, 4.8, p['s']); r.b('left_arm', 3.3, 4, -1.7, 1, 2, 3.4, p['l'])
def fermier(r, p, h):
    tete(r, p, h, False); buste(r, p, h, True); ceinture(r, p); manches(r, p, p['t']); bottes(r, p); pans(r, p['a'], p['a'], 6)
    if h == 'hk':
        r.b('head', -4.9, -8.9, -4.9, 9.8, 1.8, 9.9, 'rouille'); r.lr('head', -4.9, -7.2, -4.2, 1.1, 6.4, 9.2, 'rouille'); r.b('head', -4.6, -7.2, 4, 9.2, 7.6, 1.2, 'rouille')
        r.b('head', -2, -3, -5.7, 4, 2.9, 1.8, p['b']); r.b('head', -1.1, -2.4, -6.4, 2.2, 1.7, 1, p['m'])
    elif h != 'fr':
        r.b('head', -7.2, -7.6, -7.2, 14.4, .9, 14.4, p['t']); r.b('head', -4.4, -10, -4.4, 8.8, 2.8, 8.8, p['t']); r.b('head', -4.6, -8.4, -4.6, 9.2, 1, 9.2, p['c'])
    r.b('body', -.6, 0, -3.1, 1.2, 11.4, .8, 'cuir', (0, 0, -42), (0, 5.6, 0))
    r.b('body', 3.6, 8.4, -2.6, 3, 5, 5.4, p['t'], (0, 0, -6)); r.b('body', 3.4, 8, -2.9, 3.4, 1.6, 6, 'cuir', (0, 0, -6))
    r.b('body', -3, 1, 2.2, 6, 6.4, 2.8, p['t']); r.b('body', -3.3, 3.4, 2.1, 6.6, 1, 3.2, 'cuir')
def armure(r, p, h):
    k = p['a'] if h != 'fr' else p['c']
    r.lr('right_arm', -4.9, -3.6, -3.3, 6, 2.2, 6.6, k, (0, 0, -9), bord=p['c']); r.lr('right_arm', -4.9, -1.6, -3, 4, 1.9, 6, p['b'], (0, 0, -12), bord=p['c'])
    r.lr('right_arm', -3.9, 4.8, -2.9, 2, 5, 5.8, p['m']); r.lr('right_arm', -3.5, 9, -2.7, 5, 1, 5.4, p['s'])
    r.lr('body', -4.6, .4, -3.6, 4.4, 4.4, 1.4, k, (0, 6, 0)); r.b('body', -3.8, 5, -3.4, 7.6, 1.9, 1.1, p['b']); r.b('body', -3.5, 7.1, -3.3, 7, 1.9, 1, k)
    r.lr('right_leg', -2.8, 1.2, -3.1, 5.2, 4, 1.2, k); r.lr('right_leg', -2.4, 5.2, -3.6, 4.6, 2, 1.6, p['m']); r.lr('right_leg', -2.7, 7.4, -3.2, 5.2, 3, 1.2, k)
def soldat_at(r, p, tir=False):
    v, g, gf, b, s = 'a_vert', 'a_gris', 'a_grisf', 'a_beige', 'sombre'
    # casque ferme : dessus vert, masque gris, fente noire
    r.b('head', -5, -9.6, -4.9, 10, 3.2, 10, v); r.b('head', -3.8, -10.4, -4, 7.6, 1.2, 8.4, v); r.b('head', -.7, -10.9, -4.4, 1.4, 1.2, 9, gf)
    r.lr('head', -5.1, -6.6, -4.4, 1.1, 6.4, 9.2, g); r.b('head', -4.8, -6.6, 3.9, 9.6, 6.4, 1.3, g)
    r.b('head', -4.9, -7, -5.8, 9.8, 1.3, 1.8, gf)
    r.b('head', -4.5, -5.8, -5, 9, 1.9, .9, 'noir'); r.lr('head', -3.4, -5.2, -5.2, 2, .6, .5, 'lueur_b')
    r.b('head', -4.6, -4, -5.4, 9.2, 4.2, 1.6, g); r.b('head', -1.3, -4.6, -6.2, 2.6, 4.6, 1.4, g)
    r.lr('head', -3.9, -2.9, -5.8, 2, 2.3, .9, gf); r.lr('head', -5.9, -5, -1.4, 1.1, 3, 3, gf)
    # torse gris a plaques horizontales
    r.b('body', -4.6, -1.4, -3.4, 9.2, 2, 6.8, gf); r.b('body', -4.2, .5, -3.7, 8.4, 3.2, 1.8, g)
    for i, y in enumerate((3.9, 5.7, 7.5)): r.b('body', -3.9+i*.25, y, -3.4+i*.12, 7.8-i*.5, 1.5, 1.5, g if i % 2 else gf)
    r.lr('body', -2.6, 1.2, -4.1, 1.8, 1.6, .8, gf); r.b('body', 1.6, 1.4, -4.4, 1.6, .7, .7, 'a_blanc')
    ceinture(r, p, True, 'a_grisf')
    # mante d'epaule en plaques et cuissardes vertes
    for y, x, w, hh in ((-3.7, -4.9, 6.2, 2.4), (-1.5, -5.2, 4.4, 2.3), (.6, -4.9, 3.2, 2.1)):
        r.lr('right_arm', x, y, -3.4, w, hh, 6.8, v, (0, 0, -8), bord=gf)
    r.lr('right_arm', -3.6, 2.6, -2.6, 5, 2.4, 5.2, b)
    r.lr('right_arm', -3.9, 5, -2.9, 5.5, 4, 5.8, g); r.lr('right_arm', -4.4, 5.6, -1.5, .9, 2.8, 3, gf); r.lr('right_arm', -3.6, 9, -2.7, 5, 1.2, 5.4, s)
    r.lr('body', -5.4, 10.8, -2.9, 1.4, 6.2, 5.8, v, (0, 0, 7), piv=(-4.6, 10.8, 0), bord=gf)
    r.lr('right_leg', -2.7, .8, -3.2, 5, 2.3, 1.5, v, bord=gf); r.lr('right_leg', -2.6, 3, -3, 4.8, 2, 1.3, v, bord=gf)
    r.lr('right_leg', -2.3, 5.2, -3.6, 4.5, 2, 1.8, g); r.lr('right_leg', -2.7, 7.2, -2.9, 5.2, 3.4, 5.7, gf); r.lr('right_leg', -2.8, 10.4, -3.8, 5.4, 1.7, 6.6, s)
    r.b('body', -3.7, .4, 2, 7.4, 8, 2, g); r.b('body', -2.6, 1.6, 3.7, 5.2, 3, .9, gf); r.b('body', -.6, 5.6, 3.7, 1.2, 1.6, .8, 'lueur_b')
    if tir:
        r.b('head', 1, -6.4, -7.6, 2.8, 2.6, 2.8, gf); r.b('head', 1.6, -5.9, -8.1, 1.6, 1.6, 1, 'lueur_b')
        r.b('body', -4.9, -1.9, -3.9, 9.8, 1.8, 7.8, b); r.b('body', -4.7, 0, 3.9, 9.4, 12, .8, b, (5, 0, 0), (0, 0, 4), 'cape')
    else: r.b('body', -4.9, 0, 4.4, 9.8, 16, .8, v, (5, 0, 0), (0, 0, 4.4), 'cape', bord=gf)
def soldat_co(r, p, tir=False):
    from relief_pillards import casque_s, torse_s, dos_s, bras_s, jambes_s, pans_s
    m = 'ivoire2' if tir else 'ivoire'
    casque_s(r, m); torse_s(r, m); dos_s(r, m); bras_s(r, m); jambes_s(r, m); pans_s(r, m, 'cuir')
    for i in range(3): r.b('head', -4.2+i*1.5, -10.1, -5.3, .8, 3.4, .9, 'vif', (0, 0, 10)); r.b('right_arm', -4.4+i*1.5, -3.7, -3.7, .7, 2.6, .8, 'vif', (0, 0, 8))
    if not tir: r.b('body', -4.9, 9.8, 4.6, 9.8, 9, .8, 'k_pourpre', anim='cape', force=.6, piv=(0, 9.8, 4.6), bord='k_or'); r.lr('body', -2.6, 7.8, 3.6, 1.2, 2.6, 1.3, 'cuir')   # straps from the backpack
def soldat_ct(r, p, tir=False):
    # smuggler guard: leather cap, face scarf, goggles, copper pauldrons, bandolier, canvas cape
    cu, ca, co, cn = 'c_cuir', 'c_toile', 'c_cuivre', 'c_noir'
    r.b('head', -4.9, -9.4, -4.9, 9.8, 2.6, 9.8, cu); r.b('head', -4.4, -10.2, -4.3, 8.8, 1, 8.6, cu); r.b('head', -4.8, -7.2, -6, 9.6, 1.2, 1.8, cn)
    r.b('head', -4.9, -7.7, -5.1, 9.8, .8, 10.2, co); r.lr('head', -5.1, -7, -3.8, 1.1, 4, 7.6, cu); r.b('head', -4.7, -7.2, 4, 9.4, 5.4, 1.3, cu)
    r.b('head', -4.7, -2.7, -5.2, 9.4, 3, 1, ca); r.b('head', -4.9, -.8, -5, 9.8, 2.2, 9.8, ca, (6, 0, 0)); lunettes(r, p, True)
    r.lr('head', -3.8, -6.4, -5.6, 2.8, 1.8, .8, 'lueur_o')
    r.b('body', -5, -1.7, -3.1, 10, 2.2, 6.2, ca)
    r.b('body', -4.7, .3, -2.8, 9.4, 9.2, 5.6, cu); r.b('body', -3.7, 1.2, -3.1, 3.2, 6, .8, ca); r.b('body', .5, 1.2, -3.1, 3.2, 6, .8, ca)
    r.b('body', -.8, -1, -3.5, 1.7, 11.6, .8, 'cuir', (0, 0, -38), (0, 4.6, 0))
    for i in range(4): r.b('body', -2.4+i*1.5, 1.6+i*.2, -3.9, .9, 1.6, .7, co, (0, 0, -38))
    ceinture(r, p, True, co)
    r.lr('right_arm', -5, -3.7, -3.3, 6.2, 2.4, 6.6, co, (0, 0, -9), bord=cu); r.lr('right_arm', -5, -1.5, -3, 4.2, 1.8, 6, cu, (0, 0, -12))
    r.lr('right_arm', -3.6, .6, -2.6, 5.2, 4.4, 5.2, ca); r.lr('right_arm', -3.9, 5.2, -2.9, 5.8, 3.6, 5.8, cu, bord=co); r.lr('right_arm', -3.5, 9, -2.7, 5, 1.2, 5.4, cn)
    r.lr('right_leg', -2.7, 0, -2.7, 5.4, 7.4, 5.4, ca); r.lr('right_leg', -2.5, 5, -3.6, 4.6, 2.4, 1.6, co); r.lr('right_leg', -2.9, 7, -2.9, 5.8, 1.2, 5.8, cu)
    bottes(r, p)
    r.b('body', -4.9, -.4, 2.8, 9.8, 14, .8, ca, (5, 0, 0), (0, 0, 2.8), 'cape', bord=co)
    if tir:
        r.b('head', 1, -6.4, -7.4, 2.8, 2.6, 3, 'acier'); r.b('head', 1.6, -5.9, -7.9, 1.6, 1.6, 1, 'lueur_o')
        r.b('body', -2.2, -2.5, 3.6, 4.4, 11, 3, 'cuir', (0, 0, 24))
        for i in (-1.4, 0, 1.4): r.b('body', i+2.2, -5.2+i*.4, 4.4, .8, 4, .8, co, (0, 0, 24))
    else:
        r.b('body', -4, 0, 3.7, 8, 3.2, 3.4, ca, bord=cu); r.b('body', -3.6, 3.2, 3.9, 7.2, 5, 3, cu); r.b('body', -2.4, 8, 4, 4.8, 1.2, 2.6, ca)
def garde_fr(r, p, tir=False):
    q, q2, s = 'f_pierre', 'f_pierre2', 'f_noir'
    # turban in bands, veil under the nose, goggles on the forehead
    r.b('head', -4.8, -9.6, -4.7, 9.6, 1.8, 9.8, p['t'], (3, 0, 3)); r.b('head', -5.1, -8.2, -5, 10.2, 1.7, 10.2, p['a'], (0, 0, -3))
    r.lr('head', -5, -6.8, -3.8, 1.1, 6.8, 8.6, p['t']); r.b('head', -4.7, -7, 4, 9.4, 7.4, 1.3, p['t'])
    r.b('head', -4.7, -2.6, -5.2, 9.4, 2.8, 4.8, p['t']); r.b('head', -4.9, -1.2, -5.5, 9.8, 1.9, 5, p['a'])
    r.lr('head', -3.6, -8.9, -5.9, 3, 2.3, 1.4, 'c_cuivre'); r.lr('head', -3, -8.4, -6.2, 1.8, 1.3, .8, s)
    # stillsuit catch tube from the nose to the chest (Fremen signature)
    r.b('head', 1.1, -3.6, -5.9, .9, 2.4, .8, 'f_tuyau'); r.b('body', 1.6, -1.4, -3.9, .9, 8.4, .8, 'f_tuyau'); r.b('body', -2.4, 6.4, -3.9, 4.8, 1.6, .9, 'f_tuyau')
    if tir:
        r.b('body', -4.6, -1.4, -3.2, 9.2, 8.8, 6.4, p['a'], (3, 0, 0)); r.b('body', -3.8, 1.4, -3.5, 7.6, 1.6, 1.2, q2); r.b('body', -3.4, 4.6, -3.4, 6.8, 1.6, 1.1, q)
        r.lr('right_arm', -4.9, -3.6, -3.2, 5.9, 2.4, 6.4, p['a'], (0, 0, -9), bord=q2)
        r.b('head', 1, -6.6, -7.6, 2.6, 2.4, 3, 'f_tuyau'); r.b('head', 1.5, -6.1, -8.1, 1.6, 1.4, 1, 'lueur_b')
        r.b('body', -2.2, -2.5, 3.6, 4.4, 11, 3, 'cuir', (0, 0, 24))
    else:
        r.b('body', -4.9, -1.8, -3.6, 9.8, 2.6, 7.2, p['t'], (4, 0, 0)); r.b('body', -4.3, .8, -3.7, 8.6, 3.6, 1.8, q)
        r.lr('body', -3.8, 1.4, -4.2, 3, 2.2, .9, q2); r.b('body', -3.8, 4.6, -3.4, 7.6, 1.9, 1.5, q2); r.b('body', -3.5, 6.7, -3.2, 7, 2, 1.3, q)
        r.lr('right_arm', -4.9, -3.6, -3.2, 5.9, 2.4, 6.4, q, (0, 0, -9), bord=q2); r.lr('right_arm', -5, -1.4, -2.9, 3.4, 2.2, 5.8, q2, (0, 0, -12))
    r.b('body', -.7, -1, -4.4, 1.4, 11.4, .8, 'cuir', (0, 0, -40), (0, 4.6, 0)); ceinture(r, p)
    r.lr('right_arm', -3.5, 1, -2.6, 5, 3.8, 5.2, s); r.lr('right_arm', -3.8, 5, -2.8, 5.3, 3.8, 5.6, q if not tir else p['c']); r.lr('right_arm', -3.5, 8.8, -2.6, 5, 1.3, 5.2, s)
    bas(r, p, 'fr'); r.lr('right_leg', -2.4, 5, -3.6, 4.6, 2.2, 1.7, q2); r.lr('right_leg', -2.6, 7.4, -3.4, 5, 2.8, 1.2, q)
    r.lr('right_leg', -2.7, 2.6, -2.9, 5.4, .8, 5.8, 'f_tuyau')
    # sand burnous cape
    r.b('body', -5, 0, 2.6, 10, 15, .9, p['a'], (5, 0, 0), (0, 0, 2.8), 'cape', bord=p['c'])
def bg_robe(r, p, rev=False):
    # Bene Gesserit: black hooded robe, veil (acolyte) or open face with violet/silver trim (Reverend Mother)
    a, b, c, t, n = p['a'], p['b'], p['c'], p['t'], p['n']
    r.b('head', -5.2, -9.8, -5.2, 10.4, 2.8, 10.8, a); r.lr('head', -5.4, -7.4, -4.8, 1.3, 8.6, 10, a); r.b('head', -5.1, -7.4, 4, 10.2, 9.4, 1.6, a)
    r.b('head', -4.7, -8.5, -5.9, 9.4, 1.2, 1.4, n if rev else b); r.lr('head', -5.5, -6.6, -5.2, 1.4, 1.4, 1.2, b)
    if rev:
        r.b('head', -4.5, -10.6, -4.5, 9, 1, 9.4, b); r.b('head', -.9, -11.2, -3.2, 1.8, 1, 6.4, n)
        r.b('body', -5.4, -2.2, -3.4, 10.8, 3.4, 6.8, a, bord=n); r.b('body', -2, 1.2, -3.6, 4, 1.4, 1, n)
    else:
        r.b('head', -4.6, -3.6, -5.2, 9.2, 3.6, 1, t); r.b('head', -4.9, -1.6, -5, 9.8, 2.4, 9.8, a, (5, 0, 0)); r.b('head', -4.7, -3.8, -5.5, 9.4, .6, .7, c)
        r.b('body', -5.3, -2, -3.3, 10.6, 3.2, 6.6, a, bord=b)
    r.b('body', -4.6, 1, -2.7, 9.2, 9.4, 5.4, a); r.b('body', -1.6, .6, -3.1, 3.2, 10.2, .8, b if not rev else n, bord=c)
    r.b('body', -4.8, 8.4, -2.9, 9.6, 1.2, 5.8, c); r.b('body', .8, 9, -3.4, .9, 5.4, .8, c); r.b('body', .7, 14.2, -3.5, 1.1, 1.2, .9, n)
    r.lr('right_arm', -5, -3.8, -3.2, 6, 2.6, 6.4, a, (0, 0, -8), bord=b)
    r.lr('right_arm', -3.9, -1.4, -2.9, 4.8, 6.6, 5.8, a); r.lr('right_arm', -4.5, 5, -3.3, 6, 5.4, 6.6, a, (0, 0, -3), bord=n if rev else b)
    r.lr('right_leg', -2.9, 0, -2.9, 5.8, 8.4, 5.8, a); r.lr('right_leg', -3.1, 7, -3.1, 6.2, 6, 6.2, a, bord=b)
    r.b('body', -4.8, -.4, 2.8, 9.6, 14.8, .9, a, (4, 0, 0), (0, 0, 2.8), 'cape', bord=n if rev else b)
    if rev: r.b('body', -1.3, -1.2, -3.8, 2.6, 3.2, .8, 'bg_argent'); r.b('body', -.3, 2, -3.8, .6, 2.2, .7, n)
def garde(r, p, h):
    if h == 'at': return soldat_at(r, p)
    if h == 'co': return soldat_co(r, p)
    if h == 'fr': return garde_fr(r, p)
    if h == 'ct': return soldat_ct(r, p)
    from relief_pillards import casque_h, torse_h, bras_h, tabard, flancs, jambes_h, dos_h, cape_h
    if h == 'hk': casque_h(r); torse_h(r); bras_h(r); dos_h(r); tabard(r); flancs(r); jambes_h(r); cape_h(r, 8.6, 15, z=5); r.lr('body', -3.2, -.4, 2.7, 1.6, 1, 1.4, 'h_noir'); return   # two brackets carry the cape roll
    tete(r, p, h, False); buste(r, p, h); ceinture(r, p); bas(r, p, h); armure(r, p, h)
    lunettes(r, p)
def tireur(r, p, h):
    from relief_pillards import casque_h, torse_h, bras_h, tabard, flancs, jambes_h, carquois_h
    if h == 'hk': casque_h(r, True); torse_h(r); bras_h(r); tabard(r); flancs(r); jambes_h(r); carquois_h(r); return
    elif h == 'at': soldat_at(r, p, True)
    elif h == 'co': soldat_co(r, p, True)
    elif h == 'fr': garde_fr(r, p, True)
    elif h == 'ct': soldat_ct(r, p, True)
    else:
        tete(r, p, h); buste(r, p, h); ceinture(r, p); bas(r, p, h); manches(r, p)
        r.b('left_arm', -1.2, -3.6, -3.3, 6, 2.2, 6.6, p['a'], (0, 0, 9), bord=p['c'])
        r.b('head', 1.2, -6, -7.6, 2.6, 2.4, 3.6, p['m']); r.b('head', 1.7, -5.5, -8.1, 1.6, 1.4, 1, p['l']); r.b('head', -4.7, -5.4, -4.6, 9.4, 1, 9.2, p['s'])
        for y in (2, 4, 6): r.b('body', -3.8, y, -3.6, 2.2, 1.4, 1.3, 'cuir')
    if h in ('fr', 'ct'): return
    z = 2 if h in ('at', 'co') else 0
    r.b('body', -2.2, -2.5, 2.6+z, 4.4, 11, 3, 'cuir', (0, 0, 24))
    for i in (-1.4, 0, 1.4): r.b('body', i+2.2, -5.2+i*.4, 3.6+z, .8, 4, .8, p['c'], (0, 0, 24))
def medic(r, p, h):
    t = 'blouse' if h == 'hk' else p['t']
    tete(r, p, h, False); r.b('body', -4.6, -1.7, -3.2, 9.2, 2.2, 6.6, t); r.lr('body', -4.4, .3, -3, 3.9, 10, 1, t); r.b('body', -.6, .4, -2.8, 1.2, 9.6, .8, p['s'])
    ceinture(r, p, True, p['m']); r.lr('body', -4.3, 11, -2.9, 3.6, 7, .9, t, anim='pan', force=.5, piv=(-2.4, 11, -2.7))
    r.b('body', -4.4, 11, 2.2, 8.8, 7.5, .9, t, anim='cape', force=.5, piv=(0, 11, 2.4)); cotes(r, t, 6.5)
    manches(r, p, t, p['m']); bottes(r, p)
    r.b('head', -4.3, -3.2, -4.8, 8.6, 3.2, 1.6, t); r.lr('head', -4.8, -3, -3.6, .9, 1, 5, p['s']); r.b('head', 1.2, -6, -5.8, 2.6, 2.6, 1.8, p['m']); r.b('head', 1.8, -5.4, -6.2, 1.4, 1.4, .9, p['l'])
    for x, y, w, hh in ((1.2, 3.1, 2.7, .9), (2.1, 2.2, .9, 2.7)): r.b('body', x, y, -3.7, w, hh, .9, 'vif')
    r.b('body', -3.4, 1, 2.2, 6.8, 6.6, 2.8, p['b'])
    for x, y, w, hh in ((-1.8, 3.6, 3.6, 1.2), (-.6, 2.4, 1.2, 3.6)): r.b('body', x, y, 4.6, w, hh, .9, 'vif')
def noble(r, p, h):
    tete(r, p, h, h != 'at', 1); buste(r, p, h); n = p['n']
    r.b('body', -5.6, -4.6, 2, 11.2, 5, 1.1, p['a'], (-14, 0, 0), (0, 0, 2.4), bord=n); r.lr('body', -5.8, -4, -1.6, 1.1, 4.4, 5, p['a'], (0, 0, -10), bord=n)
    r.b('body', -5, 0, 2.6, 10, 20, .9, p['b'] if h != 'hk' else p['a'], (5, 0, 0), (0, 0, 2.8), 'cape', bord=n)
    r.b('body', -2.6, 1.4, -3.7, 5.2, 1, 1, n); r.b('body', -1.1, 2, -4.1, 2.2, 2.4, 1, n); r.b('body', -.5, 2.6, -4.5, 1, 1.2, .8, p['l'])
    ceinture(r, p, False, n); pans(r, p['a'], None, 9, 5.4, n); cotes(r, p['a'], 8, n); bottes(r, p, 6)
    r.lr('right_arm', -4.4, -3.3, -3, 5.6, 2, 6, p['a'], (0, 0, -8), bord=n); r.lr('right_arm', -3.7, 7, -2.8, 5.2, 2.2, 5.6, n)
def savant(r, p, h):
    m = 'h_coque' if h == 'hk' else p['b']
    bottes(r, p); tete(r, p, h, False, 3); r.b('body', -4.8, -2.2, -3, 9.6, 2.8, 6.4, p['a'], bord=p['n']); r.lr('body', -4.4, .4, -2.9, 3.4, 10, 1, m); r.b('body', -1.2, .4, -3.3, 2.4, 10, .9, p['a'], bord=p['n'])
    r.b('body', -1, 2, -3.8, 2, 2, .8, p['n']); ceinture(r, p, False, p['n'])
    pans(r, p['a'], m, 11, 4, p['n']); r.lr('body', -4.5, 11, -2.8, 2.6, 11, .9, m, anim='pan', force=.5, piv=(-3, 11, -2.6)); cotes(r, m, 10.5)
    r.lr('right_arm', -3.9, 5, -3, 5.8, 4, 6, m, bord=p['n']); r.lr('right_arm', -3.6, -2.7, -2.7, 5, 3, 5.4, m)
    r.b('head', -3.6, -5.8, -5.2, 3.2, 3, 1.4, p['n']); r.b('head', -2.9, -5.1, -5.6, 1.8, 1.6, .9, p['l'])
    r.b('body', 3.8, 7.4, -2.6, 2, 5, 4.4, 'cuir', (0, 0, -4)); r.b('body', 4, 8, -2.2, 2.2, 3.8, 3.6, 'ivoire', (0, 0, -4))
def cuisine(r, p, h):
    tete(r, p, h, False); buste(r, p, h, True); tablier(r, p); ceinture(r, p, False, p['m']); manches(r, p, p['t']); bottes(r, p)
    if h != 'fr': r.b('head', -4.6, -8.8, -4.6, 9.2, 1.9, 9.2, p['m'] if h == 'hk' else p['t']); r.b('head', -4.1, -10.8, -4.1, 8.2, 2.4, 8.2, p['b'] if h == 'hk' else p['t'])
    r.b('body', 3.4, 9.8, -4.4, 1, 4.4, .8, p['m']); r.b('body', 3, 13.4, -4.7, 1.8, 1.8, 1.4, p['m']); r.b('body', -4.4, 9.8, -4.4, 1.6, 4.6, .8, p['m'])
    r.b('body', -2.4, 2, 2.2, 4.8, 5.4, 2.4, p['m']); r.b('body', -2.7, 1.4, 2.1, 5.4, 1, 2.8, p['s'])
def courrier(r, p, h):
    tete(r, p, h, False); buste(r, p, h); ceinture(r, p); manches(r, p); bas(r, p, h); lunettes(r, p, True)
    r.b('body', -4.6, 1, 2.2, 9.2, 9, 5, 'cuir'); r.b('body', -5, 4.8, 2, 10, 1, 5.6, p['m']); r.lr('body', -3.6, .6, 2, 1.2, 9.8, 5.6, p['m'])
    r.b('body', -3.8, -4.6, 4.8, 7.6, 5.4, 3, p['b']); r.b('body', -4.1, -2.6, 4.6, 8.2, .9, 3.4, p['c']); r.b('body', -4.8, -6.4, 5, 9.6, 2, 2.6, p['t'])
def enfant(r, p, h):
    tete(r, p, h, False, 2); buste(r, p, h, True); ceinture(r, p, False); manches(r, p); r.b('body', -.6, .5, -2.9, 1.2, 9, .8, p['c']); bottes(r, p, 3.4)

CL = dict(civil=civil, ouvrier=ouvrier, technicien=technicien, fermier=fermier, garde=garde, tireur=tireur, medic=medic,
          noble=noble, savant=savant, cuisine=cuisine, courrier=courrier, enfant=enfant)
import drape_fremen
CL = drape_fremen.habiller(CL)                              # scarf and drape of the Fremen
METIERS = dict(ouvrier='builder miner stonemason concretemixer smelter blacksmith carpenter crafter fletcher undertaker netherexplorer netherworker',
  technicien='mechanist enchanter alchemist dyer glassblower composter archeologist', fermier='farmer planter forester beekeeper chickenfarmer cowfarmer pigfarmer rabbitherder sheepfarmer florist fisherman',
  garde='knight druid', tireur='archer', medic='healer', noble='noble aristocrat', savant='teacher student', cuisine='cook baker', courrier='courier', enfant='child', civil='citizen settler')
JOB = {j: c for c, l in METIERS.items() for j in l.split()}
# 'benegesserit' is the MineColonies style / texture folder of House bene_gesserit (see DUNE_STYLE in dune_colonies.js)
MAISONS = dict(harkonnen='hk', atreides='at', fremen='fr', corrino='co', contrebande='ct', benegesserit='bg')
BG_CL = dict(noble=True, savant=True)  # classes drawn as Reverend Mother; every other class is an acolyte

# ---------------------------------------------------------------- vetement de base (peinture sous le relief)
def base(h, cl, teinte, femme, S=1):
    p = P[h]; rnd = random.Random(h+cl+teinte); im = Image.new('RGBA', (128, 64*S)); px = im.load()
    if h[:2] == 'fr': h = 'fr'                                # the armour tiers have their own palette and the same eyes
    k = ({'a': 1.0, 'b': .95, 'd': .88, 'w': 1.06} if h == 'hk' else {'a': 1.05, 'b': .68, 'd': .85, 'w': 1.2})[teinte]
    peau = mul(rgb(MAT[p['p']]), k)
    def r(x, y, w, hh, c, k=1, fin=0):
        for j in range(hh):
            for i in range(w): px[x+i, y+j] = tuple(mul(c, k*(1-fin*j/hh)*(1+rnd.uniform(-.045, .045))))+(255,)
    A, B, C, S_ = (rgb(MAT[p[q]]) for q in 'abcs')
    n = {'medic': 'blouse' if h == 'hk' else p['t'], 'savant': 'h_coque' if h == 'hk' else p['b'],
         'ouvrier': 'rouille' if h == 'hk' else p['b'], 'fermier': 'rouille' if h == 'hk' else p['a']}.get(cl, p['a'])
    hau = mul(rgb(MAT[n]), 1.15 if n == 'noir' else 1)
    bas_ = mul(A, .9) if h == 'co' else mul(B, .85)
    r(0, 0, 32, 16, peau)
    r(8, 11, 8, 1, mul(peau, .55)); r(8, 14, 8, 1, mul(peau, .85))
    if h == 'hk': r(9, 12, 2, 2, mul(peau, .62)); r(13, 12, 2, 2, mul(peau, .62))
    oeil = {'hk': (40, 34, 36), 'fr': (30, 88, 200)}.get(h, (62, 44, 30)); blanc = (74, 130, 220) if h == 'fr' else (226, 222, 216)
    for x, xb in ((10, 9), (13, 14)): px[x, 12] = oeil+(255,); px[xb, 12] = blanc+(255,)
    r(11, 14, 2, 1, (120, 84, 80) if h == 'hk' else mul(peau, .8)); r(8, 15, 8, 1, mul(peau, .92))
    r(16, 16, 24, 16, hau, 1, .15); r(19, 20, 2, 12, mul(hau, .8)); r(27, 20, 2, 12, mul(hau, .8)); r(16, 29, 24, 2, S_)
    for x, y in ((40, 16), (32, 48)):
        r(x, y, 16, 16, hau, .96, .12); r(x+4, y, 4, 4, hau, 1.1); r(x+8, y, 4, 4, peau); r(x, y+13, 16, 3, peau if cl == 'enfant' else S_); r(x, y+8, 16, 1, C, .8)
    for x, y in ((0, 16), (16, 48)): r(x, y, 16, 16, bas_, 1, .15); r(x, y+12, 16, 4, S_); r(x+4, y+6, 4, 2, mul(bas_, 1.2))
    # What the body does not use stays clear: the job cubes of the MineColonies models read it (beard of every male
    # model = a pale plate on the upper chest, cook's cloth, healer's gear). tools/ci_checks.py check_citizen_skins.
    vide = [(0, 0, 8, 8), (24, 0, 8, 8)] + ([(54, 16, 2, 16)] if femme else [])  # female arms are 3 wide: 40..54
    for x, y, w, hh in vide: im.paste((0, 0, 0, 0), (x, y, x+w, y+hh))
    return im

NOMS = dict(
  benegesserit=("Aldric Corvin Tobias Ansel".split(), "Helena Irulan Marta Jessica Lucilla Mohiam Sabine Tamalane Odrade Anirul Margot Chenoeh Wanna Kiera Elara Dorotea".split(),
  "Mohiam Aldrin Valdis Tarsen Hessia Gaius Vorel Lenthe Ravenne Sorel Tarquin Bethune".split()),
 harkonnen=("Vorik Drask Ulgar Radek Gorvan Krell Osmund Brakk Teodor Varn Hesk Morgul Yarek Skarn Volkar Dmitar Kasimir Ruskan Zoltar Igorn Malek Torvic Grisk Anselm Bogdar Severin Uldrik Korvin Rogan Jorgen".split(),
  "Vesna Irulka Drazia Mordena Skadia Helga Yarina Ravka Nadezh Olvira Kseny Zorka Vashti Morwen Taliska Brunha Sevka Marzena Gudrika Ilsabet Rusalka Danika Katrin Velmora Ludmira".split(),
  "Rabbar Krudev Umman Vrask Gieden Dravenko Nefarin Piterov Koskar Ironveil Baronsk Skolnik Ferrok Harkov Oskarat Barsak Volgrim Kryzak Drovast Tarnok Schlagen Gorodek Malvakh Slagmar Vultrin Blackiron Cendrak Tallowfort Blackoil Fondrak".split()),
 atreides=("Leandros Damian Orestes Theron Aldric Kastor Nikanor Marius Evander Lucan Dorian Anders Philon Adrian Hector Corin Lysander Pellas Rowan Cassian Tobias Ivarn Galen Matthias Ariston".split(),
  "Helene Ariane Lyra Calista Thessa Daphne Ione Marisa Elena Cassandra Iris Rhea Selene Corinne Phaedra Alcina Melia Danae Livia Rowena".split(),
  "Calador Castellan Maren Hautemer Thalassos Vernier Aigremont Caladon Pellandre Faucon Orsino Verdemer Rivemont Attikos Delmare Halloran Brisemer Kallistos Montfaucon Pluvier Ventecume Galanis Marisol Tharros".split()),
 fremen=("Rashad Tahir Idrun Hamal Farouq Zahid Kaleff Nasim Tariq Sulem Ommar Khalis Yazid Azhar Harun Dhamir Rafiq Salim Bachir Mirza Jalal Qadir Umar Shoab Walid".split(),
  "Samira Nahla Zaina Layali Marjan Safiya Thurayya Yasmina Aliyah Dunya Farah Halima Inaya Jamila Khadra Leilat Maysa Nour Rania Shadi Tamar Zohra".split(),
  "of Tabr|of the Red Sand|ibn Rashad|of the High Sietch|of Makab|ibn Sulem|of the Dunes|of the Old Wind|of Jacurin|ibn Tahir|of the Hidden Water|of the Split Rock|of Bilar|of the Grey Worm|ibn Harun|of the Erg|of the False Wall|of Tuono".split('|')),
 corrino=("Valerian Aurelius Caspian Honorius Lucius Maximin Octavian Priscus Severian Tiberon Ulpian Flavian Galerian Constans Decian Justin Marcian Valens Zenon Elrod".split(),
  "Aurelia Valeria Octavia Livilla Honoria Serena Augusta Domitia Flavia Justina Lucilla Marcia Placidia Theodora Zenobia Irenia Chalisse Wensia".split(),
  "of Kaitain|of Salusa|Corrinald|Fenrith|Imperion|of the Orb|Shaddal|Hautcour|Lysandre|of Ecaz|Solarien|Goldthrone|of Selusar|Vernal|Sardane|Aurifex".split('|')),
 contrebande=("Staban Esmer Joss Rikard Tuek Bram Dorn Fenn Garrick Hobb Jace Kip Lorn Mako Nash Otho Pike Quill Rusk Silas Tam Wex Yorrick Zed Corso".split(),
  "Brisa Cade Dessa Etta Fay Greta Hanna Isla Jett Kira Lena Mags Nell Orla Petra Rook Sable Tess Vera Wren".split(),
  "Tuekson|No-Beacon|Spicethief|Shortdune|Heavyhand|Holdbreaker|False-Seal|Twinwing|Longsight|Drysand|Five-Solaris|Wallwalker|Turncourse|Rusty|Headwind|Buccaneer|Half-Moon|Windcutter".split('|')))

# soldats hors MineColonies (camp NPCs, husk Sardaukar) : textures dans dune_pillards, reliefs des pillards
SOLDATS = {'harkonnen': {'guardsoldat': 'barbarian', 'guardcapitaine': 'chiefbarbarian'}, 'corrino': {'guardsardaukar': 'shieldmaiden'}}

if __name__ == '__main__':
    src, reliefs, mc = sys.argv[1], sys.argv[2].split(','), sys.argv[3].split(',')
    regles = dict(entites={'minecolonies:'+q+n: n for q in ('', 'camp') for n in ('barbarian', 'archerbarbarian', 'chiefbarbarian', 'shieldmaiden', 'norsemenarcher', 'norsemenchief')}, citoyens={})
    for maison, h in MAISONS.items():
        for c, f in CL.items():
            r = R(f'{h}_{c}')
            if h == 'bg': bg_robe(r, P[h], c in BG_CL)
            else: f(r, P[h], h)
            r.ecrit(reliefs)
        regles['citoyens'][maison] = dict(defaut=h+'_civil', **{j: f'{h}_{c}' for j, c in JOB.items()}, **SOLDATS.get(maison, {}))
        cache = {}; n = 0
        for d in mc: os.makedirs(f'{d}/textures/entity/citizen/{maison}', exist_ok=True)
        for fic in os.listdir(src):
            m = re.match(r'(.*?)(female|male)\d+_([abdw])\.png$', fic)
            if not m: continue
            S = Image.open(os.path.join(src, fic)).size[1]//64
            nv = int(re.search(r'(?:female|male)(\d+)', fic)[1])
            k = (JOB.get(m[1], 'civil'), m[3], m[2] == 'female', S)
            if k not in cache: cache[k] = base(h, *k)
            for d in mc: cache[k].save(f'{d}/textures/entity/citizen/{maison}/{fic}')
            n += 1
        print(maison, n, 'textures')
    import tetes_dune; tetes_dune.ecrire_tetes(P, MAISONS.values(), CL, reliefs)
    import pnj_dune; regles['citoyens']['pnj'] = pnj_dune.ecrire(reliefs, mc)  # named NPCs
    import synoche_dune; regles['citoyens']['synoche'] = synoche_dune.ecrire(reliefs, mc)  # army of Enfeil
    import errants_dune  # troops of the late eras
    if errants_dune.METIERS: regles['citoyens']['errants'] = errants_dune.ecrire(reliefs, mc)
    import salusa_dune; regles['citoyens']['salusa'] = salusa_dune.ecrire(reliefs, mc)  # people of Salusa Secundus
    import tenue_guerre_fremen; regles['citoyens']['fremenwar'] = tenue_guerre_fremen.ecrire(reliefs, mc)  # war dress worn beyond Arrakis
    import sardaukar_tenues; regles['citoyens']['corrino'].update(sardaukar_tenues.ecrire(reliefs, mc))  # court and Salusa Sardaukar
    import paliers_dune                                       # House tiers: recruit, trooper, elite, champion
    for m, j in paliers_dune.ecrire(reliefs, mc).items(): regles['citoyens'][m].update(j)
    import tenues_joueur; tenues_joueur.ecrire(reliefs)  # the armour worn by players, cut out of the NPC outfits above
    for d in reliefs: json.dump(regles, open(d+'/relief/_regles.json', 'w'), indent=1)
    if len(sys.argv) > 4:
        os.makedirs(sys.argv[4], exist_ok=True)
        for m, (g, f, s) in NOMS.items():
            json.dump(dict(parts=2, order='WESTERN', male_firstname=g, female_firstname=f, surnames=s), open(f'{sys.argv[4]}/{m}.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
