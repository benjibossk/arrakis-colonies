"""Generates the FTB quests (co-op, team progression) -> server/config/ftbquests/quests."""
import io, os, zipfile, re, hashlib, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'server/config/ftbquests/quests')

# known ids (jars + kubejs) to check against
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

# (key, title, icon, [quests]) ; quest = (key, title, desc, tasks[(id,n)], rewards[(id,n)], deps[key], x, y)
CH = [
 ('c00', 'The Crash', 'dunemm:arrakis_sandstone', [
  ('wake', 'Survivors', "Your frigate has crashed on Arrakis. Stay together: on Dune, you survive as a group. Pick up some sand to get your bearings.", [('minecraft:sand', 16)], [('minecraft:bread', 8)], [], 0, 0),
  ('shade', "Out of the Sun", "The sun kills. Cut stone and build a shelter in the rock: the sand belongs to the worm.", [('dunemm:arrakis_sandstone', 32)], [('dune:literjon', 1)], ['wake'], 2, 0),
  ('tools', 'Makeshift Tools', "Craft tools from Arrakis sandstone.", [('dunemm:sandstone_pickaxe', 1), ('dunemm:sandstone_sword', 1)], [('minecraft:torch', 16)], ['wake'], 2, 2),
  ('wood', 'The Mesquite', "The desert's only wood grows in rocky hollows. Replant it.", [('dunemm:mesquite_log', 16), ('dunemm:mesquite_sapling', 2)], [('minecraft:bone_meal', 16)], ['tools'], 4, 2),
 ]),
 ('c01', "Water Is Life", 'dune:literjon', [
  ('literjon', 'The Literjon', "Every drop counts. Fill your first literjon.", [('dune:literjon', 1)], [('minecraft:glass_bottle', 4)], [], 0, 0),
  ('cactus', 'Dew and Cactus', "There is no open water on Arrakis: you have to harvest it. Grow enough to stay hydrated.", [('minecraft:cactus', 16)], [('minecraft:bucket', 1)], ['literjon'], 2, 0),
  ('windtrap', 'The Windtrap', "Build a windtrap together: it condenses moisture from the air. It is the heart of the team's camp.", [('dune:windtrap', 1)], [('create:fluid_tank', 4)], ['cactus'], 4, 0),
  ('still', 'Deathstill', "The Fremen return the water of the dead to the tribe. Reclaim that of the desert's creatures.", [('minecraft:rotten_flesh', 16)], [('minecraft:glass_bottle', 8)], ['literjon'], 2, 2),
  ('suit', 'Stillsuit', "The suit recycles the body's water. Equip the whole team.", [('dunemm:stillsuit_helmet', 1), ('dunemm:stillsuit_chestplate', 1), ('dunemm:stillsuit_leggings', 1), ('dunemm:stillsuit_boots', 1)], [('dune:literjon', 2)], ['windtrap', 'still'], 6, 1),
 ]),
 ('c02', 'The First Camp', 'create:andesite_alloy', [
  ('alloy', "Andesite Alloy", "The camp's first machines. Split up the work: one miner, one builder.", [('create:andesite_alloy', 16)], [('create:cogwheel', 8)], [], 0, 0),
  ('press', 'Mechanical Press', "The foundation of all Create industry.", [('create:mechanical_press', 1)], [('create:shaft', 16)], ['alloy'], 2, 0),
  ('pump', 'Pump and Tank', "Move the water from the windtrap to the crops.", [('create:mechanical_pump', 1), ('create:fluid_tank', 2)], [('create:fluid_pipe', 16)], ['press'], 4, 0),
  ('farm', 'Sand Farm', "Fertile sand makes it possible to farm away from the oases.", [('dunemm:farmsand', 16)], [('minecraft:wheat_seeds', 16)], ['pump'], 6, 0),
  ('brass', 'Brass', "Unlocks advanced automation.", [('create:brass_ingot', 16)], [('create:electron_tube', 4)], ['press'], 4, 2),
 ]),
 ('c03', 'Steel and Plasteel', 'dunemm:plasteel_ingot', [
  ('iron', 'Desert Iron', "Iron outcrops in the deep sandstone.", [('minecraft:iron_ingot', 32)], [('create:iron_sheet', 8)], [], 0, 0),
  ('plasteel', 'Plasteel', "The metal of the Imperium. Refine the ore as a group, it takes a while.", [('dunemm:plasteel_ingot', 8)], [('dune:plasteel_sheet', 4)], ['iron'], 2, 0),
  ('armor', 'Plasteel Armor', "For the team's fighter.", [('dunemm:plasteel_chestplate', 1)], [('dunemm:plasteel_sword', 1)], ['plasteel'], 4, -1),
  ('shield', 'Holtzman Shield', "Stops fast projectiles, not the slow blade. And never turn it on near a laser.", [('dune:holtzman_shield', 1)], [('dunemm:crysknife', 1)], ['plasteel'], 4, 1),
 ]),
 ('c04', "The Spice", 'dunemm:spice', [
  ('thumper', 'The Thumper', "The worm follows vibrations. A thumper draws it away from you.", [('sandworm_mod:thumper', 1)], [('sandworm_mod:thumper', 1)], [], 0, 0),
  ('spice', 'First Harvest', "A spice blow always draws the worm. A lookout, some gatherers, and leave before it arrives.", [('dunemm:spice', 32)], [('dunemm:spiced_ration', 8)], ['thumper'], 2, 0),
  ('fuel', "Spice Fuel", "Spice fuels the entire Imperium.", [('dunemm:spice_fuel', 8)], [('dunemm:spice_lamp', 4)], ['spice'], 4, -1),
  ('teeth', 'Worm Teeth', "Proof that you have faced Shai-Hulud.", [('dunemm:wormteeth', 1)], [('dune:maker_hook', 2)], ['spice'], 4, 1),
  ('hook', 'The Maker Hooks', "The ultimate Fremen trial: riding the worm.", [('dune:maker_hook', 2)], [('dunemm:spice_block', 4)], ['teeth'], 6, 1),
 ]),
 ('c045', "The Emperor's Tribute", 'dunemm:emperor_assignment', [
  ('decree', "The Imperial Decree", "The Emperor demands the spice of Arrakis. Each tribute delivery resets the imperial tax to zero: go three days without tribute and the Sardaukar land. Deliver it to the Spacing Guild: in exchange, it sells its schematics. No schematic, no advanced technology. Delivered spice is consumed.", [('dunemm:spice', 64)], [('dunemm:emperor_assignment', 1), ('/scoreboard players set @a dune_tax 0', 1)], [], 0, 0, {'consume': 1, 'repeat': 1}),
  ('s_orni', "Schematic: Ornithopter", "Unlocks smart propellers and the physics assembler. Apply the schematic with a Create deployer on a propeller or a precision mechanism: the schematic is not consumed.", [('dunemm:spice', 128)], [('dune:schematic_ornithopter', 1)], ['decree'], 2, -1, {'consume': 1, 'repeat': 1}),
  ('s_harv', "Schematic: Harvester", "Unlocks the cutting wheel and the drill bearing (deployer on a drill or a mechanical bearing).", [('dunemm:spice', 256)], [('dune:schematic_harvester', 1)], ['decree'], 2, 1, {'consume': 1, 'repeat': 1}),
  ('s_carry', "Schematic: Carryall", "Unlocks the adjustable burner and the winch (deployer on a blaze burner or a rope pulley).", [('dunemm:spice_block', 32)], [('dune:schematic_carryall', 1)], ['s_harv'], 4, 1, {'consume': 1, 'repeat': 1}),
  ('quota1', "The Emperor's Favor", "The schematics are bought: the Guild trusts you. You will now need the harvester to keep up with the quotas.", [('dune:schematic_ornithopter', 1), ('dune:schematic_harvester', 1), ('dune:schematic_carryall', 1)], [('dunemm:plasteel_ingot', 16), ('dune:holtzman_shield', 1)], ['s_orni', 's_carry'], 6, 0, {}),
 ]),
 ('c05', 'Machines of Dune', 'aeronautics:smart_propeller', [
  ('orni', 'Ornithopter', "Assemble the ornithopter with Create Aeronautics (blueprint in the team book). One pilot, one passenger.", [('aeronautics:smart_propeller', 4), ('simulated:physics_assembler', 1)], [('dunemm:spice_fuel', 16)], [], 0, 0),
  ('harv', 'Harvester', "The harvester gathers spice sand on its tracks. A big team project.", [('offroad:rockcutting_wheel', 2), ('offroad:wheel_mount', 4)], [('dunemm:spice_block', 8)], ['orni'], 2, 0),
  ('carry', 'The Carryall', "When the worm arrives, the carryall lifts the harvester. It takes two players: one harvesting, one in the sky.", [('aeronautics:white_envelope', 32), ('simulated:rope_winch', 2)], [('dunemm:spice_block', 16)], ['harv'], 4, 0),
 ]),
 ('c06', "Beyond Arrakis", 'ad_astra:tier_1_rocket', [
  ('quota2', 'The Great Convoy', "A quota worthy of a Great House: harvester, carryall, and the whole team out on the sand.", [('dunemm:spice_block', 64)], [('dunemm:emperor_assignment', 1), ('ad_astra:steel_ingot', 32)], [], 0, 0, {'consume': 1}),
  ('s_guild', "Schematic: Guild License", "The Guild opens its routes: intergalactic export is unlocked. The schematic lets you build the rocket engine (deployer on an engine frame).", [('dunemm:emperor_assignment', 2), ('dunemm:spice_block', 32)], [('dune:schematic_guild', 1)], ['quota2'], 2, 0, {'consume': 1}),
  ('export', 'Intergalactic Export', "Repeatable contract: each cargo of spice shipped off-world earns materials from the Imperium.", [('dunemm:spice', 128)], [('dunemm:plasteel_ingot', 8), ('minecraft:diamond', 4), ('ad_astra:steel_ingot', 8), ('/scoreboard players set @a dune_tax 0', 1)], ['s_guild'], 2, 2, {'consume': 1, 'repeat': 1}),
  ('rocket', 'The Long Haul', "Join the other worlds of the Imperium.", [('ad_astra:tier_1_rocket', 1)], [('dunemm:spice_block', 16)], ['s_guild'], 4, 0),
 ]),
]

# The oath: faction choice (one per player, enforced by dune_factions.js)
OATH = ('c00s', 'The Oath', 'dunemm:crysknife', [
  ('o_info', 'Three Paths', "Arrakis belongs to whoever controls the spice. Three powers contend for it. Choose ONE: your oath opens its story, the others stay closed. Agree as a team… or not.", [('check', 1)], [], ['c00/wood'], 0, 0),
  ('o_fremen', 'Oath: The Fremen', "The free people of the desert. Stilgar, naib of Sietch Tabr, keeps the secret of water and of Shai-Hulud. The Fremen await the Lisan al-Gaib, the one who will change Arrakis. You start as Friend of the Sietch (+15).", [('check', 1)], [('/dune_serment {p} fremen', 1), ('dune:literjon', 1)], ['o_info'], 2, -2),
  ('o_atreides', 'Oath: House Atreides', "Duke Leto received Arrakis from the Emperor: a poisoned gift. With Thufir Hawat, Gurney Halleck and Duncan Idaho, hold Arrakeen and win the trust of the Fremen.", [('check', 1)], [('/dune_serment {p} atreides', 1), ('dunemm:plasteel_sword', 1)], ['o_info'], 2, 0),
  ('o_harkonnen', 'Oath: House Harkonnen', "Baron Vladimir Harkonnen wants to retake Arrakis and its spice at any price. The Fremen will hate you (-50): their caravans will no longer come.", [('check', 1)], [('/dune_serment {p} harkonnen', 1), ('dunemm:maula_pistol', 1)], ['o_info'], 2, 2),
])
FACTION_CH = [
 ('cf_fremen', 'Fremen: The Desert Way', 'dunemm:crysknife', [
  ('tabr', 'Sietch Tabr', "Stilgar is watching you. Among the Fremen, a man's water belongs to the tribe. Bring water to the sietch.", [('dune:literjon', 4)], [('dunemm:stillsuit_helmet', 1)], ['c00s/o_fremen'], 0, 0),
  ('rings', "Water Rings", "The water of the dead becomes rings, which the Fremen wear as wealth. Forge your first ring.", [('dune:water_ring', 1)], [('dunemm:spice', 16)], ['tabr'], 2, 0),
  ('krys', 'The Crysknife', "The sacred blade, carved from a tooth of Shai-Hulud. A drawn crysknife does not return to its sheath without having drawn blood.", [('dunemm:wormteeth', 2)], [('dunemm:crysknife', 1), ('/dune_rep {p} 5', 1)], ['rings'], 4, 0),
  ('raid', 'Raid on the Harkonnen', "The Harkonnen hunt the Fremen like game. Return the favor: the Fedaykin strike at night.", [('kill:minecraft:pillager', 20), ('kill:minecraft:vindicator', 5)], [('dune:maker_hook', 2), ('/dune_rep {p} 10', 1)], ['krys'], 6, -1),
  ('ride', 'Ride Shai-Hulud', "The trial that makes a boy a man: plant a thumper, wait for the Maker, set the hooks and ride. Check this off when the whole team has ridden.", [('check', 1)], [('dunemm:spice_block', 4), ('/dune_rep {p} 10', 1)], ['krys'], 6, 1),
  ('kynes', "Kynes' Dream", "Liet-Kynes, the planetologist, dreamed of a green Arrakis: windtraps, planted dunes, water hidden in the sietch basins.", [('dune:windtrap', 4), ('dunemm:mesquite_sapling', 32), ('dunemm:farmsand', 64)], [('dunemm:spice_block', 8)], ['raid', 'ride'], 8, 0),
  ('muaddib', "Usul, Muad'Dib", "The Water of Life, spice poison transformed by a Reverend Mother, opens the door to prescience. The tribe gives you your secret name.", [('dunemm:spice_block', 16)], [('dunemm:paul_dream_music_disc', 1), ('/dune_rep {p} 20', 1)], ['kynes'], 10, 0, {'consume': 1}),
 ]),
 ('cf_atreides', 'Atreides: The Poisoned Fief', 'dune:holtzman_shield', [
  ('arrakeen', 'Arrakeen', "Duke Leto takes possession of the Residency at Arrakeen. Everyone knows it is a trap: raise the walls anyway.", [('dunemm:arrakis_sandstone', 128), ('dunemm:mesquite_planks', 64)], [('dunemm:plasteel_ingot', 4)], ['c00s/o_atreides'], 0, 0),
  ('gurney', "Gurney Halleck's Lessons", "“The slow blade penetrates the shield.” A shield and a sword: practice striking slowly.", [('dune:holtzman_shield', 1), ('dunemm:plasteel_sword', 1)], [('dunemm:maula_pistol', 1)], ['arrakeen'], 2, 0),
  ('hawat', 'Thufir Hawat, Mentat', "The house's Master of Assassins smells Harkonnen spies everywhere. Eliminate them.", [('kill:minecraft:pillager', 15)], [('dunemm:spiced_ration', 16)], ['gurney'], 4, -1),
  ('duncan', 'Duncan Idaho Among the Fremen', "The Duke wants an alliance with the “desert power”. Duncan goes to live at the sietch: offer water to the Fremen.", [('dune:literjon', 8)], [('/dune_rep {p} 15', 1), ('dune:thumper', 1)], ['gurney'], 4, 1, {'consume': 1}),
  ('yueh', "Yueh's Betrayal", "Doctor Yueh has disabled the house shields. The Harkonnen and disguised Sardaukar attack Arrakeen. Hold the line.", [('kill:minecraft:vindicator', 10), ('kill:minecraft:evoker', 2)], [('dunemm:plasteel_chestplate', 1)], ['hawat', 'duncan'], 6, 0),
  ('litany', 'The Litany Against Fear', "“I must not fear. Fear is the mind-killer.” Lady Jessica, Bene Gesserit, teaches it to her son.", [('dunemm:litany_of_overworld', 1)], [('dunemm:spice_block', 4)], ['yueh'], 8, -1),
  ('orni', "Flee into the Desert", "Like Paul and Jessica, flee by ornithopter into the deep desert and join the Fremen.", [('aeronautics:smart_propeller', 4)], [('dunemm:spice_fuel', 16), ('/dune_rep {p} 10', 1)], ['yueh'], 8, 1),
 ]),
 ('cf_harkonnen', "Harkonnen: The Baron's Fist", 'dunemm:maula_pistol', [
  ('carthag', 'Carthag', "Baron Vladimir Harkonnen has retaken Arrakis. Found Carthag: iron, iron, and more iron.", [('minecraft:iron_ingot', 64)], [('dunemm:plasteel_ingot', 4)], ['c00s/o_harkonnen'], 0, 0),
  ('rabban', 'Rabban, the Beast', "Glossu Rabban squeezes Arrakis for the Baron. Extort the spice, all of it.", [('dunemm:spice', 128)], [('dunemm:plasteel_chestplate', 1)], ['carthag'], 2, 0, {'consume': 1}),
  ('piter', 'Piter de Vries', "The Baron's twisted Mentat wants to eliminate the smugglers who sell to the Fremen.", [('kill:minecraft:wandering_trader', 3)], [('dunemm:dart', 16)], ['rabban'], 4, -1),
  ('purge', 'The Desert Purge', "“Not a single Fremen must be left alive.” Clear the desert of its raiders.", [('kill:minecraft:husk', 30)], [('dunemm:spice_tnt', 4)], ['rabban'], 4, 1),
  ('feyd', "Feyd-Rautha's Arena", "The Baron's nephew fights in the arena on Giedi Prime. Slay a beast worthy of him.", [('kill:minecraft:ravager', 1)], [('dunemm:plasteel_sword', 1)], ['piter', 'purge'], 6, 0),
  ('harv', "The Baron's Harvesters", "Yield above all: the harvester never stops, even when the worm arrives.", [('offroad:rockcutting_wheel', 2)], [('dunemm:spice_block', 8)], ['feyd'], 8, 0),
  ('giedi', 'Giedi Prime', "Send the tribute to the Harkonnen black world. The Baron rewards those who deliver.", [('dunemm:spice_block', 64)], [('dunemm:plasteel_block', 4), ('/scoreboard players set @a dune_tax 0', 1)], ['harv'], 10, 0, {'consume': 1, 'repeat': 1}),
 ]),
]
# Deep Desert: L_Ender's Cataclysm boss (Ancient Remnant, cursed pyramid). The necklace is found by brushing
# the pyramid's suspicious sand; right-click the sleeping Remnant to wake it.
DEEP = ('c07', 'Deep Desert', 'cataclysm:necklace_of_the_desert', [
  ('d_eye', "The Eye of the Desert", "The Fremen speak of a cursed pyramid buried beneath the dunes, where a guardian older than the Imperium sleeps. Craft an Eye of the Desert and throw it: it will guide you to the pyramid.", [('cataclysm:desert_eye', 1)], [('dune:literjon', 2), ('minecraft:torch', 32)], ['c03/armor'], 0, 0),
  ('d_brush', 'Search the Sands', "Inside the pyramid, suspicious sand hides relics. A brush, patience, and someone to watch for traps while the others dig.", [('minecraft:brush', 1)], [('dunemm:spiced_ration', 8)], ['d_eye'], 2, 0),
  ('d_neck', 'The Necklace of the Desert', "The necklace that awakens the Sand Guardian. Only use it once the whole team is armed and gathered: right-click the sleeping colossus.", [('cataclysm:necklace_of_the_desert', 1)], [('dune:holtzman_shield', 1)], ['d_brush'], 4, 0),
  ('d_boss', 'The Sand Guardian', "The Ancient Remnant awakens in a sandstorm. It charges, stomps and summons monoliths: stay mobile, strike together.", [('kill:cataclysm:ancient_remnant', 1)], [('dunemm:spice_block', 16), ('dune:solari', 64), ('cataclysm:ancient_metal_ingot', 4)], ['d_neck'], 6, 0),
  ('d_relic', 'Guardian Relics', "Share the colossus's loot: the sandstorm in a bottle and the Remnant's skull.", [('cataclysm:sandstorm_in_a_bottle', 1), ('cataclysm:remnant_skull', 1)], [('dunemm:spice', 64), ('dune:solari', 32)], ['d_boss'], 8, 0),
 ])
NOCHAIN = {'c00s', 'c01', 'cf_fremen', 'cf_atreides', 'cf_harkonnen', 'c07'}
CH.insert(1, OATH); CH += FACTION_CH; CH.append(DEEP)
CH[2][3][0] = CH[2][3][0][:5] + (['c00/wood'],) + CH[2][3][0][6:]  # c01 follows the crash, not the oath

os.makedirs(os.path.join(OUT, 'chapters'), exist_ok=True)
for f in glob.glob(os.path.join(OUT, 'chapters/*.snbt')): os.remove(f)
for ci, (ck, title, icon, qs) in enumerate(CH):
    prev = CH[ci-1][0] if ci else None
    L = []
    for q in qs:
        qk, qt, qd, tasks, rews, deps, x, y = q[:8]; fl = q[8] if len(q) > 8 else {}
        d = [hid(*k.split('/')) if '/' in k else hid(ck, k) for k in deps]
        if not deps and prev and ck not in NOCHAIN:  # first quest of the chapter: depends on the last quest of the previous chapter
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
 f'\tid: "{hid("root")}"\n\tlock_message: ""\n\tpause_game: false\n\tprogression_mode: "linear"\n\ttitle: "Dune: The Chronicle of Arrakis"\n\tversion: 13\n}}\n')
print('chapters', len(CH), 'quests', sum(len(c[3]) for c in CH), 'missing ids:', sorted(set(missing)))
