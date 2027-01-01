#!/usr/bin/env python3
"""The pages of the vehicle kits, of the two fuels and of the ornithopter's blades, last of the riches entry, in the eleven languages:
python tools/kits_guide.py
The numbers come from KitRules.java and dune_fuel; tools/test_kits.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
PAGES = {
    'kits': {
        'en_us': ("Vehicle kits", "Right-click a sandbike or a buggy with a kit to fit it, and it shows on the machine. Crouch and use the Create wrench to take the last one off.$(br2)Saddlebags: $(l)9$() more slots. Tank: a third more fuel. Armour, buggy only: $(l)55$() health. Engine, sandbike only: more speed.$(br2)Armour and engine burn more fuel, and the worm hears them better."),
        'fr_fr': ("Les kits de véhicule", "Faites un clic droit sur une moto ou un buggy avec un kit : il se voit sur la machine. Accroupi, la clé de Create retire le dernier posé.$(br2)Sacoches : $(l)9$() cases de plus. Réservoir : un tiers de carburant en plus. Blindage, buggy seul : $(l)55$() points de vie. Moteur, moto seule : plus de vitesse.$(br2)Blindage et moteur consomment plus, et le ver les entend mieux."),
        'de_de': ("Fahrzeug-Kits", "Rechtsklick mit einem Kit auf Sandbike oder Buggy baut es sichtbar an. Geduckt nimmt der Create-Schlüssel das letzte wieder ab.$(br2)Satteltaschen: $(l)9$() Fächer mehr. Tank: ein Drittel mehr Treibstoff. Panzerung, nur Buggy: $(l)55$() Leben. Motor, nur Sandbike: mehr Tempo.$(br2)Panzerung und Motor brauchen mehr Treibstoff, und der Wurm hört sie besser."),
        'es_es': ("Kits de vehículo", "Haz clic derecho con un kit en una moto o un buggy: se ve en la máquina. Agachado, la llave de Create quita el último.$(br2)Alforjas: $(l)9$() huecos más. Depósito: un tercio más de combustible. Blindaje, solo buggy: $(l)55$() de vida. Motor, solo moto: más velocidad.$(br2)Blindaje y motor gastan más, y el gusano los oye mejor."),
        'it_it': ("I kit dei veicoli", "Clic destro con un kit su una moto o un buggy: si vede sul mezzo. Da accovacciato, la chiave di Create toglie l'ultimo.$(br2)Borse: $(l)9$() spazi in più. Serbatoio: un terzo di carburante in più. Corazza, solo buggy: $(l)55$() punti vita. Motore, solo moto: più velocità.$(br2)Corazza e motore consumano di più, e il verme li sente meglio."),
        'pt_br': ("Kits de veículo", "Clique direito com um kit em uma moto ou um buggy: ele aparece na máquina. Agachado, a chave do Create tira o último.$(br2)Alforjes: mais $(l)9$() espaços. Tanque: um terço a mais de combustível. Blindagem, só buggy: $(l)55$() de vida. Motor, só moto: mais velocidade.$(br2)Blindagem e motor gastam mais, e o verme os ouve melhor."),
        'pl_pl': ("Zestawy do pojazdów", "Kliknij prawym zestawem motocykl lub łazik: widać go na maszynie. W kucki klucz z Create zdejmuje ostatni.$(br2)Sakwy: $(l)9$() miejsc więcej. Bak: o jedną trzecią więcej paliwa. Pancerz, tylko łazik: $(l)55$() życia. Silnik, tylko motocykl: większa prędkość.$(br2)Pancerz i silnik palą więcej, a czerw lepiej je słyszy."),
        'ru_ru': ("Комплекты машин", "ПКМ комплектом по мотоциклу или багги: он виден на машине. Присев, ключом Create снимите последний.$(br2)Сумки: ещё $(l)9$() ячеек. Бак: на треть больше топлива. Броня, только багги: $(l)55$() здоровья. Двигатель, только мотоцикл: выше скорость.$(br2)Броня и двигатель тратят больше топлива, и червь слышит их лучше."),
        'ja_jp': ("乗り物キット", "キットを持ってサンドバイクかバギーを右クリックすると取り付けられ、見た目も変わる。しゃがんでCreateのレンチを使うと最後のキットが外れる。$(br2)サドルバッグ：$(l)9$()枠追加。増槽：燃料が3分の1増える。装甲（バギーのみ）：体力$(l)55$()。エンジン（サンドバイクのみ）：速度上昇。$(br2)装甲とエンジンは燃料を多く使い、ワームに気づかれやすい。"),
        'ko_kr': ("차량 키트", "키트를 들고 모래 바이크나 버기를 우클릭하면 장착되고 겉모습에도 보입니다. 웅크리고 Create 렌치를 쓰면 마지막 키트가 빠집니다.$(br2)안장 가방: $(l)9$()칸 추가. 연료통: 연료 3분의 1 추가. 장갑(버기만): 체력 $(l)55$(). 엔진(바이크만): 속도 증가.$(br2)장갑과 엔진은 연료를 더 쓰고, 모래벌레가 더 잘 듣습니다."),
        'zh_cn': ("载具套件", "手持套件右键点击沙地摩托或越野车即可安装，外观也会改变。潜行并使用机械动力扳手可拆下最后一个。$(br2)鞍包：多$(l)9$()格。副油箱：燃料多三分之一。装甲（仅越野车）：生命$(l)55$()。引擎（仅摩托）：速度更快。$(br2)装甲和引擎更耗燃料，也更容易被沙虫听到。"),
    },
    'fuels': {
        'en_us': ("Two fuels", "$(l)Seed oil$() is the fuel of the first hours. Press seeds into oil with Create, then let a spout fill an empty can. It feeds the sandbike, the buggy, the groundcar and the shuttle.$(br2)$(l)Spice fuel$() feeds every engine and lasts longer. Ornithopters refuse seed oil, and the other ships take only spice fuel.$(br2)Right-click the vehicle, or the helm of a ship, with the fuel."),
        'fr_fr': ("Deux carburants", "$(l)L'huile de graines$() est le carburant des premières heures. Pressez des graines avec Create, puis un bec verseur remplit un bidon vide. Elle nourrit la moto, le buggy, la voiture de sol et la navette.$(br2)$(l)Le carburant à l'épice$() va dans tous les moteurs et dure plus. Les ornithoptères refusent l'huile, les autres vaisseaux n'acceptent que lui.$(br2)Clic droit sur le véhicule, ou sur la barre du vaisseau."),
        'de_de': ("Zwei Treibstoffe", "$(l)Samenöl$() ist der Treibstoff der ersten Stunden. Presse Samen mit Create, dann füllt ein Ausguss den leeren Kanister. Für Sandbike, Buggy, Bodenwagen und Fähre.$(br2)$(l)Spice-Treibstoff$() passt in jeden Motor und hält länger. Ornithopter nehmen kein Samenöl, die anderen Schiffe nur Spice-Treibstoff.$(br2)Rechtsklick auf das Fahrzeug oder auf das Steuer des Schiffs."),
        'es_es': ("Dos combustibles", "$(l)El aceite de semillas$() es el combustible de las primeras horas. Prensa semillas con Create y un surtidor llena el bidón vacío. Sirve para la moto, el buggy, el coche terrestre y la lanzadera.$(br2)$(l)El combustible de especia$() va en todos los motores y dura más. Los ornitópteros rechazan el aceite y las demás naves solo aceptan este.$(br2)Clic derecho en el vehículo o en el timón de la nave."),
        'it_it': ("Due carburanti", "$(l)L'olio di semi$() è il carburante delle prime ore. Pressa i semi con Create, poi un beccuccio riempie la tanica vuota. Va in moto, buggy, auto di superficie e navetta.$(br2)$(l)Il carburante di spezia$() va in ogni motore e dura di più. Gli ornitotteri rifiutano l'olio, le altre navi accettano solo questo.$(br2)Clic destro sul veicolo o sul timone della nave."),
        'pt_br': ("Dois combustíveis", "$(l)O óleo de sementes$() é o combustível das primeiras horas. Prense sementes com o Create e um bico enche o galão vazio. Serve para moto, buggy, carro terrestre e ônibus espacial.$(br2)$(l)O combustível de especiaria$() serve em todo motor e dura mais. Ornitópteros recusam o óleo, e as outras naves só aceitam este.$(br2)Clique direito no veículo ou no leme da nave."),
        'pl_pl': ("Dwa paliwa", "$(l)Olej z nasion$() to paliwo pierwszych godzin. Wyciśnij nasiona w Create, a dozownik napełni pusty kanister. Dla motocykla, łazika, wozu naziemnego i promu.$(br2)$(l)Paliwo przyprawowe$() pasuje do każdego silnika i starcza na dłużej. Ornitoptery nie biorą oleju, a inne statki biorą tylko to paliwo.$(br2)Kliknij prawym pojazd albo ster statku."),
        'ru_ru': ("Два топлива", "$(l)Семенное масло$() — топливо первых часов. Отожмите семена в Create, и дозатор наполнит пустую канистру. Для мотоцикла, багги, наземного автомобиля и челнока.$(br2)$(l)Пряное топливо$() подходит всем и хватает его дольше. Орнитоптеры не берут масло, а другие корабли берут только пряное.$(br2)ПКМ по машине или по штурвалу корабля."),
        'ja_jp': ("二つの燃料", "$(l)種油$()は序盤の燃料。Createで種を搾り、注液口で空の缶に詰める。サンドバイク、バギー、地上車、シャトルに使える。$(br2)$(l)スパイス燃料$()は全ての機関に使え、長くもつ。オーニソプターは種油を受け付けず、他の船はスパイス燃料だけを使う。$(br2)燃料を持って乗り物か船の舵を右クリック。"),
        'ko_kr': ("두 가지 연료", "$(l)씨앗 기름$()은 초반의 연료입니다. Create로 씨앗을 짜고, 주입구로 빈 통을 채우세요. 모래 바이크, 버기, 지상차, 셔틀에 씁니다.$(br2)$(l)스파이스 연료$()는 모든 엔진에 쓰이고 더 오래갑니다. 오니솝터는 씨앗 기름을 받지 않고, 다른 함선은 이것만 받습니다.$(br2)연료를 들고 차량이나 함선의 조타기를 우클릭하세요."),
        'zh_cn': ("两种燃料", "$(l)籽油$()是最初几小时的燃料。用机械动力压榨种子，再用注液器装满空罐。可用于沙地摩托、越野车、地面车和穿梭机。$(br2)$(l)香料燃料$()适用于所有引擎，也更耐用。扑翼机不接受籽油，其他飞船只接受香料燃料。$(br2)手持燃料右键点击载具或飞船的舵。"),
    },
    'wings': {
        'en_us': ("Flying an ornithopter", "On the ground its blades lie along the tail. Ask for height: they open, beat, and it lifts.$(br2)$(l)Glide$(): in fast flight, let go of every key. It sinks slowly and burns almost nothing. With a dry tank it glides down by itself.$(br2)$(l)Dive$(): high up, hold forward and down. The blades fold and it drops nose first. Let go to pull out. Near the ground it pulls out by itself.$(br2)Back brakes. Down alone lands."),
        'fr_fr': ("Piloter un ornithoptère", "Au sol, les pales longent la queue. Montez : elles s'ouvrent, battent, et il décolle.$(br2)$(l)Planer$() : en vol rapide, relâchez toutes les touches. Il descend lentement, presque sans carburant. Réservoir vide, il plane tout seul.$(br2)$(l)Piquer$() : en altitude, maintenez avancer et descendre. Les pales se replient. Relâchez pour redresser ; près du sol, il le fait seul.$(br2)Reculer freine. Descendre seul atterrit."),
        'de_de': ("Ornithopter fliegen", "Am Boden liegen die Flügel am Heck an. Steige: Sie öffnen sich, schlagen, und er hebt ab.$(br2)$(l)Gleiten$(): Lass im schnellen Flug alle Tasten los. Er sinkt langsam und braucht kaum Treibstoff. Mit leerem Tank gleitet er von selbst.$(br2)$(l)Sturzflug$(): Halte in der Höhe Vorwärts und Sinken. Die Flügel klappen ein. Lass los zum Abfangen; nahe am Boden fängt er sich selbst.$(br2)Rückwärts bremst. Nur Sinken landet."),
        'es_es': ("Pilotar un ornitóptero", "En tierra, las palas descansan junto a la cola. Sube: se abren, baten y despega.$(br2)$(l)Planear$(): en vuelo rápido, suelta todas las teclas. Baja despacio y casi no gasta. Con el depósito vacío planea solo.$(br2)$(l)Picado$(): en altura, mantén avanzar y bajar. Las palas se pliegan. Suelta para enderezar; cerca del suelo se endereza solo.$(br2)Retroceder frena. Bajar sin avanzar aterriza."),
        'it_it': ("Pilotare un ornitottero", "A terra le pale riposano lungo la coda. Sali: si aprono, battono e decolla.$(br2)$(l)Planare$(): in volo veloce, lascia tutti i tasti. Scende piano e quasi non consuma. A serbatoio vuoto plana da solo.$(br2)$(l)Picchiata$(): in quota, tieni premuto avanti e scendi. Le pale si ripiegano. Lascia per richiamare; vicino al suolo si raddrizza da solo.$(br2)Indietro frena. Solo scendi atterra."),
        'pt_br': ("Pilotar um ornitóptero", "No chão, as pás ficam junto à cauda. Suba: elas se abrem, batem e ele decola.$(br2)$(l)Planar$(): em voo rápido, solte todas as teclas. Ele desce devagar e quase não gasta. Com o tanque vazio, plana sozinho.$(br2)$(l)Mergulho$(): no alto, segure avançar e descer. As pás se dobram. Solte para nivelar; perto do chão ele se nivela sozinho.$(br2)Recuar freia. Só descer pousa."),
        'pl_pl': ("Pilotowanie ornitoptera", "Na ziemi łopaty leżą wzdłuż ogona. Wznieś się: otwierają się, biją i maszyna startuje.$(br2)$(l)Szybowanie$(): w szybkim locie puść wszystkie klawisze. Opada powoli i prawie nie pali. Z pustym bakiem szybuje sam.$(br2)$(l)Nurkowanie$(): wysoko przytrzymaj naprzód i w dół. Łopaty się składają. Puść, by wyrównać; przy ziemi wyrówna sam.$(br2)Wstecz hamuje. Samo w dół ląduje."),
        'ru_ru': ("Полёт на орнитоптере", "На земле крылья сложены вдоль хвоста. Поднимайтесь: они раскроются, забьют, и машина взлетит.$(br2)$(l)Планирование$(): на скорости отпустите все клавиши. Он медленно снижается и почти не тратит топлива. С пустым баком планирует сам.$(br2)$(l)Пике$(): на высоте держите вперёд и вниз. Крылья сложатся. Отпустите, чтобы выйти; у земли он выйдет сам.$(br2)Назад тормозит. Только вниз сажает."),
        'ja_jp': ("オーニソプターの操縦", "地上では羽は尾に沿ってたたまれている。上昇すると羽が開いて羽ばたき、離陸する。$(br2)$(l)滑空$()：高速飛行中にすべてのキーを離す。ゆっくり降下し、燃料はほぼ減らない。燃料切れでも自動で滑空する。$(br2)$(l)急降下$()：高所で前進と降下を押し続けると羽がたたまれる。離すと引き起こす。地面の近くでは自動で引き起こす。$(br2)後退でブレーキ。降下だけなら着陸。"),
        'ko_kr': ("오니솝터 조종", "땅에서는 날개가 꼬리를 따라 접혀 있습니다. 상승하면 날개가 펴져 퍼덕이고 이륙합니다.$(br2)$(l)활공$(): 빠르게 날 때 모든 키를 놓으세요. 천천히 내려가고 연료는 거의 들지 않습니다. 연료가 떨어져도 스스로 활공합니다.$(br2)$(l)급강하$(): 높은 곳에서 전진과 하강을 누르고 있으면 날개가 접힙니다. 놓으면 수평으로 돌아오고, 땅 가까이에서는 스스로 회복합니다.$(br2)후진은 제동, 하강만 누르면 착륙."),
        'zh_cn': ("驾驶扑翼机", "停在地面时，翼片沿机尾收拢。上升时翼片展开、扑动，随即起飞。$(br2)$(l)滑翔$()：高速飞行时松开所有按键。它会缓慢下降，几乎不耗燃料。燃料耗尽时会自动滑翔。$(br2)$(l)俯冲$()：在高处按住前进和下降，翼片收拢，机头朝下。松开即可拉起；接近地面时会自动拉起。$(br2)后退为刹车。只按下降则着陆。"),
    },
}


def main():
    for anchor, texts in PAGES.items():
        for lang, (title, text) in texts.items():
            path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'ressources.json')
            with open(path, encoding='utf-8') as f:
                entry = json.load(f)
            body = '$(l)' + title + '$()$(br2)' + text
            entry['pages'] = [p for p in entry['pages'] if p.get('anchor') != anchor]
            entry['pages'].append({'type': 'patchouli:text', 'anchor': anchor, 'text': body})
            size = len(body.replace('$(l)', '').replace('$()', '').replace('$(br2)', ''))
            if size > 410:
                print('long:', anchor, lang, size)
            with open(path, 'w', encoding='utf-8', newline='\n') as f:
                f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('kits guide: %d languages' % len(PAGES['kits']))


if __name__ == '__main__':
    main()
