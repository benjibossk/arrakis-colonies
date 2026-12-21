# Arrakis Colonies (titre provisoire)

![Bannière](docs/img/banner.png)

Modpack coopératif sur une planète désert pour Minecraft 1.21.1 (NeoForge 21.1.268), inspiré de *Dune* de Frank Herbert.

**Projet de fans non officiel. Sans lien avec Herbert Properties, Legendary Entertainment, Mojang ou Microsoft.**

**NOT AN OFFICIAL MINECRAFT PRODUCT (ceci n'est pas un produit Minecraft officiel). Non approuvé par Mojang ou Microsoft.**

Gratuit et non commercial. Travail en cours, pas une version finie. English version: [README.md](README.md).

## L'idée

Une aventure coopérative PvE sur une planète sans eau libre.

- Vous fondez des colonies avec MineColonies et construisez des machines avec Create.
- L'épice sert de monnaie de progression : tribut, schémas achetés en épice, raids si le tribut est en retard.
- Les quêtes (FTB Quests) sont organisées par Maison et suivent plusieurs versions de l'histoire de Dune (livre, films), choisies au départ.
- Pillards, habitants et gardes portent l'aspect de leur Maison, dessiné en couches 3D sur les modèles vanilla.

## État réel

![État](docs/img/etat.png)

| Élément | État |
| --- | --- |
| Village harkonnen « Giedi » | 23 bâtiments sur 23, 25 habitants |
| Pillards harkonnen et sardaukar en armure 3D | Vérifiés en jeu |
| Habitants harkonnen en tenue 3D et noms roleplay | Fait pour les Harkonnen |
| Bannières et mâts | Fait |
| Armes 3D par couches | Fait, un JSON par arme [À VÉRIFIER : état de la vérification en jeu arme par arme] |
| Combat de la colonie, travail des colons, éruption d'épice, réputation | Écrit, non vérifié |
| Charge du serveur à plusieurs joueurs | Non mesurée |
| Bâtiments des autres Maisons (Atréides, Fremen, Corrino, contrebandiers) | Pas commencés |

Les fonctions prévues sont dans `ROADMAP.md`. Ne les lisez pas comme faites.

## Les Maisons

![Maisons](docs/img/maisons.png)

Chaque Maison a sa palette, sa bannière et son équipement. Les règles visuelles sont dans [CONTRIBUTING.md](CONTRIBUTING.md#charte-visuelle-des-maisons).

## Contenu du dépôt

- Scripts et données KubeJS, configurations, datapack de la dimension désert
- Source Java de notre mod client `dune-pillards` (reliefs 3D en couches sur pillards et habitants)
- Outils Python qui génèrent modèles, textures et structures (`tools/`)
- Liste des mods tiers avec leurs pages de téléchargement officielles
- `ai/` : guide pour ceux qui aident avec une IA

Aucun fichier Minecraft, aucun jar de mod tiers, aucune image de film ou de jeu, aucun texte des romans.

## Installation

Pack packwiz (`pack/pack.toml` : Minecraft 1.21.1, NeoForge 21.1.268, Java 21). Pas encore de version empaquetée.

1. Installer Java 21 et un lanceur comme Prism Launcher, avec une instance NeoForge 21.1.268.
2. Ajouter packwiz-installer en commande de pré-lancement, vers l'URL du pack : [À COMPLÉTER : URL publique de `pack.toml`]
3. Certains mods interdisent le téléchargement par un tiers : packwiz-installer indique lesquels, à télécharger à la main une fois.
4. Serveur : installer NeoForge 21.1.268, lancer packwiz-installer en mode serveur, démarrer. [À COMPLÉTER : testé sur machine vierge ?]

Si une étape échoue, ouvrez un ticket : c'est le rapport le plus utile.

## Aider

![Contribuer](docs/img/contribuer.png)

**Nous cherchons avant tout de vrais artistes, dessinateurs, modeleurs et mappeurs.** Le porteur du projet n'est pas un bon artiste et n'a aucun budget pour rémunérer qui que ce soit. L'IA n'est qu'un moyen de gagner du temps : elle ne remplace jamais des gens doués, et tout ce qu'elle a produit ici est fait pour être refait ou amélioré par eux. Si vous dessinez, modélisez, texturez, construisez ou mappez, c'est vous que ce projet attend le plus.

Voir [CONTRIBUTING.md](CONTRIBUTING.md) (section française incluse) pour les rôles et les premières tâches. Écrivez en français ou en anglais.

## Assistance par IA

![IA](docs/img/ia.png)

Une partie du code, des scripts et des ressources a été produite avec un assistant IA (Claude). Les contributions faites avec une IA sont acceptées si vous le dites et les avez vérifiées. Voir [ai/README.md](ai/README.md).

## Licences

- Code et scripts : GPL-3.0, voir `LICENSE`
- Nos ressources originales : CC BY-SA 4.0, voir `LICENSE-ASSETS`
- Mods tiers : chacun garde sa licence
- Les noms et l'univers de *Dune* appartiennent à leurs ayants droit. Nos licences ne donnent aucun droit dessus.

## Ayants droit

Si quelque chose ne devrait pas être ici, ouvrez un ticket ou contactez le propriétaire du dépôt via GitHub. Nous agirons vite.
