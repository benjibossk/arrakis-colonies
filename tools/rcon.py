import os
import sys
from mcrcon import MCRcon
with MCRcon("127.0.0.1",(os.environ.get("DUNE_RCON_PASSWORD") or sys.exit("Variable d environnement DUNE_RCON_PASSWORD absente")),25575) as m:
    for c in sys.argv[1:]: print(m.command(c))
