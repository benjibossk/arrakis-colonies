#!/usr/bin/env python3
"""Check the archives made by tools/build_release.py, without starting Minecraft.

    python tools/check_release.py <release folder> [--mods-dir DIR] [--online] [--cache DIR]

Always checked: CurseForge manifest, contents of both archives (no third-party jar, test tool,
secret, personal path, game font, reference picture or wiki export), licences, pack files and own
jars up to date with this working copy, extraction into an empty folder.

--mods-dir DIR  folder with the jars of the third-party mods (a game's mods folder): checks their
                hashes and their required dependencies, and that no picture was copied from them.
--online        ask CurseForge and Modrinth that every file exists, is the right project, game
                version and loader, then download it into --cache (default <release>/cache) and
                run the checks of --mods-dir on the downloaded files.

Build the own jars first: a jar older than its last source commit is reported as stale.
Standard library only, Python 3.11+. Exit code 1 if anything fails.
"""
import argparse
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import tomllib
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_release as build  # noqa: E402

ROOT = build.ROOT
OWN_MODS = ("dune-creatures", "dune-defenses", "dune-pillards", "dune-ships", "dune-ui", "dune-vehicles", "dune-worms")
TEST_TOOLS = re.compile(r"(?i)dune[-_](bench[-_]?client|testplayers|battles)|zz_bench")
BANNED_NAMES = {
    "game font": re.compile(r"(?i)\.(ttf|otf|woff2?)$|assets/minecraft/(textures/)?font/"),
    "reference picture": re.compile(r"(?i)(^|/)(refs?|lore|shots|research|planches)/|(^|/)(REF_|userimg)"),
    "work file": re.compile(r"(?i)\.(bak|orig|tmp|log|py|blend|psd)($|[.-])|(^|/)(PASSATION|CLAUDE|\.env)"),
}
# Looked for in every file, pictures and sounds included (their metadata can name a folder).
PERSONAL = [rb"[A-Za-z]:[\\/]{1,2}(?:Users|Dev)[\\/]", rb"/home/[a-z][a-z0-9_-]+/", rb"/Users/[A-Za-z][A-Za-z0-9_-]+/",
            rb"<mediawiki[\s>]"]
if len(Path.home().name) >= 4:  # the name of whoever built the archives
    PERSONAL.append(rb"(?i)(?<![a-z])" + re.escape(Path.home().name.encode()) + rb"(?![a-z])")
AGENT = {"User-Agent": "pack-check-script"}

problems, notes = [], []


def bad(message):
    problems.append(message)


def request(url, data=None, tries=3):
    headers = dict(AGENT, **({"Content-Type": "application/json"} if data else {}))
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers), timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as error:
            if error.code < 500 and error.code != 429 or attempt == tries - 1:
                raise
        except OSError:
            if attempt == tries - 1:
                raise
        time.sleep(3)


def read_zip(path):
    """{name: bytes} of an archive, reporting damaged or repeated entries."""
    with zipfile.ZipFile(path) as archive:
        if archive.testzip() is not None:
            bad(f"{path.name}: corrupt archive")
        names = [i.filename for i in archive.infolist() if not i.is_dir()]
        lower = [n.lower() for n in names]
        for name in sorted({n for n in lower if lower.count(n) > 1}):
            bad(f"{path.name}: two entries named {name}")
        for name in names:
            if name.startswith(("/", "\\")) or ".." in name.split("/") or ":" in name:
                bad(f"{path.name}: unsafe entry name {name!r}")
        return {n: archive.read(n) for n in names}


# ---------------------------------------------------------------- contents

def scan_entries(label, entries):
    for name, data in entries.items():
        if TEST_TOOLS.search(name):
            bad(f"{label}: test tool {name}")
        for kind, pattern in BANNED_NAMES.items():
            if pattern.search(name):
                bad(f"{label}: {kind} {name}")
        for pattern in PERSONAL:
            found = re.search(pattern, data)
            if found:
                bad(f"{label}: personal path, name or wiki export in {name}: {found.group(0)[:30]!r}")
                break
        errors = []
        build.scan(label, name, data, errors)
        problems.extend(errors)
        if name.endswith(".jar"):
            with zipfile.ZipFile(io.BytesIO(data)) as jar:
                inner = {n: jar.read(n) for n in jar.namelist() if not n.endswith("/")}
            scan_entries(f"{label} > {name.rsplit('/', 1)[-1]}", inner)
        elif name.endswith((".zip", ".7z", ".rar", ".tar", ".gz")):
            bad(f"{label}: nested archive {name}")


def check_manifest(client, pack, mods):
    try:
        manifest = json.loads(client["manifest.json"])
    except (KeyError, ValueError) as error:
        return bad(f"manifest.json: {error}")
    expected = {"manifestType": "minecraftModpack", "manifestVersion": 1, "name": pack["name"],
                "version": pack["version"], "overrides": "overrides"}
    for key, value in expected.items():
        if manifest.get(key) != value:
            bad(f"manifest.json: {key} is {manifest.get(key)!r}, expected {value!r}")
    game = {"version": pack["versions"]["minecraft"],
            "modLoaders": [{"id": "neoforge-" + pack["versions"]["neoforge"], "primary": True}]}
    for key, value in game.items():
        if manifest.get("minecraft", {}).get(key) != value:
            bad(f"manifest.json: minecraft.{key} does not match pack.toml")
    if not manifest.get("author"):
        bad("manifest.json: no author")
    listed = [(f.get("projectID"), f.get("fileID")) for f in manifest.get("files", [])]
    if len({p for p, _ in listed}) != len(listed):
        bad("manifest.json: a project is listed twice")
    wanted = [m for m in mods if not m["optional"]] + build.load_mods("shaderpacks")
    wanted = {(m["cf"]["project-id"], m["cf"]["file-id"]) for m in wanted if m["cf"]}
    for missing in sorted(wanted - set(listed)):
        bad(f"manifest.json: missing project/file {missing}")
    for extra in sorted(set(listed) - wanted):
        bad(f"manifest.json: project/file {extra} is in no descriptor of pack/")
    if not any(n.startswith("overrides/") for n in client):
        bad("client pack: the overrides folder is empty")


# ---------------------------------------------------------------- up to date with the working copy

def lf(data):
    return data.replace(b"\r\n", b"\n")


def check_pack_files(label, root, entries):
    for name, data in build.pack_files().items():
        if root + name not in entries:
            bad(f"{label}: missing {name}")
        elif lf(entries[root + name]) != lf(data):
            bad(f"{label}: {name} is not the current version")


def check_sources():
    sync = subprocess.run([sys.executable, str(ROOT / "tools" / "sync_pack_kubejs.py"), "--check"],
                          capture_output=True, text=True)
    if sync.returncode:
        bad("pack/kubejs differs from server/kubejs: " + sync.stdout.strip().splitlines()[0])
    # A packwiz install reads index.toml: its hashes must be those of the files.
    index = build.read_toml(ROOT / "pack" / "index.toml")
    for item in index["files"]:
        path = ROOT / "pack" / item["file"]
        algo = item.get("hash-format", index.get("hash-format", "sha256"))
        data = path.read_bytes() if path.is_file() else None
        if data is None or item["hash"] not in (hashlib.new(algo, data).hexdigest(), hashlib.new(algo, lf(data)).hexdigest()):
            bad(f"pack/index.toml: {item['file']} is missing or changed (run packwiz refresh in pack/)")


def check_own_jar(mod, data, published=False):
    """The jar holds exactly the resources and classes of mods-src/<mod>, and was built after its last commit."""
    source = ROOT / "mods-src" / mod / "src" / "main"
    with zipfile.ZipFile(io.BytesIO(data)) as jar:
        infos = [i for i in jar.infolist() if not i.is_dir()]
        entries = {i.filename: jar.read(i) for i in infos}
    resources = build.tree(source / "resources")
    for name, content in resources.items():
        if name not in entries:
            bad(f"{mod}.jar: missing {name}")
        elif b"${" not in content and lf(content) != lf(entries[name]):
            bad(f"{mod}.jar: {name} differs from the source")
    classes = {p.relative_to(source / "java").with_suffix("").as_posix() for p in (source / "java").rglob("*.java")}
    built = {n.removesuffix(".class").split("$")[0] for n in entries if n.endswith(".class")}
    for name in sorted(classes - built):
        if not name.endswith(("package-info", "module-info")):
            bad(f"{mod}.jar: class of {name}.java not built")
    for name in sorted(built - classes):
        bad(f"{mod}.jar: class {name} has no source (stale build)")
    extras = set(entries) - set(resources) - {"META-INF/MANIFEST.MF", "LICENSE", "LICENSE-ASSETS", "NOTICE"}
    for name in sorted(n for n in extras if not n.endswith(".class")):
        bad(f"{mod}.jar: {name} is not in the source (stale build)")
    committed = subprocess.run(["git", "log", "-1", "--format=%ct", "--", f"mods-src/{mod}/src/main"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    newest = max(time.mktime(i.date_time + (0, 0, -1)) for i in infos)
    if committed and newest > time.mktime((1990, 1, 1, 0, 0, 0, 0, 0, -1)) and newest + 2 < int(committed):
        # A published file stays valid when a later commit changed nothing it holds: its content is compared above.
        (notes.append if published else bad)(f"{mod}.jar: built before the last commit of its sources, run gradlew clean build")


def check_own_jars(client, server, mods, folder):
    """A mod with its own CurseForge project is named by the manifest and never embedded; its jar is read
    from the mods folder. The others are embedded."""
    jars = {n.rsplit("/", 1)[1]: d for n, d in client.items() if n.startswith("overrides/mods/")}
    server_jars = {n.rsplit("/", 1)[1]: d for n, d in server.items() if n.startswith("mods/")}
    built = dict([build.guide_jar(), build.world_jar(build.world_version())])
    published = {m["slug"]: m for m in mods}
    for filename, data in built.items():
        if filename.rsplit("-", 1)[0] not in published and jars.get(filename) != data:
            bad(f"client pack: {filename} is missing or not the current version")
    for mod in OWN_MODS:
        if mod in published:
            filename = published[mod]["filename"]
            if any(n.startswith(mod + "-") for n in jars):
                bad(f"client pack: {mod} has its own CurseForge project, it must not be embedded")
            if folder is None:
                notes.append(f"{filename} not compared with its source: no --mods-dir")
            elif not (folder / filename).is_file():
                bad(f"{filename}: not in {folder.name}, not compared with its source")
            else:
                check_own_jar(mod, (folder / filename).read_bytes(), True)
            continue
        found = [n for n in jars if re.fullmatch(re.escape(mod) + r"-[\d.]+\.jar", n)]
        if len(found) != 1:
            bad(f"client pack: expected one {mod} jar, found {len(found)}")
        else:
            check_own_jar(mod, jars[found[0]])
    for name in set(jars) - set(built):
        if not name.startswith(OWN_MODS):
            bad(f"client pack: unexpected jar {name}")
    if jars != server_jars:
        bad("server pack and client pack do not carry the same own jars")
    return jars


# ---------------------------------------------------------------- licences and extraction

def check_licences(client, server, own):
    for label, root, entries in (("client pack", "overrides/", client), ("server pack", "", server)):
        for name in ("GPL-3.0.txt", "THIRD-PARTY.txt", "LICENSE-ASSETS"):
            if root + "licenses/" + name not in entries:
                bad(f"{label}: licenses/{name} is missing")
    for filename, data in own.items():
        with zipfile.ZipFile(io.BytesIO(data)) as jar:
            names = set(jar.namelist())
            toml = tomllib.loads(jar.read("META-INF/neoforge.mods.toml").decode("utf-8-sig"))
        if "LICENSE" not in names:
            bad(f"{filename}: no LICENSE file inside")
        if "GPL" not in toml.get("license", ""):
            bad(f"{filename}: licence {toml.get('license')!r} does not let the pack ship it")
        if "dune-worms" in filename and "NOTICE" not in names:
            bad(f"{filename}: the fork notice is missing")


def check_extraction(client, server, mods):
    """Unzips both archives into empty folders and looks for what a first start needs."""
    with tempfile.TemporaryDirectory() as folder:
        folder = Path(folder)
        for label, entries in (("client", client), ("server", server)):
            for name, data in entries.items():
                target = folder / label / name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
        game, host = folder / "client" / "overrides", folder / "server"
        for name in ("Install.java", "Backup.java", "README.txt", "eula.txt", "mods.txt", "server.properties", "start.bat",
                     "start.sh", "user_jvm_args.txt"):
            if not (host / name).is_file():
                bad(f"server pack: {name} is missing")
        if "eula=false" not in (host / "eula.txt").read_text():
            bad("server pack: the Minecraft EULA must be left to the owner")
        listed = {line.split("\t")[2] for line in (host / "mods.txt").read_text().splitlines()[1:]}
        wanted = {m["filename"] for m in mods if m["side"] != "client" and not m["optional"]}
        if listed != wanted:
            bad(f"server pack: mods.txt differs from pack/mods: {sorted(listed ^ wanted)}")
        for line in (host / "mods.txt").read_text().splitlines()[1:]:
            fields = line.split("\t")
            if len(fields) != 5 or fields[3] not in ("auto", "manual") or not fields[4].startswith("https://"):
                bad(f"server pack: bad line in mods.txt: {line[:60]}")
        for base in (game, host):
            for sounds in (base / "kubejs" / "assets").glob("*/sounds.json"):
                namespace = sounds.parent.name
                for event in json.loads(sounds.read_text(encoding="utf-8")).values():
                    for sound in event.get("sounds", []):
                        ref = sound if isinstance(sound, str) else sound.get("name", "")
                        kind = "" if isinstance(sound, str) else sound.get("type", "")
                        space, _, path = ref.rpartition(":")
                        if kind != "event" and space == namespace and not (sounds.parent / "sounds" / (path + ".ogg")).is_file():
                            bad(f"{sounds.relative_to(folder).as_posix()}: sound {ref} is missing")
        if not (game / "kubejs" / "assets" / "dune_music" / "sounds.json").is_file():
            notes.append("the client pack has no music (build_release.py --music)")
        javac = shutil.which("javac", path=os.path.join(os.environ.get("JAVA_HOME", ""), "bin")) or shutil.which("javac")
        if not javac:
            notes.append("no javac: Install.java and Backup.java not compiled")
        else:
            for source in ("Install.java", "Backup.java"):
                result = subprocess.run([javac, "-d", str(folder / "classes"), str(host / source)],
                                        capture_output=True, text=True)
                if result.returncode:
                    bad(f"server pack: {source} does not compile: " + result.stderr[:200])


# ---------------------------------------------------------------- platforms

def plain(name):
    """CurseForge renames "+" in file names."""
    return name.replace("+", "-").replace("mc.1", "mc1").replace("mc-1", "mc1")


def check_online(mods, cache):
    cache.mkdir(parents=True, exist_ok=True)
    game = build.read_toml(ROOT / "pack" / "pack.toml")["versions"]["minecraft"]
    everything = [(m, True) for m in mods] + [(m, False) for m in build.load_mods("shaderpacks")]
    for mod, is_mod in everything:
        filename, cf = mod["filename"], mod["cf"]
        try:
            url = mod["url"]
            if cf:
                pid, fid = cf["project-id"], cf["file-id"]
                info = json.loads(request(f"https://www.curseforge.com/api/v1/mods/{pid}/files/{fid}"))["data"]
                versions = info.get("gameVersions", [])
                if info.get("projectId") != pid or plain(info.get("fileName", "")) != plain(filename):
                    bad(f"{mod['slug']}: CurseForge file {fid} is {info.get('fileName')} of project {info.get('projectId')}")
                if info.get("status") != 4:
                    bad(f"{mod['slug']}: CurseForge file {fid} is not approved (status {info.get('status')})")
                if is_mod and (game not in versions or "NeoForge" not in versions):
                    bad(f"{mod['slug']}: CurseForge lists {versions}, not {game} NeoForge")
                url = url or f"https://edge.forgecdn.net/files/{fid // 1000}/{fid % 1000}/" + urllib.parse.quote(filename)
            target = cache / filename
            if not target.is_file() or hashlib.new(mod["algo"], target.read_bytes()).hexdigest() != mod["hash"]:
                data = request(url)
                if hashlib.new(mod["algo"], data).hexdigest() != mod["hash"]:
                    bad(f"{mod['slug']}: downloaded file does not match the {mod['algo']} of its descriptor")
                    continue
                target.write_bytes(data)
        except (OSError, ValueError, KeyError) as error:
            bad(f"{mod['slug']}: not available: {error}")
    # Modrinth knows its files by hash: the server installer takes them from there.
    for algo in ("sha1", "sha512"):
        wanted = {m["hash"]: m for m in mods if m["url"] and "modrinth.com" in m["url"] and m["algo"] == algo}
        if not wanted:
            continue
        body = json.dumps({"hashes": list(wanted), "algorithm": algo}).encode()
        try:
            found = json.loads(request("https://api.modrinth.com/v2/version_files", body))
        except (OSError, ValueError) as error:
            bad(f"Modrinth: {error}")
            continue
        for digest, mod in wanted.items():
            version = found.get(digest)
            if not version:
                bad(f"{mod['slug']}: Modrinth does not know this file")
            elif game not in version["game_versions"] or "neoforge" not in version["loaders"]:
                bad(f"{mod['slug']}: Modrinth lists {version['game_versions']} {version['loaders']}")


# ---------------------------------------------------------------- third-party jars

def number(version):
    return [int(x) for x in re.findall(r"\d+", version.split("+")[0].split("-")[0])]


def in_range(version, spec):
    """Maven version range as used by neoforge.mods.toml."""
    if not spec or spec[0] not in "[(":
        return True
    for part in re.findall(r"[\[(][^\])]*[\])]", spec):
        low, comma, high = part[1:-1].partition(",")
        current = number(version)

        def pad(a):
            return a + [0] * (6 - len(a))
        if not comma:
            if pad(current) == pad(number(low)):
                return True
            continue
        above = not low.strip() or pad(current) > pad(number(low)) or part[0] == "[" and pad(current) == pad(number(low))
        below = not high.strip() or pad(current) < pad(number(high)) or part[-1] == "]" and pad(current) == pad(number(high))
        if above and below:
            return True
    return False


def jar_mods(data):
    """({mod id: version or None}, dependencies) of a jar and of the jars it nests."""
    ids, needs = {}, []
    with zipfile.ZipFile(io.BytesIO(data)) as jar:
        names = jar.namelist()
        if "META-INF/neoforge.mods.toml" in names:
            toml = tomllib.loads(jar.read("META-INF/neoforge.mods.toml").decode("utf-8-sig"))
            versions = {m["modId"]: str(m.get("version", "")) for m in toml.get("mods", [])}
            ids = {k: None if "$" in v or not v else v for k, v in versions.items()}
            needs = [(owner, d) for owner, deps in toml.get("dependencies", {}).items() for d in deps]
        for name in names:
            if name.startswith("META-INF/jarjar/") and name.endswith(".jar"):
                inner_ids, inner_needs = jar_mods(jar.read(name))
                ids.update(inner_ids)
                needs += inner_needs
    return ids, needs


def check_dependencies(label, side, jars):
    pack = build.read_toml(ROOT / "pack" / "pack.toml")["versions"]
    present = {"minecraft": pack["minecraft"], "neoforge": pack["neoforge"]}
    owners, wanted = {}, []
    for filename, data in jars.items():
        ids, needs = jar_mods(data)
        for mod_id in build.mod_ids(data):
            if mod_id in owners:
                bad(f"{label}: mod {mod_id} is in both {owners[mod_id]} and {filename}")
            owners[mod_id] = filename
        for mod_id, version in ids.items():
            if not present.get(mod_id):
                present[mod_id] = version
        wanted += needs
    for owner, need in wanted:
        kind = need.get("type", "required" if need.get("mandatory", True) else "optional").lower()
        if need.get("side", "BOTH").upper() not in ("BOTH", side):
            continue
        mod_id = need["modId"]
        if kind == "required" and mod_id not in present:
            bad(f"{label}: {owner} needs {mod_id}, which is not in the pack")
        spec = need.get("versionRange", "")
        if kind == "incompatible" and mod_id in present and (not present[mod_id] or in_range(present[mod_id], spec)):
            bad(f"{label}: {owner} is incompatible with {mod_id} {spec}")
        # Not minecraft: several mods declare 1.21 only and load on 1.21.1; the platforms are asked instead.
        if kind == "required" and mod_id == "neoforge" and not in_range(present[mod_id], spec):
            bad(f"{label}: {owner} wants {mod_id} {need['versionRange']}")


def check_third_party(mods, folder, own, client):
    jars = {}
    for mod in mods:
        path = folder / mod["filename"]
        if mod["optional"]:
            continue
        if not path.is_file():
            bad(f"{mod['filename']}: not in {folder.name}, dependencies not fully checked")
            continue
        jars[mod["filename"]] = path.read_bytes()
        if hashlib.new(mod["algo"], jars[mod["filename"]]).hexdigest() != mod["hash"]:
            bad(f"{mod['filename']}: {mod['algo']} differs from pack/mods/{mod['slug']}.pw.toml")
    sides = {m["filename"]: m["side"] for m in mods}
    check_dependencies("client install", "CLIENT", {**jars, **own})
    check_dependencies("server install", "SERVER",
                       {**{n: d for n, d in jars.items() if sides[n] != "client"}, **own})
    # A picture identical to one of a third-party mod is a redistributed file.
    theirs = {}
    for filename, data in jars.items():
        if filename.startswith("dune-"):
            continue
        with zipfile.ZipFile(io.BytesIO(data)) as jar:
            for name in jar.namelist():
                if name.endswith((".png", ".ogg", ".nbt")):
                    content = jar.read(name)
                    if len(content) > 200:
                        theirs[hashlib.sha1(content).digest()] = f"{filename}!{name}"
    for name, data in client.items():
        source = theirs.get(hashlib.sha1(data).digest())
        if source and name.endswith((".png", ".ogg", ".nbt")) and "dune-worms" not in name:
            bad(f"client pack: {name} is a copy of {source}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("release", type=Path)
    parser.add_argument("--mods-dir", type=Path)
    parser.add_argument("--online", action="store_true")
    parser.add_argument("--cache", type=Path)
    args = parser.parse_args()

    pack = build.read_toml(ROOT / "pack" / "pack.toml")
    paths = [args.release / f"{build.SLUG}-{pack['version']}-{kind}.zip" for kind in ("curseforge", "server")]
    for path in paths:
        if not path.is_file():
            sys.exit(f"error: {path.name} not found in {args.release}")
    client, server = (read_zip(p) for p in paths)
    mods = build.load_mods()

    check_manifest(client, pack, mods)
    scan_entries("client pack", client)
    scan_entries("server pack", server)
    for name in server:
        if name.endswith(".jar") and not name.rsplit("/", 1)[1].startswith("dune-"):
            bad(f"server pack: third-party jar {name}")
    check_sources()
    check_pack_files("client pack", "overrides/", client)
    check_pack_files("server pack", "", server)
    own = check_own_jars(client, server, mods, args.mods_dir)
    check_licences(client, server, own)
    check_extraction(client, server, mods)

    folder = args.mods_dir
    if args.online:
        folder = args.cache or args.release / "cache"
        check_online(mods, folder)
    if folder:
        check_third_party(mods, folder, own, client)
    else:
        notes.append("without --mods-dir or --online, platforms and mod dependencies are not checked")

    for message in notes:
        print("note:", message)
    for message in problems[:60]:
        print("FAIL:", message)
    for path in paths:
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        print(f"{path.name}: {path.stat().st_size / 2**20:.1f} MiB, sha256 {digest[:16]}")
    print(f"release check: {len(problems)} problem(s)")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
