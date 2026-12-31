#!/usr/bin/env python3
"""The page of the spice run, last of the spice entry, in the eleven languages: python tools/spicerun_guide.py
The numbers come from dune_spr_engine.js; tools/test_spicerun.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'spicerun'
TITLE = {
    'en_us': "The spice run",
    'fr_fr': "La course à l'épice",
    'de_de': "Die Spice-Fahrt",
    'es_es': "La carrera de especia",
    'it_it': "La corsa alla spezia",
    'pt_br': "A corrida da especiaria",
    'pl_pl': "Wyprawa po przyprawę",
    'ru_ru': "Рейд за пряностью",
    'ja_jp': "スパイス採掘行",
    'ko_kr': "스파이스 채취 원정",
    'zh_cn': "香料采集行动",
}
TEXT = {
    'en_us': "Your counsellor leases a harvester and $(l)6$() men for $(l)40$() solari. Choose one of $(l)3$() fields, place your men, then start.$(br2)Keep a lookout: without one you hear the worm late. Call the carryall in time, or the worm takes everything. The hold keeps $(l)144$() spice, shared by the crew. Next lease after $(l)30$() minutes.",
    'fr_fr': "Votre conseiller loue une moissonneuse et $(l)6$() hommes pour $(l)40$() solaris. Choisissez un champ sur $(l)3$(), placez vos hommes, puis lancez.$(br2)Gardez un guetteur : sans lui, vous entendez le ver trop tard. Appelez le porteur à temps, ou le ver prend tout. La soute garde $(l)144$() épices, partagées par l'équipage. Location suivante après $(l)30$() minutes.",
    'de_de': "Dein Berater vermietet einen Ernter und $(l)6$() Mann für $(l)40$() Solari. Wähle eines von $(l)3$() Feldern, stelle deine Leute auf und fang an.$(br2)Halte einen Ausguck: Ohne ihn hörst du den Wurm spät. Ruf den Carryall rechtzeitig, sonst holt der Wurm alles. Der Laderaum fasst $(l)144$() Spice für die ganze Mannschaft. Nächste Miete nach $(l)30$() Minuten.",
    'es_es': "Tu consejero alquila una cosechadora y $(l)6$() hombres por $(l)40$() solaris. Elige uno de $(l)3$() campos, coloca a tus hombres y empieza.$(br2)Ten un vigía: sin él oyes tarde al gusano. Llama al carryall a tiempo, o el gusano se lo lleva todo. La bodega guarda $(l)144$() de especia, a repartir. Otro alquiler tras $(l)30$() minutos.",
    'it_it': "Il tuo consigliere noleggia una mietitrice e $(l)6$() uomini per $(l)40$() solari. Scegli uno di $(l)3$() campi, disponi gli uomini e comincia.$(br2)Tieni una vedetta: senza, senti tardi il verme. Chiama il carryall in tempo, o il verme prende tutto. La stiva tiene $(l)144$() di spezia, divisa tra voi. Nuovo noleggio dopo $(l)30$() minuti.",
    'pt_br': "Seu conselheiro aluga uma colheitadeira e $(l)6$() homens por $(l)40$() solari. Escolha um de $(l)3$() campos, posicione os homens e comece.$(br2)Tenha um vigia: sem ele, você ouve o verme tarde. Chame o carryall a tempo, ou o verme leva tudo. O porão guarda $(l)144$() de especiaria, dividida entre vocês. Novo aluguel após $(l)30$() minutos.",
    'pl_pl': "Doradca wynajmie ci żniwiarkę i $(l)6$() ludzi za $(l)40$() solari. Wybierz jedno z $(l)3$() pól, rozstaw ludzi i zaczynaj.$(br2)Miej czujkę: bez niej późno usłyszysz czerwia. Wezwij carryall na czas, inaczej czerw zabierze wszystko. Ładownia mieści $(l)144$() przyprawy do podziału. Kolejny wynajem po $(l)30$() minutach.",
    'ru_ru': "Советник сдаёт харвестер и $(l)6$() людей за $(l)40$() соляри. Выберите одно из $(l)3$() полей, расставьте людей и начинайте.$(br2)Держите дозорного: без него вы поздно услышите червя. Вызовите каргон вовремя, иначе червь заберёт всё. Трюм вмещает $(l)144$() пряности на всех. Новая аренда через $(l)30$() минут.",
    'ja_jp': "相談役から採掘機と乗員$(l)6$()人を$(l)40$()ソラリで借ります。$(l)3$()つの採掘場から一つ選び、乗員を配置して始めます。$(br2)見張りを置きましょう。いないと砂虫に気づくのが遅れます。キャリーオールを早めに呼ばないと、すべて呑まれます。積荷はスパイス$(l)144$()まで、皆で分けます。次に借りられるのは$(l)30$()分後です。",
    'ko_kr': "고문에게 수확기와 승무원 $(l)6$()명을 $(l)40$() 솔라리에 빌립니다. 채취지 $(l)3$()곳 중 하나를 고르고 사람을 배치한 뒤 시작하세요.$(br2)망보기를 두세요. 없으면 모래벌레를 늦게 알아챕니다. 캐리올을 제때 부르지 않으면 모두 삼켜집니다. 화물칸은 스파이스 $(l)144$()개까지이며 함께 나눕니다. 다음 임대는 $(l)30$()분 뒤입니다.",
    'zh_cn': "顾问以$(l)40$()索拉里出租一台采集机和$(l)6$()名人员。从$(l)3$()处香料田中选一处，安排好人手，然后开工。$(br2)要留一名瞭望员：没有他，你很晚才会发觉沙虫。及时呼叫运载机，否则一切都归沙虫。货舱最多装$(l)144$()香料，由全队平分。$(l)30$()分钟后才能再次租用。",
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'epice.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        body = '$(l)' + TITLE[lang] + '$()$(br2)' + text
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') != ANCHOR]
        entry['pages'].append({'type': 'patchouli:text', 'anchor': ANCHOR, 'text': body})
        size = len(body.replace('$(l)', '').replace('$()', '').replace('$(br2)', ''))
        if size > 410:
            print('long:', lang, size)
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('spice run guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
