#!/usr/bin/env python3
"""Upload one file to an existing CurseForge project with the official Upload API.

    python tools/upload_curseforge.py --project 1893445 --file pack.zip --name "Arrakis Colonies 0.1.0" \\
        --changelog docs/curseforge/changelogs/dune-creatures-1.0.1.md [--release beta] [--relation curios:requiredDependency] [--send]

Without --send it only checks the file, the token and the game versions. The project must already exist: the
API cannot create one. The token (https://authors.curseforge.com/#/settings/api-tokens) is read from the
CURSEFORGE_TOKEN variable or from the file named by --token-file, which must stay outside the repository.
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.request
import uuid
from pathlib import Path

API = "https://minecraft.curseforge.com/api"
ROOT = Path(__file__).resolve().parent.parent
WANTED = {"1.21.1": "minecraft-1-21", "NeoForge": "modloader"}  # version name -> slug of its type
ENVIRONMENT = {"Client": "environment", "Server": "environment"}  # required by CurseForge for a mod
RELATIONS = {"embeddedLibrary", "incompatible", "optionalDependency", "requiredDependency", "tool"}


def token(path):
    if path:
        if ROOT in path.resolve().parents:
            sys.exit("the token file must be outside the repository")
        return path.read_text(encoding="utf-8").strip()
    return os.environ.get("CURSEFORGE_TOKEN", "").strip() or sys.exit("no token: CURSEFORGE_TOKEN or --token-file")


def call(url, key, data=None, content_type=None):
    headers = {"X-Api-Token": key, "User-Agent": "modpack-upload-script"}
    if content_type:
        headers["Content-Type"] = content_type
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers), timeout=600) as reply:
            return json.load(reply)
    except urllib.error.HTTPError as error:
        sys.exit(f"HTTP {error.code}: {error.read().decode('utf-8', 'replace')[:500]}")


def game_versions(key, wanted):
    versions = call(f"{API}/game/versions", key)
    types = {t["id"]: t["slug"] for t in call(f"{API}/game/version-types", key)}
    found = {}
    for name, kind in wanted.items():
        ids = [v["id"] for v in versions if v["name"] == name and types.get(v["gameVersionTypeID"]) == kind]
        if len(ids) == 0:
            sys.exit(f"game version not found: {name}")
        found[name] = ids
    return found


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--project", type=int, required=True)
    parser.add_argument("--file", type=Path, required=True)
    parser.add_argument("--name", required=True)
    parser.add_argument("--changelog", type=Path, required=True)
    parser.add_argument("--release", choices=("alpha", "beta", "release"), default="beta")
    parser.add_argument("--relation", action="append", default=[], metavar="SLUG:TYPE")
    parser.add_argument("--version-id", action="append", type=int, default=[],
                        help="game version id, when a name matches several (repeatable, replaces the lookup)")
    parser.add_argument("--pack", action="store_true", help="the file is a modpack: no client/server environment")
    parser.add_argument("--parent", type=int, metavar="FILE_ID",
                        help="attach to an existing file (server pack); CurseForge takes the versions from that file")
    parser.add_argument("--token-file", type=Path)
    parser.add_argument("--send", action="store_true")
    args = parser.parse_args()

    payload = args.file.read_bytes()
    relations = []
    for entry in args.relation:
        slug, _, kind = entry.partition(":")
        if kind not in RELATIONS:
            sys.exit(f"unknown relation type: {entry}")
        relations.append({"slug": slug, "type": kind})
    key = token(args.token_file)
    ids = args.version_id
    if args.parent and (ids or relations):
        sys.exit("--parent goes without --version-id and --relation")
    if not ids and not args.parent:
        found = game_versions(key, WANTED if args.pack else WANTED | ENVIRONMENT)
        doubtful = {name: v for name, v in found.items() if len(v) > 1}
        if doubtful:
            sys.exit(f"several ids for one name, choose with --version-id: {found}")
        ids = [v[0] for v in found.values()]
    metadata = {"changelog": args.changelog.read_text(encoding="utf-8"), "changelogType": "markdown",
                "displayName": args.name, "releaseType": args.release}
    metadata |= {"parentFileID": args.parent} if args.parent else {"gameVersions": ids}
    if relations:
        metadata["relations"] = {"projects": relations}
    print(f"project {args.project}: {args.file.name}, {len(payload) / 1e6:.1f} MB, {args.release}, "
          + (f"additional file of {args.parent}" if args.parent else f"versions {ids}"))
    if not args.send:
        print("checked only, nothing sent (add --send)")
        return
    mark = uuid.uuid4().hex
    body = (f'--{mark}\r\nContent-Disposition: form-data; name="metadata"\r\n\r\n{json.dumps(metadata)}\r\n'
            f'--{mark}\r\nContent-Disposition: form-data; name="file"; filename="{args.file.name}"\r\n'
            "Content-Type: application/octet-stream\r\n\r\n").encode() + payload + f"\r\n--{mark}--\r\n".encode()
    print(call(f"{API}/projects/{args.project}/upload-file", key, body, f"multipart/form-data; boundary={mark}"))


if __name__ == "__main__":
    main()
