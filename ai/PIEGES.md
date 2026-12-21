# Pièges

English summary: real traps met while building the pack. Items marked [A VERIFIER] come from the author's hand-over notes and could not be re-confirmed in code.

## Confirmés dans le code

- **`EntityEvents.spawned` ne se déclenche pas pour les pillards MineColonies.** `server/kubejs/server_scripts/dune_pillards.js` balaie donc les entités une fois par seconde (`ServerEvents.tick`). Ne comptez pas sur un événement de spawn.
- **Le script de balayage ne réagit qu'environ 11 s après `/reload`** [note de l'auteur, délai non revérifié] : attendez avant de conclure qu'un correctif ne marche pas.
- **`structurize paste` oublie l'extension du plan** dans le chemin : `/dune_hutte <x y z>` la remet.
- **Le Rhino de KubeJS n'a pas toujours les API que vous attendez** : `dune_colonies.js` passe par `Java.loadClass('com.minecolonies.api.colony.IColonyManager')`. Entourez les appels de `try/catch` et affichez l'erreur (voir `duneArmer`).
- **Les modèles JSON d'item** n'acceptent que des éléments entre -16 et 32 et des rotations par pas de 22,5 degrés sur un seul axe.
- **Les reliefs ciblent un `HumanoidModel`.** Les villageois et illageois n'en ont pas : les os sont à trouver autrement (voir `PnjRenderer.java`).
- **L'armure vanilla s'affiche par-dessus les tenues** (bottes en or des visiteurs) : c'est le rôle de `CoucheArmure.java` de la masquer ; si elle réapparaît, vérifier cette couche.
- **Scripts Python** : lancez avec `-I` (pas de chargement de modules depuis le dossier courant) et `-X utf8` (Windows).

## Données de l'auteur [A VERIFIER]

- Scripts longs sous Windows : écrire le fichier avec un éditeur plutôt qu'avec un heredoc de plusieurs centaines de lignes (limite de longueur de commande).
- Collage de bâtiments : `y = G + ancre_y - gl` (ancres dans `tools/style_sol.json`). Ne pas relancer l'étape de collage sur un village déjà posé, elle écraserait les bâtiments.
- Archives téléchargées : toujours dans un dossier neuf et dédié.
- Après modification d'un item ou d'un script de démarrage KubeJS, client et serveur doivent porter les mêmes scripts startup, puis être redémarrés.
- `kubejs/server_scripts` du dossier `pack/` peut être plus ancien que celui du serveur : resynchroniser avant `packwiz refresh`.
- Erreurs de log connues et sans lien avec nos changements [A VERIFIER] : recette `createdeco:placard`, tag `copycats:copycat_catwalk`, `railways track_twilightforest`, shader `sandworm_mod:sonic_boom`.
- Non vérifié en jeu : combat contre la colonie, travail des colons, éruption d'épice, réputation, charge serveur.

## Hygiène

- N'ouvrez pas de serveur ou de client de plus que nécessaire ; arrêtez ceux que vous avez lancés, par PID, après vérification de la ligne de commande.
- Les mods qui interdisent le téléchargement tiers se récupèrent à la main : ne les ajoutez jamais au dépôt.
