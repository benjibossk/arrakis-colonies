import os, sys
from mcrcon import MCRcon
BY=140
S=[('ornithopter',-6,-1,-9,17,5,19),('spice_harvester',25,1,-5,17,11,11),('carryall',55,5,-6,19,5,13)]
with MCRcon('127.0.0.1',(os.environ.get("DUNE_RCON_PASSWORD") or sys.exit("Variable d environnement DUNE_RCON_PASSWORD absente")),25575) as m:
    for n,x,y,z,sx,sy,sz in S:
        bx,by,bz=x,BY+y-2,z
        r=lambda c:m.command('execute in dune:arrakis run '+c)
        print(r(f'setblock {bx} {by} {bz} structure_block[mode=save]{{name:"dune:{n}",mode:"SAVE",posX:0,posY:1,posZ:0,sizeX:{sx},sizeY:{sy},sizeZ:{sz},ignoreEntities:1b}}'))
        print(r(f'setblock {bx} {by-1} {bz} redstone_block'))
