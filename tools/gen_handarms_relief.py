#!/usr/bin/env python3
"""Non-lethal weapons and poisons as models in relief: stunner and its needle, stun baton, inkvine whip,
stun grenade, shigawire snare, the four phials and the cibus hood.

Original designs that borrow the period, the materials and the size in the hand seen in the films;
nothing is copied from a film, a mod or a picture. No stun grenade was found in the recent films, the series or the old one:
its model follows the general shape of a real one (perforated canister, lever, ring).
The models go to models/item/handarms/; --wire writes over models/item/<id>.json, which is what the game loads.

Usage:  python tools/gen_handarms_relief.py [--preview FILE] [--check] [--dry] [--wire]
"""
import argparse
import json
import sys

from gen_props_relief import ASSETS, MAT, Prop, check, disc_flat, fit, sheet, shown, tile

MAT.update({
    'ha_graphite': ((22, 23, 26), (48, 50, 55), (92, 96, 104), 'metal'),
    'ha_black':    ((10, 9, 10), (28, 25, 26), (58, 52, 52), 'leather'),
    'ha_hide':     ((30, 20, 16), (58, 40, 30), (94, 68, 50), 'leather'),     # hood leather
    'ha_fold':     ((48, 34, 26), (86, 62, 46), (128, 98, 74), 'leather'),
    'ha_lining':   ((12, 10, 10), (30, 25, 24), (52, 44, 40), 'sand'),        # wool inside the hood
    'ha_teal':    ((10, 34, 36), (24, 68, 70), (58, 116, 112), 'metal'),    # dark stopper of the lab phials
    'ha_vine':     ((28, 6, 20), (70, 18, 44), (126, 44, 76), 'leather'),     # beet-dark inkvine
    'ha_wire':     ((74, 88, 74), (136, 156, 134), (210, 228, 200), 'metal'),  # shigawire: greenish metal
    'ha_spark':    ((40, 110, 190), (110, 200, 255), (236, 252, 255), 'glass'),
    'ha_venom':    ((46, 74, 14), (104, 148, 32), (184, 220, 80), 'glass'),    # chaumas
    'ha_violet':   ((40, 8, 66), (104, 30, 150), (188, 100, 232), 'glass'),    # residual poison
    'ha_blue':     ((8, 40, 120), (28, 100, 214), (130, 200, 255), 'glass'),   # one day of relief
    'ha_gold':     ((168, 96, 10), (240, 180, 40), (255, 236, 140), 'glass'),  # the full antidote
})


def octo(p, cx, cz, r, y0, y1, mat):
    """An eight-sided upright post: two crossed boxes and a core, without overlapping faces."""
    k = r * .55
    p.box(cx - k, y0, cz - r, cx + k, y1, cz + r, mat)
    p.box(cx - r, y0, cz - k, cx - k, y1, cz + k, mat)
    p.box(cx + k, y0, cz - k, cx + r, y1, cz + k, mat)


# ------------------------------------------------------------------ the dart weapons

def stunner():
    """A small pistol that spits one slow needle: ribbed raked grip, a window on the dart, bare needle."""
    p = Prop('stunner')
    for i in range(5):                                        # grip, raked back in steps
        y = 1.5 + i * 1.5
        z = 12.4 - i * .55
        p.box(6.7, y, z - 1.6, 9.3, y + 1.5, z + 1.6, 'ha_black')
        p.box(6.4, y + .5, z - 1.3, 9.6, y + 1, z + 1.3, 'ha_graphite')
    p.box(6.5, .5, 11, 9.5, 1.5, 14.4, 'brass')               # butt cap
    p.box(6.4, 9, 4, 9.6, 12, 13, 'ha_graphite')              # receiver
    p.box(7, 12, 5, 9, 12.8, 12, 'ha_black')                  # spine
    p.box(6.1, 9.8, 5.5, 6.4, 11.4, 9.5, 'ha_venom')          # windows on the dart, both sides
    p.box(9.6, 9.8, 5.5, 9.9, 11.4, 9.5, 'ha_venom')
    p.box(6.2, 9.4, 9.5, 9.8, 11.8, 10.4, 'brass')
    p.box(7.4, 7.2, 8.2, 8.6, 9, 8.8, 'ha_graphite')          # trigger and guard
    p.box(7.2, 6.6, 7, 8.8, 7.2, 11, 'ha_graphite')
    p.box(7.2, 7.2, 7, 8.8, 9, 7.7, 'ha_graphite')
    p.box(6.8, 9.3, 2, 9.2, 11.7, 4, 'brass')                 # muzzle collar
    p.box(7.3, 9.8, -.5, 8.7, 11.2, 2, 'ha_graphite')         # short sleeve
    p.box(7.75, 10.25, -5, 8.25, 10.75, -.5, 'silver')        # the needle, bare
    p.box(7.6, 12, 1.5, 8.4, 12.6, 4.5, 'brass')              # two guides above and below the needle
    p.box(7.6, 8.4, 1.5, 8.4, 9.3, 4.5, 'brass')
    p.box(7.6, 11.7, 1.5, 8.4, 12, 2.6, 'brass')
    shown(p, (18, -90, 0), ground=.4, third=((90, 0, 0), (0, 2.5, -.5), .55),
          first=((0, 0, 0), (1, 3, 0), .6))
    return p


def stunner_needle():
    """The ammunition: three fine needles, ribbed tail and collar, standing in a low dark-green case."""
    p = Prop('stunner_needle')
    p.box(2.4, 0, 5.6, 13.6, 1, 10.4, 'ha_graphite')                  # foot of the case
    p.box(2.8, 1, 6, 13.2, 3.6, 10, 'patina')
    p.box(2.4, 3.6, 5.6, 13.6, 4.4, 10.4, 'ha_graphite')              # rim
    for y0 in (1.8, 2.8):
        p.box(4, y0, 5.8, 12, y0 + .4, 6, 'ha_graphite')              # engraved lines
    for i, x in enumerate((4.6, 8, 11.4)):
        h = (0, 1.4, 0)[i]
        y = 4.4
        for k in range(3):                                            # ribbed tail
            p.box(x - .7, y, 7.3, x + .7, y + .6, 8.7, 'silver')
            p.box(x - .45, y + .6, 7.55, x + .45, y + 1.1, 8.45, 'ha_graphite')
            y += 1.1
        p.box(x - 1, y, 7, x + 1, y + .7, 9, 'ha_graphite')           # collar
        p.box(x - .4, y + .7, 7.6, x + .4, y + 4 + h, 8.4, 'silver')
        p.box(x - .2, y + 4 + h, 7.8, x + .2, y + 7 + h, 8.2, 'silver')
    shown(p, (10, 20, -35), ground=.4, third=((60, 0, 0), (0, 2.5, 0), .4), first=((0, 0, 0), (1, 3, 0), .45))
    return p


def stun_baton():
    """A guard's goad: wrapped grip, thin dark shaft, two copper tines with the charge between them."""
    p = Prop('stun_baton')
    p.box(6.6, -6, 6.6, 9.4, -4.6, 9.4, 'brass')              # pommel
    p.box(7, -4.6, 7, 9, 3, 9, 'ha_black')                    # grip
    for y in (-3.6, -1.6, .4):
        p.box(6.8, y, 6.8, 9.2, y + .8, 9.2, 'ha_hide')
    p.box(6, 3, 6, 10, 4.2, 10, 'brass')                      # hand guard
    octo(p, 8, 8, 1.15, 4.2, 15, 'ha_graphite')                 # shaft
    for y in (7, 10):
        p.box(6.8, y, 6.8, 9.2, y + .6, 9.2, 'copper')
    p.box(6, 15, 6.6, 10, 17, 9.4, 'ha_graphite')             # head
    for x in (6, 9):
        p.box(x, 17, 7.3, x + 1, 20.5, 8.7, 'copper')
    p.box(7, 18.6, 7.7, 9, 19.3, 8.3, 'ha_spark')             # the charge, touching both tines
    p.box(7.6, 17, 7.6, 8.4, 18.6, 8.4, 'ha_spark')
    shown(p, (0, 30, -45), ground=.4, third=((35, 0, 0), (0, 4.5, -.5), .6),
          first=((-20, 0, 8), (1, 3, 0), .55))
    return p


# ------------------------------------------------------------------ whip and snare

def inkvine_whip():
    """A stiff wrapped handle, then a vine lash that leaves it, falls in a long S and ends in a thin tail."""
    p = Prop('inkvine_whip')
    p.box(6.7, 11.7, 14.6, 9.3, 14.3, 16, 'brass')            # pommel
    p.box(7, 12, 9, 9, 14, 14.6, 'ha_black')                  # handle
    for z in (10, 11.8, 13.4):
        p.box(6.8, 11.8, z, 9.2, 14.2, z + .6, 'ha_hide')
    p.box(6.6, 11.6, 8, 9.4, 14.4, 9, 'brass')                # ferrule
    def seg(y0, z0, y1, z1, t):                               # one plane, each length thinner than the last
        p.box(8 - t / 2, y0, z0, 8 + t / 2, y1, z1, 'ha_vine')
    seg(11.9, 5, 14.1, 8, 2.2)
    seg(11.2, 2.4, 13.4, 5, 2.1)
    seg(9, .8, 12, 2.8, 1.9)
    seg(5.6, -.2, 9, 1.7, 1.8)
    seg(3, .8, 5.6, 2.7, 1.6)
    seg(1, 2.4, 3, 5.4, 1.5)
    seg(-1, 5, 1.6, 6.8, 1.35)
    seg(-4, 5.6, -1, 7, 1.2)
    seg(-6, 4, -4, 6.2, 1.05)
    seg(-7.2, 1.6, -5.8, 4.2, .9)
    seg(-7, -.8, -6.2, 1.8, .7)
    seg(-6.2, -1.6, -4.6, -.6, .6)
    for y, z in ((13.4, 3.2), (8, -1), (3, 4), (-3, 7)):    # thorns of the vine
        p.box(7.6, y, z, 8.4, y + .9, z + .9, 'ha_violet')
    shown(p, (0, -90, -15), ground=.4, third=((90, 0, 0), (0, 2.5, -2), .65),
          first=((0, 10, 0), (1.5, 2, -1), .5))
    return p


def shigawire_snare():
    """A spool of vine metal, the running noose that leaves it and the peg that holds it."""
    p = Prop('shigawire_snare')
    for x in (9, 14):                                         # the two cheeks of the spool
        p.box(x, 1, 6, x + 1.4, 9, 10, 'ha_graphite')
        p.box(x, 2, 5, x + 1.4, 8, 6, 'ha_graphite')
        p.box(x, 2, 10, x + 1.4, 8, 11, 'ha_graphite')
    p.box(8.6, 4, 7, 9, 6, 9, 'brass')                        # hubs
    p.box(15.4, 4, 7, 15.8, 6, 9, 'brass')
    p.box(10.4, 2.4, 5.6, 14, 7.6, 10.4, 'ha_wire')           # wound wire
    for x in (11.2, 12.8):
        p.box(x, 2.2, 5.4, x + .5, 7.8, 10.6, 'silver')
    def w(x0, y0, x1, y1):                                    # the noose, a ring of wire
        p.box(x0, y0, 7.4, x1, y1, 8.6, 'ha_wire')
    w(9.4, 8, 10.6, 12.6)                                     # the free end rising from the spool
    w(6.4, 11.4, 9.4, 12.6)
    w(5.2, 12.6, 6.4, 14.2)
    w(1, 14.2, 5.2, 15.4)
    w(-.2, 12.6, 1, 14.2)
    w(-1.4, 8.4, -.2, 12.6)
    w(-.2, 6.8, 1, 8.4)
    w(1, 5.6, 5.2, 6.8)
    w(5.2, 6.8, 6.4, 8.4)
    w(6.4, 8.4, 7.6, 11.4)
    p.box(6, 10.6, 7, 8.2, 13, 9, 'brass')                    # running knot
    p.box(2.4, -1, 7.4, 3.8, 5.6, 8.6, 'clayl')               # the peg
    p.box(2, 2.8, 7, 4.2, 4, 9, 'brass')
    shown(p, (20, 25, 0), ground=.4, third=((90, 0, 0), (0, 2.5, -1.5), .55),
          first=((10, 20, 0), (1, 3, 0), .45))
    return p


# ------------------------------------------------------------------ the four phials, one shape each

def _held(p, gui=(20, 35, 0)):
    shown(p, gui, ground=.35, third=((90, 0, 0), (0, 2.5, .5), .45), first=((0, 20, 0), (1.5, 3, 0), .5))


def chaumas():
    """Poison for a dish: a slim straight phial, a little green in clear glass, a heavy dark-green cap."""
    p = Prop('chaumas')
    octo(p, 8, 8, 2.7, 0, .8, 'bubble')                       # thick glass foot
    octo(p, 8, 8, 2.4, .8, 6, 'ha_venom')
    octo(p, 8, 8, 2.4, 6, 11, 'bubble')
    octo(p, 8, 8, 1.6, 11, 11.8, 'bubble')
    octo(p, 8, 8, 1.1, 11.8, 12.8, 'bubble')
    octo(p, 8, 8, 1.8, 12.8, 15.2, 'ha_teal')
    octo(p, 8, 8, 2.1, 15.2, 15.8, 'ha_graphite')
    _held(p, (28, 20, 0))
    return p


def residual_poison():
    """The slow poison: an apothecary bottle, square shoulders, short neck, wide lip and stopper."""
    p = Prop('residual_poison')
    octo(p, 8, 8, 3.8, 0, 1, 'ha_graphite')
    octo(p, 8, 8, 4.3, 1, 3, 'ha_violet')
    octo(p, 8, 8, 4.5, 3, 4, 'ha_graphite')                   # band
    octo(p, 8, 8, 4.3, 4, 8, 'ha_violet')
    octo(p, 8, 8, 3.2, 8, 9, 'ha_violet')
    octo(p, 8, 8, 1.6, 9, 11, 'ha_violet')
    octo(p, 8, 8, 2.5, 11, 12, 'ha_graphite')                 # lip
    octo(p, 8, 8, 1.5, 12, 14, 'silver')                      # stopper
    _held(p)
    return p


def counter_dose():
    """One day of relief: a glass needle tapering to a point, a metal head, a stem and a knob."""
    p = Prop('counter_dose')
    p.box(7.75, -3, 7.75, 8.25, -1, 8.25, 'silver')           # the point
    p.box(7.5, -1, 7.5, 8.5, 1.5, 8.5, 'ha_blue')
    octo(p, 8, 8, .9, 1.5, 4, 'ha_blue')
    octo(p, 8, 8, 1.3, 4, 7, 'ha_blue')
    octo(p, 8, 8, 1.7, 7, 9.5, 'ha_blue')
    octo(p, 8, 8, 1.7, 9.5, 11, 'bubble')
    octo(p, 8, 8, 2.3, 11, 12.4, 'silver')
    octo(p, 8, 8, 1.6, 12.4, 13, 'ha_graphite')
    octo(p, 8, 8, 2, 13, 13.8, 'silver')
    p.box(7.6, 13.8, 7.6, 8.4, 15.4, 8.4, 'silver')          # thin stem and its round knob
    octo(p, 8, 8, 1.1, 15.4, 17, 'silver')
    _held(p, (0, 30, -40))
    return p


def full_antidote():
    """The cure: a round flask with a long neck banded in brass and a fine spout."""
    p = Prop('full_antidote')
    octo(p, 8, 8, 2.6, 0, 1, 'brass')
    octo(p, 8, 8, 3.8, 1, 2.2, 'ha_gold')
    octo(p, 8, 8, 4.8, 2.2, 6.6, 'ha_gold')
    octo(p, 8, 8, 3.8, 6.6, 7.8, 'ha_gold')
    octo(p, 8, 8, 2.2, 7.8, 8.6, 'bubble')
    octo(p, 8, 8, 1.2, 8.6, 12, 'bubble')
    octo(p, 8, 8, 1.7, 12, 13, 'gold')
    p.box(7.55, 13, 7.55, 8.45, 17, 8.45, 'gold')
    p.box(7.2, 17, 7.2, 8.8, 18, 8.8, 'gold')
    _held(p)
    return p


# ------------------------------------------------------------------ the stun grenade

def stun_grenade():
    """A perforated eight-sided canister: heavy ends, a cage of struts over a black charge, a brass band,
    the fuse head with its lever down the side and the pull ring."""
    p = Prop('stun_grenade')
    octo(p, 8, 8, 3.4, 0, 2, 'ha_graphite')
    octo(p, 8, 8, 2.3, 2, 10, 'ha_black')                      # the charge, seen through the holes
    octo(p, 8, 8, 3.1, 4.1, 4.9, 'ha_graphite')
    octo(p, 8, 8, 3.2, 6.4, 7.6, 'brass')
    octo(p, 8, 8, 3.4, 10, 11.8, 'ha_graphite')
    for y0, y1 in ((2, 4.1), (4.9, 6.4), (7.6, 10)):           # struts between the holes
        for x0, z0, x1, z1 in ((7.45, 4.9, 8.55, 5.7), (7.45, 10.3, 8.55, 11.1),
                               (4.9, 7.45, 5.7, 8.55), (10.3, 7.45, 11.1, 8.55)):
            p.box(x0, y0, z0, x1, y1, z1, 'ha_graphite')
        for x0, z0 in ((5.6, 5.6), (9.6, 5.6), (5.6, 9.6), (9.6, 9.6)):
            p.box(x0, y0, z0, x0 + .8, y1, z0 + .8, 'ha_graphite')
    octo(p, 8, 8, 2, 11.8, 12.4, 'brass')
    p.box(6.6, 12.4, 6.8, 9.4, 14.2, 9.2, 'ha_graphite')      # fuse head
    p.box(6.9, 14.2, 7.2, 12.4, 15, 8.8, 'brass')             # lever, over the top
    p.box(11.6, 11.8, 7.2, 12.4, 14.2, 8.8, 'brass')
    p.box(11.9, 4, 7.2, 12.7, 11.8, 8.8, 'brass')             # and down the side
    p.box(5.6, 13, 7.7, 6.6, 13.6, 8.3, 'brass')              # pin
    p.box(2.4, 14.6, 7.7, 5.6, 15.3, 8.3, 'brass')            # pull ring
    p.box(2.4, 11.3, 7.7, 5.6, 12, 8.3, 'brass')
    p.box(2.4, 12, 7.7, 3.1, 14.6, 8.3, 'brass')
    p.box(4.9, 12, 7.7, 5.6, 14.6, 8.3, 'brass')
    _held(p)
    return p


# ------------------------------------------------------------------ the hood

def cibus_hood():
    """A deep leather hood: a pointed peak that shades the face, thick folds framing it, a cape that flares on
    the shoulders, a copper clasp. Head slot at scale 1: the head fills 1.6 to 14.4, the face looks north."""
    p = Prop('cibus_hood')
    p.box(.6, 14.6, .8, 15.4, 16, 10.6, 'ha_hide')            # crown, dropping in steps towards the back
    p.box(1.4, 14.6, 10.6, 14.6, 15.5, 12.8, 'ha_hide')
    p.box(2.4, 14.6, 12.8, 13.6, 15, 14.6, 'ha_hide')
    p.box(2.6, 16, 2, 13.4, 17.4, 9.4, 'ha_hide')
    p.box(5, 17.4, 3.4, 11, 18.4, 8, 'ha_fold')
    for x0, x1 in ((-.4, 1.4), (14.6, 16.4)):                 # sides
        p.box(x0, 3, 1.2, x1, 14.6, 10.6, 'ha_hide')
    for x0, x1 in ((-.1, 1.4), (14.6, 16.1)):                 # turning into the back, corners cut away
        p.box(x0, 3.6, 10.6, x1, 13.8, 12.8, 'ha_hide')
    for x0, x1 in ((.5, 1.4), (14.6, 15.5)):
        p.box(x0, 4.6, 12.8, x1, 12.8, 14.6, 'ha_hide')
    p.box(1.4, 2.6, 14.6, 14.6, 14.4, 15.4, 'ha_hide')        # back, bulging in rounded layers
    p.box(2.2, 3.8, 15.4, 13.8, 12.8, 16.6, 'ha_hide')
    p.box(3.4, 5, 16.6, 12.6, 11.4, 17.8, 'ha_hide')
    p.box(5, 6.2, 17.8, 11, 10, 18.8, 'ha_hide')
    p.box(1.4, 3, 14.45, 14.6, 14.6, 14.6, 'ha_lining')       # dark wool inside
    p.box(1.4, 3.2, 2, 1.55, 14.45, 14.45, 'ha_lining')
    p.box(14.45, 3.2, 2, 14.6, 14.45, 14.45, 'ha_lining')
    p.box(2, 14.45, 2, 14, 14.6, 14.3, 'ha_lining')
    p.box(2.6, 14.2, -2.4, 13.4, 16.4, .8, 'ha_fold')         # peak over the face
    p.box(5.4, 13.4, -3.1, 10.6, 15.4, -2.4, 'ha_fold')
    for a, b in ((-1.2, 2), (14, 17.2)):                      # thick folds framing the face
        p.box(a, 3, -.6, b, 13, 1.2, 'ha_fold')
        p.box(a + .8, 13, -.9, b - .8, 14.6, .8, 'ha_fold')
    p.box(-2.4, 0, .4, 1.8, 3, 15, 'ha_hide')                 # the cape flaring on the shoulders
    p.box(14.2, 0, .4, 18.4, 3, 15, 'ha_hide')
    p.box(3, -3, 14.6, 13, 2.6, 17.2, 'ha_fold')                # the hanging panel of cloth
    p.box(4.2, -5.4, 14.6, 11.8, -3, 16.4, 'ha_fold')
    p.box(6, -7, 14.6, 10, -5.4, 15.8, 'ha_fold')
    p.box(-4.2, -2.6, 1.4, -.4, 0, 14, 'ha_fold')
    p.box(16.4, -2.6, 1.4, 20.2, 0, 14, 'ha_fold')
    for x0 in (-.6, 14.2):                                    # copper clasps on the folds
        p.box(x0, 3.6, -1.3, x0 + 2.4, 6, -.6, 'copper')
        p.box(x0 + .7, 4.3, -1.7, x0 + 1.7, 5.3, -1.3, 'brass')
    p.box(2.6, 15, -2.7, 13.4, 15.7, -2.4, 'copper')          # copper wire along the peak
    shown(p, (10, 160, 0), ground=.4, fixed=(180, .7), third=((0, 0, 0), (0, 2, 1), .35),
          first=((0, 20, 0), (1, 3, 0), .35), head=((0, 0, 0), (0, 0, 0), 1.0))
    return p


PROPS = [stunner, stunner_needle, stun_baton, stun_grenade, inkvine_whip, shigawire_snare,
         chaumas, residual_poison, counter_dose, full_antidote, cibus_hood]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview')
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--dry', action='store_true', help='preview or check without writing the assets')
    ap.add_argument('--wire', action='store_true', help='write over models/item/<id>.json (replaces the provisional ones)')
    a = ap.parse_args()
    props = [f() for f in PROPS]
    bad = 0
    for p in props:
        fit(p)
        problems = check(p)
        bad += len(problems)
        print(p.name, len(p.els), 'boxes')
        for line in problems:
            print('  !', line)
    if not a.dry:
        tex = ASSETS / 'textures/block/props'
        tex.mkdir(parents=True, exist_ok=True)
        for m in sorted({e[2] for p in props for e in p.els}):
            f = tex / f'{m}.png'
            if m.startswith('ha_') or not f.exists():          # shared tiles belong to their own script
                tile(m).save(f, optimize=True)
        out = ASSETS / ('models/item' if a.wire else 'models/item/handarms')
        out.mkdir(parents=True, exist_ok=True)
        for p in props:
            (out / f'{p.name}.json').write_text(json.dumps(p.json(), separators=(',', ':')) + '\n',
                                                encoding='utf-8', newline='\n')
    if a.preview:
        sheet(props, a.preview)
    if a.check and bad:
        sys.exit(1)


if __name__ == '__main__':
    main()
