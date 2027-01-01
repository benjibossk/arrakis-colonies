# Installing Arrakis Colonies (beta)

Minecraft Java Edition 1.21.1, NeoForge 21.1.268. Players install the pack from
[CurseForge](https://www.curseforge.com/minecraft/modpacks/arrakis-colonies). To try the newest state of this repository, build
the two zip files yourself (see "Building" below). Client and server must be the same build.

## Player

From CurseForge: search for **Arrakis Colonies** in the CurseForge App, install it, and go to step 4. From a zip file:

1. Install the [CurseForge App](https://www.curseforge.com/download/app) and let it update.
2. Create Custom Profile > Import, and choose `arrakis-colonies-<version>-curseforge.zip` (do not unzip it).
3. If the app warns about files that are not on CurseForge (our configuration files and our own mods), accept and
   choose all files, not "CurseForge files only".
4. In the profile options, give it 8192 MB of memory. Press Play and create a new world.

The app downloads the third-party mods itself. Two shader packs are optional.

## Server

Needs a Java 21 JDK, 8 GB of free memory and an internet connection for the first start.

1. Unzip `arrakis-colonies-<version>-server.zip` into an empty folder.
2. DuneCraft (`dunemm-1.1.0.jar`) cannot be shipped. If the client pack is installed on this computer, the first start
   copies it. If not, download it from [its page](https://www.curseforge.com/minecraft/mc-mods/dune-minecraft-mod)
   into the `mods` folder.
3. Read the [Minecraft EULA](https://aka.ms/MinecraftEULA), then set `eula=true` in `eula.txt`.
4. Run `start.bat` (Windows) or `sh start.sh` (Linux). The first run downloads the mods and installs NeoForge.
5. The whitelist is on: type `whitelist add <name>` in the console. Open TCP port 25565 (and UDP 24454 for voice
   chat) to players outside your network.
6. Every start first copies the world into `backups` (the 5 newest copies and the last one of each of the last 7 days
   are kept). To go back: stop the server, rename the `world` folder, unzip a copy next to it, start again.

## Building

Needs git, Python 3.11+, a Java 21 JDK (`JAVA_HOME`). From the repository root, in a POSIX shell (Git Bash works):

```sh
for m in creatures pillards ships ui vehicles worms; do (cd mods-src/dune-$m && ./gradlew --no-daemon clean build) || break; done
J=""; for m in creatures pillards ships ui vehicles worms; do J="$J --jar mods-src/dune-$m/build/libs/dune-$m-1.0.0.jar"; done
python tools/build_release.py --out ../arrakis-release $J          # add --music <folder> if you have the tracks
python tools/check_release.py ../arrakis-release --online
```

Without `--music` the pack keeps the Minecraft music. `check_release.py` never starts Minecraft: it cannot tell
whether the game runs.

If a step fails, [open an issue](https://github.com/benjibossk/arrakis-colonies/issues).
