# Commandes

English summary: in-game admin commands (permission level 2) defined in `server/kubejs/server_scripts/dune_colonies.js`; RCON through `tools/rcon.py` with the password read from the `DUNE_RCON_PASSWORD` environment variable; commands to build, run server and client. Adapt the example paths.

## Commandes en jeu (opérateur, niveau 2)

Définies dans `server/kubejs/server_scripts/dune_colonies.js`. `<x y z>` = une position dans la colonie ; `<maison>` = `harkonnen`, `atreides`, `fremen`, `corrino`, `contrebande` (valeurs de `DUNE_DRAPEAUX` : [A VERIFIER] si la liste diffère).

| Commande | Effet |
| --- | --- |
| `/dune_drapeau <x y z> <maison>` | pose le drapeau de la Maison sur la colonie |
| `/dune_mat <x y z> <mat\|fanion\|etendard> <maison> <angle>` | plante un mât, un fanion ou un étendard |
| `/dune_reprend <x y z>` | reprend un drapeau existant à cette position (échec : « Aucun drapeau ici ») |
| `/dune_armer <x y z> <maison>` | nourrit les gardes et donne la lame de la Maison à ceux qui n'en ont pas |
| `/dune_tenue <x y z> <maison>` | tenues, noms et drapeau de la Maison pour toute la colonie |
| `/dune_hutte <x y z>` | répare l'extension oubliée par `structurize paste` |

Un raid de test, un seul à la fois, joueur déjà près, attendre environ 12 s :
`execute in dune:arrakis run minecolonies colony raid 1 now barbarian_raid false 8 <x> <y> <z>` (ou `norsemen_raid`).

## RCON

Activez RCON dans `server.properties` avec **votre propre** mot de passe, hors dépôt. Ne le mettez jamais dans un fichier versionné.

```
export DUNE_RCON_PASSWORD='...'      # bash ; en PowerShell : $env:DUNE_RCON_PASSWORD='...'
cd tools; PYTHONPATH=. python -X utf8 rcon.py "list" "save-all flush"
```

`rcon.py` utilise la bibliothèque `mcrcon` et doit lire `DUNE_RCON_PASSWORD` [A VERIFIER : la copie source de `rcon.py` codait encore un mot de passe en dur ; vérifier que la version publique lit bien la variable, et que `save_vehicles.py` aussi]. Arrêt propre : `save-all flush` puis `stop`.

## Compiler le mod client

```
cd mods-src/dune-pillards
export JAVA_HOME=<chemin du JDK 21>
./gradlew build --console=plain 2>&1 | grep -E "error|BUILD"
```

Sortie : `build/libs/dune-pillards-1.0.0.jar` [A VERIFIER : numéro de version]. Arrêtez le client avant de copier le jar dans son dossier `mods/`.

## Régénérer les assets

```
python -I -X utf8 tools/relief_pillards.py <assets/dune_pillards> [autre dossier]
python -I -X utf8 tools/armes_dune.py <assets/dune_pillards> <kubejs client> <kubejs serveur>
python -I -X utf8 tools/habitants_dune.py <textures citizen d'origine> <assets/dune_pillards> <assets/minecolonies> [dossier citizennames]
```

Le dossier de textures d'origine (`citizen/default`) vient de votre propre installation de MineColonies ; ne le committez pas.

## Lancer le serveur

Vérifier d'abord que le port 25565 est libre. Dans `server/`, en arrière-plan, sortie dans un journal :

```
java @user_jvm_args.txt @libraries/net/neoforged/neoforge/21.1.268/win_args.txt nogui > srv.log 2>&1
```

(sous Linux, remplacer `win_args.txt` par `unix_args.txt`). Noter le PID pour pouvoir l'arrêter.

## Lancer le client

`tools/client_launch.py` est un lanceur hors ligne : il télécharge bibliothèques et assets manquants puis démarre NeoForge. Il contient des chemins locaux de l'auteur en tête de fichier (`G`, `JAVA`) : adaptez-les [A VERIFIER : rendu paramétrable dans la version publique]. Exemple :

```
cd tools; QP=127.0.0.1:25565 python -X utf8 client_launch.py <pseudo>
```

Compter 45 à 60 s pour rejoindre. Pour un usage normal, préférez un lanceur classique avec le pack packwiz (README).
