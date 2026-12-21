# Pipeline mobs 3D stylisés (Dune modpack, MC 1.21.1 NeoForge)

Rédigé le 2026-12-19 à partir de recherches web. Rien n'est installé et aucune version n'a été vérifiée sur les jars : à contrôler avant installation. Tout se fait sur D: (C: est plein).

## 1. Outils recommandés (par ordre de priorité)

1. **blockbench-mcp-plugin, serveur headless** (jasonjgardner, GPL-3.0). Il fonctionne sans Blockbench et accepte plusieurs agents en parallèle.
   - Repo : https://github.com/jasonjgardner/blockbench-mcp-plugin
   - Prérequis : Node 23.6 ou plus récent, plus un GPU pour le rendu (WebGPU/Dawn).
   - `mkdir models <dossier cache>`
   - `setx BB_RENDER_HOME <dossier cache>` : le cache fait environ 130 Mo et irait sinon dans %LOCALAPPDATA%, sur C:.
   - `claude mcp add bbmodel --transport stdio -- cmd /c npx -y github:jasonjgardner/blockbench-mcp-plugin --root models`
   - Outils fournis :
     - `bbmodel_create` et `bbmodel_edit` pour construire ;
     - `bbmodel_add_texture` pour ajouter une texture ;
     - `bbmodel_validate` vérifie les règles GeckoLib et la symétrie ;
     - `bbmodel_contact_sheet` et `bbmodel_render` produisent une planche PNG ;
     - `bbmodel_export_bedrock_geometry` et `bbmodel_export_bedrock_animation` exportent pour GeckoLib 4.
   - Sous-agents sans MCP : passer par `headless/call.ts`.
2. **Skills de la même équipe** : https://github.com/jasonjgardner/blockbench-mcp-project (aussi sur skills.sh). Ce sont des prompts de modélisation, de texture et d'animation. Il faut les lire puis les copier dans `<racine du dépôt>/.claude/skills/` (au niveau du projet, pas sur C:).
3. **Blockbench desktop**, en option, pour un contrôle visuel ou le plugin HTTP.
   - Télécharger depuis https://www.blockbench.net/downloads et installer (`<dossier Blockbench>`).
   - Ajouter le plugin GeckoLib Animation Utils (File > Plugins).
   - Pour le plugin MCP : File > Plugins > Load from URL `https://jasonjgardner.github.io/blockbench-mcp-plugin/mcp.js`, puis `claude mcp add blockbench --transport http http://localhost:3000/bb-mcp`. Un seul agent à la fois.
   - Alternative qui gère nativement le format `geckolib_model` : https://github.com/sosadly/blockbench-mcp (git clone sur D:, `npm install`, `npm run build`, `claude mcp add`).
4. **Générateur de texture maison en Python/PIL** (à écrire : `tools/tex_paint.py`).
   - Il suit le modèle des matrices et palettes fixes du skill `game-assets` d'opusgamelabs/game-creator (skills.sh).
   - Pas d'API payante et pas d'Aseprite nécessaires.
5. **Garder les outils existants** : `tools/geo_render.py` comme second contrôle, et y ajouter les vérifications QA du §4. `tools/sandworm_model.py` est remplacé à terme par bbmodel.
6. **Références à lire** :
   - https://github.com/shrimpwagon/ai-minecraft-mobs-creator : mob généré par IA pour NeoForge 1.21.1 ;
   - https://github.com/chouzz/minecraft-mod-dev.

## 2. Mise en jeu, mob par mob

| Mob | Voie recommandée | Repli |
|---|---|---|
| Ver des sables | Override des assets de sandworm_mod via un resource pack dans `pack/` : remplacer geo, animation et texture en **gardant les noms de bones** de son contrôleur d'animation (les extraire du jar d'abord) | Nouveau mob EntityJS |
| Muad'dib (souris) | **EntityJS** (https://modrinth.com/mod/entityjs, build 1.21.1 NeoForge) : script dans `kubejs/startup_scripts/`, assets dans `kubejs/assets/dune/{geo,animations,textures}` | Easy Model Entities (.bbmodel) |
| Harkonnen | Easy NPC 6.22, modèle joueur + skin 64x64 + calques d'armure (dialogues et commerce) | Remodelage des pillagers avec EMF 3.0.12 et ETF (pack client) |
| Sardaukar | Comme Harkonnen. Silhouette plus haute via overlay `inflate` | Vindicator via EMF/ETF |
| Fremen | Easy NPC + skin. Cape et capuche en cubes d'overlay | Husk via EMF/ETF, ou EntityJS si on veut un vrai modèle GeckoLib |

À vérifier avant d'installer :

- EntityJS 1.21.1 dépend-il de LioLib (fork de GeckoLib) ou de GeckoLib 4.9.6 ? Si c'est LioLib, tester la cohabitation dans une instance de dev.
- Easy NPC demande Easy Model Entities 2.4.0 ou plus récent : vérifier que cette version existe pour 1.21.1.
- Quel build ETF correspond à EMF 3.0.12.
- Easy NPC ne charge pas de geo.json GeckoLib : un modèle personnalisé doit être une entité existante qui étend PathfinderMob.

## 3. Règles artistiques

### Géométrie

- 1 px = 1/16 de bloc. Tailles et pivots entiers (0,5 seulement pour centrer).
- Nombre de cubes :
  - humanoïde : 12 à 30 ;
  - souris : 8 à 15 ;
  - ver : 60 à 150, en segments répétés.
- Les humanoïdes gardent le squelette du joueur (tête 8x8x8, corps 8x12x4, membres 4x12x4). Le style passe par des overlays `inflate` de 0,25 à 0,5, pas par des proportions déformées.
- Silhouette d'abord : chaque faction doit se reconnaître en noir à 32 px de haut.
  - Harkonnen : massif, épaulières de +2 px, crâne rasé ou visière.
  - Sardaukar : grand (jambes de +1 à 2 px), pans de robe, casque à crête ou à fente.
  - Fremen : mince, capuche, tube nasal, bone de cape dans le dos, krys à la hanche.
  - Muad'dib : grandes oreilles, tête d'environ 40 % du volume, queue de 3 à 4 bones.
- Ver :
  - 10 à 20 segments chaînés, de rayon 1,0 à la tête jusqu'à 0,4 à la queue ;
  - anneaux de 1 à 2 px plus larges que le corps ;
  - 3 à 4 mâchoires en pétales ;
  - dents de 1x1x3 tournées vers l'intérieur ;
  - rotations de 22,5° ou 45° uniquement.
- Bones : root > body > (head > jaw/ears), arms, legs, tail_1..n, cloak. Le root est à 0,0,0 aux pieds.

### Texture

- 16 px par bloc partout.
  - 64x64 pour les humanoïdes et la souris ;
  - 128x128 pour les grands mobs ;
  - 256x256 pour le ver.
- Palettes de 4 à 6 rampes de 3 à 5 tons. Les ombres tirent vers le froid, les lumières vers le jaune chaud.
  - Sable : #E8C27A #D4A55A #B07D3E #7A5228 #4A3018
  - Distille : #6B5A48 #4E4236 #34291F, yeux #3A7BFF émissifs
  - Harkonnen : #2A2A2E #1A1A1C #555560, accent #8B1A1A
  - Sardaukar : #4A4038 #6E6255, armure #5C6670
  - Ver :
    - peau #8A7560 à #5E4C3A ;
    - bouche #C46A4A à #6B2A20 ;
    - dents #EDE4D0.
- Éclairage par le haut. Chaque face a :
  - un dégradé d'un ton en haut et en bas ;
  - un contour d'1 px plus sombre ;
  - un liseré d'1 px plus clair sur les arêtes du haut.
- Dithering de 5 à 15 % avec les tons voisins de la rampe seulement. Pas de bruit aléatoire ni de dégradé lissé. Alpha à 0 ou 255 uniquement.
- Le contraste le plus fort va sur le visage et les yeux.
- Pour l'émissif, ajouter `<nom>_glowmask.png` (AutoGlowingGeoLayer).

### Animation

- Jeu d'animations :
  - idle en boucle de 2 à 4 s ;
  - walk ;
  - attack de 0,4 à 0,8 s ;
  - hurt ;
  - death.
  - Pour le ver en plus : burrow, emerge, swim.
- Idle : respiration (scale y à 1,02), balancement de tête de ±3°, clignement toutes les 3 à 5 s, sinus lent sur la queue et la cape.
- Chaînes : un déphasage de 0,08 à 0,15 s par segment et une amplitude qui croît vers le bout. En Molang : `math.sin((query.anim_time - i*0.1)*360*f)*A*(1+i*0.1)`.
- Attaques : anticipation sur 30 %, frappe sur 10 % (ease-out), retour sur 60 % avec un léger dépassement.
- Marche : bras opposés aux jambes à ±25-35°, deux rebonds par cycle.
- Molang pour les boucles, keyframes pour les attaques et la mort. Au moins 5° pour qu'une rotation se voie.
- Mods de référence (étude locale de leurs jars, sans jamais redistribuer) :
  - Mowzie's Mobs : animation ;
  - Alex's Mobs : palettes ;
  - Cataclysm : émissif ;
  - Ice and Fire : corps segmentés ;
  - Fresh Animations : vie à l'idle.

## 4. Contrôles QA automatiques (à ajouter à geo_render.py et bbmodel_validate)

1. Origines et tailles entières ou demi-entières, UV dans les limites de la texture.
2. Pas de chevauchement d'UV, sauf miroir voulu.
3. 24 couleurs au plus par texture, rampes monotones en luminance.
4. Silhouettes noires de face, de profil et de 3/4 à 64 px.
5. Planche de vues (face, profil, dos, 3/4, dessus) et GIF de l'idle et de la marche.
6. Les noms de bones correspondent à l'animation, sans bone orphelin.
7. Densité de texels uniforme.

## 5. Plan pas à pas pour Claude

1. Installer le serveur MCP headless et régler BB_RENDER_HOME, avec l'accord de l'utilisateur. Lire les skills de blockbench-mcp-project.
2. Extraire du jar de sandworm_mod les geo, animations et noms de bones, puis les ranger dans `refs/`.
3. Écrire une table de pièces par mob (bones, cubes, tailles, palette) dans `research/`.
4. Ver d'abord :
   - `bbmodel_create` (format bedrock/GeckoLib) ;
   - `tex_paint.py` pour la texture, puis `bbmodel_add_texture` ;
   - `bbmodel_validate`, puis `bbmodel_contact_sheet` ;
   - corriger et recommencer jusqu'à ce que la liste QA passe ;
   - faire valider la planche par l'utilisateur.
5. Exporter la géométrie et l'animation vers le resource pack d'override, puis tester en jeu avec une capture.
6. Muad'dib : vérifier les dépendances d'EntityJS, puis faire le script de démarrage et les assets KubeJS, avec le même cycle.
7. Factions :
   - skins 64x64 générés avec PIL d'après les palettes, puis Easy NPC ;
   - si c'est trop plat, overlays bbmodel via Easy Model Entities, ou remodelage EMF/ETF.
8. Chaque mob est livré avec sa planche, son GIF et une capture en jeu. Commit par mob.
