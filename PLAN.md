# Modpack Dune multijoueur — plan

Cible : Minecraft 1.21.1 NeoForge, packwiz, Create 6. Recherches : `research/01..03`.

## Base de mods
Create 6 + addons (Aeronautics/Sable, Big Cannons, Crafts & Additions, Deco, Diesel Generators),
Dune Minecraft Mod (AntoineFlash, à vérifier) ou notre dimension, Sandworms (Unofficial),
Ornithopter Glider, Legendary Survival Overhaul, TaCZ, Better Combat, KubeJS, Lithostitched,
FTB Quests/Teams/Chunks, Easy NPC, Patchouli, Simple Voice Chat, perf (ModernFix, FerriteCore, Chunky, Spark).

## Étapes
1. [fait] Datapack dimension Arrakis : 5 biomes (deep_desert, erg, shield_wall, salt_flats, polar_cap) — `tools/gen_arrakis.py`. Non testé en jeu.
2. Installer Java 21 + packwiz, `packwiz init`, ajouter le noyau de mods.
3. Serveur de test local, vérifier la dimension (`/execute in dune:arrakis run tp @s 0 200 0`).
4. KubeJS : épice (bloc, objet, raffinage Create), distille, plastacier, bouclier Holtzman.
5. Factions (Atreides / Harkonnen / Fremen, contrebandiers neutres) : FTB Teams + réputation KubeJS.
6. FTB Quests chapitre 1 : Caladan → arrivée sur Arrakis → guerre de l'épice.
7. Dimensions Caladan, Giedi Prime, Kaitain + voyage payant de la Guilde.
8. Mod Java `dune_core` si KubeJS ne suffit pas (ver monté, bouclier vs lasgun, addiction à l'épice).

## Aventure coop (2026-12-19)
- Recherche Dune: Awakening : research/05-dune-awakening.md
- Quêtes FTB générées par tools/build_quests.py (progression d'équipe) : 7 chapitres, 28 quêtes : crash, eau, camp Create, plastacier, épice, machines (orni/moissonneuse/porteur), Ad Astra.
- À faire : vraie mécanique du piège à vent et de la distille de la mort (KubeJS), taxe impériale, tableau Landsraad hebdomadaire, raids de Sardaukar en PvE, Deep Desert régénéré chaque semaine, rôles (écoles).
