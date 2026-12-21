# Roadmap — modpack Dune coop (MC 1.21.1 NeoForge)

Sources : research/01 (mods), 02 (univers), 03 (stack), 04 (écarts lore), 05 (Dune: Awakening).
Principe : réutiliser les mods existants, les améliorer en KubeJS ; Create pour toute la tech ; PvE coop.

## Phase 1 — Socle (FAIT)
- [x] Pack packwiz + serveur NeoForge, Create 6 + Aeronautics, Ad Astra, dunemm, Sandworms, survie (LSO)
- [x] Dimension Arrakis 5 biomes, sans eau libre
- [x] Objets KubeJS : tôle de plastacier, bouclier, anneaux d'eau, literjon, crochets, marteleur
- [x] Quêtes FTB d'équipe : 8 chapitres (crash -> eau -> camp -> plastacier -> épice -> tribut -> machines -> au-delà)
- [x] Épice = monnaie de progression : tribut impérial, schémas de la Guilde achetés en épice, export répétable
- [x] Harkonnen : pillards retexturés/renommés, butin épice/plastacier
- [x] Taxe impériale : 3 jours sans tribut -> raid Sardaukar
- [~] Boards véhicules (ornithoptère, moissonneuse) : en attente de validation, puis reconstruction

## Phase 2 — Survie Arrakis (prochain)
- [x] Piège à vent fonctionnel (bloc qui produit de l'eau la nuit / selon le vent)
- [~] Distille de la mort (literjon sur ennemis) (cadavre -> eau)
- [x] Bouclier Holtzman actif (bloque projectiles rapides, attire le ver)
- [x] Marteleur qui appelle le ver ; crochets pour le chevaucher et le diriger au regard (à tester en jeu)
- [x] Bloom d'épice (événement : explosion qui fait apparaître un champ d'épice)
- [x] Tempête de Coriolis (dégâts + visibilité)

## Phase 3 — Factions et PNJ (Easy NPC)
- [ ] Fremen : sietch, marchands d'eau, maître du ver (quêtes de réputation)
- [ ] Sardaukar en PNJ Easy NPC (skin dédié) à la place des husks
- [ ] Atréides (Arrakeen), Guilde/CHOAM (comptoir des schémas en PNJ), contrebandiers
- [ ] Avant-postes Harkonnen (bunkers noirs) à la place des tours de pillards
- [x] Choix de faction au départ (chapitre « Le serment ») + 3 histoires tirées des romans (Fremen, Atréides, Harkonnen)
- [x] Réputation des 3 factions (Fremen, Atréides, Harkonnen) + caravanes de marchands par faction

## Phase 4 — Monde et lieux
- [ ] Structures : sietch, Arrakeen, Carthag, stations écologiques, épaves
- [x] Sable tambour, sable mou, marche sans rythme (bled : plus tard)
- [ ] Planètes Caladan / Giedi Prime / Kaitain habillées (structures, PNJ)

## Phase 5 — Endgame coop (inspiré Dune: Awakening)
- [ ] Désert profond régénéré chaque semaine
- [x] Tableau Landsraad hebdomadaire (objectifs d'équipe)
- [ ] Rôles / écoles (Bene Gesserit, Mentat, Maître d'armes, Planétologue)
- [x] Monnaie Solari (butin + change marchands)
- [ ] Lasgun (+ explosion bouclier), chercheur-tueur

## Inspiré de Dune: Awakening (recherche 2026-12-19)
- [ ] Chaleur/soleil : surchauffe hors de l'ombre en désert (vérifier legendary-survival-overhaul d'abord)
- [ ] Classes : 5 arbres (Bene Gesserit, Mentat, Ginaz, Planétologue, Troupier) via Pufferfish's Skills
- [ ] Contrats répétables payés en Solari chez les marchands de faction
- [ ] Taxe de base hebdo (Solari) sinon raid Sardaukar
- [ ] Champs d'épice temporaires (spice blow) qui attirent le ver
- [ ] Camps ennemis armés ([TACZ] NPCs) + boss désert (L_Ender's Cataclysm / EntityJS)
- [ ] Stations écologiques : donjons à clé/puzzle
- [ ] Tempêtes de sable (Advanced Weather), Désert profond régénéré
- [ ] Véhicules : sandbike/buggy (Immersive Vehicles ou Create: Automotives)

## Phase 6 — Habillage des PNJ, bannières, partage (état au 2026-12-21)
Légende : [x] fait et vérifié en jeu, [~] fait mais à vérifier ou incomplet, [ ] à faire.

### Habitants et gardes (mod client dune_pillards, reliefs 3D en couches)
- [x] Village Harkonnen « Giedi » : 23/23 bâtiments, 25 habitants, noms roleplay, tenue Harkonnen 3D
- [x] Armure Harkonnen 3D : soldat, tireur, capitaine, deux habitantes (vérifiés)
- [x] Bottes vanilla masquées (plus de bottes dorées), bonnet de Noël disparu
- [~] Garde Harkonnen (knight) : plaque pâle décentrée et taches rouges à corriger (agent en cours)
- [ ] Têtes aléatoires déterministes (graine = identité) pour TOUTES les Maisons et TOUS les types : habitants h/f/enfants, gardes, soldats, tireurs, capitaines, nobles, métiers, visiteurs, pillards
- [ ] Variation de taille légère par individu (hors enfants), si compatible hitbox et couches
- [ ] Prénom fremen Bashar -> Bachir (agent en cours)
- [ ] Habitants et armures des autres Maisons : Atréides, Fremen, Corrino, Contrebandiers (planches ap_*.png faites, rendu en jeu à faire)
- [ ] Gardes NEEDS_ITEM, lames en main, soldat/capitaine tacznpcs vus de près, femmes, métiers, nobles

### Pillards et armes
- [x] Pillards harkonnen et sardaukar en armure 3D (6 types vérifiés)
- [~] Armes 3D par couches : relief/arme_*.json faits, vérification arme par arme en jeu à faire
- [ ] Autres Maisons : armes et armures

### Bannières
- [x] Motifs dune:maison_X_toile, items mât/étendard/fanion, commandes /dune_drapeau /dune_mat /dune_reprend /dune_armer /dune_tenue
- [x] Bannières sur les structures, reprise accroupie et pose murale codées
- [ ] Test d'un vrai clic de joueur et de la pose murale
- [ ] Porte-drapeaux avec soldats et raids ; drapeaux des autres Maisons

### Lore et références
- [x] Agent expert-lore-dune, 12 fiches de connaissance, 23 planches de référence (armes, armures, bâtiments)
- [ ] Réponse sur les 4 mods CurseForge étudiés (rien à copier : ARR ; idées : quêtes par Maison et par version de l'histoire de Dune)
- [ ] Quêtes FTB par Maison et par version de l'histoire (livre, films 1984/2021/2024)

### Partage (GitHub / CurseForge)
- [~] Dépôt de préparation D:\Dev\dune-modpack-github : copie nettoyée, README (EN/FR), CONTRIBUTING, guide IA (dossier ai/), visuels en cours
- [ ] Mot de passe RCON en variable d'environnement (DUNE_RCON_PASSWORD) dans tools/
- [ ] Remplacer les 5 textures de pillards dérivées de MineColonies (ARR) et 4 de villageois Minecraft
- [ ] Trier les images de film dans lore/ (non publiables), vérifier licence des 363 plans Space Wars/Fortress
- [ ] Décisions utilisateur : nom neutre du projet, licences (GPL-3.0 code, CC BY-SA 4.0 assets), contact, online-mode/liste blanche, ver des sables (LGPL-3.0)
- [ ] Accord explicite de l'utilisateur AVANT création du dépôt GitHub et push
- [ ] CurseForge : pas en l'état (licences, nom), à reprendre après nettoyage

### Divers
- [ ] Charge serveur non mesurée ; combat colonie, épice, réputation écrits mais non vérifiés en jeu
- [ ] Refaire PASSATION.md (périmé : dit « jamais lancé » et « rien de codé pour drapeaux ni armes »)

- [x] Depot public publie : https://github.com/benjibossk/arrakis-colonies (GPL-3.0 code, CC BY-SA 4.0 ressources, nom neutre Arrakis Colonies). Appel explicite aux vrais artistes, designers, mappeurs : l'IA ne fait que gagner du temps.
- [ ] A faire : changer le mot de passe RCON du serveur reel, refaire en originaux les textures derivees de MineColonies/Minecraft, URL publique de pack.toml, test sur machine vierge, skills Blockbench (licence a verifier).

### Ver des sables (note du 2026-12-21)
- [ ] Remplacer la 3D du ver des sables du pack par celle de « Desert Behemoths: Sandworms! » (jellycarbonara, LGPL-3.0, modpacks autorises, GeckoLib + Lodestone + AAAParticles) si elle est meilleure : le jar du pack est `sandworm_mod` 1.2.0 (pack `sandworms-unofficial`), la page CurseForge n'annonce que 1.20.1. Comparer en jeu (captures cote a cote avec le ver DuneCraft) avant de decider.
- [ ] Tester le declenchement : marcher ou courir dans le sable du desert doit appeler un ver au hasard qui attaque le joueur sans prevenir. Jamais verifie en jeu : tester sur Arrakis, avec et sans thumper, et regler la frequence.
