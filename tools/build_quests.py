"""Genere les quetes FTB (coop, progression d'equipe) -> server/config/ftbquests/quests."""
import io, os, zipfile, re, hashlib, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'server/config/ftbquests/quests')

# ids connus (jars + kubejs) pour verifier
known = set()
for j in glob.glob(os.path.join(ROOT, 'server/mods/*.jar')):
    try:
        z = zipfile.ZipFile(j)
        zips = [z] + [zipfile.ZipFile(io.BytesIO(z.read(n))) for n in z.namelist() if n.startswith('META-INF/jarjar/') and n.endswith('.jar')]
        for zz in zips:
            for n in zz.namelist():
                m = re.match(r'assets/([a-z0-9_]+)/models/item/([a-z0-9_/]+)\.json$', n)
                if m: known.add(f'{m[1]}:{m[2]}')
    except Exception: pass
for t in glob.glob(os.path.join(ROOT, 'server/kubejs/assets/*/textures/item/*.png')) + glob.glob(os.path.join(ROOT, 'server/kubejs/assets/*/textures/block/*.png')):
    known.add(f"dune:{os.path.basename(t)[:-4]}")

def hid(*k): return hashlib.md5('|'.join(k).encode()).hexdigest()[:16].upper()
def s(x): return '"' + x.replace('\\', '\\\\').replace('"', '\\"') + '"'
missing = []
def it(i, n=1):
    if ':' in i and i.split(':')[0] != 'minecraft' and i not in known: missing.append(i)
    return f'{{ count: {n}, id: {s(i)} }}'

# (cle, titre, icone, [quetes]) ; quete = (cle, titre, desc, taches[(id,n)], recompenses[(id,n)], deps[cle], x, y)
CH = [
 ('c00', 'Le crash', 'dunemm:arrakis_sandstone', [
  ('wake', 'Survivants', "Votre frégate s'est écrasée sur Arrakis. Restez groupés : sur Dune, on survit à plusieurs. Ramassez du sable pour comprendre où vous êtes.", [('minecraft:sand', 16)], [('minecraft:bread', 8)], [], 0, 0),
  ('shade', "À l'abri du soleil", "Le soleil tue. Taillez la pierre et bâtissez un abri dans la roche : le sable appartient au ver.", [('dunemm:arrakis_sandstone', 32)], [('dune:literjon', 1)], ['wake'], 2, 0),
  ('tools', 'Outils de fortune', "Fabriquez des outils en grès d'Arrakis.", [('dunemm:sandstone_pickaxe', 1), ('dunemm:sandstone_sword', 1)], [('minecraft:torch', 16)], ['wake'], 2, 2),
  ('wood', 'Le mesquite', "Le seul bois du désert pousse dans les creux rocheux. Replantez-en.", [('dunemm:mesquite_log', 16), ('dunemm:mesquite_sapling', 2)], [('minecraft:bone_meal', 16)], ['tools'], 4, 2),
 ]),
 ('c01', "L'eau, c'est la vie", 'dune:literjon', [
  ('literjon', 'Le literjon', "Chaque goutte compte. Remplissez votre premier literjon.", [('dune:literjon', 1)], [('minecraft:glass_bottle', 4)], [], 0, 0),
  ('cactus', 'Rosée et cactus', "Pas d'eau libre sur Arrakis : il faut la récolter. Cultivez de quoi vous hydrater.", [('minecraft:cactus', 16)], [('minecraft:bucket', 1)], ['literjon'], 2, 0),
  ('windtrap', 'Le piège à vent', "Construisez ensemble un piège à vent : il condense l'humidité de l'air. C'est le cœur du camp de l'équipe.", [('dune:windtrap', 1)], [('create:fluid_tank', 4)], ['cactus'], 4, 0),
  ('still', 'Distille de la mort', "Les Fremen rendent l'eau des morts à la tribu. Récupérez celle des créatures du désert.", [('minecraft:rotten_flesh', 16)], [('minecraft:glass_bottle', 8)], ['literjon'], 2, 2),
  ('suit', 'Distille', "La combinaison recycle l'eau du corps. Équipez toute l'équipe.", [('dunemm:stillsuit_helmet', 1), ('dunemm:stillsuit_chestplate', 1), ('dunemm:stillsuit_leggings', 1), ('dunemm:stillsuit_boots', 1)], [('dune:literjon', 2)], ['windtrap', 'still'], 6, 1),
 ]),
 ('c02', 'Le premier camp', 'create:andesite_alloy', [
  ('alloy', "Alliage d'andésite", "Les premières machines du camp. Répartissez-vous : un mineur, un bâtisseur.", [('create:andesite_alloy', 16)], [('create:cogwheel', 8)], [], 0, 0),
  ('press', 'Presse mécanique', "Base de toute industrie Create.", [('create:mechanical_press', 1)], [('create:shaft', 16)], ['alloy'], 2, 0),
  ('pump', 'Pompe et réservoir', "Faites circuler l'eau du piège à vent jusqu'aux cultures.", [('create:mechanical_pump', 1), ('create:fluid_tank', 2)], [('create:fluid_pipe', 16)], ['press'], 4, 0),
  ('farm', 'Ferme de sable', "Le sable fertile permet de cultiver hors des oasis.", [('dunemm:farmsand', 16)], [('minecraft:wheat_seeds', 16)], ['pump'], 6, 0),
  ('brass', 'Laiton', "Débloque l'automatisation avancée.", [('create:brass_ingot', 16)], [('create:electron_tube', 4)], ['press'], 4, 2),
 ]),
 ('c03', 'Acier et plastacier', 'dunemm:plasteel_ingot', [
  ('iron', 'Fer du désert', "Le fer affleure dans le grès profond.", [('minecraft:iron_ingot', 32)], [('create:iron_sheet', 8)], [], 0, 0),
  ('plasteel', 'Plastacier', "Le métal de l'Imperium. Raffinez le minerai à plusieurs, c'est long.", [('dunemm:plasteel_ingot', 8)], [('dune:plasteel_sheet', 4)], ['iron'], 2, 0),
  ('armor', 'Armure de plastacier', "Pour le combattant de l'équipe.", [('dunemm:plasteel_chestplate', 1)], [('dunemm:plasteel_sword', 1)], ['plasteel'], 4, -1),
  ('shield', 'Bouclier Holtzman', "Arrête les projectiles rapides, pas la lame lente. Et ne l'allumez jamais près d'un laser.", [('dune:holtzman_shield', 1)], [('dunemm:crysknife', 1)], ['plasteel'], 4, 1),
 ]),
 ('c04', "L'épice", 'dunemm:spice', [
  ('thumper', 'Le marteleur', "Le ver suit les vibrations. Un marteleur l'attire loin de vous.", [('sandworm_mod:thumper', 1)], [('sandworm_mod:thumper', 1)], [], 0, 0),
  ('spice', 'Première récolte', "Une éruption d'épice attire toujours le ver. Un guetteur, des récolteurs, et partez avant qu'il arrive.", [('dunemm:spice', 32)], [('dunemm:spiced_ration', 8)], ['thumper'], 2, 0),
  ('fuel', "Carburant d'épice", "L'épice alimente tout l'Imperium.", [('dunemm:spice_fuel', 8)], [('dunemm:spice_lamp', 4)], ['spice'], 4, -1),
  ('teeth', 'Dents de ver', "Preuve qu'on a affronté Shai-Hulud.", [('dunemm:wormteeth', 1)], [('dune:maker_hook', 2)], ['spice'], 4, 1),
  ('hook', 'Les crochets du faiseur', "L'épreuve ultime des Fremen : monter le ver.", [('dune:maker_hook', 2)], [('dunemm:spice_block', 4)], ['teeth'], 6, 1),
 ]),
 ('c045', "Le tribut de l'Empereur", 'dunemm:emperor_assignment', [
  ('decree', "L'ordre impérial", "L'Empereur exige l'épice d'Arrakis. Chaque livraison de tribut remet la taxe impériale à zéro : trois jours sans tribut et les Sardaukar débarquent. Livrez-la à la Guilde spatiale : en échange, elle vend ses schémas. Sans schéma, pas de technologie avancée. L'épice livrée est consommée.", [('dunemm:spice', 64)], [('dunemm:emperor_assignment', 1), ('/scoreboard players set @a dune_tax 0', 1)], [], 0, 0, {'consume': 1, 'repeat': 1}),
  ('s_orni', "Schéma : ornithoptère", "Débloque les hélices intelligentes et l'assembleur physique. Appliquez le schéma avec un déployeur Create sur une hélice ou un mécanisme de précision : le schéma n'est pas consommé.", [('dunemm:spice', 128)], [('dune:schematic_ornithopter', 1)], ['decree'], 2, -1, {'consume': 1, 'repeat': 1}),
  ('s_harv', "Schéma : moissonneuse", "Débloque la roue de coupe et le roulement de forage (déployeur sur foreuse ou roulement mécanique).", [('dunemm:spice', 256)], [('dune:schematic_harvester', 1)], ['decree'], 2, 1, {'consume': 1, 'repeat': 1}),
  ('s_carry', "Schéma : porteur", "Débloque le brûleur réglable et le treuil (déployeur sur brûleur à blaze ou poulie à corde).", [('dunemm:spice_block', 32)], [('dune:schematic_carryall', 1)], ['s_harv'], 4, 1, {'consume': 1, 'repeat': 1}),
  ('quota1', "Faveur de l'Empereur", "Les schémas sont achetés : la Guilde vous fait confiance. Il faudra maintenant la moissonneuse pour suivre les quotas.", [('dune:schematic_ornithopter', 1), ('dune:schematic_harvester', 1), ('dune:schematic_carryall', 1)], [('dunemm:plasteel_ingot', 16), ('dune:holtzman_shield', 1)], ['s_orni', 's_carry'], 6, 0, {}),
 ]),
 ('c05', 'Les machines de Dune', 'aeronautics:smart_propeller', [
  ('orni', 'Ornithoptère', "Assemblez l'ornithoptère avec Create Aeronautics (planche dans le livre de l'équipe). Un pilote, un passager.", [('aeronautics:smart_propeller', 4), ('simulated:physics_assembler', 1)], [('dunemm:spice_fuel', 16)], [], 0, 0),
  ('harv', 'Moissonneuse', "La moissonneuse récolte le sable d'épice sur ses chenilles. Gros chantier d'équipe.", [('offroad:rockcutting_wheel', 2), ('offroad:wheel_mount', 4)], [('dunemm:spice_block', 8)], ['orni'], 2, 0),
  ('carry', 'Le porteur', "Quand le ver arrive, le porteur soulève la moissonneuse. Il faut deux joueurs : un à la récolte, un au ciel.", [('aeronautics:white_envelope', 32), ('simulated:rope_winch', 2)], [('dunemm:spice_block', 16)], ['harv'], 4, 0),
 ]),
 ('c06', "Au-delà d'Arrakis", 'ad_astra:tier_1_rocket', [
  ('quota2', 'Le grand convoi', "Un quota digne d'une Grande Maison : moissonneuse, porteur, et toute l'équipe sur le sable.", [('dunemm:spice_block', 64)], [('dunemm:emperor_assignment', 1), ('ad_astra:steel_ingot', 32)], [], 0, 0, {'consume': 1}),
  ('s_guild', "Schéma : licence de la Guilde", "La Guilde ouvre ses routes : l'export intergalactique est débloqué. Le schéma permet de fabriquer le moteur de fusée (déployeur sur un cadre de moteur).", [('dunemm:emperor_assignment', 2), ('dunemm:spice_block', 32)], [('dune:schematic_guild', 1)], ['quota2'], 2, 0, {'consume': 1}),
  ('export', 'Export intergalactique', "Contrat répétable : chaque cargaison d'épice envoyée hors-monde rapporte des matériaux de l'Imperium.", [('dunemm:spice', 128)], [('dunemm:plasteel_ingot', 8), ('minecraft:diamond', 4), ('ad_astra:steel_ingot', 8), ('/scoreboard players set @a dune_tax 0', 1)], ['s_guild'], 2, 2, {'consume': 1, 'repeat': 1}),
  ('rocket', 'Le long-courrier', "Rejoignez les autres mondes de l'Imperium.", [('ad_astra:tier_1_rocket', 1)], [('dunemm:spice_block', 16)], ['s_guild'], 4, 0),
 ]),
]

# Le serment : choix de faction (une seule par joueur, imposé par dune_factions.js)
OATH = ('c00s', 'Le serment', 'dunemm:crysknife', [
  ('o_info', 'Trois chemins', "Arrakis appartient à qui contrôle l'épice. Trois puissances se la disputent. Choisissez-en UNE : votre serment ouvre son histoire, les autres resteront fermées. Mettez-vous d'accord en équipe… ou pas.", [('check', 1)], [], ['c00/wood'], 0, 0),
  ('o_fremen', 'Serment : les Fremen', "Le peuple libre du désert. Stilgar, naib du sietch Tabr, garde le secret de l'eau et de Shai-Hulud. Les Fremen attendent le Lisan al-Gaib, celui qui changera Arrakis. Vous commencez Ami du sietch (+15).", [('check', 1)], [('/dune_serment {p} fremen', 1), ('dune:literjon', 1)], ['o_info'], 2, -2),
  ('o_atreides', 'Serment : Maison Atréides', "Le duc Leto a reçu Arrakis de l'Empereur : un cadeau empoisonné. Avec Thufir Hawat, Gurney Halleck et Duncan Idaho, tenez Arrakeen et gagnez la confiance des Fremen.", [('check', 1)], [('/dune_serment {p} atreides', 1), ('dunemm:plasteel_sword', 1)], ['o_info'], 2, 0),
  ('o_harkonnen', 'Serment : Maison Harkonnen', "Le baron Vladimir Harkonnen veut reprendre Arrakis et son épice, quel qu'en soit le prix. Les Fremen vous haïront (-50) : leurs caravanes ne viendront plus.", [('check', 1)], [('/dune_serment {p} harkonnen', 1), ('dunemm:maula_pistol', 1)], ['o_info'], 2, 2),
])
FACTION_CH = [
 ('cf_fremen', 'Fremen : la voie du désert', 'dunemm:crysknife', [
  ('tabr', 'Le sietch Tabr', "Stilgar vous observe. Chez les Fremen, l'eau d'un homme appartient à la tribu. Apportez de l'eau au sietch.", [('dune:literjon', 4)], [('dunemm:stillsuit_helmet', 1)], ['c00s/o_fremen'], 0, 0),
  ('rings', "Les anneaux d'eau", "L'eau des morts devient des anneaux, que les Fremen portent comme une richesse. Forgez votre premier anneau.", [('dune:water_ring', 1)], [('dunemm:spice', 16)], ['tabr'], 2, 0),
  ('krys', 'Le krys', "La lame sacrée, taillée dans une dent de Shai-Hulud. Un krys tiré ne retourne pas au fourreau sans avoir versé le sang.", [('dunemm:wormteeth', 2)], [('dunemm:crysknife', 1), ('/dune_rep {p} 5', 1)], ['rings'], 4, 0),
  ('raid', 'Razzia sur les Harkonnen', "Les Harkonnen chassent les Fremen comme du gibier. Rendez-leur la pareille : les Fedaykin frappent la nuit.", [('kill:minecraft:pillager', 20), ('kill:minecraft:vindicator', 5)], [('dune:maker_hook', 2), ('/dune_rep {p} 10', 1)], ['krys'], 6, -1),
  ('ride', 'Monter Shai-Hulud', "L'épreuve qui fait d'un enfant un homme : plantez un marteleur, attendez le faiseur, plantez les crochets et montez. Cochez quand toute l'équipe a chevauché.", [('check', 1)], [('dunemm:spice_block', 4), ('/dune_rep {p} 10', 1)], ['krys'], 6, 1),
  ('kynes', 'Le rêve de Kynes', "Liet-Kynes, le planétologiste, rêvait d'un Arrakis vert : pièges à vent, dunes plantées, eau cachée dans les bassins des sietch.", [('dune:windtrap', 4), ('dunemm:mesquite_sapling', 32), ('dunemm:farmsand', 64)], [('dunemm:spice_block', 8)], ['raid', 'ride'], 8, 0),
  ('muaddib', "Usul, Muad'Dib", "L'Eau de Vie, le poison de l'épice changé par une Révérende Mère, ouvre la prescience. La tribu vous donne son nom secret.", [('dunemm:spice_block', 16)], [('dunemm:paul_dream_music_disc', 1), ('/dune_rep {p} 20', 1)], ['kynes'], 10, 0, {'consume': 1}),
 ]),
 ('cf_atreides', 'Atréides : le fief empoisonné', 'dune:holtzman_shield', [
  ('arrakeen', 'Arrakeen', "Le duc Leto prend possession de la Résidence d'Arrakeen. Tout le monde sait que c'est un piège : relevez quand même les murs.", [('dunemm:arrakis_sandstone', 128), ('dunemm:mesquite_planks', 64)], [('dunemm:plasteel_ingot', 4)], ['c00s/o_atreides'], 0, 0),
  ('gurney', 'Les leçons de Gurney Halleck', "« La lame lente pénètre le bouclier. » Un bouclier et une épée : entraînez-vous à frapper lentement.", [('dune:holtzman_shield', 1), ('dunemm:plasteel_sword', 1)], [('dunemm:maula_pistol', 1)], ['arrakeen'], 2, 0),
  ('hawat', 'Thufir Hawat, mentat', "Le maître-assassin de la maison flaire les espions Harkonnen partout. Éliminez-les.", [('kill:minecraft:pillager', 15)], [('dunemm:spiced_ration', 16)], ['gurney'], 4, -1),
  ('duncan', 'Duncan Idaho chez les Fremen', "Le duc veut une alliance avec le « pouvoir du désert ». Duncan part vivre au sietch : offrez de l'eau aux Fremen.", [('dune:literjon', 8)], [('/dune_rep {p} 15', 1), ('dune:thumper', 1)], ['gurney'], 4, 1, {'consume': 1}),
  ('yueh', 'La trahison de Yueh', "Le docteur Yueh a désactivé les boucliers de la maison. Les Harkonnen et les Sardaukar déguisés attaquent Arrakeen. Tenez.", [('kill:minecraft:vindicator', 10), ('kill:minecraft:evoker', 2)], [('dunemm:plasteel_chestplate', 1)], ['hawat', 'duncan'], 6, 0),
  ('litany', 'La Litanie contre la peur', "« Je ne connaîtrai pas la peur, car la peur tue l'esprit. » Dame Jessica, Bene Gesserit, l'enseigne à son fils.", [('dunemm:litany_of_overworld', 1)], [('dunemm:spice_block', 4)], ['yueh'], 8, -1),
  ('orni', "Fuir dans le désert", "Comme Paul et Jessica, fuyez en ornithoptère vers le désert profond et rejoignez les Fremen.", [('aeronautics:smart_propeller', 4)], [('dunemm:spice_fuel', 16), ('/dune_rep {p} 10', 1)], ['yueh'], 8, 1),
 ]),
 ('cf_harkonnen', 'Harkonnen : le poing du baron', 'dunemm:maula_pistol', [
  ('carthag', 'Carthag', "Le baron Vladimir Harkonnen a repris Arrakis. Fondez Carthag : du fer, du fer, encore du fer.", [('minecraft:iron_ingot', 64)], [('dunemm:plasteel_ingot', 4)], ['c00s/o_harkonnen'], 0, 0),
  ('rabban', 'Rabban, la Bête', "Glossu Rabban pressure Arrakis pour le baron. Extorquez l'épice, toute l'épice.", [('dunemm:spice', 128)], [('dunemm:plasteel_chestplate', 1)], ['carthag'], 2, 0, {'consume': 1}),
  ('piter', 'Piter de Vries', "Le mentat tordu du baron veut éliminer les contrebandiers qui vendent aux Fremen.", [('kill:minecraft:wandering_trader', 3)], [('dunemm:dart', 16)], ['rabban'], 4, -1),
  ('purge', 'La purge du désert', "« Pas un Fremen ne doit rester vivant. » Nettoyez le désert de ses pillards.", [('kill:minecraft:husk', 30)], [('dunemm:spice_tnt', 4)], ['rabban'], 4, 1),
  ('feyd', "L'arène de Feyd-Rautha", "Le neveu du baron combat en arène sur Giedi Prime. Abattez une bête digne de lui.", [('kill:minecraft:ravager', 1)], [('dunemm:plasteel_sword', 1)], ['piter', 'purge'], 6, 0),
  ('harv', 'Les moissonneuses du baron', "Le rendement avant tout : la moissonneuse ne s'arrête jamais, même quand le ver arrive.", [('offroad:rockcutting_wheel', 2)], [('dunemm:spice_block', 8)], ['feyd'], 8, 0),
  ('giedi', 'Giedi Prime', "Envoyez le tribut sur le monde noir des Harkonnen. Le baron récompense ceux qui rapportent.", [('dunemm:spice_block', 64)], [('dunemm:plasteel_block', 4), ('/scoreboard players set @a dune_tax 0', 1)], ['harv'], 10, 0, {'consume': 1, 'repeat': 1}),
 ]),
]
# Désert profond : boss L_Ender's Cataclysm (Ancient Remnant, pyramide maudite). Le collier se trouve au pinceau
# dans le sable suspect de la pyramide ; clic droit sur le Remnant endormi pour le réveiller.
DEEP = ('c07', 'Désert profond', 'cataclysm:necklace_of_the_desert', [
  ('d_eye', "L'œil du désert", "Les Fremen parlent d'une pyramide maudite engloutie sous les dunes, où dort un gardien plus vieux que l'Imperium. Fabriquez un Œil du désert et lancez-le : il vous guidera jusqu'à elle.", [('cataclysm:desert_eye', 1)], [('dune:literjon', 2), ('minecraft:torch', 32)], ['c03/armor'], 0, 0),
  ('d_brush', 'Fouiller les sables', "Dans la pyramide, le sable suspect cache des reliques. Un pinceau, de la patience, et quelqu'un pour surveiller les pièges pendant que les autres creusent.", [('minecraft:brush', 1)], [('dunemm:spiced_ration', 8)], ['d_eye'], 2, 0),
  ('d_neck', 'Le collier du désert', "Le collier qui réveille le Gardien des sables. Ne l'utilisez qu'une fois toute l'équipe armée et rassemblée : clic droit sur le colosse endormi.", [('cataclysm:necklace_of_the_desert', 1)], [('dune:holtzman_shield', 1)], ['d_brush'], 4, 0),
  ('d_boss', 'Le Gardien des sables', "Le Remnant antique s'éveille dans une tempête de sable. Il charge, piétine et fait surgir des monolithes : restez mobiles, frappez ensemble.", [('kill:cataclysm:ancient_remnant', 1)], [('dunemm:spice_block', 16), ('dune:solari', 64), ('cataclysm:ancient_metal_ingot', 4)], ['d_neck'], 6, 0),
  ('d_relic', 'Reliques du Gardien', "Partagez le butin du colosse : la tempête en bouteille et le crâne du Remnant.", [('cataclysm:sandstorm_in_a_bottle', 1), ('cataclysm:remnant_skull', 1)], [('dunemm:spice', 64), ('dune:solari', 32)], ['d_boss'], 8, 0),
 ])
NOCHAIN = {'c00s', 'c01', 'cf_fremen', 'cf_atreides', 'cf_harkonnen', 'c07'}
CH.insert(1, OATH); CH += FACTION_CH; CH.append(DEEP)
CH[2][3][0] = CH[2][3][0][:5] + (['c00/wood'],) + CH[2][3][0][6:]  # c01 suit le crash, pas le serment

os.makedirs(os.path.join(OUT, 'chapters'), exist_ok=True)
for f in glob.glob(os.path.join(OUT, 'chapters/*.snbt')): os.remove(f)
for ci, (ck, title, icon, qs) in enumerate(CH):
    prev = CH[ci-1][0] if ci else None
    L = []
    for q in qs:
        qk, qt, qd, tasks, rews, deps, x, y = q[:8]; fl = q[8] if len(q) > 8 else {}
        d = [hid(*k.split('/')) if '/' in k else hid(ck, k) for k in deps]
        if not deps and prev and ck not in NOCHAIN:  # premiere quete du chapitre : depend de la derniere du chapitre precedent
            d = [hid(prev, CH[ci-1][3][-1][0])]
        def task(i, a, n):
            tid = hid(ck, qk, "t", str(i))
            if a == 'check': return f'{{ id: "{tid}", type: "checkmark" }} '
            if a.startswith('kill:'): return f'{{ entity: {s(a[5:])}, id: "{tid}", type: "kill", value: {n}L }} '
            return f'{{ id: "{tid}", item: {it(a,n)}, type: "item" }} '
        T = ''.join(task(i, a, n) for i, (a, n) in enumerate(tasks))
        R = ''.join((f'{{ command: {s(a)}, elevate_perms: true, id: "{hid(ck,qk,"r",str(i))}", silent: true, type: "command" }} ' if a.startswith('/') else
                     f'{{ id: "{hid(ck,qk,"r",str(i))}", item: {it(a,n)}, type: "item" }} ') for i,(a,n) in enumerate(rews))
        L.append(f'\t\t{{ dependencies: [{", ".join(s(z) for z in d)}] description: [{s(qd)}] id: "{hid(ck,qk)}" '
                 + ('consume_items: true ' if fl.get('consume') else '') + ('can_repeat: true ' if fl.get('repeat') else '') + f'rewards: [{R}] tasks: [{T}] title: {s(qt)} x: {x:.1f}d y: {y:.1f}d }}')
    body = (f'{{\n\tdefault_hide_dependency_lines: false\n\tdefault_quest_shape: ""\n\tfilename: "{ck}"\n\tgroup: ""\n'
            f'\ticon: {it(icon)}\n\tid: "{hid(ck)}"\n\torder_index: {ci}\n\tquest_links: [ ]\n\tquests: [\n' + '\n'.join(L) + f'\n\t]\n\ttitle: {s(title)}\n}}\n')
    open(os.path.join(OUT, 'chapters', ck + '.snbt'), 'w', encoding='utf-8').write(body)
open(os.path.join(OUT, 'data.snbt'), 'w', encoding='utf-8').write(
 '{\n\tdefault_autoclaim_rewards: "disabled"\n\tdefault_consume_items: false\n\tdefault_quest_shape: "circle"\n\tdefault_reward_team: false\n'
 '\tdisable_gui: false\n\tdrop_loot_crates: false\n\temergency_items_cooldown: 300\n\tgrid_scale: 0.5d\n\ticon: { count: 1, id: "dunemm:spice" }\n'
 f'\tid: "{hid("root")}"\n\tlock_message: ""\n\tpause_game: false\n\tprogression_mode: "linear"\n\ttitle: "Dune : la chronique d\'Arrakis"\n\tversion: 13\n}}\n')
print('chapitres', len(CH), 'quetes', sum(len(c[3]) for c in CH), 'ids absents:', sorted(set(missing)))
