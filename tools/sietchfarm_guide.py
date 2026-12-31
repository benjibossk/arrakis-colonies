#!/usr/bin/env python3
"""The two pages of the sietch farm in the Fremen chapter of the guide, in the eleven languages: python tools/sietchfarm_guide.py
The numbers come from server/kubejs/server_scripts/dune_sietchfarm_engine.js (SF, SF_STEPS); tools/test_sietchfarm.js compares them."""
import json, os

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                    'server', 'kubejs', 'assets', 'dune', 'patchouli_books', 'guide')
TEXT = {
    'en_us': ["$(l)The sietch farm$()$(br2)Feed the tribe with a machine. On Arrakis, under a roof or in a cave, let a mechanical harvester or plough move over a field. Place a $(l)packager$() within 24 blocks and tell your $(l)counsellor$() it is your farm.$(br2)The more the machine works, the more you may send: up to $(l)32 rations$() a day.",
              "$(l)Feeding the sietch$()$(br2)Pack bread or baked potatoes with the address $(l)sietch$(), and one tree fertilizer for 8 rations. Give the parcel to the $(l)naib$(). Water comes from the tribe's cistern: keep it filled.$(br2)The tribe eats 16 rations a day. After 3, 7 and 14 days fed, the naib thanks those who sent enough."],
    'fr_fr': ["$(l)La ferme du sietch$()$(br2)Nourrissez la tribu avec une machine. Sur Arrakis, sous un toit ou dans une grotte, faites passer une moissonneuse mécanique ou une charrue sur un champ. Posez un $(l)emballeur$() à moins de 24 blocs et dites à votre $(l)conseiller$() que c'est votre ferme.$(br2)Plus la machine travaille, plus vous pouvez envoyer : jusqu'à $(l)32 rations$() par jour.",
              "$(l)Nourrir le sietch$()$(br2)Emballez du pain ou des pommes de terre cuites à l'adresse $(l)sietch$(), et un engrais pour arbres pour 8 rations. Donnez le colis au $(l)naib$(). L'eau vient de la citerne de la tribu : gardez-la remplie.$(br2)La tribu mange 16 rations par jour. Après 3, 7 et 14 jours nourris, le naib remercie ceux qui ont assez envoyé."],
    'de_de': ["$(l)Die Sietch-Farm$()$(br2)Ernähre den Stamm mit einer Maschine. Lass auf Arrakis, unter einem Dach oder in einer Höhle, einen mechanischen Ernter oder Pflug über ein Feld fahren. Stelle einen $(l)Verpacker$() höchstens 24 Blöcke entfernt auf und melde ihn deinem $(l)Berater$() als Farm.$(br2)Je mehr die Maschine arbeitet, desto mehr darfst du schicken: bis zu $(l)32 Rationen$() am Tag.",
              "$(l)Den Sietch ernähren$()$(br2)Packe Brot oder Ofenkartoffeln mit der Adresse $(l)sietch$() ein, dazu einen Baumdünger für 8 Rationen. Gib das Paket dem $(l)Naib$(). Das Wasser kommt aus der Zisterne des Stammes: Halte sie gefüllt.$(br2)Der Stamm isst 16 Rationen am Tag. Nach 3, 7 und 14 satten Tagen dankt der Naib allen, die genug geschickt haben."],
    'es_es': ["$(l)La granja del sietch$()$(br2)Alimenta a la tribu con una máquina. En Arrakis, bajo techo o en una cueva, haz pasar una cosechadora mecánica o un arado por un campo. Pon un $(l)empaquetador$() a menos de 24 bloques y di a tu $(l)consejero$() que es tu granja.$(br2)Cuanto más trabaja la máquina, más puedes enviar: hasta $(l)32 raciones$() al día.",
              "$(l)Alimentar al sietch$()$(br2)Empaqueta pan o patatas asadas con la dirección $(l)sietch$(), y un fertilizante para árboles por cada 8 raciones. Da el paquete al $(l)naib$(). El agua sale de la cisterna de la tribu: mantenla llena.$(br2)La tribu come 16 raciones al día. Tras 3, 7 y 14 días alimentada, el naib da las gracias a quien envió bastante."],
    'it_it': ["$(l)La fattoria del sietch$()$(br2)Nutri la tribù con una macchina. Su Arrakis, sotto un tetto o in una grotta, fai passare una mietitrice meccanica o un aratro su un campo. Metti un $(l)imballatore$() entro 24 blocchi e di' al tuo $(l)consigliere$() che è la tua fattoria.$(br2)Più la macchina lavora, più puoi mandare: fino a $(l)32 razioni$() al giorno.",
              "$(l)Nutrire il sietch$()$(br2)Imballa pane o patate al forno con l'indirizzo $(l)sietch$(), e un fertilizzante per alberi ogni 8 razioni. Dai il pacco al $(l)naib$(). L'acqua viene dalla cisterna della tribù: tienila piena.$(br2)La tribù mangia 16 razioni al giorno. Dopo 3, 7 e 14 giorni di pasti, il naib ringrazia chi ha mandato abbastanza."],
    'pt_br': ["$(l)A fazenda do sietch$()$(br2)Alimente a tribo com uma máquina. Em Arrakis, sob um teto ou em uma caverna, faça uma colheitadeira mecânica ou um arado passar por um campo. Ponha uma $(l)empacotadora$() a até 24 blocos e diga ao seu $(l)conselheiro$() que é a sua fazenda.$(br2)Quanto mais a máquina trabalha, mais você pode enviar: até $(l)32 rações$() por dia.",
              "$(l)Alimentar o sietch$()$(br2)Embale pão ou batatas assadas com o endereço $(l)sietch$(), e um fertilizante de árvore para cada 8 rações. Dê o pacote ao $(l)naib$(). A água vem da cisterna da tribo: mantenha-a cheia.$(br2)A tribo come 16 rações por dia. Depois de 3, 7 e 14 dias alimentada, o naib agradece a quem enviou o bastante."],
    'pl_pl': ["$(l)Farma siczy$()$(br2)Wyżyw plemię maszyną. Na Arrakis, pod dachem albo w jaskini, niech mechaniczny żniwiarz lub pług jeździ po polu. Postaw $(l)pakowacz$() najwyżej 24 bloki dalej i powiedz swojemu $(l)doradcy$(), że to twoja farma.$(br2)Im więcej maszyna pracuje, tym więcej możesz wysłać: do $(l)32 racji$() dziennie.",
              "$(l)Wyżywić sicz$()$(br2)Zapakuj chleb lub pieczone ziemniaki z adresem $(l)sietch$() i jeden nawóz do drzew na 8 racji. Oddaj paczkę $(l)naibowi$(). Wodę daje cysterna plemienia: dbaj, by była pełna.$(br2)Plemię zjada 16 racji dziennie. Po 3, 7 i 14 sytych dniach naib dziękuje tym, którzy wysłali dość."],
    'ru_ru': ["$(l)Ферма сиетча$()$(br2)Накорми племя с помощью машины. На Арракисе, под крышей или в пещере, пусть механический комбайн или плуг ездит по полю. Поставь $(l)упаковщик$() не дальше 24 блоков и скажи $(l)советнику$(), что это твоя ферма.$(br2)Чем больше работает машина, тем больше можно отправить: до $(l)32 пайков$() в день.",
              "$(l)Накормить сиетч$()$(br2)Упакуй хлеб или печёный картофель с адресом $(l)sietch$() и одно удобрение для деревьев на 8 пайков. Отдай посылку $(l)наибу$(). Воду даёт цистерна племени: следи, чтобы она была полна.$(br2)Племя съедает 16 пайков в день. После 3, 7 и 14 сытых дней наиб благодарит тех, кто отправил достаточно."],
    'ja_jp': ["$(l)シーチの農場$()$(br2)機械で部族を養おう。アラキスの屋根の下か洞窟で、メカニカルハーベスターかプラウを畑の上で動かす。24ブロック以内に$(l)梱包機$()を置き、$(l)相談役$()に自分の農場だと伝える。$(br2)機械が働くほど多く送れる。1日$(l)32食$()まで。",
              "$(l)シーチを養う$()$(br2)パンかベイクドポテトを宛先$(l)sietch$()で梱包し、8食につき樹木用肥料を1つ入れる。荷物を$(l)ナイブ$()に渡す。水は部族の貯水槽から出るので、満たしておくこと。$(br2)部族は1日16食を食べる。3日、7日、14日養うと、十分に送った者にナイブが礼をする。"],
    'ko_kr': ["$(l)시에치 농장$()$(br2)기계로 부족을 먹이세요. 아라키스의 지붕 아래나 동굴에서 기계식 수확기나 쟁기를 밭 위로 움직이세요. 24블록 안에 $(l)포장기$()를 놓고 $(l)조언자$()에게 자신의 농장이라고 말하세요.$(br2)기계가 일할수록 더 많이 보낼 수 있습니다. 하루 $(l)32인분$()까지입니다.",
              "$(l)시에치 먹이기$()$(br2)빵이나 구운 감자를 주소 $(l)sietch$()로 포장하고, 8인분마다 나무 비료를 하나 넣으세요. 소포를 $(l)나이브$()에게 주세요. 물은 부족의 저수조에서 나오니 채워 두세요.$(br2)부족은 하루 16인분을 먹습니다. 3일, 7일, 14일 동안 먹이면 나이브가 충분히 보낸 이에게 보답합니다."],
    'zh_cn': ["$(l)穴地农场$()$(br2)用机器养活部落。在厄拉科斯的屋顶下或洞穴里，让动力收割机或动力犁在田地上移动。在 24 格内放置$(l)打包机$()，并告诉你的$(l)顾问$()这是你的农场。$(br2)机器干得越多，你能送的就越多：每天最多 $(l)32 份口粮$()。",
              "$(l)养活穴地$()$(br2)把面包或烤马铃薯装进地址为 $(l)sietch$() 的包裹，每 8 份口粮配一份树木肥料。把包裹交给$(l)耐布$()。用水来自部落的蓄水池：记得把它装满。$(br2)部落每天吃 16 份口粮。吃饱 3、7、14 天后，耐布会答谢送得够多的人。"],
}

def main():
    for lang, pages in TEXT.items():
        assert len(pages) == 2, lang
        path = os.path.join(ROOT, lang, 'entries', 'fremen.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        # the pages of this file are the last ones: written again, never twice
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') not in ('sietchfarm', 'sietchfood')]
        for anchor, text in zip(('sietchfarm', 'sietchfood'), pages):
            entry['pages'].append({'type': 'patchouli:text', 'anchor': anchor, 'text': text})
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('sietch farm guide: %d languages, 2 pages' % len(TEXT))

if __name__ == '__main__':
    main()
