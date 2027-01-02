"""Generates the FTB Quests (co-op, team progression) into server/config and pack/config.

Structure lives here; all text lives in tools/quest_text/<locale>.json; ids of the quests that already
exist in player saves are frozen in tools/quest_ids.json. Check the result with tools/check_quests.py.
Never edit the .snbt files: the next run would erase it. --check (used by the CI) writes nothing and fails
when they differ from what this script generates.
"""
import glob, hashlib, io, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTS = [os.path.join(ROOT, c, 'config/ftbquests/quests') for c in ('server', 'pack')]
TEXT = os.path.join(ROOT, 'tools/quest_text')
with io.open(os.path.join(ROOT, 'tools/quest_ids.json'), encoding='utf-8') as f:
    FROZEN = json.load(f)

FACTIONS = ['fremen', 'atreides', 'harkonnen', 'corrino', 'smugglers', 'bene_gesserit']
# the ids of the oath quests are also used by dune_factions.js to take back a second oath
OATH_IDS = {'fremen': '26F659912D7A1040', 'atreides': '35335908BEAF13D9', 'harkonnen': '63857FF6B1E52720',
            'corrino': '46C23584AD4D3127', 'smugglers': '771A6DE31AE81305', 'bene_gesserit': '11BB28ACE300213D'}


def hid(*k):
    """FTB ids are positive 64-bit numbers written in hexadecimal."""
    n = int(hashlib.md5('|'.join(k).encode()).hexdigest()[:16], 16) & 0x7FFFFFFFFFFFFFFF
    return '%016X' % (n or 1)


def chapter_id(ck):
    return FROZEN.get(ck) or hid(ck)


def quest_id(ck, qk):
    if ck == 'c00s' and qk[2:] in OATH_IDS:
        return OATH_IDS[qk[2:]]
    frozen = FROZEN.get(ck + '/' + qk)
    return frozen['id'] if frozen else hid(ck, qk)


def sub_id(ck, qk, kind, i):
    old = FROZEN.get(ck + '/' + qk, {}).get(kind, [])
    return old[i] if i < len(old) else hid(ck, qk, kind[0], str(i))


def Q(key, tasks, rewards, deps, x, y, **flags):
    """tasks: (item, count) | 'check' | 'custom:<icon item>' (completed by a server script) | ('kill:<entity>', count) | 'dim:<dimension>'
    | 'place:<structure tag>'
    rewards: (item, count) | '/command'; deps: 'quest' (same chapter) or 'chapter/quest'.
    flags: consume, repeat, any_dep (one dependency is enough), icon (item shown instead of the plain
    check mark), size."""
    return {'key': key, 'tasks': tasks, 'rewards': rewards, 'deps': deps, 'x': x, 'y': y, 'flags': flags}


def rep(n, faction):
    return '/dune_rep {p} %d %s' % (n, faction)


DAY = 1200   # seconds between two deliveries: one game day


def contract(faction, item, count, solari, deps, x, y):
    """Repeatable Solari contract closing a faction chapter."""
    return Q('contract', [(item, count)], [('dune:solari', solari), rep(3, faction)], deps, x, y, consume=1, repeat=1, cooldown=DAY)


NO_TAX = '/dune_decree {p} export' # any delivery the Emperor counts as a tribute
TRIBUTE = '/dune_decree {p}'             # the tribute itself: price of the House, dune_imperium.js
MC = 'minecolonies:'
TEAM_REWARDS = ('dunemm:spice_block', 'dunemm:spice')     # claimed once per team, like every item of a repeatable quest; the rest once per player

# The first quests open with any oath: a player chooses a House before anything else
OATHS = ['c00s/o_' + f for f in FACTIONS]


# What the last act of each House is about
LAST = {'fremen': 'dunemm:mesquite_sapling', 'atreides': 'dunemm:crysknife', 'harkonnen': 'dunemm:plasteel_sword',
        'corrino': 'dunemm:emperor_assignment', 'smugglers': 'dune:contraband_crate', 'bene_gesserit': 'minecraft:brewing_stand'}


def war(f, icon):
    """The war of the Houses, completed by dune_story.js, and the last act of the story, completed by dune_acts.js."""
    return [Q('war_first', ['custom:dune:fanion_' + icon], [('dune:solari', 16)], ['c00s/o_' + f], 0, 5, icon='dune:fanion_' + icon),
            Q('war_trusted', ['custom:dune:mat_' + icon], [('dune:solari', 48), rep(10, f)], ['war_first'], 2, 5, icon='dune:mat_' + icon),
            Q('last', ['custom:' + LAST[f]], [('dune:solari', 64), ('dunemm:plasteel_block', 4), rep(10, f)], ['war_trusted'], 4, 7,
              icon=LAST[f], size=1.5),
            Q('war_aim', ['custom:dune:etendard_' + icon], [('dune:solari', 128), ('dunemm:plasteel_block', 8)], ['last'], 6, 7,
              icon='dune:etendard_' + icon, size=1.5)] + path(f)


# Icons of the three acts of each House: its building and its machine (docs/HOUSE_PATHS.md)
PATH_ICONS = {'fremen': (('farmer', 'mechanical_pump'), ('farmer', 'encased_fan'), ('plantation', 'hose_pulley')),
              'atreides': (('cook', 'millstone'), ('hospital', 'mechanical_saw'), ('school', 'mechanical_crafter')),
              'harkonnen': (('miner', 'mechanical_press'), ('smeltery', 'crushing_wheel'), ('blacksmith', 'mechanical_drill')),
              'corrino': (('citizen', 'deployer'), ('university', 'mechanical_press'), ('citizen', 'mechanical_crafter')),
              'smugglers': (('warehouse', 'mechanical_mixer'), ('tavern', 'weighted_ejector'), ('warehouse', 'track_station')),
              'bene_gesserit': (('university', 'millstone'), ('library', 'deployer'), ('school', 'cuckoo_clock'))}


def path(f):
    """Town, force and machines of the three acts, completed by dune_paths.js. Each act needs the whole act before."""
    out, deps = [], ['c00s/o_' + f]
    muster = 'dune:muster_' + ('mercenary' if f == 'bene_gesserit' else f)
    for n, (hut, machine) in enumerate(PATH_ICONS[f]):
        steps = [('town', MC + 'blockhut' + hut, ('create:andesite_alloy', 16 * (n + 1))),
                 ('army', muster, ('dunemm:plasteel_ingot', 2 * (n + 1))),
                 ('make', 'create:' + machine, ('create:brass_ingot', 4 * (n + 1)))]
        for i, (part, icon, gift) in enumerate(steps):
            out.append(Q('p%d_%s' % (n + 1, part), ['custom:' + icon], [('dune:solari', 16 + 8 * n), gift], deps, 2 * i, 9 + 2 * n, icon=icon))
        deps = ['p%d_%s' % (n + 1, part) for part in ('town', 'army', 'make')]
    return out


# (chapter key, icon, [quests])
CH = [
    ('c00s', 'dunemm:crysknife', [
        Q('o_info', ['check'], [], [], 0, 0, icon='dunemm:crysknife', size=1.5),
        # The starting item is given by dune_factions.js with the oath, not here
        Q('o_fremen', ['check'], ['/dune_serment {p} fremen'], [], 2, -5, icon='dune:etendard_fremen', size=1.5),
        Q('o_atreides', ['check'], ['/dune_serment {p} atreides'], [], 2, -3, icon='dune:etendard_atreides', size=1.5),
        Q('o_harkonnen', ['check'], ['/dune_serment {p} harkonnen'], [], 2, -1, icon='dune:etendard_harkonnen', size=1.5),
        Q('o_corrino', ['check'], ['/dune_serment {p} corrino'], [], 2, 1, icon='dune:etendard_corrino', size=1.5),
        Q('o_smugglers', ['check'], ['/dune_serment {p} smugglers'], [], 2, 3, icon='dune:etendard_contrebande', size=1.5),
        Q('o_bene_gesserit', ['check'], ['/dune_serment {p} bene_gesserit'], [], 2, 5, icon='dune:etendard_bene_gesserit', size=1.5),
    ]),
    # Prologue on the home world, completed by dune_homeworld.js. Taking the ship does not wait for the officer.
    ('c00h', 'dune:etendard_atreides', [
        x for i, f in enumerate(['atreides', 'harkonnen', 'corrino', 'bene_gesserit']) for x in (
            Q(f + '_meet', ['custom:dune:etendard_' + f], [('minecraft:bread', 8)], ['c00s/o_' + f], 0, 2 * i),
            Q(f + '_ship', ['custom:dunemm:arrakis_sandstone'], [('dune:solari', 10)], ['c00s/o_' + f], 2, 2 * i))
    ]),
    ('c00', 'dunemm:arrakis_sandstone', [
        Q('wake', [('minecraft:sand', 16)], [('minecraft:bread', 8), ('dunemm:mesquite_planks', 16)], OATHS, 0, 0, any_dep=1),
        Q('tools', [('minecraft:iron_pickaxe', 1)], [('minecraft:torch', 16)], ['wake'], 2, 0),
        Q('shade', [('minecraft:sandstone', 16)], [('dune:literjon', 1)], ['tools'], 4, 0),
        Q('wood', [('minecraft:chest', 1)], [('minecraft:bone_meal', 16)], ['shade'], 6, 0),
    ]),
    ('c01', 'dune:literjon', [
        Q('literjon', [('dune:literjon', 1)], [('minecraft:glass_bottle', 4), ('dunemm:plastic_fibers', 8)], OATHS, 0, 0, any_dep=1),
        Q('cactus', [('minecraft:cactus', 16)], [('minecraft:bucket', 1)], ['literjon'], 2, 0),
        Q('windtrap', [('dune:windtrap', 1)], [('create:fluid_tank', 4)], ['cactus'], 4, 0),
        Q('still', [('minecraft:glass_bottle', 8)], [('minecraft:copper_ingot', 8)], ['literjon'], 2, 2),
        Q('suitfilters', [('dune:wkd_filter', 1)], [('dunemm:plastic_fibers', 4)], ['still'], 2, 4),
        Q('desertplants', [('dune:wkd_grass', 8)], [('minecraft:bone_meal', 8)], ['windtrap'], 4, 4),
        Q('cistern', ['custom:minecraft:water_bucket'], [('dune:literjon', 2)], ['windtrap'], 6, 4, icon='minecraft:water_bucket'),
        Q('suit', [('dunemm:stillsuit_helmet', 1), ('dunemm:stillsuit_chestplate', 1),
                   ('dunemm:stillsuit_leggings', 1), ('dunemm:stillsuit_boots', 1)],
          [('dune:literjon', 2)], ['windtrap', 'still'], 6, 1),
    ]),
    ('c02', 'create:andesite_alloy', [
        Q('alloy', [('create:andesite_alloy', 16)], [('create:cogwheel', 8), ('create:andesite_casing', 4)], [], 0, 0),
        Q('press', [('create:mechanical_press', 1)], [('create:shaft', 16)], ['alloy'], 2, 0),
        Q('pump', [('create:mechanical_pump', 1), ('create:fluid_tank', 2)], [('create:fluid_pipe', 16)], ['press'], 4, 0),
        Q('farm', [('dunemm:farmsand', 16)], [('minecraft:wheat_seeds', 16)], ['pump'], 6, 0),
        Q('suk', ['custom:minecraft:golden_apple'], [('minecraft:golden_apple', 2)], ['press'], 2, 2, icon='minecraft:golden_apple'),
        Q('brass', [('create:brass_ingot', 16)], [('create:electron_tube', 4)], ['press'], 4, 2),
    ]),
    # Completed by dune_first_colony.js, which reads the state of the colony
    ('c025', MC + 'blockhuttownhall', [
        Q('camp', [(MC + 'supplycampdeployer', 1)], [('minecraft:bread', 16)], ['c00/wood'], 0, 0),
        Q('hall', ['custom:' + MC + 'blockhuttownhall'], [('dunemm:mesquite_planks', 32)], ['camp'], 2, 0, size=1.5),
        # the apple and the bow are hard to find in the desert and go into the huts of the next quests
        Q('builder', ['custom:' + MC + 'blockhutbuilder'], [('minecraft:sandstone', 64), ('minecraft:apple', 1)], ['hall'], 4, 0),
        Q('homes', ['custom:' + MC + 'blockhutcitizen'], [('minecraft:torch', 32), ('minecraft:bow', 1)], ['builder'], 6, -1),
        Q('food', ['custom:' + MC + 'blockhutcook'], [('minecraft:bread', 32), ('dune:literjon', 1)], ['builder'], 6, 1),
        Q('guard', ['custom:' + MC + 'blockhutguardtower'], [('minecraft:iron_sword', 1), ('minecraft:shield', 1)], ['homes'], 8, -1),
        Q('town', ['custom:' + MC + 'blockhuttownhall'], [('dune:solari', 32), ('minecraft:iron_ingot', 16)], ['food', 'guard'], 10, 0, size=1.5),
    ]),
    ('c03', 'dunemm:plasteel_ingot', [
        Q('iron', [('minecraft:iron_ingot', 32)], [('create:iron_sheet', 8)], ['c02/brass'], 0, 0),
        Q('plasteel', [('dunemm:plasteel_ingot', 8)], [('dune:plasteel_sheet', 4)], ['iron'], 2, 0),
        Q('armor', [('dunemm:plasteel_chestplate', 1)], [('dunemm:plasteel_sword', 1)], ['plasteel'], 4, -1),
        Q('projector', [('dune:house_shield', 1)], [('dune:plasteel_sheet', 4)], ['shield'], 6, 1),
        Q('cutteray', [('dune:cutteray', 1)], [('createaddition:capacitor', 2)], ['plasteel'], 4, 3),
        Q('solido', [('dune:solido', 1)], [('minecraft:redstone', 16)], ['plasteel'], 2, 3),
        Q('shield', [('dune:holtzman_shield', 1)], [('dune_worms:thumper', 1)], ['plasteel'], 4, 1),
    ]),
    ('c04', 'dunemm:spice', [
        Q('thumper', [('dune_worms:thumper', 1)], [('dune_worms:thumper', 1)], [], 0, 0),
        Q('spice', [('dunemm:spice', 32)], [('dunemm:spiced_ration', 8)], ['thumper'], 2, 0),
        Q('fuel', [('dunemm:spice_fuel', 8)], [('dunemm:spice_lamp', 4)], ['spice'], 4, -1),
        Q('teeth', [('dunemm:wormteeth', 1)], [('dune:maker_hook', 2)], ['spice'], 4, 1),
        Q('spicecoffee', [('dune:spice_coffee', 1)], [('dunemm:spice', 8)], ['spice'], 2, 2),
        Q('hook', [('dune:maker_hook', 2)], [('dunemm:spice_block', 4)], ['teeth'], 6, 1),
    ]),
    ('c045', 'dunemm:emperor_assignment', [
        Q('decree', [('dunemm:spice', 64)], [('dunemm:emperor_assignment', 1), TRIBUTE], [], 0, 0, consume=1, repeat=1, cooldown=DAY),
        Q('s_orni', [('dunemm:spice', 64)], [('dune:schematic_ornithopter', 1)], ['c04/hook'], 2, -1, consume=1, repeat=1),
        Q('s_harv', [('dunemm:spice', 128)], [('dune:schematic_harvester', 1)], ['c04/hook'], 2, 1, consume=1, repeat=1),
        Q('s_carry', [('dunemm:spice_block', 16)], [('dune:schematic_carryall', 1)], ['c04/hook'], 4, 1, consume=1, repeat=1),
        Q('arbiter', ['custom:minecraft:lectern'], [('dune:solari', 16)], ['c04/spice'], 0, 2, icon='minecraft:lectern'),
        Q('ixdamper', [('dune:ix_damper', 1)], [('createaddition:capacitor', 2)], ['arbiter'], 2, 3),
        # Asks for what the deliveries give, not for the deliveries: they are repeatable (see unstable)
        Q('quota1', [('dune:schematic_ornithopter', 1), ('dune:schematic_harvester', 1), ('dune:schematic_carryall', 1),
                     ('dunemm:emperor_assignment', 1)],
          [('dunemm:plasteel_ingot', 16), ('dune:holtzman_shield', 1)], ['c04/hook'], 6, 0),
    ]),
    ('c05', 'aeronautics:smart_propeller', [
        Q('orni', [('aeronautics:smart_propeller', 4), ('simulated:physics_assembler', 1)], [('dunemm:spice_fuel', 16)], [], 0, 0),
        Q('harv', [('offroad:rockcutting_wheel', 2), ('offroad:wheel_mount', 4)], [('dunemm:spice_block', 4)], ['orni'], 2, 0),
        Q('flight', [('aeronautics:adjustable_burner', 1), ('aeronautics:white_envelope', 16), ('simulated:throttle_lever', 1),
                     ('aeronautics:andesite_propeller', 2)], [('minecraft:charcoal', 32)], ['orni'], 0, 2),
        Q('carry', [('aeronautics:white_envelope', 32), ('simulated:rope_winch', 2)], [('dunemm:spice_block', 8)], ['harv'], 4, 0),
    ]),
    ('c06', 'ad_astra:tier_1_rocket', [
        Q('quota2', [('dunemm:spice_block', 32)], [('dunemm:emperor_assignment', 1), ('ad_astra:steel_ingot', 32)], [], 0, 0, consume=1),
        Q('s_guild', [('dunemm:emperor_assignment', 2), ('dunemm:spice_block', 16)], [('dune:schematic_guild', 1)], ['quota2'], 2, 0, consume=1),
        Q('export', [('dunemm:spice', 128)],
          [('dunemm:plasteel_ingot', 8), ('minecraft:diamond', 4), ('ad_astra:steel_ingot', 8), NO_TAX], ['s_guild'], 2, 2, consume=1, repeat=1),
        Q('rocket', [('ad_astra:tier_1_rocket', 1)], [('dunemm:spice_block', 8)], ['s_guild'], 4, 0),
    ]),
    ('cf_fremen', 'dunemm:crysknife', [
        Q('tabr', [('dune:literjon', 4)], [('dunemm:stillsuit_helmet', 1)], ['c00s/o_fremen'], 0, 0),
        Q('rings', [('dune:water_ring', 1)], [('dunemm:spice', 16)], ['tabr'], 2, 0),
        Q('krys', [('dunemm:wormteeth', 2)], [('dunemm:crysknife', 1), rep(5, 'fremen')], ['rings'], 4, 0),
        Q('raid', [('kill:' + MC + 'campbarbarian', 12), ('kill:' + MC + 'camparcherbarbarian', 5)],
          [('dune:maker_hook', 2), rep(10, 'fremen')], ['krys'], 6, -1),
        Q('ride', ['custom:dune:maker_hook'], [('dunemm:spice_block', 4), rep(10, 'fremen')], ['krys'], 6, 1, icon='dune_worms:thumper'),
        Q('sardaukar', [('kill:' + MC + 'campshieldmaiden', 8), ('kill:' + MC + 'campnorsemenchief', 1)],
          [('dune:solari', 32), rep(5, 'fremen')], ['raid'], 8, -2),
        Q('kynes', [('dune:windtrap', 4), ('dunemm:mesquite_sapling', 32), ('dunemm:farmsand', 64)],
          [('dunemm:spice_block', 8)], ['raid', 'ride'], 8, 0),
        Q('muaddib', [('dunemm:spice_block', 16)], [('dunemm:paul_dream_music_disc', 1), rep(20, 'fremen')], ['kynes'], 10, 0, consume=1),
        contract('fremen', 'dune:literjon', 8, 8, ['muaddib'], 12, 0),
        Q('station', ['custom:dune:windtrap'], [('dune:solari', 64), rep(10, 'fremen')], ['ride'], 8, 2, icon='dune:fanion_fremen'),
        Q('harvester', ['custom:dunemm:spice'], [('dune:solari', 48), rep(5, 'fremen')], ['ride'], 6, 3, icon='dunemm:spice'),
        Q('amtal', ['custom:dunemm:crysknife'], [('dune:solari', 32), rep(5, 'fremen')], ['tabr'], 2, 2, icon='dune:water_ring'),
    ] + war('fremen', 'fremen')),
    ('cf_atreides', 'dune:holtzman_shield', [
        Q('arrakeen', [('minecraft:smooth_sandstone', 128), ('dunemm:mesquite_planks', 64)], [('dunemm:plasteel_ingot', 4)],
          ['betrayal'], 0, 0),
        Q('gurney', [('dune:holtzman_shield', 1), ('dunemm:plasteel_sword', 1)], [('dunemm:maula_pistol', 1)], ['arrakeen'], 2, 0),
        Q('hawat', [('kill:' + MC + 'camparcherbarbarian', 6)], [('dunemm:spiced_ration', 16)], ['gurney'], 4, -1),
        Q('duncan', [('dune:literjon', 8)], [rep(15, 'fremen'), ('dune_worms:thumper', 1)], ['gurney'], 4, 1, consume=1),
        Q('yueh', [('kill:' + MC + 'campbarbarian', 10), ('kill:' + MC + 'campshieldmaiden', 5)],
          [('dunemm:plasteel_chestplate', 1)], ['hawat', 'duncan'], 6, 0),
        Q('litany', [('minecraft:lectern', 1), ('minecraft:bookshelf', 4)], [('dunemm:spice_block', 4)], ['yueh'], 8, -1),
        Q('orni', [('aeronautics:smart_propeller', 4)], [('dunemm:spice_fuel', 16), rep(10, 'fremen')], ['yueh'], 8, 1),
        Q('allies', ['check'], [('dune:solari', 16), rep(5, 'fremen')], ['orni'], 10, -1, icon='dune:etendard_fremen'),
        Q('stronghold', [('kill:' + MC + 'campchiefbarbarian', 1)], [('dune:solari', 48), rep(10, 'atreides')], ['orni'], 10, 1),
        contract('atreides', 'dunemm:spice', 64, 96, ['stronghold'], 12, 1),
        Q('orders', ['custom:dune:holtzman_shield'], [('dune:solari', 64), rep(10, 'atreides')], ['orni'], 10, 3, icon='dune:fanion_atreides'),
        Q('home', ['custom:dune:etendard_atreides'], [('dune:solari', 32), rep(5, 'atreides')], ['arrakeen'], 2, 2, icon='minecraft:oak_sapling'),
        Q('harvester', ['custom:dunemm:spice'], [('dune:solari', 48), rep(5, 'atreides')], ['orni'], 8, 3, icon='dunemm:spice'),
        Q('signal', ['custom:minecraft:campfire'], [('dune:solari', 16), ('dune:literjon', 1)], ['c00s/o_atreides'], 0, 2, icon='minecraft:campfire'),
        Q('betrayal', ['custom:minecraft:bundle'], [('dune:literjon', 2), ('dunemm:spiced_ration', 8)], ['signal'], -2, 2, icon='minecraft:bundle'),
        Q('halleck', ['custom:dune:fanion_atreides'], [('dune:solari', 32), rep(5, 'atreides')], ['gurney'], 4, 3, icon='minecraft:note_block'),
    ] + war('atreides', 'atreides')),
    ('cf_harkonnen', 'dunemm:maula_pistol', [
        Q('carthag', [('minecraft:iron_ingot', 64)], [('dunemm:plasteel_ingot', 4)], ['c00s/o_harkonnen'], 0, 0),
        Q('rabban', [('dunemm:spice', 64)], [('dunemm:plasteel_chestplate', 1)], ['carthag'], 2, 0, consume=1),
        Q('piter', [('kill:' + MC + 'camppirate', 6)], [('dunemm:dart', 16)], ['rabban'], 4, -1),
        Q('purge', [('kill:' + MC + 'campmummy', 10)], [('dunemm:spice_tnt', 4)], ['rabban'], 4, 1),
        Q('feyd', [('kill:' + MC + 'campamazonchief', 1)], [('dunemm:plasteel_sword', 1)], ['piter', 'purge'], 6, 0),
        Q('harrow', [('kill:' + MC + 'campamazonspearman', 8)], [('dune:solari', 32), rep(5, 'harkonnen')], ['feyd'], 8, -1),
        Q('harv', [('offroad:rockcutting_wheel', 2)], [('dunemm:spice_block', 8)], ['feyd'], 8, 1),
        Q('giedi', [('dunemm:spice_block', 32)], [('dunemm:plasteel_block', 4), NO_TAX], ['harv'], 10, 1, consume=1),
        contract('harkonnen', 'dunemm:spice', 64, 96, ['giedi'], 12, 1),
        Q('orders', ['custom:dune:fusil_harkonnen'], [('dune:solari', 64), rep(10, 'harkonnen')], ['giedi'], 10, 3, icon='dune:fanion_harkonnen'),
        Q('home', ['custom:dune:etendard_harkonnen'], [('dune:solari', 32), rep(5, 'harkonnen')], ['carthag'], 2, 2, icon='minecraft:coal'),
        Q('quota', ['custom:dunemm:spice'], [('dune:solari', 48), rep(5, 'harkonnen')], ['harv'], 8, 3, icon='dunemm:spice'),
        Q('bunker', ['custom:dune:windtrap'], [('dune:solari', 16), ('dune:literjon', 2)], ['c00s/o_harkonnen'], 0, 2, icon='dune:windtrap'),
        Q('baron', ['custom:dune:etendard_harkonnen'], [('dune:solari', 32), rep(5, 'harkonnen')], ['home'], 4, 3, icon='dune:mat_harkonnen'),
    ] + war('harkonnen', 'harkonnen')),
    ('cf_corrino', 'dune:lame_sardaukar', [
        Q('salusa', [('dune:etendard_corrino', 1)], [('dunemm:plasteel_ingot', 4)], ['c00s/o_corrino'], 0, 0),
        Q('drill', [('dunemm:plasteel_chestplate', 1)], [('dunemm:spiced_ration', 16)], ['salusa'], 2, 0),
        Q('ledger', [('dunemm:spice', 128)], [('dune:solari', 32), rep(10, 'corrino')], ['drill'], 4, 0, consume=1),
        Q('mercy', [('dune:literjon', 8)], [rep(15, 'fremen'), ('dunemm:spice', 32)], ['ledger'], 6, -1, consume=1),
        Q('iron', [('kill:' + MC + 'campmummy', 12)], [rep(10, 'corrino'), ('dunemm:dart', 16)], ['ledger'], 6, 1),
        Q('desert', [('kill:' + MC + 'campamazon', 10), ('kill:' + MC + 'campamazonchief', 1)],
          [('dunemm:plasteel_block', 2)], ['mercy', 'iron'], 8, 0, any_dep=1),
        Q('throne', [('dunemm:spice_block', 16)], [('dune:solari', 64), ('dunemm:plasteel_block', 4)], ['desert'], 10, 0, consume=1),
        contract('corrino', 'dunemm:spice', 64, 96, ['throne'], 12, 0),
        Q('audience', ['custom:dune:etendard_corrino'], [('dune:solari', 32), rep(5, 'corrino')], ['salusa'], 2, 2, icon='dunemm:emperor_assignment'),
        Q('inspect', ['custom:minecraft:spyglass'], [('dune:solari', 48), rep(5, 'corrino')], ['drill'], 4, 2, icon='minecraft:spyglass'),
        Q('fenring', ['custom:minecraft:writable_book'], [('dune:solari', 32), rep(5, 'corrino')], ['audience'], 0, 2, icon='minecraft:writable_book'),
    ] + war('corrino', 'corrino')),
    ('cf_smugglers', 'dune:lame_contrebande', [
        Q('tuek', [('minecraft:barrel', 4)], [('dune:solari', 16)], ['c00s/o_smugglers'], 0, 0),
        Q('run', [('dunemm:spice', 64)], [('dune:solari', 24), rep(5, 'smugglers')], ['tuek'], 2, 0, consume=1),
        Q('water', [('dune:literjon', 4)], [('dunemm:spiced_ration', 16)], ['run'], 4, -1),
        Q('blade', [('dune:lame_contrebande', 1), ('dune:fusil_maula', 1)], [('dunemm:dart', 32)], ['run'], 4, 1),
        Q('raid', [('kill:' + MC + 'campbarbarian', 10)], [('dune:solari', 32), rep(5, 'smugglers')], ['water', 'blade'], 6, 0),
        Q('fremen', [('dune:water_ring', 4)], [rep(15, 'fremen'), ('dunemm:wormteeth', 1)], ['raid'], 8, -1),
        Q('guild', [('dunemm:spice', 128)], [('dune:solari', 64)], ['raid'], 8, 1, consume=1),
        Q('hoard', [('dune:solari', 64)], [('dunemm:plasteel_block', 4), rep(10, 'smugglers')], ['fremen', 'guild'], 10, 0, any_dep=1),
        contract('smugglers', 'dunemm:spice', 64, 112, ['hoard'], 12, 0),
        Q('crate', ['custom:dune:contraband_crate'], [('dune:solari', 64), rep(10, 'smugglers')], ['run'], 2, 3, icon='dune:contraband_crate'),
        Q('run_giedi', ['custom:dune:contraband_crate'], [('dune:solari', 32), rep(5, 'smugglers')], ['crate'], 4, 3, icon='dune:contraband_crate'),
        Q('run_kaitain', ['custom:dune:contraband_crate'], [('dune:solari', 64), rep(5, 'smugglers')], ['run_giedi'], 6, 3, icon='dune:contraband_crate'),
        Q('cargo', ['custom:dunemm:spice'], [('dune:solari', 48), rep(5, 'smugglers')], ['raid'], 8, 3, icon='dunemm:spice'),
        Q('unseen', ['custom:minecraft:barrel'], [('dune:solari', 64), rep(5, 'smugglers')], ['cargo'], 10, 3, icon='minecraft:barrel'),
        Q('staban', ['custom:dune:etendard_contrebande'], [('dune:solari', 32), rep(5, 'smugglers')], ['tuek'], 0, 2, icon='dune:fanion_contrebande'),
    ] + war('smugglers', 'contrebande')),
    ('cf_bene_gesserit', 'minecraft:lectern', [
        Q('chapter', ['check'], [('dune:literjon', 1)], ['c00s/o_bene_gesserit'], 0, 0, icon='dune:etendard_bene_gesserit'),
        Q('litany', [('minecraft:lectern', 1), ('minecraft:bookshelf', 4)], [('dunemm:spiced_ration', 16)], ['chapter'], 2, 0),
        Q('weirding', [('dune:lame_kindjal', 1)], [('dunemm:dart', 16), rep(5, 'bene_gesserit')], ['litany'], 4, -1),
        Q('protectiva', [('minecraft:lantern', 8)], [rep(5, 'fremen'), ('dunemm:spice', 16)], ['litany'], 4, 1),
        Q('gom', [('dunemm:dart', 1)], [rep(10, 'bene_gesserit'), ('dune:solari', 24)], ['weirding', 'protectiva'], 6, 0),
        Q('loyalty', [('dunemm:spice', 64)], [rep(15, 'bene_gesserit'), ('dune:solari', 32)], ['gom'], 8, -1, consume=1),
        Q('heart', [('dune:literjon', 8)], [rep(15, 'fremen'), ('dunemm:wormteeth', 1)], ['gom'], 8, 1, consume=1),
        Q('agony', [('dunemm:spice_block', 8)], [('dunemm:plasteel_block', 2), rep(10, 'bene_gesserit')],
          ['loyalty', 'heart'], 10, 0, consume=1, any_dep=1),
        contract('bene_gesserit', 'dunemm:spice', 32, 48, ['agony'], 12, 0),
        Q('truthsayer', ['custom:dune:etendard_bene_gesserit'], [('dune:solari', 32), rep(5, 'bene_gesserit')], ['chapter'], 2, 2, icon='minecraft:writable_book'),
        Q('trance', ['custom:dunemm:spiced_ration'], [('dune:solari', 48), rep(5, 'bene_gesserit')], ['litany'], 4, 3, icon='dunemm:spiced_ration'),
        Q('webs', ['custom:minecraft:cobweb'], [('dune:solari', 48), rep(5, 'bene_gesserit')], ['gom'], 6, 2, icon='minecraft:cobweb'),
        Q('signs', ['custom:minecraft:book'], [('dune:solari', 16), ('dunemm:spiced_ration', 4)], ['c00s/o_bene_gesserit'], 0, 2, icon='minecraft:book'),
        Q('mohiam', ['custom:dune:etendard_bene_gesserit'], [('dune:solari', 32), rep(5, 'bene_gesserit')], ['chapter'], -2, 0, icon='dune:fanion_bene_gesserit'),
    ] + war('bene_gesserit', 'bene_gesserit')),
    # side chapter (the chapter and quest keys are kept for existing saves)
    ('c07', 'minecraft:calcite', [
        Q('d_eye', [('minecraft:calcite', 32)], [('dune:literjon', 2), ('minecraft:torch', 32)], ['c03/armor'], 0, 0),
        Q('d_brush', [('minecraft:packed_ice', 16)], [('dunemm:spiced_ration', 8)], ['d_eye'], 2, 0),
        Q('d_neck', [('dunemm:spice_lamp', 8)], [('dune:holtzman_shield', 1)], ['d_brush'], 4, 0),
        Q('d_boss', ['custom:dunemm:crysknife'], [('dunemm:spice_block', 4), ('dune:solari', 32)], ['d_neck'], 6, 0, icon='dunemm:crysknife'),
        Q('paracompass', [('dune:wkd_paracompass', 1)], [('minecraft:torch', 16)], ['d_eye'], 0, 2),
        Q('baradye', [('dune:baradye_pistol', 1)], [('minecraft:orange_dye', 16)], ['d_eye'], 2, 2),
        Q('waterbarrier', [('dune:water_gauge', 1)], [('create:fluid_pipe', 16)], ['d_eye'], 4, 2),
        Q('shielddecoy', [('dune:shield_decoy', 1)], [('minecraft:copper_ingot', 16)], ['c03/shield'], 6, 2),
        Q('d_relic', [('dune:water_ring', 8)], [('dunemm:spice', 64), ('dune:solari', 32)], ['d_boss'], 8, 0),
    ]),
    ('c08', 'minecraft:spyglass', [
        Q('scout', [('minecraft:spyglass', 1)], [('dunemm:spiced_ration', 8)],
          ['c00s/o_' + f for f in FACTIONS], 0, 0, any_dep=1),
        Q('clear', ['custom:dune:lame_harkonnen'], [('dunemm:plasteel_ingot', 8)], ['scout'], 2, 0, icon='dune:lame_harkonnen'),
        Q('front', ['custom:dune:command_baton'], [('dune:solari', 32)], OATHS, 6, 0, any_dep=1, icon='dune:command_baton'),
        Q('veteran', ['custom:dune:command_baton'], [('dune:literjon', 1), ('dunemm:spiced_ration', 8)], ['front'], 8, 0,
          icon='dune:command_baton'),
        Q('seeker', [('dune:seeker_captured', 1)], [('dunemm:spiced_ration', 8)], ['scout'], 0, 2),
        Q('envoys', ['custom:dune:solari'], [('dune:literjon', 2), ('dune:solari', 16)], ['clear'], 4, 0, icon='dune:solari'),
    ]),
    ('c09', 'minecraft:compass', [
        Q('depart', [('dune:literjon', 8), ('minecraft:compass', 1)], [('dunemm:spiced_ration', 16)], ['c06/s_guild'], 0, 0),
        Q('caladan', ['place:dune:caladan_places'], [('dune:solari', 32)], ['depart'], 2, -1),
        Q('giedi', ['place:dune:giedi_places'], [('dune:solari', 32)], ['depart'], 2, 1),
        Q('salusa', ['place:dune:salusa_places'], [('dune:solari', 64)], ['depart'], 2, -3),
        Q('wallach', ['place:dune:wallach_places'], [('dune:solari', 64)], ['depart'], 2, 3),
        Q('home', [('dunemm:spice_block', 8)], [('dunemm:plasteel_block', 4)], ['caladan', 'giedi'], 4, 0, consume=1),
    ]),
    ('c11', 'dune_vehicles:sandbike', [
        Q('rubber', [('minecraft:dried_kelp_block', 4)], [('create:precision_mechanism', 1)], ['c03/plasteel'], 0, 0),
        Q('sandbike', [('dune_vehicles:sandbike', 1)], [('dune_vehicles:seed_oil_can', 2), ('dunemm:spiced_ration', 8)], ['rubber'], 2, 0),
        Q('buggy', [('dune_vehicles:buggy', 1)], [('dune_vehicles:seed_oil_can', 4), ('dune:literjon', 2)], ['sandbike'], 4, -1),
        Q('kulon', ['custom:minecraft:lead'], [('dune:literjon', 1)], ['c04/spice'], 0, 2, icon='minecraft:lead'),
        Q('ornithopter', [('dune_ships:ship_kit=scout', 1)], [('dunemm:spice', 16), ('dune:solari', 32)], ['sandbike'], 4, 1),
        Q('shuttle', [('dune_ships:ship_kit=shuttle', 1)], [('dune_vehicles:seed_oil_can', 4), ('dunemm:spiced_ration', 8)], ['sandbike'], 4, 3),
    ]),
    ('c10', 'dunemm:spice_block', [
        Q('gather', ['check'], [('dune:solari', 64)],
          ['cf_fremen/muaddib', 'cf_atreides/orni', 'cf_harkonnen/giedi', 'cf_corrino/throne',
           'cf_smugglers/hoard', 'cf_bene_gesserit/agony'], 0, 0, any_dep=1, icon='dunemm:spice_block'),
        Q('chronicle', [('dunemm:spice_block', 32)], [('dune:solari', 128), ('dunemm:paul_dream_music_disc', 1)],
          ['gather', 'c09/home', 'reign'], 2, 0, consume=1),
        Q('reign', ['check'], [('dune:solari', 32)], ['cf_%s/war_aim' % f for f in FACTIONS], 0, -2, any_dep=1, icon='dune:etendard_fremen'),
        Q('warden', ['custom:dune:holtzman_shield'], [('dune:solari', 64), '/dune_style {p} muaddib'], ['gather'], 0, 2, icon='dune:lame_kindjal'),
    ]),
]

# chapters whose first quest states its own dependencies; the others follow the previous chapter
NOCHAIN = {'c00', 'c00s', 'c01', 'c07', 'c08', 'c09', 'c10', 'c11'} | {'cf_' + f for f in FACTIONS}


def chain():
    for i, (ck, _, quests) in enumerate(CH):
        if ck not in NOCHAIN and not quests[0]['deps']:
            prev_key, _, prev_quests = CH[i - 1]
            quests[0]['deps'] = [prev_key + '/' + prev_quests[-1]['key']]


chain()


def q(x):
    return '"' + x.replace('\\', '\\\\').replace('"', '\\"') + '"'


def stack(item, count=1):
    if '=' in item:  # the kit of one ship: the ship is a component of the item
        item, ship = item.split('=')
        return '{ components: { "dune_ships:ship": "dune_ships:%s" }, count: %d, id: %s }' % (ship, count, q(item))
    return '{ count: %d, id: %s }' % (count, q(item))


def task(tid, spec, consume):
    if spec == 'check':
        return '{ id: "%s", type: "checkmark" }' % tid
    if isinstance(spec, str) and spec.startswith('custom:'):  # completed by a script, which knows the task id
        return '{ icon: %s, id: "%s", type: "custom" }' % (stack(spec[7:]), tid)
    if isinstance(spec, str) and spec.startswith('place:'):  # a tag of data/dune/tags/worldgen/structure
        return '{ id: "%s", structure: %s, type: "structure" }' % (tid, q('#' + spec[6:]))
    if isinstance(spec, str):  # 'dim:<dimension>'
        return '{ dimension: %s, id: "%s", type: "dimension" }' % (q(spec[4:]), tid)
    what, n = spec
    if what.startswith('kill:'):
        return '{ entity: %s, id: "%s", type: "kill", value: %dL }' % (q(what[5:]), tid, n)
    # the amount belongs to the task, not to the item stack
    return '{ %s%sid: "%s", item: %s, %stype: "item" }' % (
        'consume_items: true, ' if consume else '', 'count: %dL, ' % n if n > 1 else '', tid, stack(what),
        'match_components: "fuzzy", ' if '=' in what else '')


# A command reward would show a command block; give it the banner of its House instead.
FLAG = {'smugglers': 'contrebande'}


def reward_icon(command):
    words = command.split()
    if words[0] == '/dune_serment':
        return 'dune:etendard_' + FLAG.get(words[2], words[2])
    if words[0] == '/dune_rep':
        return 'dune:fanion_' + FLAG.get(words[3], words[3])
    if words[0] == '/dune_style':
        return 'minecraft:chiseled_sandstone'
    return 'dune:solari'


TRIBUTE_PAID = {
    'en_us': 'Tribute paid', 'fr_fr': 'Tribut payé', 'de_de': 'Tribut bezahlt',
    'es_es': 'Tributo pagado', 'it_it': 'Tributo pagato', 'pl_pl': 'Trybut zapłacony',
    'pt_br': 'Tributo pago', 'ru_ru': 'Дань уплачена', 'ja_jp': '貢納済み',
    'ko_kr': '공물 납부 완료', 'zh_cn': '贡赋已缴',
}


def reward_title(command, locale):
    """Reward names reuse the House names already translated in the dune language files."""
    names = {}
    for path in glob.glob(os.path.join(ROOT, 'server/kubejs/assets/dune*/lang', locale + '.json')):
        with io.open(path, encoding='utf-8') as f:
            names.update(json.load(f))
    words = command.split()
    if words[0] == '/dune_pot':
        return names['dune.pot.reward'] % words[2]
    if words[0] == '/dune_serment':
        oath = names['dune.rep.header_oath'].strip('\u2500 ').split(' \u2014 ', 1)[1]
        return oath[0].upper() + oath[1:] % names['dune.house.' + words[2]]
    if words[0] == '/dune_rep':
        return '%s +%s (%s)' % (names['dune.house.' + words[3]], words[2], names['dune.rep.header'].strip('\u2500 '))
    if words[0] == '/dune_style':
        return names['dune.style.%s_reward' % words[2]]
    return TRIBUTE_PAID[locale]


def reward(rid, spec, repeat=None):
    if isinstance(spec, str):
        return '{ command: %s, icon: %s, id: "%s", permission_level: 2, silent: true, type: "command" }' % (
            q(spec), stack(reward_icon(spec)), rid)
    item, n = spec
    # Money is a pot for the team (dune_pot.js). A quest claimed by each member pays each their share; a contract
    # is claimed once, so it pays every share at once
    if item == 'dune:solari':
        command = '/dune_pot_team {p} %d' % n if repeat else '/dune_pot {p} %d' % n
        return '{ command: %s, icon: %s, id: "%s", permission_level: 2, silent: true, %stype: "command" }' % (
            q(command), stack(reward_icon(command)), rid, 'team_reward: true, ' if repeat else '')
    # The book takes spice once per team, so it gives spice back once per team: with one claim
    # for each player, four friends got back more than the main line asks for (docs/BALANCE.md)
    team = 'team_reward: true, ' if repeat or item in TEAM_REWARDS else ''
    return '{ %sid: "%s", item: %s, %stype: "item" }' % ('count: %d, ' % n if n > 1 else '', rid, stack(item), team)


def array(entries):
    return '[' + ''.join('\n\t\t\t\t' + e for e in entries) + '\n\t\t\t]' if entries else '[ ]'


def quest_snbt(ck, d):
    qk, fl = d['key'], d['flags']
    deps = [quest_id(*k.split('/')) if '/' in k else quest_id(ck, k) for k in d['deps']]
    lines = []
    if fl.get('repeat'):
        lines.append('can_repeat: true')
    lines.append('dependencies: [%s]' % ', '.join(q(x) for x in deps))
    if fl.get('any_dep'):
        lines.append('dependency_requirement: "one_completed"')
    if fl.get('icon'):
        lines.append('icon: %s' % stack(fl['icon']))
    lines.append('id: "%s"' % quest_id(ck, qk))
    lines.append('rewards: ' + array([reward(sub_id(ck, qk, 'rewards', i), r, fl.get('repeat')) for i, r in enumerate(d['rewards'])]))
    if fl.get('cooldown'):
        lines.append('repeat_cooldown: %d' % fl['cooldown'])
    if fl.get('size'):
        lines.append('size: %.1fd' % fl['size'])
    lines.append('tasks: ' + array([task(sub_id(ck, qk, 'tasks', i), t, fl.get('consume')) for i, t in enumerate(d['tasks'])]))
    lines.append('x: %.1fd' % d['x'])
    lines.append('y: %.1fd' % d['y'])
    return '\t\t{\n' + ''.join('\t\t\t%s\n' % x for x in lines) + '\t\t}\n'


def chapter_snbt(order, ck, icon, quests):
    head = ('{\n\tdefault_hide_dependency_lines: false\n\tdefault_quest_shape: ""\n\tfilename: "%s"\n\tgroup: ""\n'
            '\ticon: { id: %s }\n\tid: "%s"\n\timages: [ ]\n\torder_index: %d\n\tquest_links: [ ]\n\tquests: [\n'
            % (ck, q(icon), chapter_id(ck), order))
    return head + ''.join(quest_snbt(ck, d) for d in quests) + '\t]\n}\n'


def lang_snbt(text, locale):
    lines = []
    for ck, _, quests in CH:
        lines.append('\tchapter.%s.title: %s' % (chapter_id(ck), q(text[ck])))
        if ck + '/subtitle' in text:  # the mod reads a list here
            lines.append('\tchapter.%s.chapter_subtitle: [%s]' % (chapter_id(ck), q(text[ck + '/subtitle'])))
        for d in quests:
            title, desc = text[ck + '/' + d['key']]
            qid = quest_id(ck, d['key'])
            lines.append('\tquest.%s.quest_desc: [%s]' % (qid, ', '.join(q(x) for x in ([desc] if isinstance(desc, str) else desc))))
            lines.append('\tquest.%s.title: %s' % (qid, q(title)))
            if ck + '/' + d['key'] + '/task' in text:  # shown on the first task
                lines.append('\ttask.%s.title: %s' % (sub_id(ck, d['key'], 'tasks', 0), q(text[ck + '/' + d['key'] + '/task'])))
            for i, spec in enumerate(d['rewards']):
                if isinstance(spec, str) or spec[0] == 'dune:solari':
                    title = reward_title(spec if isinstance(spec, str) else '/dune_pot {p} %d' % spec[1], locale)
                    lines.append('\treward.%s.title: %s' % (sub_id(ck, d['key'], 'rewards', i), q(title)))
    return '{\n' + '\n'.join(sorted(lines)) + '\n}\n'


def write(path, body):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with io.open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(body)


def load_texts():
    texts = {}
    for path in sorted(glob.glob(os.path.join(TEXT, '*.json'))):
        with io.open(path, encoding='utf-8') as f:
            texts[os.path.basename(path)[:-5]] = json.load(f)
    return texts


def check(files):
    """Names of the files on disk that this script would change, add or remove."""
    bad = []
    for out in OUTS:
        found = {os.path.relpath(p, out).replace(os.sep, '/') for d in ('chapters', 'lang')
                 for p in glob.glob(os.path.join(out, d, '*.snbt'))}
        for name in sorted(found | set(files)):
            body = None
            if name in found:
                with io.open(os.path.join(out, name), encoding='utf-8') as f:
                    body = f.read()
            if body != files.get(name):
                bad.append(os.path.relpath(os.path.join(out, name), ROOT).replace(os.sep, '/'))
    return bad


def orphans():
    """Custom tasks that no server script completes: a quest nobody could finish."""
    code = ''
    for path in glob.glob(os.path.join(ROOT, 'server/kubejs/server_scripts/*.js')):
        with io.open(path, encoding='utf-8') as f:
            code += f.read()
    return [ck + '/' + d['key'] for ck, _, quests in CH for d in quests for i, t in enumerate(d['tasks'])
            if isinstance(t, str) and t.startswith('custom:') and sub_id(ck, d['key'], 'tasks', i) not in code]


def unstable():
    """Quests that wait for a repeatable one. Claiming its reward resets it, and closes them again."""
    again = {ck + '/' + d['key'] for ck, _, quests in CH for d in quests if d['flags'].get('repeat')}
    return [ck + '/' + d['key'] for ck, _, quests in CH for d in quests
            if again & {k if '/' in k else ck + '/' + k for k in d['deps']}]


def main():
    closed = unstable()
    if closed:
        sys.exit('these quests depend on a repeatable quest: ' + ', '.join(closed))
    lost = orphans()
    if lost:
        sys.exit('no server script completes: ' + ', '.join(lost))
    texts = load_texts()
    files = {'chapters/%s.snbt' % ck: chapter_snbt(i, ck, icon, quests) for i, (ck, icon, quests) in enumerate(CH)}
    files.update({'lang/%s.snbt' % locale: lang_snbt(text, locale) for locale, text in texts.items()})
    if '--check' in sys.argv:
        bad = check(files)
        for name in bad:
            print('%s differs from tools/build_quests.py: edit the script and tools/quest_text, then run it' % name)
        return 1 if bad else 0
    for out in OUTS:
        for old in glob.glob(os.path.join(out, 'chapters/*.snbt')):
            os.remove(old)
        for name, body in files.items():
            write(os.path.join(out, name), body)
    print('chapters %d, quests %d, locales %d' % (len(CH), sum(len(c[2]) for c in CH), len(texts)))


if __name__ == '__main__':
    sys.exit(main())
