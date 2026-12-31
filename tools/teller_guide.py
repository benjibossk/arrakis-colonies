"""Writes the page of the storyteller in the guide, in every language, at the end of the teams. Run again after a change.

The numbers come from dune_teller_engine.js (TLR); tools/test_teller.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
PAGES = {
    'teller': {
        'en_us': ("The storyteller", "Find them in the tavern of your colony, or beside the naib of a sietch.$(br2)They tell three tales to your team. The saga: danger grows, breaks in a wave, then rests. The calm tale: long quiet times. The wild tale: no warning.$(br2)The tale changes how often camps appear and when your colony is raided. After a heavy loss you rest for $(l)30$() minutes. You may change after $(l)20$() minutes of play."),
        'fr_fr': ("Le conteur", "Il est à la taverne de votre colonie, ou près du naib d'un sietch.$(br2)Il propose trois récits à l'équipe. La saga : le danger monte, éclate, puis retombe. Le récit calme : de longs moments tranquilles. L'imprévisible : aucun signe.$(br2)Le récit règle la fréquence des camps et les raids sur la colonie. Après une lourde perte : $(l)30$() minutes de répit. Changement possible après $(l)20$() minutes de jeu."),
        'de_de': ("Der Erzähler", "Ihr findet ihn in der Taverne eurer Kolonie oder beim Naib eines Sietch.$(br2)Er kennt drei Geschichten. Die Saga: Gefahr wächst, bricht herein, dann Ruhe. Die ruhige: lange stille Zeiten. Die wilde: keine Warnung.$(br2)Sie bestimmt, wie oft Lager auftauchen und wann Überfälle kommen. Nach schweren Verlusten: $(l)30$() Minuten Ruhe. Wechsel nach $(l)20$() Minuten Spielzeit."),
        'es_es': ("El narrador", "Está en la taberna de vuestra colonia o junto al naib de un sietch.$(br2)Ofrece tres relatos. La saga: el peligro crece, estalla y descansa. El tranquilo: largos ratos de calma. El imprevisible: sin aviso.$(br2)El relato decide cada cuánto surgen campamentos y cuándo atacan la colonia. Tras una gran pérdida: $(l)30$() minutos de descanso. Se puede cambiar tras $(l)20$() minutos de juego."),
        'it_it': ("Il narratore", "È nella taverna della colonia o accanto al naib di un sietch.$(br2)Offre tre racconti. La saga: il pericolo cresce, esplode, poi riposa. Il calmo: lunghi momenti tranquilli. L'imprevedibile: nessun avviso.$(br2)Il racconto decide quanto spesso sorgono i campi e quando la colonia è assalita. Dopo una grave perdita: $(l)30$() minuti di riposo. Si cambia dopo $(l)20$() minuti di gioco."),
        'pt_br': ("O contador de histórias", "Ele fica na taverna da colônia ou ao lado do naib de um sietch.$(br2)Oferece três histórias. A saga: o perigo cresce, estoura e descansa. A calma: longos períodos tranquilos. A imprevisível: sem aviso.$(br2)A história decide a frequência dos acampamentos e dos ataques à colônia. Após uma grande perda: $(l)30$() minutos de descanso. Troca possível após $(l)20$() minutos de jogo."),
        'pl_pl': ("Opowiadacz", "Znajdziecie go w tawernie kolonii albo przy naibie siczy.$(br2)Zna trzy opowieści. Saga: zagrożenie rośnie, uderza falą, potem odpoczynek. Spokojna: długie ciche chwile. Nieprzewidywalna: bez ostrzeżenia.$(br2)Opowieść decyduje, jak często pojawiają się obozy i kiedy kolonia jest najeżdżana. Po ciężkiej stracie: $(l)30$() minut wytchnienia. Zmiana po $(l)20$() minutach gry."),
        'ru_ru': ("Сказитель", "Он в таверне вашей колонии или рядом с наибом сиетча.$(br2)У него три сказания. Сага: опасность растёт, бьёт волной, затем отдых. Спокойное: долгие тихие времена. Непредсказуемое: без предупреждений.$(br2)Сказание решает, как часто появляются лагеря и когда нападают на колонию. После тяжёлых потерь: $(l)30$() минут покоя. Сменить можно через $(l)20$() минут игры."),
        'ja_jp': ("語り部", "コロニーの酒場か、シーチのナイブのそばにいる。$(br2)物語は三つ。大河譚：危険が高まり、大波となり、その後は休み。静かな物語：長い平穏。気まぐれな物語：予告なし。$(br2)物語によって、野営地の現れる頻度と襲撃の時期が変わる。大きな損害の後は$(l)30$()分の休み。$(l)20$()分遊ぶと変更できる。"),
        'ko_kr': ("이야기꾼", "식민지의 선술집이나 시에치의 나이브 곁에 있습니다.$(br2)이야기는 세 가지입니다. 대서사: 위험이 커지고 몰아친 뒤 쉽니다. 잔잔한 이야기: 긴 평온. 종잡을 수 없는 이야기: 예고가 없습니다.$(br2)이야기에 따라 야영지가 나타나는 빈도와 습격 시기가 달라집니다. 큰 손실 뒤에는 $(l)30$()분 동안 쉽니다. $(l)20$()분 플레이한 뒤 바꿀 수 있습니다."),
        'zh_cn': ("说书人", "他在殖民地的酒馆里，或在穴地的耐布身旁。$(br2)他有三个故事。传奇：危险升高，化作大浪，然后休整。平静的故事：长时间的安宁。莫测的故事：毫无预警。$(br2)故事决定营地出现的频率和殖民地遭袭的时机。惨重损失之后：休整$(l)30$()分钟。游玩$(l)20$()分钟后可以更换。"),
    }
}

def main():
    guide = os.path.join(ASSETS, 'patchouli_books', 'guide')
    for lang in sorted(PAGES['teller']):
        path = os.path.join(guide, lang, 'entries', 'equipe.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') not in PAGES]
        for anchor, texts in PAGES.items():
            title, text = texts[lang]
            body = '$(l)' + title + '$()$(br2)' + text
            entry['pages'].append({'type': 'patchouli:text', 'anchor': anchor, 'text': body})
            size = len(body.replace('$(l)', '').replace('$()', '').replace('$(br2)', ''))
            if size > 410:
                print('long:', lang, anchor, size)
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('teller guide: %d languages' % len(PAGES['teller']))


if __name__ == '__main__':
    main()
