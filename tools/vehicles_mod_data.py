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
              'Out of fuel: right-click with coal, blaze powder or spice', '%s: climb, %s: descend (gamepad: A / L3)', 'Fuel: %s%%', 'Fuel: %s%%',
              'Use on the ground to deploy. Break it to pick it up.', 'Neutral', 'Harkonnen', 'Atreides', 'Smugglers'],
    'fr_fr': ['Moto des sables', 'Buggy des dunes', 'Ornithoptère', "Véhicules d'Arrakis", 'Carburant %s%%', '%s km/h', 'Coque %s%%',
              'Plus de carburant : clic droit avec du charbon, de la poudre de blaze ou de l’épice', '%s : monter, %s : descendre (manette : A / L3)', 'Carburant : %s%%', 'Carburant : %s%%',
              'Utiliser sur le sol pour déployer. Le casser pour le reprendre.', 'Neutre', 'Harkonnen', 'Atréides', 'Contrebandiers'],
    'de_de': ['Sandbike', 'Dünenbuggy', 'Ornithopter', 'Arrakis-Fahrzeuge', 'Treibstoff %s%%', '%s km/h', 'Rumpf %s%%',
              'Kein Treibstoff: Rechtsklick mit Kohle, Lohenstaub oder Spice', '%s: steigen, %s: sinken (Gamepad: A / L3)', 'Treibstoff: %s%%', 'Treibstoff: %s%%',
              'Auf dem Boden benutzen, um es abzustellen. Zerschlagen, um es aufzuheben.', 'Neutral', 'Harkonnen', 'Atreides', 'Schmuggler'],
    'es_es': ['Moto de arena', 'Buggy de las dunas', 'Ornitóptero', 'Vehículos de Arrakis', 'Combustible %s%%', '%s km/h', 'Casco %s%%',
              'Sin combustible: clic derecho con carbón, polvo de blaze o especia', '%s: subir, %s: bajar (mando: A / L3)', 'Combustible: %s%%', 'Combustible: %s%%',
              'Úsalo en el suelo para desplegarlo. Rómpelo para recogerlo.', 'Neutral', 'Harkonnen', 'Atreides', 'Contrabandistas'],
    'it_it': ['Moto da sabbia', 'Buggy delle dune', 'Ornitottero', 'Veicoli di Arrakis', 'Carburante %s%%', '%s km/h', 'Scafo %s%%',
              'Carburante esaurito: clic destro con carbone, polvere di blaze o spezia', '%s: sali, %s: scendi (gamepad: A / L3)', 'Carburante: %s%%', 'Carburante: %s%%',
              'Usa sul terreno per schierarlo. Rompilo per riprenderlo.', 'Neutrale', 'Harkonnen', 'Atreides', 'Contrabbandieri'],
    'pt_br': ['Moto de areia', 'Buggy das dunas', 'Ornitóptero', 'Veículos de Arrakis', 'Combustível %s%%', '%s km/h', 'Casco %s%%',
              'Sem combustível: clique direito com carvão, pó de blaze ou especiaria', '%s: subir, %s: descer (controle: A / L3)', 'Combustível: %s%%', 'Combustível: %s%%',
              'Use no chão para posicionar. Quebre para recolher.', 'Neutro', 'Harkonnen', 'Atreides', 'Contrabandistas'],
    'pl_pl': ['Motocykl piaskowy', 'Łazik wydmowy', 'Ornitopter', 'Pojazdy Arrakis', 'Paliwo %s%%', '%s km/h', 'Kadłub %s%%',
              'Brak paliwa: kliknij prawym, trzymając węgiel, płomienny proszek lub przyprawę', '%s: w górę, %s: w dół (pad: A / L3)', 'Paliwo: %s%%', 'Paliwo: %s%%',
              'Użyj na ziemi, aby ustawić pojazd. Zniszcz, aby go podnieść.', 'Neutralny', 'Harkonnenowie', 'Atrydzi', 'Przemytnicy'],
    'ru_ru': ['Песчаный мотоцикл', 'Дюнный багги', 'Орнитоптер', 'Транспорт Арракиса', 'Топливо %s%%', '%s км/ч', 'Корпус %s%%',
              'Нет топлива: ПКМ с углём, огненным порошком или пряностью', '%s: вверх, %s: вниз (геймпад: A / L3)', 'Топливо: %s%%', 'Топливо: %s%%',
              'Используйте на земле, чтобы установить. Сломайте, чтобы забрать.', 'Нейтральный', 'Харконнены', 'Атрейдесы', 'Контрабандисты'],
    'ja_jp': ['サンドバイク', '砂丘バギー', 'オーニソプター', 'アラキスの乗り物', '燃料 %s%%', '%s km/h', '機体 %s%%',
              '燃料切れ：石炭・ブレイズパウダー・スパイスを持って右クリック', '%s：上昇、%s：下降 (パッド: A / L3)', '燃料：%s%%', '燃料：%s%%',
              '地面に使うと設置。壊すと回収できます。', '中立', 'ハルコンネン', 'アトレイデス', '密輸業者'],
    'ko_kr': ['모래 바이크', '사구 버기', '오니솝터', '아라키스 탈것', '연료 %s%%', '%s km/h', '선체 %s%%',
              '연료 없음: 석탄, 블레이즈 가루 또는 스파이스를 들고 우클릭', '%s: 상승, %s: 하강 (패드: A / L3)', '연료: %s%%', '연료: %s%%',
              '땅에 사용해 배치합니다. 부수면 회수합니다.', '중립', '하코넨', '아트레이데스', '밀수꾼'],
    'zh_cn': ['沙地摩托', '沙丘越野车', '扑翼机', '厄拉科斯载具', '燃料 %s%%', '%s 千米/时', '机体 %s%%',
              '燃料耗尽：手持煤炭、烈焰粉或香料右键点击', '%s：上升，%s：下降 (手柄: A / L3)', '燃料：%s%%', '燃料：%s%%',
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

FORMAT = {'id': 'minecraft:crafting_table'}


def item(i):
    return {'item': i}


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

    optional = lambda i: {'id': i, 'required': False}
    save(os.path.join(data, 'tags', 'item', 'fuel.json'), {'replace': False, 'values': [
        'minecraft:coal', 'minecraft:charcoal', 'minecraft:blaze_powder', optional('dunemm:spice')]})
    save(os.path.join(data, 'tags', 'item', 'repair.json'), {'replace': False, 'values': [
        'minecraft:iron_ingot', optional('dune:plasteel_sheet')]})
    save(os.path.join(data, 'tags', 'block', 'sand.json'), {'replace': False, 'values': [
        '#minecraft:sand', optional('dunemm:spice_sand'), optional('dunemm:rocksand')]})
    save(os.path.join(data, 'tags', 'block', 'heard_sand.json'), {'replace': False, 'values': [
        '#dune_vehicles:sand', optional('dune:drum_sand'), optional('dune:soft_sand')]})
