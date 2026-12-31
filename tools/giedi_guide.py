#!/usr/bin/env python3
"""The page of Giedi Prime made again, last of the goods entry, in the eleven languages: python tools/giedi_guide.py
The numbers come from dune_giedi_engine.js; tools/test_giedi.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'giedi'
TITLE = {
    'en_us': "Giedi Prime made again",
    'fr_fr': "Giedi Prime refaite",
    'de_de': "Giedi Prime, neu gemacht",
    'es_es': "Giedi Prime rehecho",
    'it_it': "Giedi Prime rifatto",
    'pt_br': "Giedi Prime refeito",
    'pl_pl': "Giedi Prime na nowo",
    'ru_ru': "Обновление Гьеди Прайм",
    'ja_jp': "よみがえるジエディ・プライム",
    'ko_kr': "다시 세우는 지에디 프라임",
    'zh_cn': "重建杰第主星",
}
TEXT = {
    'en_us': "On Giedi Prime, on open level ground, your counsel lets you survey one of $(l)5$() districts. Read the lectern and the campfire, then name three posts.$(br2)Beat the guards, stop the machine, break its copper, clean the oil, plant and pour water. Sparks show what is left.$(br2)House one or two groups. Each district pays $(l)150$() solari once, then its forest grows day after day.",
    'fr_fr': "Sur Giedi Prime, en terrain plat et libre, votre conseiller fait étudier l'un des $(l)5$() quartiers. Lisez le pupitre et le feu, puis nommez trois poteaux.$(br2)Battez les gardes, arrêtez la machine, cassez son cuivre, ôtez le pétrole, plantez, versez l'eau. Des étincelles montrent le reste.$(br2)Logez un ou deux groupes. Chaque quartier paie $(l)150$() solari une fois, puis sa forêt pousse.",
    'de_de': "Auf Giedi Prime, auf freiem ebenem Boden, lässt dein Berater eines von $(l)5$() Vierteln erkunden. Lies Pult und Lagerfeuer, benenne dann drei Pfosten.$(br2)Besiege die Wachen, halte die Maschine an, brich ihr Kupfer, räum das Öl, pflanze, gieße Wasser. Funken zeigen den Rest.$(br2)Nimm ein oder zwei Gruppen auf. Jedes Viertel zahlt einmal $(l)150$() Solari, dann wächst sein Wald.",
    'es_es': "En Giedi Prime, en terreno llano y libre, tu consejero te deja estudiar uno de $(l)5$() distritos. Lee el atril y la hoguera y nombra tres postes.$(br2)Vence a los guardias, para la máquina, rompe su cobre, quita el petróleo, planta y vierte agua. Las chispas muestran lo que falta.$(br2)Aloja a uno o dos grupos. Cada distrito paga $(l)150$() solari una vez y luego crece su bosque.",
    'it_it': "Su Giedi Prime, su terreno piano e libero, il consigliere ti fa studiare uno di $(l)5$() quartieri. Leggi il leggio e il falò, poi nomina tre pali.$(br2)Batti le guardie, ferma la macchina, rompi il rame, togli il petrolio, pianta e versa acqua. Le scintille mostrano ciò che manca.$(br2)Ospita uno o due gruppi. Ogni quartiere paga $(l)150$() solari una volta, poi cresce la foresta.",
    'pt_br': "Em Giedi Prime, em terreno plano e livre, seu conselheiro deixa estudar um de $(l)5$() distritos. Leia o atril e a fogueira e nomeie três postes.$(br2)Vença os guardas, pare a máquina, quebre o cobre, tire o petróleo, plante e despeje água. Faíscas mostram o que falta.$(br2)Abrigue um ou dois grupos. Cada distrito paga $(l)150$() solari uma vez, e a floresta cresce.",
    'pl_pl': "Na Giedi Prime, na wolnym równym terenie, doradca pozwala zbadać jedną z $(l)5$() dzielnic. Przeczytaj pulpit i ognisko, potem nazwij trzy słupy.$(br2)Pokonaj straże, zatrzymaj maszynę, rozbij miedź, usuń ropę, sadź i wlej wodę. Iskry pokazują, co zostało.$(br2)Zakwateruj jedną lub dwie grupy. Dzielnica płaci raz $(l)150$() solari, potem rośnie las.",
    'ru_ru': "На Гьеди Прайм, на ровном свободном месте, советник даёт изучить один из $(l)5$() районов. Прочтите пюпитр и костёр, затем назовите три столба.$(br2)Победите стражу, остановите машину, разбейте медь, уберите нефть, сажайте, лейте воду. Искры покажут остаток.$(br2)Поселите одну-две группы. Район платит $(l)150$() солари один раз, затем растёт лес.",
    'ja_jp': "ジエディ・プライムの平らな空き地で、相談役を通じて$(l)5$()つの地区の一つを調査できます。書見台と焚き火を読み、三本の柱の正体を当てましょう。$(br2)衛兵を倒し、機械を止め、銅を壊し、油を除き、苗を植え、水を注ぎます。残りは火花が示します。$(br2)一組か二組を住まわせます。各地区は一度だけ$(l)150$()ソラリを払い、森が日ごとに育ちます。",
    'ko_kr': "지에디 프라임의 평평한 빈 땅에서 조언자를 통해 $(l)5$()개 구역 중 하나를 조사하세요. 독서대와 모닥불을 읽고 세 기둥의 정체를 맞히세요.$(br2)경비를 물리치고 기계를 멈추고 구리를 부수고 기름을 걷고 나무를 심고 물을 부으세요. 남은 일은 불꽃이 알려 줍니다.$(br2)한두 무리를 살게 하세요. 구역마다 한 번 $(l)150$() 솔라리를 주고 숲이 자랍니다.",
    'zh_cn': "在杰第主星平坦的空地上，通过顾问勘察$(l)5$()个区域之一。阅读讲台和营火，然后说出三根柱子的身份。$(br2)击败守卫，停下机器，敲碎铜块，清除石油，种树并倒水。火花会标出剩余的工作。$(br2)安置一两批人。每个区域只支付一次$(l)150$()索拉里，之后森林日渐生长。",
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'ressources.json')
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
    print('giedi guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
