"""Item models, recipes, tags and language files of the dune_vehicles mod."""
import os

NAMES = ('sandbike', 'buggy', 'ornithopter', 'groundcar', 'suspensor_sled', 'suspensor_scarab')
KEYS = ['item.dune_vehicles.sandbike', 'item.dune_vehicles.buggy', 'item.dune_vehicles.ornithopter',
        'entity.dune_vehicles.sandbike', 'entity.dune_vehicles.buggy', 'entity.dune_vehicles.ornithopter',
        'itemGroup.dune_vehicles', 'hud.dune_vehicles.fuel', 'hud.dune_vehicles.speed',
        'hud.dune_vehicles.hull', 'hud.dune_vehicles.no_fuel', 'hud.dune_vehicles.flight_help',
        'message.dune_vehicles.fuel', 'tooltip.dune_vehicles.fuel', 'tooltip.dune_vehicles.use',
        'variant.dune_vehicles.neutral', 'variant.dune_vehicles.harkonnen',
        'variant.dune_vehicles.atreides', 'variant.dune_vehicles.smugglers']

# one row per language, same order as KEYS (entity names reuse the item names)
LANG = {
    'en_us': ['Sandbike', 'Dune Buggy', 'Ornithopter', 'Arrakis Vehicles', 'Fuel %s%%', '%s km/h', 'Hull %s%%',
              'Out of fuel: right-click with spice fuel, spice or a seed oil can', '%s: climb, %s: descend (gamepad: A / L3)', 'Fuel: %s%%', 'Fuel: %s%%',
              'Use on the ground to deploy. Break it to pick it up.', 'Neutral', 'Harkonnen', 'Atreides', 'Smugglers'],
    'fr_fr': ['Moto des sables', 'Buggy des dunes', 'Ornithoptère', "Véhicules d'Arrakis", 'Carburant %s%%', '%s km/h', 'Coque %s%%',
              'Plus de carburant : faites un clic droit avec du carburant à l’épice, de l’épice ou un bidon d’huile de graines', '%s : monter, %s : descendre (manette : A / L3)', 'Carburant : %s%%', 'Carburant : %s%%',
              'Utiliser sur le sol pour déployer. Le casser pour le reprendre.', 'Neutre', 'Harkonnen', 'Atréides', 'Contrebandiers'],
    'de_de': ['Sandbike', 'Dünenbuggy', 'Ornithopter', 'Arrakis-Fahrzeuge', 'Treibstoff %s%%', '%s km/h', 'Rumpf %s%%',
              'Kein Treibstoff: Rechtsklick mit Spice-Treibstoff, Spice oder einem Kanister Samenöl', '%s: steigen, %s: sinken (Gamepad: A / L3)', 'Treibstoff: %s%%', 'Treibstoff: %s%%',
              'Auf dem Boden benutzen, um es abzustellen. Zerschlagen, um es aufzuheben.', 'Neutral', 'Harkonnen', 'Atreides', 'Schmuggler'],
    'es_es': ['Moto de arena', 'Buggy de las dunas', 'Ornitóptero', 'Vehículos de Arrakis', 'Combustible %s%%', '%s km/h', 'Casco %s%%',
              'Sin combustible: clic derecho con combustible de especia, especia o un bidón de aceite de semillas', '%s: subir, %s: bajar (mando: A / L3)', 'Combustible: %s%%', 'Combustible: %s%%',
              'Úsalo en el suelo para desplegarlo. Rómpelo para recogerlo.', 'Neutral', 'Harkonnen', 'Atreides', 'Contrabandistas'],
    'it_it': ['Moto da sabbia', 'Buggy delle dune', 'Ornitottero', 'Veicoli di Arrakis', 'Carburante %s%%', '%s km/h', 'Scafo %s%%',
              'Carburante esaurito: clic destro con carburante di spezia, spezia o una tanica di olio di semi', '%s: sali, %s: scendi (gamepad: A / L3)', 'Carburante: %s%%', 'Carburante: %s%%',
              'Usa sul terreno per schierarlo. Rompilo per riprenderlo.', 'Neutrale', 'Harkonnen', 'Atreides', 'Contrabbandieri'],
    'pt_br': ['Moto de areia', 'Buggy das dunas', 'Ornitóptero', 'Veículos de Arrakis', 'Combustível %s%%', '%s km/h', 'Casco %s%%',
              'Sem combustível: clique direito com combustível de especiaria, especiaria ou um galão de óleo de sementes', '%s: subir, %s: descer (controle: A / L3)', 'Combustível: %s%%', 'Combustível: %s%%',
              'Use no chão para posicionar. Quebre para recolher.', 'Neutro', 'Harkonnen', 'Atreides', 'Contrabandistas'],
    'pl_pl': ['Motocykl piaskowy', 'Łazik wydmowy', 'Ornitopter', 'Pojazdy Arrakis', 'Paliwo %s%%', '%s km/h', 'Kadłub %s%%',
              'Brak paliwa: kliknij prawym, trzymając paliwo przyprawowe, przyprawę lub kanister oleju z nasion', '%s: w górę, %s: w dół (pad: A / L3)', 'Paliwo: %s%%', 'Paliwo: %s%%',
              'Użyj na ziemi, aby ustawić pojazd. Zniszcz, aby go podnieść.', 'Neutralny', 'Harkonnenowie', 'Atrydzi', 'Przemytnicy'],
    'ru_ru': ['Песчаный мотоцикл', 'Дюнный багги', 'Орнитоптер', 'Транспорт Арракиса', 'Топливо %s%%', '%s км/ч', 'Корпус %s%%',
              'Нет топлива: ПКМ с пряным топливом, пряностью или канистрой семенного масла', '%s: вверх, %s: вниз (геймпад: A / L3)', 'Топливо: %s%%', 'Топливо: %s%%',
              'Используйте на земле, чтобы установить. Сломайте, чтобы забрать.', 'Нейтральный', 'Харконнены', 'Атрейдесы', 'Контрабандисты'],
    'ja_jp': ['サンドバイク', '砂丘バギー', 'オーニソプター', 'アラキスの乗り物', '燃料 %s%%', '%s km/h', '機体 %s%%',
              '燃料切れ：スパイス燃料・スパイス・種油缶を持って右クリック', '%s：上昇、%s：下降 (パッド: A / L3)', '燃料：%s%%', '燃料：%s%%',
              '地面に使うと設置。壊すと回収できます。', '中立', 'ハルコンネン', 'アトレイデス', '密輸業者'],
    'ko_kr': ['모래 바이크', '사구 버기', '오니솝터', '아라키스 탈것', '연료 %s%%', '%s km/h', '선체 %s%%',
              '연료 없음: 스파이스 연료, 스파이스 또는 씨앗 기름통을 들고 우클릭', '%s: 상승, %s: 하강 (패드: A / L3)', '연료: %s%%', '연료: %s%%',
              '땅에 사용해 배치합니다. 부수면 회수합니다.', '중립', '하코넨', '아트레이데스', '밀수꾼'],
    'zh_cn': ['沙地摩托', '沙丘越野车', '扑翼机', '厄拉科斯载具', '燃料 %s%%', '%s 千米/时', '机体 %s%%',
              '燃料耗尽：手持香料燃料、香料或籽油罐右键点击', '%s：上升，%s：下降 (手柄: A / L3)', '燃料：%s%%', '燃料：%s%%',
              '对地面使用即可部署。打掉即可回收。', '中立', '哈克南', '厄崔迪', '走私者'],
}

# names added later, apart from the table above: (Groundcar, Royal Cart). The cart belongs to the story: no item.
NEW_NAMES = {
    'en_us': ('Groundcar', 'Royal Cart', 'Suspensor Sled', 'Suspensor Scarab'), 'fr_fr': ('Voiture de sol', 'Chariot royal', 'Traîneau à suspenseurs', 'Scarabée à suspenseurs'),
    'de_de': ('Bodenwagen', 'Königlicher Wagen', 'Suspensorschlitten', 'Suspensorkäfer'), 'es_es': ('Coche terrestre', 'Carro real', 'Trineo de suspensores', 'Escarabajo de suspensores'),
    'it_it': ('Auto di superficie', 'Carro reale', 'Slitta a sospensori', 'Scarabeo a sospensori'), 'pt_br': ('Carro terrestre', 'Carro real', 'Trenó de suspensores', 'Escaravelho de suspensores'),
    'pl_pl': ('Wóz naziemny', 'Królewski wóz', 'Sanie na dryfach', 'Skarabeusz na dryfach'), 'ru_ru': ('Наземный автомобиль', 'Королевская повозка', 'Суспензорные сани', 'Суспензорный скарабей'),
    'ja_jp': ('地上車', '王の車', 'サスペンサー橇', 'サスペンサー・スカラベ'), 'ko_kr': ('지상차', '왕의 수레', '서스펜서 썰매', '서스펜서 스카라베'),
    'zh_cn': ('地面车', '皇家御车', '悬浮器滑橇', '悬浮器圣甲虫'),
}

# fuel and kit texts, in the order of the LANG keys of the table
LOCALES = ('en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn')
EXTRA = {
    'item.dune_vehicles.fuel_can': ['Fuel Can', 'Bidon vide', 'Kanister', 'Bidón vacío', 'Tanica vuota', 'Galão vazio', 'Pusty kanister', 'Пустая канистра', '空の燃料缶', '빈 연료통', '空油罐'],
    'item.dune_vehicles.seed_oil_can': ['Seed Oil Can', 'Bidon d’huile de graines', 'Samenöl-Kanister', 'Bidón de aceite de semillas', 'Tanica di olio di semi', 'Galão de óleo de sementes', 'Kanister oleju z nasion', 'Канистра семенного масла', '種油缶', '씨앗 기름통', '籽油罐'],
    'tooltip.dune_vehicles.fuel_can': ['Fill it with seed oil under a Create spout.', 'Remplissez-le d’huile de graines sous un bec verseur Create.', 'Unter einem Create-Ausguss mit Samenöl füllen.', 'Llénalo de aceite de semillas bajo un surtidor de Create.', 'Riempila di olio di semi sotto un erogatore di Create.', 'Encha com óleo de sementes sob um bico de Create.', 'Napełnij olejem z nasion pod wylewką z Create.', 'Наполните семенным маслом под разливочным краном Create.', 'Createの注ぎ口で種油を詰める。', 'Create 주둥이 아래에서 씨앗 기름을 채웁니다.', '在机械动力的注液器下装入籽油。'],
    'tooltip.dune_vehicles.seed_oil_can': ['Fuel for sandbike, buggy and groundcar.', 'Carburant de la moto, du buggy et de la voiture de sol.', 'Treibstoff für Sandbike, Buggy und Bodenwagen.', 'Combustible para la moto, el buggy y el coche terrestre.', 'Carburante per moto, buggy e auto di superficie.', 'Combustível para moto, buggy e carro terrestre.', 'Paliwo do motocykla, łazika i wozu naziemnego.', 'Топливо для мотоцикла, багги и наземного автомобиля.', 'サンドバイク・バギー・地上車の燃料。', '모래 바이크, 버기, 지상차의 연료입니다.', '沙地摩托、越野车和地面车的燃料。'],
    'message.dune_vehicles.refined_only': ['This engine does not run on seed oil', 'Ce moteur ne tourne pas à l’huile de graines', 'Dieser Motor läuft nicht mit Samenöl', 'Este motor no funciona con aceite de semillas', 'Questo motore non va a olio di semi', 'Este motor não funciona com óleo de sementes', 'Ten silnik nie pracuje na oleju z nasion', 'Этот двигатель не работает на семенном масле', 'このエンジンは種油では動かない', '이 엔진은 씨앗 기름으로 작동하지 않습니다', '这台引擎不能用籽油'],
}

FORMAT = {'id': 'minecraft:crafting_table'}


def item(i):
    return {'item': i}


# What each fuel is worth and who burns it: "light" ground engines, "craft" that float or fly, "ship".
# The only table of the game: the vehicles and the ships ship the same file, read on the server.
FUELS = [
    {'item': 'minecraft:coal', 'units': 300, 'classes': ['light', 'craft']},
    {'item': 'minecraft:charcoal', 'units': 300, 'classes': ['light', 'craft']},
    {'item': 'minecraft:blaze_powder', 'units': 1200, 'classes': ['light', 'craft']},
    {'item': 'dunemm:spice', 'units': 2400, 'classes': ['light', 'craft']},
    {'item': 'dunemm:spice_fuel', 'units': 6000, 'classes': ['light', 'craft', 'ship']},
    {'item': 'dune_vehicles:seed_oil_can', 'units': 4800, 'classes': ['light'], 'empty': 'dune_vehicles:fuel_can'},
]


def write_fuels(res, save):
    ships = os.path.join(res, '..', '..', '..', '..', 'dune-ships', 'src', 'main', 'resources')
    for root in (res, ships):
        save(os.path.join(root, 'data', 'dune_fuel', 'dune_fuels', 'default.json'), {'fuels': FUELS})
    data = os.path.join(res, 'data', 'dune_vehicles')
    save(os.path.join(data, 'recipe', 'fuel_can.json'), {
        'neoforge:conditions': [{'type': 'neoforge:mod_loaded', 'modid': 'create'}],
        'type': 'minecraft:crafting_shaped', 'category': 'misc', 'pattern': [' N ', 'S S', ' S '],
        'key': {'N': item('minecraft:iron_nugget'), 'S': item('create:iron_sheet')},
        'result': {'id': 'dune_vehicles:fuel_can', 'count': 1}})
    save(os.path.join(data, 'recipe', 'seed_oil_can.json'), {
        'neoforge:conditions': [{'type': 'neoforge:mod_loaded', 'modid': 'create'},
                                {'type': 'neoforge:mod_loaded', 'modid': 'createaddition'}],
        'type': 'create:filling',
        'ingredients': [item('dune_vehicles:fuel_can'),
                        {'type': 'neoforge:tag', 'amount': 500, 'tag': 'c:plantoil'}],
        'results': [{'id': 'dune_vehicles:seed_oil_can'}]})
    for name in ('fuel_can', 'seed_oil_can'):
        save(os.path.join(res, 'assets', 'dune_vehicles', 'models', 'item', name + '.json'),
             {'parent': 'minecraft:item/generated', 'textures': {'layer0': 'dune_vehicles:item/' + name}})


def write_data(res, save, variants):
    assets = os.path.join(res, 'assets', 'dune_vehicles')
    data = os.path.join(res, 'data', 'dune_vehicles')
    for lang, row in LANG.items():
        assert len(row) == len(KEYS) - 3, lang
        values = row[:3] + row[:3] + row[3:]
        names = dict(zip(KEYS, values))
        car, cart, sled, scarab = NEW_NAMES[lang]
        names.update({'item.dune_vehicles.groundcar': car, 'entity.dune_vehicles.groundcar': car,
                      'entity.dune_vehicles.royal_cart': cart,
                      'item.dune_vehicles.suspensor_sled': sled, 'entity.dune_vehicles.suspensor_sled': sled,
                      'item.dune_vehicles.suspensor_scarab': scarab, 'entity.dune_vehicles.suspensor_scarab': scarab})
        names.update({key: values[LOCALES.index(lang)] for key, values in EXTRA.items()})
        save(os.path.join(assets, 'lang', lang + '.json'), names)
    for name in NAMES:
        model = {'parent': 'minecraft:item/generated', 'textures': {'layer0': 'dune_vehicles:item/' + name}}
        if name == 'ornithopter':
            model['overrides'] = [{'predicate': {'custom_model_data': i}, 'model': 'dune_vehicles:item/ornithopter_' + v}
                                  for i, v in enumerate(variants) if i]
            for i, v in enumerate(variants):
                if i:
                    save(os.path.join(assets, 'models', 'item', 'ornithopter_%s.json' % v),
                         {'parent': 'minecraft:item/generated',
                          'textures': {'layer0': 'dune_vehicles:item/ornithopter_' + v}})
        save(os.path.join(assets, 'models', 'item', name + '.json'), model)

    cond = [{'type': 'neoforge:mod_loaded', 'modid': 'create'},
            {'type': 'neoforge:item_exists', 'item': 'dune:plasteel_sheet'}]
    plate, ingot = item('dune:plasteel_sheet'), {'tag': 'c:ingots/iron'}
    recipes = {
        'sandbike': (['  S', 'PEP', 'W W'], {'S': item('minecraft:stick'), 'P': plate,
                     'E': item('create:precision_mechanism'), 'W': item('minecraft:dried_kelp_block')}),
        'buggy': (['PCP', 'PEP', 'WIW'], {'C': item('minecraft:chest'), 'P': plate, 'I': ingot,
                  'E': item('create:precision_mechanism'), 'W': item('minecraft:dried_kelp_block')}),
        'ornithopter': (['MPM', 'SES', 'PIP'], {'M': item('minecraft:phantom_membrane'), 'P': plate,
                        'S': item('create:brass_ingot'), 'E': item('create:precision_mechanism'), 'I': ingot}),
    }
    for name, (pattern, key) in recipes.items():
        save(os.path.join(data, 'recipe', name + '.json'), {
            'neoforge:conditions': cond, 'type': 'minecraft:crafting_shaped', 'category': 'misc',
            'pattern': pattern, 'key': key, 'result': {'id': 'dune_vehicles:' + name, 'count': 1}})

    write_fuels(res, save)
    optional = lambda i: {'id': i, 'required': False}
    save(os.path.join(data, 'tags', 'item', 'repair.json'), {'replace': False, 'values': [
        'minecraft:iron_ingot', optional('dune:plasteel_sheet')]})
    save(os.path.join(data, 'tags', 'block', 'sand.json'), {'replace': False, 'values': [
        '#minecraft:sand', optional('dunemm:spice_sand'), optional('dunemm:rocksand')]})
    save(os.path.join(data, 'tags', 'block', 'heard_sand.json'), {'replace': False, 'values': [
        '#dune_vehicles:sand', optional('dune:drum_sand'), optional('dune:soft_sand')]})
