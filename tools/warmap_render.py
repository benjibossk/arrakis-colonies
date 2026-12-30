#!/usr/bin/env python3
# The war table drawn outside the game, to check it for overflows, cut words and contrast. Not a view of the game.
#   python -X utf8 tools/warmap_render.py OUT_DIR      needs JAVA_HOME (21), and dune-ui built once (client jar, gson)
import glob, json, os, subprocess, sys, tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
CACHE = Path(os.environ.get('GRADLE_USER_HOME', Path.home() / '.gradle')) / 'caches'


def one(pattern):
    found = sorted(glob.glob(str(CACHE / pattern), recursive=True))
    if not found:
        sys.exit('not found in the gradle cache: ' + pattern)
    return found[-1]


def main():
    out = Path(sys.argv[1]).resolve()
    java = Path(os.environ['JAVA_HOME']) / 'bin'
    client = one('neoformruntime/artifacts/minecraft_1.21.1_client.jar')
    gson = one('modules-2/files-2.1/com.google.code.gson/gson/2.10.1/*/gson-2.10.1.jar')
    with tempfile.TemporaryDirectory() as tmp:
        jobs = subprocess.run(['node', str(REPO / 'tools/warmap_render/states.js')], check=True, capture_output=True,
                              text=True, encoding='utf-8').stdout
        (Path(tmp) / 'jobs.json').write_text(jobs, encoding='utf-8')
        view = REPO / 'mods-src/dune-ui/src/main/java/fr/dune/ui/client/WarMapView.java'
        subprocess.run([str(java / 'javac'), '-encoding', 'utf-8', '-cp', gson, '-d', tmp, str(view),
                        str(REPO / 'tools/warmap_render/Render.java')], check=True)
        subprocess.run([str(java / 'java'), '-Dfile.encoding=UTF-8', '-cp', tmp + os.pathsep + gson,
                        'fr.dune.ui.client.Render', str(Path(tmp) / 'jobs.json'), str(REPO), client, str(out)], check=True)


if __name__ == '__main__':
    main()
