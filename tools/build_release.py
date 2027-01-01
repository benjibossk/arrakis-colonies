#!/usr/bin/env python3
"""Build and validate the release files of Arrakis Colonies.

    python tools/build_release.py --out ../release \\
        --jar path/to/dune-pillards-1.0.0.jar --jar path/to/dune-vehicles-1.0.0.jar \\
        --jar path/to/dune-creatures-1.0.4.jar --jar path/to/dune-worms-1.0.0.jar \\
        --jar path/to/dune-ships-1.0.0.jar --jar path/to/dune-ui-1.0.0.jar

Writes two archives into --out (which must be outside the repository):

  arrakis-colonies-<version>-curseforge.zip  CurseForge modpack (manifest.json + overrides)
  arrakis-colonies-<version>-server.zip      server pack (configs, KubeJS, installer, start scripts)

Two small data-only jars are built from this repository on every run: the guide
book (mods-src/dune-guide) and the world data (datapacks/arrakis). The other own
jars are passed with --jar. Nothing is published.

Then run tools/check_release.py on the --out folder.

--mods-dir DIR   folder of downloaded mod jars, used to verify hashes and to
                 take non-CurseForge jars without downloading them.
--cf-mod P:F     an own mod published as its own CurseForge project: listed in
                 the manifest instead of being embedded (repeatable).
--strict         fail on warnings too (use it right before publishing).

Standard library only, Python 3.11+.
"""
import argparse
import hashlib
import io
import json
import re
import subprocess
import sys
import tomllib
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SLUG = "arrakis-colonies"

# Own mods that only make sense on a client: never put in the server pack.
# dune_pillards is not one of them: the shield rules (dune_shield.js) call it on the server.
CLIENT_ONLY_IDS = set()
# All Rights Reserved: the server installer asks the owner to fetch it by hand.
MANUAL_DOWNLOAD = {"dune-minecraft-mod": "https://www.curseforge.com/minecraft/mc-mods/dune-minecraft-mod"}
# Config files that are edited under server/config and that the pack needs as well.
SHARED_CONFIGS = ["ad_astra.jsonc", "cataclysm-common.toml", "dunemm-common.toml", "ftbchunks-world.snbt"]

# Paths that must never be distributed (see .gitignore for the reasons).
FORBIDDEN_PATHS = [
    r"(^|/)config/(spark|chunky)/",
    r"resourceful-config-web\.json$",
    r"web_server\.json$",
    r"dune_voix/model/",
    # the four illager skins are original (tools/illagers_dune.py), anything else here is derived
    r"assets/minecraft/textures/entity/(?!illager/(pillager|vindicator|evoker|ravager)\.png$)",
    r"kubejs/assets/(sandworm_mod|dune_worms)/",
    r"assets/dune_pillards/textures/entity/citizen/",
    # our own building styles (tools/colony_styles.py) ship inside dune-pillards, any other plan is derived
    r"(^|/)blueprints/(?!dune_pillards/)",
]
# a value followed by "(" is a function call in a script, not a credential written out
SECRET_PATTERNS = {
    "credential": r"(?i)(password|passwd|api[_-]?key|secret|token)[\"']?[ \t]*[:=][ \t]*[\"']?[A-Za-z0-9_\-]{8,}(?![A-Za-z0-9_\-]*\()",
    "webhook": r"discord(app)?\.com/api/webhooks/",
    "user path": r"(?i)([A-Z]:[\\/]+Users[\\/]|/home/[a-z]|/Users/[A-Za-z])",
    "email": r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.(com|net|org|fr|io)\b",
    "IP address": r"(?<![\w.])(?!127\.0\.0\.1\b|0\.0\.0\.0\b)(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\w.])",
}
TEXT_SUFFIXES = (".json", ".json5", ".jsonc", ".toml", ".js", ".txt", ".cfg", ".properties", ".snbt",
                 ".mcfunction", ".mcmeta", ".lang", ".md", ".sh", ".bat", ".java", ".html")


MUSIC_NOTICE = ("Music generated with Suno (AI) for Arrakis Colonies and distributed only as part of it. It is not covered\n"
                "by the CC BY-SA 4.0 licence of the other assets (LICENSE-ASSETS) nor by the GPL-3.0 of the code.\n")


def fail(message):
    sys.exit("error: " + message)


def read_toml(path):
    with open(path, "rb") as handle:
        return tomllib.load(handle)


def load_mods(folder="mods"):
    mods = []
    for path in sorted((ROOT / "pack" / folder).glob("*.pw.toml")):
        data = read_toml(path)
        download = data.get("download", {})
        mods.append({
            "slug": path.name.removesuffix(".pw.toml"),
            "name": data["name"],
            "filename": data["filename"],
            "side": data.get("side", "both"),
            "url": download.get("url"),
            "algo": download["hash-format"],
            "hash": download["hash"],
            "cf": data.get("update", {}).get("curseforge"),
            "optional": data.get("option", {}).get("optional", False)
                        and not data.get("option", {}).get("default", False),
        })
    return mods


def make_zip(entries):
    """Deterministic archive from {name: bytes}."""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for name in sorted(entries):
            info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = (0o755 if name.endswith(".sh") else 0o644) << 16
            archive.writestr(info, entries[name])
    return buffer.getvalue()


def tree(folder):
    return {p.relative_to(folder).as_posix(): p.read_bytes() for p in sorted(folder.rglob("*")) if p.is_file()}


def licences():
    return {name: (ROOT / name).read_bytes() for name in ("LICENSE", "LICENSE-ASSETS")}


def guide_jar():
    entries = tree(ROOT / "mods-src" / "dune-guide" / "src" / "main" / "resources") | licences()
    version = tomllib.loads(entries["META-INF/neoforge.mods.toml"].decode())["mods"][0]["version"]
    return f"dune-guide-{version}.jar", make_zip(entries)


def world_version():
    """The world data keeps its own number: it is published again only when the datapack changes."""
    return read_toml(ROOT / "pack" / "mods" / "dune-world.pw.toml")["filename"][len("dune-world-"):-len(".jar")]


def world_jar(version):
    """The Arrakis datapack wrapped as a data-only mod, so every new world has the dimensions."""
    entries = tree(ROOT / "datapacks" / "arrakis") | licences()
    entries["META-INF/neoforge.mods.toml"] = (
        'modLoader = "lowcodefml"\nloaderVersion = "[1,)"\nlicense = "GPL-3.0 and CC-BY-SA-4.0"\n\n'
        '[[mods]]\nmodId = "dune_world"\nversion = "' + version + '"\n'
        'authors = "Arrakis Colonies team"\ndisplayURL = "https://github.com/benjibossk/arrakis-colonies"\n'
        'displayName = "Arrakis Colonies - World data"\n'
        'description = "Dimensions, biomes and structures of Arrakis Colonies."\n').encode()
    return f"dune-world-{version}.jar", make_zip(entries)


def pack_files():
    """Tracked files of pack/ that go into a game folder (mod descriptors excluded)."""
    listed = subprocess.run(["git", "ls-files", "-z", "--", "pack"], cwd=ROOT, capture_output=True, check=True)
    files = {}
    for name in listed.stdout.decode().split("\0"):
        rel = name.removeprefix("pack/")
        if not name or rel.startswith((".", "mods/")) or rel.endswith(".pw.toml") or rel in ("pack.toml", "index.toml"):
            continue
        files[rel] = (ROOT / name).read_bytes()
    for config in SHARED_CONFIGS:
        source = ROOT / "server" / "config" / config
        if "config/" + config not in files and source.is_file():
            files["config/" + config] = source.read_bytes()
    # The pack ships assets under CC BY-SA 4.0: the text travels with them.
    files["licenses/LICENSE-ASSETS"] = (ROOT / "LICENSE-ASSETS").read_bytes()
    return files


def fetch(mod, mods_dir, cache):
    """Jar of a mod that has no CurseForge file, verified against its descriptor."""
    for folder in (mods_dir, cache):
        if folder and (folder / mod["filename"]).is_file():
            data = (folder / mod["filename"]).read_bytes()
            break
    else:
        request = urllib.request.Request(mod["url"], headers={"User-Agent": "pack-build-script"})
        with urllib.request.urlopen(request, timeout=120) as response:
            data = response.read()
        cache.mkdir(parents=True, exist_ok=True)
        (cache / mod["filename"]).write_bytes(data)
    if hashlib.new(mod["algo"], data).hexdigest() != mod["hash"]:
        fail(f"{mod['filename']}: {mod['algo']} does not match pack/mods/{mod['slug']}.pw.toml")
    return data


def mod_ids(jar_bytes):
    with zipfile.ZipFile(io.BytesIO(jar_bytes)) as jar:
        try:
            text = jar.read("META-INF/neoforge.mods.toml").decode("utf-8-sig")
        except KeyError:
            return []
    return [m["modId"] for m in tomllib.loads(text).get("mods", [])]


def scan(label, name, data, errors):
    for pattern in FORBIDDEN_PATHS:
        if re.search(pattern, name):
            errors.append(f"{label}: forbidden file {name}")
            return
    if name.endswith(TEXT_SUFFIXES):
        text = data.decode("utf-8", errors="replace")
        for kind, pattern in SECRET_PATTERNS.items():
            found = re.search(pattern, text)
            if found:
                errors.append(f"{label}: possible {kind} in {name}: {found.group(0)[:40]!r}")


def check_jar(filename, data, errors):
    """Own jars are opened too: a locally built jar can carry files that git ignores."""
    with zipfile.ZipFile(io.BytesIO(data)) as jar:
        names = jar.namelist()
        bad = {}
        for name in names:
            if name.endswith("/"):
                continue
            if name.endswith(".jar"):
                bad.setdefault("nested jar", []).append(name)
            found = []
            scan(filename, name, jar.read(name) if name.endswith(TEXT_SUFFIXES) else b"", found)
            if found:
                bad.setdefault("forbidden content", []).append(found[0].removeprefix(filename + ": "))
    for kind, items in bad.items():
        errors.append(f"{filename}: {kind} ({len(items)}), first: {items[0]}")


INSTALL_JAVA = r'''import java.io.*;
import java.net.URI;
import java.net.http.*;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.regex.*;

/** Downloads the mods listed in mods.txt, checks their hashes and installs NeoForge. */
public class Install {
    static final HttpClient HTTP = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NORMAL).build();

    static String hash(Path file, String algo) throws Exception {
        MessageDigest digest = MessageDigest.getInstance(algo.replace("sha", "SHA-"));
        return HexFormat.of().formatHex(digest.digest(Files.readAllBytes(file)));
    }

    static void download(String url, Path target) throws Exception {
        Path part = Path.of(target + ".part");
        HttpRequest request = HttpRequest.newBuilder(URI.create(url)).header("User-Agent", "server-installer").build();
        HttpResponse<Path> response = HTTP.send(request, HttpResponse.BodyHandlers.ofFile(part));
        if (response.statusCode() != 200) throw new IOException("HTTP " + response.statusCode() + " for " + url);
        Files.move(part, target, StandardCopyOption.REPLACE_EXISTING);
    }

    /** The folder chosen in the CurseForge App settings, or null when the App is absent or unreadable. */
    static Path curseForgeRoot(Path home) {
        String appData = System.getenv("APPDATA");
        List<Path> bases = new ArrayList<>();
        if (appData != null && !appData.isBlank()) bases.add(Path.of(appData));
        bases.add(home.resolve("Library/Application Support"));
        bases.add(home.resolve(".config"));
        for (Path base : bases) {
            try {
                String text = Files.readString(base.resolve("CurseForge/storage.json"));
                // The settings are JSON inside a JSON string, so quotes and backslashes are escaped twice.
                Matcher m = Pattern.compile("minecraftRoot\\\\*\":\\\\*\"([^\"]+?)\\\\*\"").matcher(text);
                if (m.find()) return Path.of(m.group(1).replaceAll("\\\\+", "/"));
            } catch (Exception ignored) {
                // no App here, or a format we do not know: use the default folders
            }
        }
        return null;
    }

    /** Looks for a jar this computer already has: CurseForge App instances, then the Downloads folder. */
    static Path findLocal(String name, String algo, String expected) {
        Path home = Path.of(System.getProperty("user.home"));
        List<Path> folders = new ArrayList<>();
        String custom = System.getenv("CURSEFORGE_INSTANCES");
        List<Path> roots = new ArrayList<>();
        if (custom != null && !custom.isBlank()) roots.add(Path.of(custom));
        Path chosen = curseForgeRoot(home);
        if (chosen != null) roots.add(chosen.resolve("Instances"));
        roots.add(home.resolve("curseforge/minecraft/Instances"));
        roots.add(home.resolve("Documents/curseforge/minecraft/Instances"));
        for (Path root : roots) {
            if (!Files.isDirectory(root)) continue;
            try (DirectoryStream<Path> instances = Files.newDirectoryStream(root)) {
                for (Path instance : instances) folders.add(instance.resolve("mods"));
            } catch (IOException ignored) {
                // unreadable folder: try the next one
            }
        }
        folders.add(home.resolve("Downloads"));
        for (Path folder : folders) {
            Path jar = folder.resolve(name);
            try {
                if (Files.isRegularFile(jar) && hash(jar, algo).equals(expected)) return jar;
            } catch (Exception ignored) {
                // unreadable file: try the next one
            }
        }
        return null;
    }

    public static void main(String[] args) throws Exception {
        Files.createDirectories(Path.of("mods"));
        List<String> problems = new ArrayList<>();
        for (String line : Files.readAllLines(Path.of("mods.txt"))) {
            if (line.isBlank() || line.startsWith("#")) continue;
            String[] f = line.split("\t");  // algo, hash, file name, mode, url
            Path jar = Path.of("mods", f[2]);
            if (Files.exists(jar) && hash(jar, f[0]).equals(f[1])) continue;
            if (f[3].equals("manual")) {
                Path found = findLocal(f[2], f[0], f[1]);
                if (found != null) {
                    Files.copy(found, jar, StandardCopyOption.REPLACE_EXISTING);
                    System.out.println("Copied " + f[2] + " from " + found);
                    continue;
                }
                problems.add("Download " + f[2] + " yourself from " + f[4] + " and put it in the mods folder.");
                continue;
            }
            System.out.println("Downloading " + f[2]);
            try {
                download(f[4], jar);
                if (!hash(jar, f[0]).equals(f[1])) {
                    Files.delete(jar);
                    problems.add(f[2] + ": checksum mismatch");
                }
            } catch (Exception e) {
                problems.add(f[2] + ": " + e.getMessage());
            }
        }
        if (!problems.isEmpty()) {
            problems.forEach(System.err::println);
            System.exit(1);
        }
        if (!Files.exists(Path.of("libraries", "net", "neoforged", "neoforge", "@NEOFORGE@")) || !Files.exists(Path.of("run.sh"))) {
            Path installer = Path.of("neoforge-@NEOFORGE@-installer.jar");
            download("https://maven.neoforged.net/releases/net/neoforged/neoforge/@NEOFORGE@/" + installer, installer);
            String java = ProcessHandle.current().info().command().orElse("java");
            int code = new ProcessBuilder(java, "-jar", installer.toString(), "--installServer").inheritIO().start().waitFor();
            if (code != 0) System.exit(code);
        }
    }
}
'''

BACKUP_JAVA = r"""import java.io.*;
import java.nio.channels.*;
import java.nio.file.*;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.*;
import java.util.zip.*;

/** Copies the world into backups/ before the server starts. A failed copy never stops the server. */
public class Backup {
    static final int NEWEST = 5, DAYS = 7;   // the newest copies, and the last copy of each of the last days

    public static void main(String[] args) {
        try {
            run();
        } catch (Exception e) {
            System.out.println("WARNING: the world was NOT backed up: " + e);
        }
    }

    static void run() throws IOException {
        Properties p = new Properties();
        Path conf = Path.of("server.properties");
        if (Files.exists(conf)) try (Reader r = Files.newBufferedReader(conf)) { p.load(r); }
        String name = p.getProperty("level-name", "world").trim();
        Path world = Path.of(name.isEmpty() ? "world" : name);
        if (!Files.exists(world.resolve("level.dat"))) { System.out.println("No world yet: nothing to back up."); return; }

        Path lock = world.resolve("session.lock");
        if (Files.exists(lock)) try (FileChannel c = FileChannel.open(lock, StandardOpenOption.WRITE); FileLock l = c.tryLock()) {
            if (l == null) throw new IOException("the world is open in another server");
        }

        List<Path> files;
        try (Stream<Path> s = Files.walk(world)) {
            files = s.filter(Files::isRegularFile).filter(f -> !f.getFileName().toString().equals("session.lock")).toList();
        }
        long size = 0;
        for (Path f : files) size += Files.size(f);
        Path dir = Files.createDirectories(Path.of("backups"));
        if (Files.getFileStore(dir).getUsableSpace() < size + (1L << 30))
            throw new IOException("not enough free disk space for " + (size >> 20) + " MB");

        System.out.println("Backing up the world (" + (size >> 20) + " MB)...");
        String base = world.getFileName().toString();
        String stamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss"));
        Path part = dir.resolve(base + "_" + stamp + ".part"), zip = dir.resolve(base + "_" + stamp + ".zip");
        try {
            try (ZipOutputStream out = new ZipOutputStream(new BufferedOutputStream(Files.newOutputStream(part), 1 << 20))) {
                out.setLevel(Deflater.BEST_SPEED);   // region files are compressed already
                for (Path f : files) {
                    ZipEntry e = new ZipEntry(base + "/" + world.relativize(f).toString().replace('\\', '/'));
                    e.setLastModifiedTime(Files.getLastModifiedTime(f));
                    out.putNextEntry(e);
                    Files.copy(f, out);
                    out.closeEntry();
                }
            }
            Files.move(part, zip);
        } finally {
            Files.deleteIfExists(part);
        }
        System.out.println("Saved " + zip + " (" + (Files.size(zip) >> 20) + " MB)");
        prune(dir, base);
    }

    /** Only files named by this program are ever removed, and only after a good copy. */
    static void prune(Path dir, String base) throws IOException {
        String shape = java.util.regex.Pattern.quote(base) + "_\\d{4}-\\d\\d-\\d\\d_\\d\\d-\\d\\d-\\d\\d\\.zip";
        List<Path> all;
        try (Stream<Path> s = Files.list(dir)) {
            all = s.filter(f -> f.getFileName().toString().matches(shape)).sorted(Comparator.reverseOrder()).toList();
        }
        Set<String> days = new HashSet<>();
        for (int i = 0; i < all.size(); i++) {
            String day = all.get(i).getFileName().toString().substring(base.length() + 1, base.length() + 11);
            boolean lastOfDay = days.add(day) && days.size() <= DAYS;
            if (i >= NEWEST && !lastOfDay) Files.delete(all.get(i));
        }
    }
}
"""

SERVER_README = """Arrakis Colonies @VERSION@ - server pack (beta)

Unofficial fan project, not affiliated with the Dune rights holders.
Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.

Requirements: a Java 21 JDK (for example https://adoptium.net/temurin/releases/?version=21),
8 GB of RAM for the server, port 25565 open for players outside your network.

1. Unzip into an empty folder.
2. DuneCraft is All Rights Reserved, so this pack cannot ship it. If the client pack is
   installed on this computer with the CurseForge App, the first start copies dunemm
   from there and you have nothing to do. Otherwise, download it from @DUNECRAFT@
   (file for Minecraft 1.21.1 NeoForge) and leave it in Downloads or put it in mods.
   If it does not find them: set CURSEFORGE_INSTANCES to your Instances folder.
3. Read the Minecraft EULA (https://aka.ms/MinecraftEULA). If you accept it, set
   eula=true in eula.txt.
4. Run start.bat (Windows) or ./start.sh (Linux, macOS). The first start downloads the
   other mods and installs NeoForge @NEOFORGE@.
5. The whitelist is on: type "whitelist add <name>" in the server console.

Backups: every start copies the world into the backups folder before the server opens
it. The 5 newest copies and the last copy of each of the last 7 days are kept. To go
back: stop the server, rename the world folder, unzip a copy next to it, start again.

Voice chat (Simple Voice Chat) also needs UDP port 24454.
Players install the client pack of the same version.
"""


def server_pack(version, neoforge, mods, files, own):
    lines = ["# algo\thash\tfile\tmode\turl"]
    for mod in mods:
        if mod["side"] == "client" or mod["optional"]:
            continue
        if mod["slug"] in MANUAL_DOWNLOAD:
            mode, url = "manual", MANUAL_DOWNLOAD[mod["slug"]]
        elif mod["url"]:
            mode, url = "auto", mod["url"]
        else:
            file_id = mod["cf"]["file-id"]
            mode = "auto"
            url = (f"https://edge.forgecdn.net/files/{file_id // 1000}/{file_id % 1000}/"
                   + urllib.parse.quote(mod["filename"]))
        lines.append("\t".join([mod["algo"], mod["hash"], mod["filename"], mode, url]))

    entries = dict(files)
    for filename, (data, ids) in own.items():
        if not CLIENT_ONLY_IDS.intersection(ids):
            entries["mods/" + filename] = data
    text = {
        "mods.txt": "\n".join(lines) + "\n",
        "Install.java": INSTALL_JAVA.replace("@NEOFORGE@", neoforge),
        "Backup.java": BACKUP_JAVA,
        "README.txt": SERVER_README.replace("@VERSION@", version).replace("@NEOFORGE@", neoforge)
                                   .replace("@DUNECRAFT@", MANUAL_DOWNLOAD["dune-minecraft-mod"]),
        "eula.txt": "# Set to true once you have read https://aka.ms/MinecraftEULA\neula=false\n",
        "user_jvm_args.txt": "-Xms4G\n-Xmx8G\n",
        "start.sh": '#!/bin/sh\ncd "$(dirname "$0")" || exit 1\njava Install.java || exit 1\njava Backup.java\nsh run.sh nogui\n',
        "start.bat": "@echo off\r\ncd /d \"%~dp0\"\r\njava Install.java || goto :end\r\njava Backup.java\r\ncall \"%~dp0run.bat\" nogui\r\n"
                     ":end\r\npause\r\n",
    }
    for name, content in text.items():
        entries[name] = content.encode()
    entries["server.properties"] = (ROOT / "server" / "server.properties.example").read_bytes()
    return entries


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--jar", action="append", default=[], type=Path)
    parser.add_argument("--mods-dir", type=Path)
    parser.add_argument("--cf-mod", action="append", default=[], metavar="PROJECT:FILE")
    parser.add_argument("--music", type=Path, help="folder dune_music made by tools/build_music.py (client files, not in git)")
    parser.add_argument("--strict", action="store_true")
    args = parser.parse_args()

    out = args.out.resolve()
    if out == ROOT or ROOT in out.parents:
        fail("--out must be outside the repository")

    pack = read_toml(ROOT / "pack" / "pack.toml")
    version, neoforge = pack["version"], pack["versions"]["neoforge"]
    mods = load_mods()
    files = pack_files()
    errors, warnings = [], []

    # Own jars: built here or passed with --jar.
    own = {}
    third_party = {m["filename"].lower() for m in mods}
    # A data jar published as a CurseForge project (pack/mods/<slug>.pw.toml) is referenced, not built.
    published = {m["slug"] for m in mods}
    built = [jar for slug, jar in (("dune-guide", guide_jar()), ("dune-world", world_jar(world_version())))
             if slug not in published]
    for name, data in built + [(p.name, p.read_bytes()) for p in args.jar]:
        ids = mod_ids(data)
        if name in own:
            errors.append(f"{name}: given twice (dune-guide and dune-world are built by this script)")
        if name.lower() in third_party or {"dunemm", "sandworm_mod"}.intersection(ids):
            errors.append(f"{name}: third-party mod, it must not be passed with --jar")
            continue
        if not ids:
            errors.append(f"{name}: no META-INF/neoforge.mods.toml")
        own[name] = (data, ids)
        check_jar(name, data, errors)

    # Manifest and embedded jars.
    cf_files, embedded = [], {}
    for mod in mods:
        if mod["optional"]:
            print(f"note: {mod['filename']} is optional and off by default: left out, players add it "
                  "themselves (docs/PERFORMANCE.md)")
        elif mod["cf"]:
            cf_files.append({"projectID": mod["cf"]["project-id"], "fileID": mod["cf"]["file-id"], "required": True})
        elif mod["url"]:
            embedded[mod["filename"]] = fetch(mod, args.mods_dir, out / "cache")
            warnings.append(f"{mod['filename']} has no CurseForge file: CurseForge rejects the pack unless the mod "
                            "is on its approved non-CurseForge list")
        else:
            errors.append(f"{mod['slug']}: no CurseForge file id and no download url")
    # Shaders: CurseForge references only, never embedded (their licences) and never in the server pack.
    for shader in load_mods("shaderpacks"):
        if shader["cf"] and shader["side"] == "client":
            cf_files.append({"projectID": shader["cf"]["project-id"], "fileID": shader["cf"]["file-id"],
                             "required": False})
        else:
            errors.append(f"shaderpacks/{shader['slug']}: needs a CurseForge file id and side = \"client\"")
    for spec in args.cf_mod:
        project, _, file_id = spec.partition(":")
        if not (project.isdigit() and file_id.isdigit()):
            fail(f"--cf-mod expects PROJECT:FILE numbers, got {spec!r}")
        cf_files.append({"projectID": int(project), "fileID": int(file_id), "required": True})
    for name, (data, _) in own.items():
        embedded[name] = data
        warnings.append(f"{name} is embedded: it needs CurseForge approval, or publish it as a project (--cf-mod)")
    if len({f["projectID"] for f in cf_files}) != len(cf_files):
        errors.append("manifest: the same CurseForge project is listed twice")

    # Hashes of the jars available locally.
    verified = 0
    if args.mods_dir:
        for mod in mods:
            jar = args.mods_dir / mod["filename"]
            if not jar.is_file():
                if mod["side"] != "client" and not mod["optional"]:
                    warnings.append(f"hash not checked, not in --mods-dir: {mod['filename']}")
                continue
            if hashlib.new(mod["algo"], jar.read_bytes()).hexdigest() != mod["hash"]:
                errors.append(f"{mod['filename']}: {mod['algo']} differs from pack/mods/{mod['slug']}.pw.toml")
            verified += 1
    else:
        warnings.append("no --mods-dir: hashes of the CurseForge mods were not checked")

    manifest = {
        "minecraft": {"version": pack["versions"]["minecraft"],
                      "modLoaders": [{"id": "neoforge-" + neoforge, "primary": True}],
                      "recommendedRam": 8192},
        "manifestType": "minecraftModpack",
        "manifestVersion": 1,
        "name": pack["name"],
        "version": version,
        "author": pack["author"],
        "files": sorted(cf_files, key=lambda f: f["projectID"]),
        "overrides": "overrides",
    }
    links = "\n".join(f'<li><a href="https://www.curseforge.com/projects/{f["projectID"]}">{f["projectID"]}</a></li>'
                      for f in manifest["files"])
    client = {"manifest.json": (json.dumps(manifest, indent=2) + "\n").encode(),
              "modlist.html": f"<ul>\n{links}\n</ul>\n".encode()}
    client.update({"overrides/" + n: d for n, d in files.items()})
    client.update({"overrides/mods/" + n: d for n, d in embedded.items()})
    # The music is not in git (size): client only, nothing on a server plays it.
    sounds = args.music / "sounds.json" if args.music else None
    if sounds is None:
        warnings.append("no --music: the pack keeps the Minecraft music")
    elif not sounds.is_file():
        errors.append(f"--music: no sounds.json in {args.music}")
    else:
        client["overrides/kubejs/assets/dune_music/sounds.json"] = sounds.read_bytes()
        client["overrides/kubejs/assets/dune_music/notice.txt"] = MUSIC_NOTICE.encode()
        for ogg in sorted(args.music.glob("sounds/*.ogg")):
            client["overrides/kubejs/assets/dune_music/sounds/" + ogg.name] = ogg.read_bytes()
    server = server_pack(version, neoforge, mods, files, own)

    for label, entries in (("client pack", client), ("server pack", server)):
        for name, data in entries.items():
            scan(label, name, data, errors)
    allowed = {"mods/" + n for n in own}
    for name in server:
        if name.endswith(".jar") and name not in allowed:
            errors.append(f"server pack: third-party jar {name}")
    for name in client:
        if name.endswith(".jar") and name.removeprefix("overrides/mods/") not in embedded:
            errors.append(f"client pack: unexpected jar {name}")

    out.mkdir(parents=True, exist_ok=True)
    targets = {out / f"{SLUG}-{version}-curseforge.zip": client, out / f"{SLUG}-{version}-server.zip": server}
    for path, entries in targets.items():
        path.unlink(missing_ok=True)

    for message in warnings:
        print("warning:", message)
    for message in errors:
        print("ERROR:", message)
    if errors or (args.strict and warnings):
        fail(f"{len(errors)} error(s), {len(warnings)} warning(s); no archive written")

    for path, entries in targets.items():
        path.write_bytes(make_zip(entries))
        with zipfile.ZipFile(path) as archive:
            if archive.testzip() is not None:
                fail(f"{path.name}: corrupt archive")
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        print(f"{path.name}: {len(entries)} files, {path.stat().st_size // 1024} KiB, sha256 {digest[:16]}")
    print(f"manifest: {len(manifest['files'])} CurseForge files; embedded jars: {', '.join(sorted(embedded))}; "
          f"{verified} hashes checked; {len(warnings)} warning(s)")


if __name__ == "__main__":
    main()
