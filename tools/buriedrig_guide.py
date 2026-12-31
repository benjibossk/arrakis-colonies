#!/usr/bin/env python3
"""The page of the buried harvester, last of the sands entry, in the eleven languages: python tools/buriedrig_guide.py
The numbers come from dune_buriedrig_engine.js; tools/test_buriedrig.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'buriedrig'
TITLE = {
    'en_us': "The buried harvester",
    'fr_fr': "La moissonneuse ensevelie",
    'de_de': "Der verschüttete Ernter",
    'es_es': "La cosechadora enterrada",
    'it_it': "La mietitrice sepolta",
    'pt_br': "A colheitadeira soterrada",
    'pl_pl': "Zasypana żniwiarka",
    'ru_ru': "Погребённый харвестер",
    'ja_jp': "埋もれた採掘機",
    'ko_kr': "묻힌 수확기",
    'zh_cn': "被掩埋的采集机",
}
TEXT = {
    'en_us': "Sometimes the wind uncovers an old harvester in the deep desert. Its engine is worth the trip: it goes into a harvester or crawler kit.$(br2)A plug of fused sand holds it. Only a Create drill cuts it: drill $(l)12$() blocks and the engine comes loose.$(br2)The worm hears the drill and passes $(l)2$() minutes later. Stop the machine and climb on the hull, or the sand fuses again. Then it leaves you $(l)3$() minutes.",
    'fr_fr': "Le vent découvre parfois une vieille moissonneuse dans le désert profond. Son moteur vaut le voyage : il entre dans un kit de moissonneuse ou de chenille.$(br2)Du sable fondu le retient. Seule une foreuse Create l'entame : forez $(l)12$() blocs et il se libère.$(br2)Le ver entend la foreuse et passe $(l)2$() minutes après. Arrêtez-la, montez sur la coque, sinon le sable se ressoude. Puis $(l)3$() minutes de calme.",
    'de_de': "Manchmal legt der Wind in der tiefen Wüste einen alten Ernter frei. Sein Motor lohnt die Reise: Er passt in einen Ernter- oder Raupenbausatz.$(br2)Geschmolzener Sand hält ihn fest. Nur ein Create-Bohrer schneidet ihn: nach $(l)12$() Blöcken ist er frei.$(br2)Der Wurm hört den Bohrer und kommt $(l)2$() Minuten später. Anhalten und auf den Rumpf, sonst verschmilzt der Sand. Dann $(l)3$() Minuten Ruhe.",
    'es_es': "A veces el viento descubre una vieja cosechadora en el desierto profundo. Su motor vale el viaje: entra en un kit de cosechadora o de oruga.$(br2)La arena fundida lo retiene. Solo un taladro de Create la corta: perfora $(l)12$() bloques y se suelta.$(br2)El gusano oye el taladro y pasa $(l)2$() minutos después. Páralo y sube al casco, o la arena se funde de nuevo. Luego, $(l)3$() minutos de calma.",
    'it_it': "A volte il vento scopre una vecchia mietitrice nel deserto profondo. Il suo motore vale il viaggio: entra in un kit di mietitrice o di cingolato.$(br2)La sabbia fusa lo trattiene. Solo una trivella di Create la taglia: fora $(l)12$() blocchi e si libera.$(br2)Il verme sente la trivella e passa $(l)2$() minuti dopo. Fermala e sali sullo scafo, o la sabbia si risalda. Poi $(l)3$() minuti di calma.",
    'pt_br': "Às vezes o vento descobre uma velha colheitadeira no deserto profundo. O motor vale a viagem: entra num kit de colheitadeira ou de lagarta.$(br2)A areia fundida o prende. Só uma broca do Create a corta: perfure $(l)12$() blocos e ele se solta.$(br2)O verme ouve a broca e passa $(l)2$() minutos depois. Pare-a e suba no casco, ou a areia se funde de novo. Depois, $(l)3$() minutos de calma.",
    'pl_pl': "Czasem wiatr odsłania starą żniwiarkę na głębokiej pustyni. Jej silnik jest wart wyprawy: pasuje do zestawu żniwiarki lub gąsienicy.$(br2)Trzyma go stopiony piasek. Tnie go tylko wiertło Create: po $(l)12$() blokach silnik puszcza.$(br2)Czerw słyszy wiertło i przechodzi $(l)2$() minuty później. Zatrzymaj je i wejdź na kadłub, bo piasek znów się stopi. Potem $(l)3$() minuty spokoju.",
    'ru_ru': "Порой ветер открывает в глубокой пустыне старый харвестер. Его двигатель стоит пути: он идёт в набор харвестера или краулера.$(br2)Его держит оплавленный песок. Режет его только бур Create: $(l)12$() блоков, и двигатель свободен.$(br2)Червь слышит бур и проходит через $(l)2$() минуты. Остановите бур и встаньте на корпус, иначе песок сплавится снова. Затем $(l)3$() минуты покоя.",
    'ja_jp': "深い砂漠で、風が古い採掘機をあらわにすることがある。そのエンジンは採掘機やクローラーのキットに使える。$(br2)溶けて固まった砂が押さえていて、削れるのはCreateのドリルだけ。$(l)12$()ブロック掘ればエンジンが外れる。$(br2)砂虫は音を聞きつけ、$(l)2$()分後に通る。機械を止めて船体に登らないと砂がまた固まる。その後$(l)3$()分は静かだ。",
    'ko_kr': "깊은 사막에서 바람이 오래된 수확기를 드러낼 때가 있다. 그 엔진은 수확기나 크롤러 키트에 쓰인다.$(br2)녹아 굳은 모래가 엔진을 붙잡고 있고, Create 드릴만 뚫을 수 있다. $(l)12$()블록을 뚫으면 풀려난다.$(br2)모래벌레가 소리를 듣고 $(l)2$()분 뒤 지나간다. 기계를 멈추고 선체에 오르지 않으면 모래가 다시 굳는다. 그 뒤 $(l)3$()분은 조용하다.",
    'zh_cn': "风有时会在沙漠深处吹露出一台旧采集机。它的引擎值得一去：可用于采集机或履带车套件。$(br2)熔结的沙封住了它，只有机械动力的钻头能切开：钻掉$(l)12$()块，引擎就会松脱。$(br2)沙虫听见钻头，$(l)2$()分钟后经过。停下机器，爬上船壳，否则沙会重新熔结。之后有$(l)3$()分钟的平静。",
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'sables.json')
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
    print('buried harvester guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
