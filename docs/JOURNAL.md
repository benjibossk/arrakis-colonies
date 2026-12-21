# Journal du modpack Dune (état au 2026-12-19)

Les recherches sont dans `research/` (01 à 05), le plan dans `PLAN.md`, la feuille de route dans `ROADMAP.md` et le pipeline 3D dans `docs/3d-mobs-pipeline.md`.

## Fait et testé
- Stack : MC 1.21.1, NeoForge 21.1.268, packwiz (`pack/`), KubeJS 7 (`server/kubejs`), FTB Quests, sandworm_mod 1.2.0 (GeckoLib), dunemm, Easy NPC, Ad Astra, Create Aeronautics.
- Quêtes : `tools/build_quests.py` génère 8 chapitres et 35 quêtes.
- Économie de l'épice : tribut à l'Empereur, schémas de la Guilde, export intergalactique.
- `server/kubejs/server_scripts/dune_imperium.js` : tribut, et raid sardaukar si le tribut est impayé.
- Pillards retexturés en Harkonnen (`tools/harkonnen_skins.py`), avec loot tables pillager, vindicator, evoker et sardaukar, et fichiers de langue.
- Ver des sables v4 en 3D (`tools/sandworm_model.py`) : tête octogonale, 92 dents radiales, peau à écailles. Override dans `kubejs/assets/sandworm_mod`. Rendu de planche avec `tools/geo_render.py`.
- Planches de conception des véhicules (moissonneuse, porteur, ornithoptère) : `tools/vehicle_designs.py`, `tools/boards.py`, références dans `refs/`, captures dans `shots/`.

## Outils 3D
- MCP bbmodel (jasonjgardner/blockbench-mcp-plugin) déclaré dans `.mcp.json`. Sources `.bbmodel` dans `models/`.
- Skills Blockbench dans `.claude/skills`. Lancement de la session : `start-claude-3d.cmd`.

## Commandes
- Démarrer le serveur : `cd server && java @libraries/net/neoforged/neoforge/21.1.268/win_args.txt nogui` (JDK 21).
- Commandes RCON : `python tools/rcon.py "<cmd>"`, arrêt avec `python tools/rcon.py stop`.
- Synchroniser le pack client : `rm -rf pack/kubejs && cp -r server/kubejs pack/kubejs && cd pack && packwiz refresh`

## Reste à faire
- Ver : test en jeu, remodelage dans Blockbench, décider du sort du ver de dunemm.
- Modèles Harkonnen, Sardaukar, Fremen, muad'dib et truite des sables.
- Véhicules : validation des planches, construction Create, nettoyage des builds de test, export NBT.
- Phases 2 à 5 de `ROADMAP.md` : piège à vent, distille, bouclier, marteleur, Coriolis, factions et réputation, structures, désert profond, Landsraad, lasgun.
- Corriger la recette createdeco:placard (erreur de parsing JSON). Faire un playtest multijoueur complet.

## 2026-12-19 — Phase 2 survie (dune_survival.js)
Avant de coder, j'ai vérifié ce que font déjà les mods. Le marteleur vient de sandworm_mod (`sandworm_mod:thumper`, et c'est désormais la quête qui le demande ; la recette `dune:thumper` est retirée). Les distilles viennent de dunemm (`stillsuit_*`). La soif, les gourdes et le purificateur viennent de LSO. Le sable d'épice vient de dunemm.
Ajouts : bloc `dune:windtrap` (quête windtrap) ; distille complète +1 d'hydratation toutes les 20 s ; literjon +6 d'hydratation ; literjon lâché par les humanoïdes tués ; bouclier Holtzman qui bloque les projectiles et attire le ver (`sandworm_mod:worm_chain`) sur le sable ; éruption d'épice toutes les 5 min suivie d'un ver ; crochets pour monter le ver (startRiding, à tester).
À tester en jeu avec un joueur : hydratation LSO via AttachmentUtil, bouclier contre les balles TACZ, montée du ver. Pas encore fait : tempête de Coriolis.
- Texture dune:windtrap (block) ; vérificateur de quêtes lit textures/block → 0 id absent.
- Tempête de Coriolis (dune_survival.js) : ~1 par 30 min, 3 min, lenteur+cécité dehors sur le sable, 1 cœur/20 s sans masque de distille, météo orage.
- createdeco:placard : bug interne du mod 2.1.3 (recette invalide), sans impact, ignoré.
- Arrivée (dune_welcome.js) : 1re connexion → titre « Arrakis », guide en 9 lignes (eau, sable, bouclier, épice, tempête, coop), kit (livre de quêtes, gourde LSO, 4 eaux purifiées, 8 pains, torche), annonce. Commande /dune pour relire. Non testé avec un vrai joueur.
- Guide Patchouli « Guide d'Arrakis » (dune:guide, 7 pages : eau, ver, bouclier, épice, tempête, équipe, quêtes) donné à l'arrivée ; /dune supprimé.
- dune_factions.js : réputation Fremen (persistentData rep_fremen, rangs 0/10/25/50), gains Harkonnen +1 / Sardaukar +3 / ver +5 / Fremen tué -50, caravane fremen (wandering_trader tag fremen, offres selon rang, ≈ toutes les 10 min la nuit, dès 5 rep). Réputation : accroupi + clic droit avec le guide. Page « Les Fremen » dans le guide.
- 2026-12-19 : choix de faction dans le livre de quêtes (chapitre « Le serment », exclusif via /dune_serment interne) + 3 lignes de quêtes tirées des romans : Fremen (sietch Tabr, krys, Kynes, Muad'Dib), Atréides (Arrakeen, Gurney, Hawat, Yueh, Litanie), Harkonnen (Carthag, Rabban, Piter, Feyd, Giedi Prime). 12 chapitres, 60 quêtes, chargement OK.
- 2026-12-19 : monte du ver pilotable (crochets du faiseur → tête du ver, leurre invisible guidé par le regard, accroupi = sauter, résistance pendant la monte).
