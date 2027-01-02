#!/usr/bin/env python3
"""Economy model: prices are read in the code, play habits are the assumptions below.

    python tools/balance_model.py            tables
    python tools/balance_model.py --check    exit code 1 when a rule of docs/BALANCE.md is broken
    python tools/balance_model.py --root DIR the same tables for another checkout (before / after)

Nothing here was measured in play. After an evening, put the numbers seen in ASSUME and run it again.
"""
import importlib.util, json, os, re, subprocess, sys

ASSUME = {
    # One worker, spice per hour. 'share' is how much each extra player adds (1 = as much as the first).
    # Section 2.2 of docs/GAMEPLAY_DESIGN.md, estimates.
    'spice': {                    #  early  mid  late
        'blows':     {'rate': (100, 200, 200), 'share': 0.5},   # ceil(n/2) blows; no crushing at first
        'veins':     {'rate': (40, 80, 80), 'share': 0.5},
        'harvester': {'rate': (0, 0, 60), 'share': 0.0},        # one machine for the whole group
        'loot':      {'rate': (10, 20, 20), 'share': 0.5},
    },
    # Solari per hour that are not sold spice
    'city_orders_per_hour': 1.0,  # one per officer and per 20 min day at most: 3 is the ceiling
    'camps_per_hour': 0.5,
    'war_orders_per_hour': 1.5,   # one per 20 min of play at most: 3 is the ceiling
    'rides_per_hour': 1.5,        # Fremen
    'smuggler_runs_per_hour': 0.5,
    # Value of goods in spice, when no caravan sells them
    'spice_value': {'dunemm:spice_block': 9, 'dunemm:plasteel_block': 27, 'minecraft:paper': 0.1, 'minecraft:gunpowder': 0.7, 'dune:literjon_craft': 0.5},
    # Hours of play to afford a big item (calculated, not measured; the ledger will give real numbers)
    'spice_sold': 1 / 3,          # share of the spice dug that is sold, the rest goes to tributes, quests and goods
    'other_solari': (125, 2.5),   # per hour besides spice, one player (BALANCE.md: 100 to 151), and how much four bring
    'phase_ends': (10, 25),       # hours: end of the early and of the middle game
    'set_aside': 0.5,             # share of the income put toward one big purchase
    'start_rep': 15,              # after the oath and the first story steps
}
HOUSES = ['atreides', 'corrino', 'harkonnen', 'smugglers', 'bene_gesserit', 'fremen']
MAIN = [('c045', 'decree s_orni s_harv s_carry'), ('c06', 'quota2 s_guild'), ('c09', 'home'), ('c10', 'chronicle')]

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if '--root' in sys.argv:
    root = os.path.abspath(sys.argv[sys.argv.index('--root') + 1])
JS = lambda n: open(os.path.join(root, 'server/kubejs/server_scripts', n + '.js'), encoding='utf8').read()


def num(text, pattern):
    m = re.search(pattern, text)
    if not m:
        sys.exit('balance_model: not found in the code: ' + pattern)
    return float(m.group(1))


def read():
    spec = importlib.util.spec_from_file_location('build_quests', os.path.join(root, 'tools/build_quests.py'))
    book = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(book)
    v = {'book': book, 'quests': {ck + '/' + x['key']: x for ck, _, qs in book.CH for x in qs}}
    fac, eng, war, city = JS('dune_factions'), JS('dune_war_engine'), JS('dune_war'), JS('dune_arrakeen')
    # solari per spice at a caravan: the price follows the war (WAR_PRICES), tables use the normal one
    prices = {k: (int(a) / 4, int(b) / 4) for k, a, b in re.findall(r'(cheap|normal|dear): \{ sell: (\d+), buy: (\d+) \}', eng)}
    if len(prices) != 3:
        sys.exit('balance_model: WAR_PRICES not found in the code')
    v['caravan_sell'], v['caravan_buy'] = prices['normal']
    v['sell_max'] = max(p[0] for p in prices.values())
    v['buy_min'] = min(p[1] for p in prices.values())
    common, own = fac.split('// Off-world imports')[1].split("if (f == 'fremen')")
    offer = r"o\((\d+), '([\w:]+)', (\d+)"
    # the caravans ask solari, never spice (docs/SPICE_PAYMENTS.md): both lists are solari for one item
    v['goods'] = {i: int(a) / int(n) for a, i, n in re.findall(offer, common)}
    v['own_goods'] = [(i, int(a) / int(n)) for a, i, n in re.findall(offer, own.split('return list')[0])]
    v['tribute'] = {h: int(num(JS('dune_houses'), h + r': \{ hp.*?tribute: (\d+)')) for h in HOUSES}
    v['days'] = num(JS('dune_difficulty'), r'standard:.*?days: (\d+)')
    v['war_spice'], v['war_bribe'] = num(eng, r'WAR_SPICE = (\d+)'), num(eng, r'WAR_BRIBE = (\d+)')
    gives = [x for x in re.findall(r"Item\.of\('dune:solari', (\w+)\)", war) if x != '64']
    pay = [float(x) if x.isdigit() else num(eng, r'const %s = (\d+)' % x) for x in gives]
    v['war_obey'], v['war_sell'] = pay[0], pay[1]
    v['supply'] = {h: (i, int(n)) for h, i, n in re.findall(r"(\w+): \['([\w:]+)', (\d+)\]", eng.split('WAR_SUPPLY = ')[1].split('}')[0])}
    v['city_pay'] = {c: [int(x) for x in re.findall(r'pay: (\d+)', city.split('  %s: {' % c)[1].split(']\n')[0])]
                     for c in ('arrakeen', 'carthag', 'ecological_station')}
    v['loot'] = json.load(open(os.path.join(root, 'server/kubejs/data/dune/loot_table/entities/sardaukar.json'), encoding='utf8'))
    npc = open(os.path.join(root, 'server/kubejs/data/dune_peuples/easy_npc/preset/humanoid/choam_factor.npc.snbt'), encoding='utf8').read()
    v['choam'] = {}
    for n, i, m, o in re.findall(r'buy:\{count:(\d+),id:"([\w:]+)"\}.*?sell:\{count:(\d+),id:"([\w:]+)"\}', npc, re.S):
        if i == 'dune:solari':
            v['choam'][o] = int(n) / int(m)
        elif i == 'dunemm:spice':
            v['choam_sell'] = int(m) / int(n)
    return v


def spice_of(v, item, n=1):
    worth = ASSUME['spice_value'].get(item, 1 if item == 'dunemm:spice' else v['goods'][item] / v['caravan_sell'] if item in v['goods'] else None)
    if worth is None and item in v['choam']:
        worth = v['choam'][item] / v['caravan_sell']
    return (worth or 0) * n


def raw(v, items):
    """spice and spice blocks only"""
    return sum(n * {'dunemm:spice': 1, 'dunemm:spice_block': 9}.get(i, 0) for i, n in (x for x in items if isinstance(x, tuple)))


def rate(phase, players):
    return sum(s['rate'][phase] * (1 + s['share'] * (players - 1)) for s in ASSUME['spice'].values())


def house_story(v, h):
    out = back = rep = 0
    for k, x in v['quests'].items():
        if k.startswith('cf_%s/' % h) and x['key'] != 'contract' and not x['key'].startswith('war_'):
            out += raw(v, x['tasks']) if x['flags'].get('consume') else 0
            back += raw(v, x['rewards'])
            rep += sum(int(r.split()[2]) for r in x['rewards'] if isinstance(r, str) and r.startswith('/dune_rep') and r.endswith(' ' + h))
    return out, back, rep


def order_cost(v, h):
    """mean cost in solari of an order that is not a fight"""
    item, n = v['supply'][h]
    # in goods bought at the cheapest place
    each = min([p for p in (v['choam'].get(item), v['goods'].get(item, 1e9),
                            spice_of(v, item) * v['caravan_sell'] or None) if p], default=0)
    return {'spice': v['war_spice'] * v['caravan_sell'], 'supply': each * n, 'sister': v['war_bribe'] if h == 'bene_gesserit' else 0}


def raid(v, men):
    total = 0
    for pool in v['loot']['pools'][:2]:
        e = pool['entries'][0]
        c = e['functions'][0]['count']
        total += spice_of(v, e['name'], (c['min'] + c['max']) / 2)
    return total * men


WAR_JS = r"""
const fs=require('fs'),vm=require('vm'),c=vm.createContext({Math,Object,JSON})
vm.runInContext(fs.readFileSync(process.argv[1],'utf8')+';this.W={warNew,warTurn,warOrder,warObey,WAR_KEYS}',c)
const W=c.W,out={},rng=s=>()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}
for(const n of [1,4])for(const h of W.WAR_KEYS){const l=[],m=[];for(let g=1;g<=60;g++){const r=rng(g*7919),st=W.warNew();let d=0,w='',e=0
while(w!=h&&d<900){d++;for(let i=0;i<n;i++)if(r()<+process.argv[2])W.warObey(st,h,W.warOrder(st,h,r),n)
w=W.warTurn(st,r);if(!e&&(w==h||st.aim[h]>=+process.argv[3]))e=d}l.push(d);m.push(e||d)}
out[h+n]=l.sort((a,b)=>a-b)[30]/3;out[h+n+'act']=m.sort((a,b)=>a-b)[30]/3}
console.log(JSON.stringify(out))"""


def act_gauge():
    """gauge that opens the last act of a House"""
    with open(os.path.join(root, 'server/kubejs/server_scripts/dune_acts.js'), encoding='utf-8') as f:
        return re.search(r'const ACT_GAUGE = (\d+)', f.read()).group(1)


def war_hours():
    engine = os.path.join(root, 'server/kubejs/server_scripts/dune_war_engine.js')
    try:
        r = subprocess.run(['node', '-e', WAR_JS, engine, str(ASSUME['war_orders_per_hour'] / 3), act_gauge()], capture_output=True, text=True)
        return json.loads(r.stdout)
    except (OSError, ValueError):
        return {}


# item, the file and pattern that give its price, and the hour it should be affordable at.
# 'decided': notes of the owner; 'guess': only a proposal.
BIG = [
    ('town hall (first colony)', 'dune_found', r'const FND = \{[^}]*?price: (\d+)', 5, 'decided'),
    ('sandbike', 'dune_factions', r"'dune:solari', (\d+)\], null, 'dune_vehicles:sandbike'", 3, 'guess'),
    ('ground car plan', 'dune_groundcars', r"'dune:solari', (\d+)\], null, 'dune:schematic_groundcar'", 6, 'guess'),
    ('ornithopter plan (small ship)', 'dune_factions', r"'dune:solari', (\d+)\], \['dune:solari', (\d+)\], 'dune:schematic_ornithopter'", 6, 'decided'),
    ('shuttle plan, one player', 'dune_shuttle_engine', r'const SHT = \{[^}]*?solo: (\d+)', 6, 'guess'),
    ('shuttle plan, team of four', 'dune_shuttle_engine', r'const SHT = \{[^}]*?full: (\d+)', 6, 'guess'),
    ('suspensor sled plan', 'dune_sled', r"'dune:solari', (\d+)\], \['dune:solari', (\d+)\], 'dune:schematic_suspsled'", 9, 'guess'),
    ('suspensor scarab plan', 'dune_scarab', r"'dune:solari', (\d+)\], \['dune:solari', (\d+)\], 'dune:schematic_suspscarab'", 14, 'guess'),
    ('rare plan, 3 fragments', 'dune_plans_engine', r'PLAN_PRICE = \{[^}]*?solari: (\d+)', 15, 'guess'),
    ('family atomics', 'dune_atomics', r'const ATOMIC = \{ price: (\d+)', 40, 'decided'),
]
POCKET = 36 * 64   # coins an inventory holds; a merchant offer takes two stacks at most


def income(v, phase, players):
    base, four = ASSUME['other_solari']
    other = base * (1 + (four - 1) * (players - 1) / 3)
    return other + rate(phase, players) * ASSUME['spice_sold'] * v['caravan_sell']


def phases():
    ends = list(ASSUME['phase_ends'])
    return zip(range(3), [0] + ends, ends + [1e9])


def earned(v, hours, players):
    return sum(max(0, min(hours, end) - start) * income(v, i, players) for i, start, end in phases())


def hours_for(v, price, players):
    need = price / ASSUME['set_aside']
    for i, start, end in phases():
        step = (end - start) * income(v, i, players)
        if need <= step:
            return start + need / income(v, i, players)
        need -= step


def big_price(name, file, pattern):
    m = re.search(pattern, JS(file))
    if not m:
        sys.exit('balance_model: price not found in the code: ' + name)
    n = sum(int(x) for x in m.groups())
    return 3 * n if 'fragments' in name else n


def afford(v):
    print('\nHOURS OF PLAY TO AFFORD A BIG ITEM  (calculated, not measured)')
    print('  solari per hour, early / middle / late:  one player %s, four %s' % tuple(
        '/'.join('%d' % income(v, i, n) for i in range(3)) for n in (1, 4)))
    print('  %-30s %6s %8s %8s %7s %16s %16s' % ('item', 'price', 'h solo', 'h four', 'target', 'price for solo', 'price for four'))
    for name, file, pattern, target, how in BIG:
        price = big_price(name, file, pattern)
        want = [int(round(earned(v, target, n) * ASSUME['set_aside'], -2)) for n in (1, 4)]
        mark = '  over one inventory' if want[0] > POCKET else ''
        print('  %-30s %6d %8.1f %8.1f %4d h%s %16d %16d%s' % (name, price, hours_for(v, price, 1), hours_for(v, price, 4),
              target, ' ' if how == 'decided' else '?', want[0], want[1], mark))
    print('  target with ?: a proposal, not decided. One inventory holds %d solari.' % POCKET)


def main():
    v, bad = read(), []
    q = v['quests']
    rule = lambda ok, text: None if ok else bad.append(text)

    print('INCOME PER HOUR (group)        early    mid   late')
    for n in (1, 4, 5):
        s = [rate(i, n) for i in range(3)]
        print('  spice, %d player(s)         %6d %6d %6d' % (n, *s))
    towns = {h: (['carthag'] if h in ('harkonnen', 'corrino') else ['arrakeen', 'ecological_station']) for h in HOUSES}
    towns['bene_gesserit'] = ['arrakeen', 'carthag', 'ecological_station']

    team = getattr(v['book'], 'TEAM_REWARDS', ())
    each = 1 if 'dunemm:spice_block' in team else 4  # claims of a spice block reward in a team of four
    print('\nMAIN LINE, spice taken by the team        taken  given back x1   x4')
    clock = {1: 0.0, 4: 0.0}
    total = 0
    phases = {'c045': 1, 'c06': 2, 'c09': 2, 'c10': 2}
    for ck, keys in MAIN:
        cost = sum(raw(v, q[ck + '/' + k]['tasks']) for k in keys.split())
        gift = sum(raw(v, x['rewards']) for k, x in q.items() if k.startswith({'c045': 'c04/', 'c06': 'c05/', 'c09': 'c06/', 'c10': 'c09/'}[ck]))
        total += cost
        for n in clock:
            clock[n] += max(0, cost - gift * (each if n > 1 else 1)) / rate(phases[ck], n)
        print('  %-5s %33d %14d %4d   hours of spice so far: solo %.1f, four %.1f' % (ck, cost, gift, gift * each, clock[1], clock[4]))
    print('  total %33d   share of the target: solo %d %% of 30 h, four %d %% of 20 h' % (total, clock[1] / .30, clock[4] / .20))
    taxes = {n: goal / (v['days'] / 3) * 64 / rate(2, n) for n, goal in ((1, 30), (4, 20))}
    print('  with a tribute of 64 on time          solo %d %%, four %d %%' % ((clock[1] + taxes[1]) / .30, (clock[4] + taxes[4]) / .20))
    rule((clock[1] + taxes[1]) / 30 <= 0.25, 'one hour in four or more goes to digging spice for the book and the tribute')
    # lot tribute_debt: the price follows the town (TBT, dune_tribute_engine.js). Town of the main line: 25 citizens, hall of level 2
    t = {k: num(JS('dune_tribute_engine'), r'\n  %s: ([\d.]+),' % k) for k in ('people', 'hall', 'most')}
    for name, people, hall in (('25 citizens, hall 2', 25, 2), ('50 citizens, hall 3', 50, 3), ('the most it asks', 9999, 5)):
        grown = min(t['most'], 1 + people / t['people'] + t['hall'] * (hall - 1))
        share = {n: (clock[n] + taxes[n] * grown) / (30 if n == 1 else 20) for n in clock}
        print('  lot tribute_debt, %-20s %3d   solo %d %%, four %d %%' % (name, 64 * grown, 100 * share[1], 100 * share[4]))
        if people == 25: rule(share[1] <= 0.25, 'the tribute of a town of 25 takes too much of the time of a player alone')
    rule(each == 1, 'the book gives four players four times the spice it took once')
    loose = {k: sum(n for i, n in (r for r in x['rewards'] if isinstance(r, tuple)) if i == 'dunemm:spice') for k, x in q.items()}
    side = sum(n for k, n in loose.items() if not k.startswith('cf_'))
    top = side + max(sum(n for k, n in loose.items() if k.startswith('cf_%s/' % h)) for h in HOUSES)
    four = top * (1 if 'dunemm:spice' in team else 4)
    print('  loose spice given by quests, one House at most %d for one player, %d for four (%d %% of the main line)' % (top, four, 100 * four / total))
    rule(four == top, 'the book gives loose spice to each of four players, for goods the team brought once')

    print('\nHOUSES              story spice  back  solari/h*  own rep/h*  h to rep 50   h to the last act (1 / 4 sworn)   h to the aim by orders alone')
    hours = war_hours()
    a = ASSUME
    for h in HOUSES:
        out, back, rep = house_story(v, h)
        pays = sum((v['city_pay'][c] for c in towns[h]), [])
        obey = v['war_obey'] - sum(order_cost(v, h)[k] for k in ('spice', 'supply')) / 4 - (order_cost(v, h)['sister'] / 2)
        solari = a['city_orders_per_hour'] * sum(pays) / len(pays) + a['war_orders_per_hour'] * obey
        gain = 2 * a['war_orders_per_hour']
        gain += 3 * a['city_orders_per_hour'] if h in ('atreides', 'harkonnen', 'fremen') else 0
        gain += 3 * a['rides_per_hour'] if h == 'fremen' else 0
        gain += 2 * 3 / v['days'] if h == 'corrino' else 0
        if h == 'smugglers':
            gain += 4 * a['smuggler_runs_per_hour']
            solari += 97 * a['smuggler_runs_per_hour']
        print('  %-15s %12d %6d %9d %11.1f %12.1f %14.0f / %.0f %20.0f / %.0f' % (h, out, back, solari, gain, max(0, 50 - a['start_rep'] - rep) / gain,
              hours.get(h + '1act', 0), hours.get(h + '4act', 0), hours.get(h + '1', 0), hours.get(h + '4', 0)))
        rule(out - back <= 300, h + ': the story takes more than 300 spice net')
    print('  * without sold spice, camps and quests; 100 spice sell for %d solari' % (100 * v['caravan_sell']))

    print('\nCONTRACTS            goods worth   paid (solari, +3 rep)')
    for h in HOUSES:
        x = q['cf_%s/contract' % h]
        item, n = x['tasks'][0]
        paid = dict(r for r in x['rewards'] if isinstance(r, tuple))['dune:solari']
        buy = n * (v['choam']['dunemm:plastic_fibers'] if h == 'fremen' else 1 * v['caravan_buy'])
        worth = n * (a['spice_value']['dune:literjon_craft'] if h == 'fremen' else 1) * v['caravan_sell']
        print('  %-15s %14d %8d' % (h, worth, paid))
        # the Fremen canteen can be made from fibers bought with solari
        rule(x['flags'].get('cooldown', 0) >= 1200, h + ': the contract can be delivered again at once')
        buy, worth = buy * v['buy_min'] / v['caravan_buy'], worth * v['sell_max'] / v['caravan_sell']  # worst prices of the war
        buy = min(buy, n * v['goods']['dunemm:plastic_fibers']) if h == 'fremen' else buy  # sold at a fixed price
        rule(paid < buy, h + ': the contract pays more than its goods cost (%d for %d): endless solari' % (paid, buy))
        rule(h == 'fremen' or paid >= worth / 2, h + ': the contract pays less than half of a caravan')

    print('\nORDER OF THE DAY     paid %d   sold %d   cost: spice, supply, sister' % (v['war_obey'], v['war_sell']))
    for h in HOUSES:
        c = order_cost(v, h)
        print('  %-15s %27.0f %7.0f %7.0f' % (h, c['spice'], c['supply'], c['sister']))
        rule(max(c['spice'] * v['sell_max'] / v['caravan_sell'], c['supply'] * v['sell_max'] / v['caravan_sell'], c['sister']) <= v['war_obey'], h + ': an order costs more than it pays, treason always wins')

    print('\nTRIBUTE every %d days (%.0f min)   spice/h   loot of the raid when unpaid: 2 men %d, 5 men %d' % (v['days'], v['days'] * 20, raid(v, 2), raid(v, 5)))
    for h in HOUSES:
        print('  %-15s %6d %16d' % (h, v['tribute'][h], v['tribute'][h] / (v['days'] / 3)))
    rule(raid(v, 5) < 64, 'an unpaid tribute brings more than it costs')

    rule(v['buy_min'] >= v['sell_max'], 'spice bought and sold again brings solari')
    for i, p in v['own_goods']:
        rule(p <= v['goods'].get(i, p), 'House offer dearer than the common one: ' + i)

    front = JS('dune_front_engine')
    fac = JS('dune_factions')
    price = lambda i: min(int(a) / int(n) for a, n in re.findall(r"o\((\d+), '%s', (\d+)" % i, fac))
    bought = {'minecraft:bread': price('minecraft:bread'), 'legendarysurvivaloverhaul:purified_water_bottle': price('legendarysurvivaloverhaul:purified_water_bottle'),
              'minecraft:gunpowder': price('minecraft:gunpowder'), 'create:iron_sheet': price('minecraft:iron_ingot')}  # one ingot, one sheet
    needs = [(i, int(n), int(val)) for i, n, val in re.findall(r"item: '([\w:]+)', base: (\d+), value: (\d+)", front)]
    table = [(int(n), int(p)) for n, p in re.findall(r'\[(\d), [\d.]+, \d+, \d, (\d+)\]', front)]
    rule(len(needs) == 4 and len(table) == 4, 'front: needs or pay table not found in the code')
    hire = num(front, r'FRONT_HIRE = (\d+)')
    print('\nFRONT (one operation)  players  solari  all goods bought  one hired squad')
    for n, pay in table:
        stock = 0.4 + 0.6 * n
        full = sum(round(base * stock) * val for _, base, val in needs)
        cost = sum(round(base * stock) * bought[i] for i, base, _ in needs)
        print('  %28d %7d %17.0f %16d' % (n, pay, cost, hire))
        rule(cost >= pay, 'front, %d players: goods bought at the caravans are paid back with a gain: endless solari' % n)
        for i, _, val in needs:
            rule(bought[i] > 0.8 * pay * val / full, 'front, %d players: %s bought and handed in brings solari' % (n, i))

    lead = JS('dune_leaders_engine')
    goods = re.findall(r"\['(create:\w+)', \d+, ([\d.]+)\]", lead.split('LEAD_GOODS = ')[1].split('\n')[0])
    rule(len(goods) == 3, 'leaders: factory goods not found in the code')
    for i, unit in goods:
        cost = price({'create:iron_sheet': 'minecraft:iron_ingot', 'create:copper_sheet': 'minecraft:copper_ingot'}.get(i, i))
        rule(float(unit) * 1.25 < cost, 'leaders: a factory order pays more than the caravans sell ' + i + ' for: endless solari')

    town = JS('dune_colonywar_engine')
    saved = [int(a) / int(b) for a, b in re.findall(r'CW_(?:SAVED|SURGEONS) = \[(\d+), (\d+)\]', town)]
    care = dict((k, int(n)) for k, n in re.findall(r'(\w+): (\d+)', re.search(r'CW_CARE = \{([^}]*)\}', town).group(1)))
    men, squad = num(town, r'CW_ORDER_MEN = (\d+)'), num(front, r'FRONT_SQUAD = (\d+)')
    aids = [(i, int(n)) for i, n in re.findall(r"item: '([\w:]+)', n: (\d+)", town)]
    rule(len(saved) == 2 and len(aids) == 6 and all(n > 0 for _, n in aids), 'town: aids or wounded not found in the code')
    rule(max(saved) * squad / men < 1, 'town: the healed give back as many squads as fell: endless soldiers')
    rule(care.get('bread', 0) > 0 and care.get('water', 0) > 0, 'town: care of the wounded is free')
    rule('solari' not in town and 'solari' not in JS('dune_colonywar'), 'town: the war aids pay solari')
    cost = men * (care['bread'] * bought['minecraft:bread'] + care['water'] * bought['legendarysurvivaloverhaul:purified_water_bottle'])
    print('\nTOWN  one squad of healed soldiers: care worth %.0f solari at the caravans (a hired squad: %d); at best %.2f squad back for one lost' % (cost, hire, max(saved) * squad / men))

    # the fourth era: spice by quota, counted once per mission won for the first time
    quota, era4 = JS('dune_quota_engine'), JS('dune_story_c6') + JS('dune_story_m2') + JS('dune_story_n1') + JS('dune_story_p2') + JS('dune_story_q2') + JS('dune_story_r2')
    due, stipend = num(quota, r'due: (\d+)'), num(quota, r'stipend: ([\d.]+)')
    levy = [float(x) for x in re.search(r'levy: \[([^\]]*)\]', quota).group(1).split(',')]
    played = len(re.findall(r'^    era: 4,', era4, re.M)) - 1  # one of the two ends
    net = played * due * (1 - stipend / v['caravan_sell'])
    rule(played == 19, 'quota: missions of the fourth era not found in the code')
    rule(stipend < v['caravan_sell'], 'quota: the Emperor pays more than the caravans for spice')
    rule(levy[0] == 0 and max(levy) <= 0.2, 'quota: the levy takes more than one fifth of a profit')
    rule(net <= 300, 'quota: the era takes more than 300 spice net, more than the story of a House')
    rule('quotaIn(era) ?' in quota.split('const quotaLevy')[1].split('\n')[0], 'quota: the levy goes on after the fourth era')
    print('\nQUOTA  fourth era: %d counts of %d spice, all paid: %.0f spice net (the tribute stands still meanwhile); levy on profits at most %d %%' % (played, due, net, 100 * max(levy)))

    # the fifth era: four works, each paid once in a cycle
    exo = JS('dune_exodus_engine')
    works, cargo = 4, int(re.search(r"dunemm:spice', Math.ceil\((\d+) /", JS('dune_exodus')).group(1))
    pay, ports = num(exo, r'pay: (\d+)'), re.search(r"n: (\d+), price: (\d+)", exo)
    contract = int(re.search(r"\['dune:solari', (\d+)\]", exo).group(1)) + int(ports.group(1)) * int(ports.group(2))
    rule(pay * works <= 500, 'exodus: the four works pay more than 500 solari')
    rule(contract > pay, 'exodus: the contract with the Guild pays more than it costs')
    rule(cargo * v['sell_max'] < pay, 'exodus: the tanks give back more than the pay of a plan')
    rule('exodusIn(era) ?' in exo.split('function exodusFoe')[1], 'exodus: the Honored Matres stay swift after the fifth era')
    print('\nEXODUS  fifth era: %d works paid %d solari each, once; the contract costs %d; the tanks give %d spice' % (works, pay, contract, cargo))

    # the sixth era: four works, each paid once in a cycle, and worms that must never be a farm
    dry = JS('dune_dry_engine')
    pay6, spice6, tend6, room6 = (num(dry, k + r': (\d+)') for k in (r'\bpay', r'\bspice', r'\btend', r'\bworms'))
    ports6 = re.search(r"n: (\d+), price: (\d+)", dry)
    sold6 = num(dry, r'sold: true, solari: (\d+)')
    events6 = len(re.findall(r', late: ', dry.split('const DRY_EVENTS = {')[1].split('\n}')[0]))
    rule(pay6 * 4 <= 500, 'new desert: the four works pay more than 500 solari')
    rule(int(ports6.group(1)) * int(ports6.group(2)) < pay6, 'new desert: finding buyers costs more than its plan pays')
    rule(spice6 * room6 <= tend6, 'new desert: the worms give more spice in a day than one of them takes to be cared for')
    rule(spice6 * v['sell_max'] * room6 < pay6, 'new desert: a day of spice is worth more than a plan')
    rule(sold6 <= pay6 and events6 >= 5, 'new desert: selling worms pays more than the work that keeps them')
    rule('DRY_ERA = 6' in dry and 'dryIn' in dry, 'new desert: its effects are not bound to the sixth era')
    print('\nNEW DESERT  sixth era: 4 works paid %d solari each, once; at most %d worms give %d spice a day; a worm sells for %d solari, one time in %d days at most' % (pay6, room6, spice6 * room6, sold6, events6 * 2))

    # Commissions: each card once, half of the pay a day later (dune_commission_engine.js)
    cms = JS('dune_commission_engine')
    rate_c = num(cms, r'rate: (\d+)')
    mins_c = [sum(int(x) for x in m.split(',')) for m in re.findall(r' min: \[([\d, ]+)\]', cms)]
    rule(len(mins_c) >= 12, 'commissions: fewer than 12 cards read')
    rule(rate_c * 60 <= 400, 'commissions: an hour of building pays more than an hour of trade')
    print('\nCOMMISSIONS  %d cards once each, %.1f h planned (a guess), %d solari an hour, %d in all for the whole team' % (len(mins_c), sum(mins_c) / 60, rate_c * 60, rate_c * sum(mins_c)))
    # Trials of flying machines: each card once, all of the pay at once (dune_trials_engine.js)
    fly = JS('dune_trials_engine')
    rate_f = num(fly, r'rate: (\d+)')
    mins_f = [sum(int(x) for x in m.split(',')) for m in re.findall(r' min: \[([\d, ]+)\]', fly)]
    rule(len(mins_f) >= 10, 'trials: fewer than 10 cards read')
    rule(rate_f * 60 <= 400, 'trials: an hour of building pays more than an hour of trade')
    print('TRIALS       %d cards once each, %.1f h planned (a guess), %d solari an hour, %d in all for the whole team' % (len(mins_f), sum(mins_f) / 60, rate_f * 60, rate_f * sum(mins_f)))

    # Quarters: each plan of the town once for a colony, a team and a player (dune_quarters_engine.js)
    qtr = JS('dune_quarters_engine')
    rate_q = num(qtr, r'rate: (\d+)')
    mins_q = [sum(int(x) for x in m.split(',')) for m in re.findall(r' min: \[([\d, ]+)\]', qtr)]
    rule(len(mins_q) >= 5, 'quarters: fewer than 5 plans read')
    rule(rate_q * 60 <= 400, 'quarters: an hour of planning pays more than an hour of trade')
    print('\nQUARTERS  %d plans once each, %.1f h counted, %d solari an hour, %d in all for the whole team' % (len(mins_q), sum(mins_q) / 60, rate_q * 60, rate_q * sum(mins_q)))

    # Crossings: each road once, half of a leg's pay when it goes wrong (dune_crossing_engine.js)
    crs = JS('dune_crossing_engine')
    ways_x = [(int(p), float(m)) for p, m in re.findall(r' pay: (\d+), min: ([\d.]+)', crs)]
    roads = len(re.findall(r'\{ era: \d, tier: \d, cap: \d+, side: \d+', crs))
    legs_x, walk_x, fresh_x = num(crs, r'legs: (\d+)'), float(re.search(r'walk: ([\d.]+)', crs).group(1)), num(crs, r'fresh: (\d+)')
    rule(len(ways_x) == 27 and roads == 9, 'crossings: 27 ways and 9 roads expected')
    most_x = legs_x * (max(p for p, m in ways_x) + fresh_x) + num(crs, r'finish: (\d+)')
    mins_x = num(crs, r'prep: (\d+)') + legs_x * (walk_x + sum(m for p, m in ways_x) / len(ways_x))
    rule(most_x * 60 <= 400 * mins_x, 'crossings: an hour of crossing pays more than an hour of trade')
    print('\nCROSSINGS  %d roads once each, %.0f min planned (a guess), at most %d solari each: %.0f an hour' % (roads, mins_x, most_x, most_x * 60 / mins_x))

    # hunts: each beast paid once, less for each spoiled trap (dune_hunt_engine.js)
    hnt = JS('dune_hunt_engine')
    rate_h = num(hnt, r'rate: (\d+)')
    mins_h = [sum(int(n) for n in m.split(',')) for m in re.findall(r' min: \[([\d, ]+)\]', hnt)]
    rule(len(mins_h) == 7, 'hunts: 7 beasts expected')
    rule(rate_h * 60 <= 400, 'hunts: an hour of hunting pays more than an hour of trade')
    print('\nHUNTS  %d beasts once each, %d min planned in all (a guess), at most %d solari in all: %d an hour' % (len(mins_h), sum(mins_h), rate_h * sum(mins_h), rate_h * 60))
    # forts drawn by players: each plan paid once to its builder, once against the garrison, once against another player (dune_fort_engine.js)
    frt = JS('dune_fort_engine')
    rate_f, act_f = num(frt, r'rate: (\d+)'), num(frt, r'FRT_ATTACK_MIN = (\d+)')
    mins_f = [sum(int(n) for n in m.split(',')) for m in re.findall(r' min: \[([\d, ]+)\]', frt)]
    rule(len(mins_f) == 4, 'forts: 4 plans expected')
    rule(rate_f * 60 <= 400, 'forts: an hour of forts pays more than an hour of trade')
    all_f = sum(mins_f) + 2 * act_f * len(mins_f)
    print('\nFORTS  %d plans, %d min planned to draw and hold them, %d for the attacks (a guess), at most %d solari in all: %d an hour' % (len(mins_f), sum(mins_f), all_f - sum(mins_f), rate_f * all_f, rate_f * 60))
    # Reading the deep sand: each kind of field paid twice, a harvest at best (dune_presage_engine.js)
    psg = JS('dune_presage_engine')
    mins_p = [int(m) for m in re.findall(r'\{ min: (\d+) \}', psg)]
    rate_p, paid_p = num(psg, r'rate: (\d+)'), num(psg, r'paid: (\d+)')
    rule(len(mins_p) >= 4, 'presage: fewer than 4 kinds of field read')
    top_p = max(float(v) for v in re.findall(r'(?:harvest|warn|keep): ([\d.]+)', psg))
    rule(rate_p * 60 * top_p <= 400, 'presage: an hour of reading pays more than an hour of trade')
    print('\nPRESAGE  %d kinds %d times each, %d min planned (a guess), %d solari a minute, %d at most for a player' % (len(mins_p), paid_p, sum(mins_p) * paid_p, rate_p, sum(mins_p) * paid_p * rate_p * top_p))

    # Messages of the bats: each message and each false answer paid once (dune_distrans_engine.js)
    dst = JS('dune_distrans_engine')
    rate_d, seal_d, mins_d, back_d = num(dst, r'rate: (\d+)'), num(dst, r'seal: (\d+)'), 0, 0
    msgs_d = re.findall(r'words: (\d+), habits: \[([^\]]*)\], clues: \[(\d+)', dst)
    for w, h, k in msgs_d:
        hums = int(w) + seal_d + ('empty' in h)
        mins_d += int(2 + hums * .4 + len(h.split(',')) + int(k) * .5 + .5)
        back_d += int(1 + hums * .3 + .5)
    rule(len(msgs_d) == 16, 'messages of the bats: 16 messages expected')
    rule(rate_d * 60 <= 400, 'messages of the bats: an hour pays more than an hour of trade')
    print('\nBATS  %d messages once each, %d min and %d of false answers planned (a guess), at most %d solari in all: %d an hour' % (len(msgs_d), mins_d, back_d, rate_d * (mins_d + back_d), rate_d * 60))

    afford(v)
    print('\n' + ('\n'.join('BROKEN  ' + x for x in bad) if bad else 'every rule holds'))
    return 1 if bad and '--check' in sys.argv else 0


sys.exit(main())
