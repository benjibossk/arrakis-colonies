"""Item models, recipes, tags and language files of the dune_vehicles mod."""
import os

NAMES = ('sandbike', 'buggy', 'ornithopter', 'groundcar', 'suspensor_sled', 'suspensor_scarab',
         'suspensor_shuttle', 'suspensor_spotter')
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
              'Out of fuel: right-click with fuel in hand', '%s: climb, %s: descend (gamepad: A / L3)', 'Fuel: %s%%', 'Fuel: %s%%',
              'Use on the ground to deploy. Break it to pick it up.', 'Neutral', 'Harkonnen', 'Atreides', 'Smugglers'],
    'fr_fr': ['Moto des sables', 'Buggy des dunes', 'Ornithoptère', "Véhicules d'Arrakis", 'Carburant %s%%', '%s km/h', 'Coque %s%%',
              'Plus de carburant : faites un clic droit avec du carburant en main', '%s : monter, %s : descendre (manette : A / L3)', 'Carburant : %s%%', 'Carburant : %s%%',
              'Utiliser sur le sol pour déployer. Le casser pour le reprendre.', 'Neutre', 'Harkonnen', 'Atréides', 'Contrebandiers'],
    'de_de': ['Sandbike', 'Dünenbuggy', 'Ornithopter', 'Arrakis-Fahrzeuge', 'Treibstoff %s%%', '%s km/h', 'Rumpf %s%%',
              'Kein Treibstoff: Rechtsklick mit Treibstoff in der Hand', '%s: steigen, %s: sinken (Gamepad: A / L3)', 'Treibstoff: %s%%', 'Treibstoff: %s%%',
              'Auf dem Boden benutzen, um es abzustellen. Zerschlagen, um es aufzuheben.', 'Neutral', 'Harkonnen', 'Atreides', 'Schmuggler'],
    'es_es': ['Moto de arena', 'Buggy de las dunas', 'Ornitóptero', 'Vehículos de Arrakis', 'Combustible %s%%', '%s km/h', 'Casco %s%%',
              'Sin combustible: clic derecho con combustible en la mano', '%s: subir, %s: bajar (mando: A / L3)', 'Combustible: %s%%', 'Combustible: %s%%',
              'Úsalo en el suelo para desplegarlo. Rómpelo para recogerlo.', 'Neutral', 'Harkonnen', 'Atreides', 'Contrabandistas'],
    'it_it': ['Moto da sabbia', 'Buggy delle dune', 'Ornitottero', 'Veicoli di Arrakis', 'Carburante %s%%', '%s km/h', 'Scafo %s%%',
              'Carburante esaurito: clic destro con il carburante in mano', '%s: sali, %s: scendi (gamepad: A / L3)', 'Carburante: %s%%', 'Carburante: %s%%',
              'Usa sul terreno per schierarlo. Rompilo per riprenderlo.', 'Neutrale', 'Harkonnen', 'Atreides', 'Contrabbandieri'],
    'pt_br': ['Moto de areia', 'Buggy das dunas', 'Ornitóptero', 'Veículos de Arrakis', 'Combustível %s%%', '%s km/h', 'Casco %s%%',
              'Sem combustível: clique direito com combustível na mão', '%s: subir, %s: descer (controle: A / L3)', 'Combustível: %s%%', 'Combustível: %s%%',
              'Use no chão para posicionar. Quebre para recolher.', 'Neutro', 'Harkonnen', 'Atreides', 'Contrabandistas'],
    'pl_pl': ['Motocykl piaskowy', 'Łazik wydmowy', 'Ornitopter', 'Pojazdy Arrakis', 'Paliwo %s%%', '%s km/h', 'Kadłub %s%%',
              'Brak paliwa: kliknij prawym, trzymając paliwo', '%s: w górę, %s: w dół (pad: A / L3)', 'Paliwo: %s%%', 'Paliwo: %s%%',
              'Użyj na ziemi, aby ustawić pojazd. Zniszcz, aby go podnieść.', 'Neutralny', 'Harkonnenowie', 'Atrydzi', 'Przemytnicy'],
    'ru_ru': ['Песчаный мотоцикл', 'Дюнный багги', 'Орнитоптер', 'Транспорт Арракиса', 'Топливо %s%%', '%s км/ч', 'Корпус %s%%',
              'Нет топлива: ПКМ с топливом в руке', '%s: вверх, %s: вниз (геймпад: A / L3)', 'Топливо: %s%%', 'Топливо: %s%%',
              'Используйте на земле, чтобы установить. Сломайте, чтобы забрать.', 'Нейтральный', 'Харконнены', 'Атрейдесы', 'Контрабандисты'],
    'ja_jp': ['サンドバイク', '砂丘バギー', 'オーニソプター', 'アラキスの乗り物', '燃料 %s%%', '%s km/h', '機体 %s%%',
              '燃料切れ：燃料を持って右クリック', '%s：上昇、%s：下降 (パッド: A / L3)', '燃料：%s%%', '燃料：%s%%',
              '地面に使うと設置。壊すと回収できます。', '中立', 'ハルコンネン', 'アトレイデス', '密輸業者'],
    'ko_kr': ['모래 바이크', '사구 버기', '오니솝터', '아라키스 탈것', '연료 %s%%', '%s km/h', '선체 %s%%',
              '연료 없음: 연료를 들고 우클릭', '%s: 상승, %s: 하강 (패드: A / L3)', '연료: %s%%', '연료: %s%%',
              '땅에 사용해 배치합니다. 부수면 회수합니다.', '중립', '하코넨', '아트레이데스', '밀수꾼'],
    'zh_cn': ['沙地摩托', '沙丘越野车', '扑翼机', '厄拉科斯载具', '燃料 %s%%', '%s 千米/时', '机体 %s%%',
              '燃料耗尽：手持燃料右键点击', '%s：上升，%s：下降 (手柄: A / L3)', '燃料：%s%%', '燃料：%s%%',
              '对地面使用即可部署。打掉即可回收。', '中立', '哈克南', '厄崔迪', '走私者'],
}

# names added later, apart from the table above: in the order of NEW_IDS. The cart belongs to the story: no item.
# The id groundcar is the van since 1.6.0: the vehicles and items players own keep working.
NEW_IDS = ('groundcar', 'royal_cart', 'suspensor_sled', 'suspensor_scarab', 'suspensor_shuttle', 'suspensor_spotter')
NEW_NAMES = {
    'en_us': ('Suspensor Van', 'Royal Cart', 'Suspensor Sled', 'Suspensor Scarab', 'Suspensor Shuttle', 'Suspensor Spotter'), 'fr_fr': ('Fourgon à suspenseurs', 'Chariot royal', 'Traîneau à suspenseurs', 'Scarabée à suspenseurs', 'Navette à suspenseurs', 'Éclaireur à suspenseurs'),
    'de_de': ('Suspensor-Transporter', 'Königlicher Wagen', 'Suspensorschlitten', 'Suspensorkäfer', 'Suspensorfähre', 'Suspensorspäher'), 'es_es': ('Furgoneta de suspensores', 'Carro real', 'Trineo de suspensores', 'Escarabajo de suspensores', 'Lanzadera de suspensores', 'Explorador de suspensores'),
    'it_it': ('Furgone a sospensori', 'Carro reale', 'Slitta a sospensori', 'Scarabeo a sospensori', 'Navetta a sospensori', 'Ricognitore a sospensori'), 'pt_br': ('Furgão de suspensores', 'Carro real', 'Trenó de suspensores', 'Escaravelho de suspensores', 'Transporte de suspensores', 'Batedor de suspensores'),
    'pl_pl': ('Furgon na dryfach', 'Królewski wóz', 'Sanie na dryfach', 'Skarabeusz na dryfach', 'Prom na dryfach', 'Zwiadowca na dryfach'), 'ru_ru': ('Суспензорный фургон', 'Королевская повозка', 'Суспензорные сани', 'Суспензорный скарабей', 'Суспензорный челнок', 'Суспензорный разведчик'),
    'ja_jp': ('サスペンサー・バン', '王の車', 'サスペンサー橇', 'サスペンサー・スカラベ', 'サスペンサー・シャトル', 'サスペンサー偵察機'), 'ko_kr': ('서스펜서 밴', '왕의 수레', '서스펜서 썰매', '서스펜서 스카라베', '서스펜서 셔틀', '서스펜서 정찰기'),
    'zh_cn': ('悬浮器厢车', '皇家御车', '悬浮器滑橇', '悬浮器圣甲虫', '悬浮器穿梭机', '悬浮器侦察机'),
}

# fuel and kit texts, in the order of the LANG keys of the table
LOCALES = ('en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn')
EXTRA = {
    'variant.dune_vehicles.corrino': ['Corrino', 'Corrino', 'Corrino', 'Corrino', 'Corrino', 'Corrino', 'Corrino', 'Коррино', 'コリノ', '코리노', '科瑞诺'],
    'variant.dune_vehicles.fremen': ['Fremen', 'Fremen', 'Fremen', 'Fremen', 'Fremen', 'Fremen', 'Fremeni', 'Фремены', 'フレメン', '프레멘', '弗雷曼人'],
    'variant.dune_vehicles.bene_gesserit': ['Bene Gesserit', 'Bene Gesserit', 'Bene Gesserit', 'Bene Gesserit', 'Bene Gesserit', 'Bene Gesserit', 'Bene Gesserit', 'Бене Гессерит', 'ベネ・ゲセリット', '베네 게세리트', '贝尼·杰瑟里特'],
    'variant.dune_vehicles.choam': ['CHOAM', 'CHOM', 'CHOAM', 'CHOAM', 'CHOAM', 'CHOAM', 'CHOAM', 'КАНИКТ', 'CHOAM', 'CHOAM', 'CHOAM'],
    'tooltip.dune_vehicles.your_house': ['In the colours of your House', 'Aux couleurs de votre Maison', 'In den Farben deines Hauses', 'Con los colores de tu Casa', 'Nei colori della tua Casa', 'Nas cores da sua Casa', 'W barwach twojego rodu', 'В цветах вашего Дома', 'あなたの家の色', '당신 가문의 색상', '你的家族配色'],
    'item.dune_vehicles.fuel_can': ['Fuel Can', 'Bidon vide', 'Kanister', 'Bidón vacío', 'Tanica vuota', 'Galão vazio', 'Pusty kanister', 'Пустая канистра', '空の燃料缶', '빈 연료통', '空油罐'],
    'item.dune_vehicles.seed_oil_can': ['Seed Oil Can', 'Bidon d’huile de graines', 'Samenöl-Kanister', 'Bidón de aceite de semillas', 'Tanica di olio di semi', 'Galão de óleo de sementes', 'Kanister oleju z nasion', 'Канистра семенного масла', '種油缶', '씨앗 기름통', '籽油罐'],
    'tooltip.dune_vehicles.fuel_can': ['Fill it with seed oil under a Create spout.', 'Remplissez-le d’huile de graines sous un bec verseur Create.', 'Unter einem Create-Ausguss mit Samenöl füllen.', 'Llénalo de aceite de semillas bajo un surtidor de Create.', 'Riempila di olio di semi sotto un erogatore di Create.', 'Encha com óleo de sementes sob um bico de Create.', 'Napełnij olejem z nasion pod wylewką z Create.', 'Наполните семенным маслом под разливочным краном Create.', 'Createの注ぎ口で種油を詰める。', 'Create 주둥이 아래에서 씨앗 기름을 채웁니다.', '在机械动力的注液器下装入籽油。'],
    'tooltip.dune_vehicles.seed_oil_can': ['Fuel for the sandbike, the buggy, the suspensor van and the Shuttle ship.', 'Carburant de la moto, du buggy, du fourgon à suspenseurs et du vaisseau Navette.', 'Treibstoff für Sandbike, Buggy, Suspensor-Transporter und das Raumschiff Fähre.', 'Combustible para la moto, el buggy, la furgoneta de suspensores y la nave Lanzadera.', 'Carburante per moto, buggy, furgone a sospensori e per l’astronave Navetta.', 'Combustível para moto, buggy, furgão de suspensores e para a nave Ônibus espacial.', 'Paliwo do motocykla, łazika, furgonu na dryfach i statku Prom.', 'Топливо для мотоцикла, багги, суспензорного фургона и корабля «Челнок».', 'サンドバイク・バギー・サスペンサー・バン・宇宙船シャトルの燃料。', '모래 바이크, 버기, 서스펜서 밴, 우주선 셔틀의 연료입니다.', '沙地摩托、越野车、悬浮器厢车和穿梭机飞船的燃料。'],
    'hud.dune_vehicles.no_room': ['Not enough room here for the nose and the tail.', 'Pas assez de place ici pour le nez et la queue.', 'Hier ist nicht genug Platz für Bug und Heck.', 'No hay sitio aquí para el morro y la cola.', 'Qui non c’è spazio per il muso e la coda.', 'Não há espaço aqui para o nariz e a cauda.', 'Za mało miejsca na dziób i ogon.', 'Здесь не хватает места для носа и хвоста.', '機首と尾部が入る広さがありません。', '기수와 꼬리가 들어갈 공간이 부족합니다.', '这里放不下机头和机尾。'],
    'message.dune_vehicles.refined_only': ['This engine does not run on seed oil', 'Ce moteur ne tourne pas à l’huile de graines', 'Dieser Motor läuft nicht mit Samenöl', 'Este motor no funciona con aceite de semillas', 'Questo motore non va a olio di semi', 'Este motor não funciona com óleo de sementes', 'Ten silnik nie pracuje na oleju z nasion', 'Этот двигатель не работает на семенном масле', 'このエンジンは種油では動かない', '이 엔진은 씨앗 기름으로 작동하지 않습니다', '这台引擎不能用籽油'],
    'item.dune_vehicles.kit_bag': ['Saddlebag Kit', 'Kit de sacoches', 'Satteltaschen-Kit', 'Kit de alforjas', 'Kit di borse laterali', 'Kit de alforjes', 'Zestaw sakw', 'Комплект сумок', 'サドルバッグキット', '안장 가방 키트', '鞍包套件'],
    'item.dune_vehicles.kit_tank': ['Extra Tank Kit', 'Kit de réservoir', 'Zusatztank-Kit', 'Kit de depósito extra', 'Kit serbatoio extra', 'Kit de tanque extra', 'Zestaw dodatkowego baku', 'Комплект доп. бака', '増槽キット', '보조 연료통 키트', '副油箱套件'],
    'item.dune_vehicles.kit_armor': ['Armour Kit', 'Kit de blindage', 'Panzerungs-Kit', 'Kit de blindaje', 'Kit di corazzatura', 'Kit de blindagem', 'Zestaw opancerzenia', 'Комплект брони', '装甲キット', '장갑 키트', '装甲套件'],
    'item.dune_vehicles.kit_engine': ['Tuned Engine Kit', 'Kit moteur', 'Motortuning-Kit', 'Kit de motor', 'Kit motore', 'Kit de motor', 'Zestaw silnika', 'Комплект двигателя', 'エンジンキット', '엔진 키트', '引擎套件'],
    'tooltip.dune_vehicles.kit_bag': ['Sandbike or buggy: nine more trunk slots. Right-click the vehicle.', 'Moto ou buggy : neuf places de coffre de plus. Clic droit sur le véhicule.', 'Sandbike oder Buggy: neun Kofferraumplätze mehr. Rechtsklick auf das Fahrzeug.', 'Moto o buggy: nueve huecos más de maletero. Clic derecho en el vehículo.', 'Moto o buggy: nove spazi in più nel bagagliaio. Clic destro sul veicolo.', 'Moto ou buggy: mais nove espaços no porta-malas. Clique direito no veículo.', 'Motor lub buggy: dziewięć miejsc więcej w bagażniku. Kliknij pojazd prawym przyciskiem.', 'Байк или багги: ещё девять ячеек багажника. Нажмите ПКМ по машине.', 'サンドバイクかバギー：荷台が9枠増えます。乗り物を右クリック。', '샌드바이크 또는 버기: 짐칸 9칸 추가. 차량에 우클릭.', '沙地摩托或越野车：后备箱增加九格。右键点击载具。'],
    'tooltip.dune_vehicles.kit_tank': ['Sandbike or buggy: the tank holds a third more. Right-click the vehicle.', 'Moto ou buggy : un tiers de carburant en plus. Clic droit sur le véhicule.', 'Sandbike oder Buggy: der Tank fasst ein Drittel mehr. Rechtsklick auf das Fahrzeug.', 'Moto o buggy: un tercio más de depósito. Clic derecho en el vehículo.', 'Moto o buggy: un terzo di serbatoio in più. Clic destro sul veicolo.', 'Moto ou buggy: um terço a mais no tanque. Clique direito no veículo.', 'Motor lub buggy: bak większy o jedną trzecią. Kliknij pojazd prawym przyciskiem.', 'Байк или багги: бак на треть больше. Нажмите ПКМ по машине.', 'サンドバイクかバギー：燃料タンクが3分の1増えます。乗り物を右クリック。', '샌드바이크 또는 버기: 연료통 3분의 1 증가. 차량에 우클릭.', '沙地摩托或越野车：油箱容量增加三分之一。右键点击载具。'],
    'tooltip.dune_vehicles.kit_armor': ['Buggy: tougher, takes 15% less damage, burns more and the worm hears it more. Right-click the vehicle.', 'Buggy : plus solide, 15 % de dégâts en moins, mais il consomme plus et le ver l’entend mieux. Clic droit sur le véhicule.', 'Buggy: robuster, 15 % weniger Schaden, verbraucht mehr und der Wurm hört ihn besser. Rechtsklick auf das Fahrzeug.', 'Buggy: más resistente, 15 % menos de daño, gasta más y el gusano lo oye más. Clic derecho en el vehículo.', 'Buggy: più robusto, 15% di danni in meno, consuma di più e il verme lo sente meglio. Clic destro sul veicolo.', 'Buggy: mais resistente, 15% menos dano, gasta mais e o verme o ouve melhor. Clique direito no veículo.', 'Buggy: mocniejszy, 15% mniej obrażeń, pali więcej i czerw lepiej go słyszy. Kliknij pojazd prawym przyciskiem.', 'Багги: прочнее, на 15 % меньше урона, расходует больше и червь слышит его лучше. Нажмите ПКМ по машине.', 'バギー：頑丈になりダメージ15%減、燃費は悪化しワームに聞こえやすくなります。右クリック。', '버기: 더 튼튼해지고 피해 15% 감소, 연료를 더 쓰고 벌레에게 더 잘 들립니다. 우클릭.', '越野车：更坚固，受到伤害减少15%，但更耗油且更容易被沙虫听到。右键点击载具。'],
    'tooltip.dune_vehicles.kit_engine': ['Sandbike: faster, burns more and the worm hears it more. Right-click the vehicle.', 'Moto : plus rapide, mais elle consomme plus et le ver l’entend mieux. Clic droit sur le véhicule.', 'Sandbike: schneller, verbraucht mehr und der Wurm hört es besser. Rechtsklick auf das Fahrzeug.', 'Moto: más rápida, gasta más y el gusano la oye más. Clic derecho en el vehículo.', 'Moto: più veloce, consuma di più e il verme la sente meglio. Clic destro sul veicolo.', 'Moto: mais rápida, gasta mais e o verme a ouve melhor. Clique direito no veículo.', 'Motor: szybszy, pali więcej i czerw lepiej go słyszy. Kliknij pojazd prawym przyciskiem.', 'Байк: быстрее, расходует больше и червь слышит его лучше. Нажмите ПКМ по машине.', 'サンドバイク：速くなりますが燃費は悪化し、ワームに聞こえやすくなります。右クリック。', '샌드바이크: 더 빨라지지만 연료를 더 쓰고 벌레에게 더 잘 들립니다. 우클릭.', '沙地摩托：速度更快，但更耗油且更容易被沙虫听到。右键点击载具。'],
    'message.dune_vehicles.kit_fitted': ['%s fitted. Sneak and right-click with a wrench to take it off.', '%s : posé. Pour le retirer, accroupissez-vous et faites un clic droit avec une clé.', '%s montiert. Zum Abnehmen schleichend mit einem Schraubenschlüssel rechtsklicken.', '%s montado. Para quitarlo, agáchate y haz clic derecho con una llave.', '%s montato. Per toglierlo, accovacciati e fai clic destro con una chiave.', '%s instalado. Para retirar, agache-se e clique direito com uma chave.', 'Zamontowano: %s. Aby zdjąć, kucnij i kliknij prawym przyciskiem kluczem.', 'Установлено: %s. Чтобы снять, присядьте и нажмите ПКМ с гаечным ключом.', '%sを取り付けました。外すにはしゃがんでレンチで右クリック。', '%s 장착. 떼려면 웅크리고 렌치로 우클릭.', '已安装%s。潜行并用扳手右键点击即可拆下。'],
    'message.dune_vehicles.kit_already': ['%s is already fitted.', '%s : déjà posé.', '%s ist schon montiert.', '%s ya está montado.', '%s è già montato.', '%s já está instalado.', 'Już zamontowano: %s.', 'Уже установлено: %s.', '%sは取り付け済みです。', '%s은(는) 이미 장착되어 있습니다.', '%s已经安装。'],
    'message.dune_vehicles.kit_no_slot': ['This vehicle has no place for the %s.', 'Ce véhicule n’a pas de place pour : %s.', 'Dieses Fahrzeug hat keinen Platz für: %s.', 'Este vehículo no admite: %s.', 'Questo veicolo non ha posto per: %s.', 'Este veículo não tem lugar para: %s.', 'Ten pojazd nie ma miejsca na: %s.', 'На этой машине нет места для: %s.', 'この乗り物には%sを取り付けられません。', '이 차량에는 %s을(를) 달 수 없습니다.', '这辆载具装不了%s。'],
    'message.dune_vehicles.kit_loaned': ['A loaned vehicle is not to be modified.', 'On ne modifie pas un véhicule prêté.', 'Ein geliehenes Fahrzeug wird nicht umgebaut.', 'Un vehículo prestado no se modifica.', 'Un veicolo in prestito non si modifica.', 'Um veículo emprestado não se modifica.', 'Pożyczonego pojazdu się nie przerabia.', 'Одолженную машину переделывать нельзя.', '借りた乗り物は改造できません。', '빌린 차량은 개조할 수 없습니다.', '借来的载具不能改装。'],
    'message.dune_vehicles.kit_off': ['%s taken off.', '%s : retiré.', '%s abgenommen.', '%s retirado.', '%s rimosso.', '%s retirado.', 'Zdjęto: %s.', 'Снято: %s.', '%sを外しました。', '%s 제거.', '已拆下%s。'],
    'message.dune_vehicles.kit_tank_full': ['Use up some fuel before removing the extra tank.', 'Brûlez d’abord le carburant en trop avant de retirer le réservoir.', 'Erst Treibstoff verbrauchen, dann den Zusatztank abnehmen.', 'Gasta combustible antes de quitar el depósito extra.', 'Consuma un po’ di carburante prima di togliere il serbatoio extra.', 'Gaste combustível antes de retirar o tanque extra.', 'Zużyj trochę paliwa, zanim zdejmiesz dodatkowy bak.', 'Израсходуйте топливо, прежде чем снимать доп. бак.', '増槽を外す前に燃料を減らしてください。', '보조 연료통을 떼기 전에 연료를 쓰세요.', '先消耗一些燃料，才能拆下副油箱。'],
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
    {'tag': 'dune_fuel:refined_spice', 'units': 6000, 'classes': ['light', 'craft', 'ship', 'shuttle']},
    {'tag': 'dune_fuel:vegetable_fuel', 'units': 4800, 'classes': ['light', 'shuttle']},
]

# What is in each fuel tag. A datapack adds its own fuels to them (a biodiesel bucket, an ethanol can) without any
# code: the fluid tag says what the spout pours into the can.
FUEL_TAGS = {
    'item/refined_spice': [{'id': 'dunemm:spice_fuel', 'required': False}],
    'item/vegetable_fuel': ['dune_vehicles:seed_oil_can'],
    'fluid/vegetable_fuel': [{'id': '#c:plantoil', 'required': False}],
}


def write_fuels(res, save):
    ships = os.path.join(res, '..', '..', '..', '..', 'dune-ships', 'src', 'main', 'resources')
    for root in (res, ships):
        save(os.path.join(root, 'data', 'dune_fuel', 'dune_fuels', 'default.json'), {'fuels': FUELS})
        for name, values in FUEL_TAGS.items():
            # the ships only need the refined fuel: the can item does not exist without the vehicles
            if root == res or name == 'item/refined_spice':
                kind, tag = name.split('/')
                save(os.path.join(root, 'data', 'dune_fuel', 'tags', kind, tag + '.json'), {'values': values})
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
                        {'type': 'neoforge:tag', 'amount': 500, 'tag': 'dune_fuel:vegetable_fuel'}],
        'results': [{'id': 'dune_vehicles:seed_oil_can'}]})
    for name in ('fuel_can', 'seed_oil_can', 'kit_bag', 'kit_tank', 'kit_armor', 'kit_engine'):
        save(os.path.join(res, 'assets', 'dune_vehicles', 'models', 'item', name + '.json'),
             {'parent': 'minecraft:item/generated', 'textures': {'layer0': 'dune_vehicles:item/' + name}})


def write_data(res, save, variants, houses):
    assets = os.path.join(res, 'assets', 'dune_vehicles')
    data = os.path.join(res, 'data', 'dune_vehicles')
    for lang, row in LANG.items():
        assert len(row) == len(KEYS) - 3, lang
        values = row[:3] + row[:3] + row[3:]
        names = dict(zip(KEYS, values))
        for name, text in zip(NEW_IDS, NEW_NAMES[lang], strict=True):
            names['entity.dune_vehicles.' + name] = text
            if name in NAMES:
                names['item.dune_vehicles.' + name] = text
        names.update({key: values[LOCALES.index(lang)] for key, values in EXTRA.items()})
        save(os.path.join(assets, 'lang', lang + '.json'), names)
    for name in NAMES:
        model = {'parent': 'minecraft:item/generated', 'textures': {'layer0': 'dune_vehicles:item/' + name}}
        looks = {'ornithopter': variants, 'buggy': houses}.get(name, [])
        if looks:
            model['overrides'] = [{'predicate': {'custom_model_data': i}, 'model': 'dune_vehicles:item/%s_%s' % (name, v)}
                                  for i, v in enumerate(looks) if i]
            for v in looks[1:]:
                save(os.path.join(assets, 'models', 'item', '%s_%s.json' % (name, v)),
                     {'parent': 'minecraft:item/generated', 'textures': {'layer0': 'dune_vehicles:item/%s_%s' % (name, v)}})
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
    # the mark of a buggy just made, whatever made it: Houses.java turns it into the House of the first player who holds it
    made = {'buggy': {'components': {'minecraft:custom_data': {'NewBuggy': True}}}}
    for name, (pattern, key) in recipes.items():
        save(os.path.join(data, 'recipe', name + '.json'), {
            'neoforge:conditions': cond, 'type': 'minecraft:crafting_shaped', 'category': 'misc',
            'pattern': pattern, 'key': key, 'result': dict({'id': 'dune_vehicles:' + name, 'count': 1}, **made.get(name, {}))})

    leather, sheet = item('minecraft:leather'), item('create:iron_sheet')
    kits = {
        'kit_bag': ([' S ', 'LCL', 'LLL'], {'S': item('minecraft:string'), 'L': leather, 'C': item('minecraft:chest')}),
        'kit_tank': ([' S ', 'SBS', ' S '], {'S': sheet, 'B': item('minecraft:bucket')}),
        'kit_armor': (['PPP', 'PIP'], {'P': plate, 'I': ingot}),
        'kit_engine': ([' B ', 'BEB', ' B '], {'B': item('create:brass_ingot'), 'E': item('create:precision_mechanism')}),
    }
    for name, (pattern, key) in kits.items():
        needs = cond if 'P' in key else cond[:1]
        save(os.path.join(data, 'recipe', name + '.json'), {
            'neoforge:conditions': needs, 'type': 'minecraft:crafting_shaped', 'category': 'misc',
            'pattern': pattern, 'key': key, 'result': {'id': 'dune_vehicles:' + name, 'count': 1}})

    write_fuels(res, save)
    optional = lambda i: {'id': i, 'required': False}
    save(os.path.join(data, 'tags', 'item', 'repair.json'), {'replace': False, 'values': [
        'minecraft:iron_ingot', optional('dune:plasteel_sheet')]})
    save(os.path.join(data, 'tags', 'item', 'kit_tool.json'), {'replace': False, 'values': [
        optional('create:wrench')]})
    save(os.path.join(data, 'tags', 'block', 'sand.json'), {'replace': False, 'values': [
        '#minecraft:sand', optional('dunemm:spice_sand'), optional('dunemm:rocksand')]})
    save(os.path.join(data, 'tags', 'block', 'heard_sand.json'), {'replace': False, 'values': [
        '#dune_vehicles:sand', optional('dune:drum_sand'), optional('dune:soft_sand')]})
