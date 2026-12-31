"""Writes the page of the posts and the intrigue cards in the guide, in every language, at the end of the front. Run again after a change.

The numbers come from dune_intrigue_engine.js (ITG); tools/test_intrigue.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
PAGES = {
    'intrigue': {
        'en_us': ("The posts and the cards", "Before a battle, share four posts: supply, scouts, sabotage and talks. Alone or with one friend, you hold two each.$(br2)A finished task gives you a secret card. The envoy listens to one word only: read what he says.$(br2)Play your cards in battle with the baton, $(l)20$() seconds apart for the whole team. An officer fills an empty post with a weak card for everybody."),
        'fr_fr': ("Les postes et les cartes", "Avant une bataille, partagez-vous quatre postes : ravitaillement, éclaireurs, sabotage, négociation. Seul ou à deux, vous en tenez deux chacun.$(br2)Une tâche finie donne une carte secrète. L'envoyé n'écoute qu'un seul mot : lisez ce qu'il dit.$(br2)Jouez vos cartes au combat avec le bâton, à $(l)20$() secondes d'écart pour l'équipe. Un officier tient un poste vide : carte faible, pour tous."),
        'de_de': ("Die Posten und die Karten", "Teilt vor einer Schlacht vier Posten auf: Nachschub, Späher, Sabotage, Verhandlung. Allein oder zu zweit hat jeder zwei.$(br2)Eine erledigte Aufgabe bringt eine geheime Karte. Der Gesandte hört nur auf ein Wort: Lest, was er sagt.$(br2)Spielt Karten in der Schlacht mit dem Stab, im Team $(l)20$() Sekunden Abstand. Leere Posten besetzt ein Offizier: schwache Karte für alle."),
        'es_es': ("Los puestos y las cartas", "Antes de una batalla, repartid cuatro puestos: suministros, exploradores, sabotaje y negociación. Solo o en pareja, dos cada uno.$(br2)Una tarea terminada da una carta secreta. El enviado solo escucha una palabra: leed lo que dice.$(br2)Jugad las cartas en batalla con el bastón, cada $(l)20$() segundos para el equipo. Un oficial cubre un puesto vacío: carta débil para todos."),
        'it_it': ("I posti e le carte", "Prima di una battaglia dividetevi quattro posti: rifornimenti, esploratori, sabotaggio, trattativa. Da soli o in due, due a testa.$(br2)Un compito finito dà una carta segreta. L'inviato ascolta una sola parola: leggete cosa dice.$(br2)Giocate le carte in battaglia con il bastone, ogni $(l)20$() secondi per la squadra. Un ufficiale tiene un posto vuoto: carta debole per tutti."),
        'pt_br': ("Os postos e as cartas", "Antes de uma batalha, dividam quatro postos: suprimentos, batedores, sabotagem e negociação. Sozinho ou em dupla, dois para cada um.$(br2)Uma tarefa concluída dá uma carta secreta. O enviado só escuta uma palavra: leiam o que ele diz.$(br2)Joguem as cartas na batalha com o bastão, a cada $(l)20$() segundos para a equipe. Um oficial ocupa um posto vazio: carta fraca para todos."),
        'pl_pl': ("Posterunki i karty", "Przed bitwą podzielcie cztery posterunki: zaopatrzenie, zwiadowcy, sabotaż, rozmowy. Samemu lub we dwoje każdy ma dwa.$(br2)Wykonane zadanie daje tajną kartę. Wysłannik słucha tylko jednego słowa: czytajcie, co mówi.$(br2)W bitwie zagrywajcie karty buławą, drużyna co $(l)20$() sekund. Pusty posterunek obsadza oficer: słaba karta dla wszystkich."),
        'ru_ru': ("Посты и карты", "Перед битвой поделите четыре поста: снабжение, разведка, диверсия, переговоры. В одиночку или вдвоём у каждого по два.$(br2)За выполненную задачу даётся тайная карта. Посланник слышит лишь одно слово: читайте, что он говорит.$(br2)В битве разыгрывайте карты жезлом, команда раз в $(l)20$() секунд. Пустой пост занимает офицер: слабая карта для всех."),
        'ja_jp': ("持ち場と札", "戦いの前に、補給・斥候・破壊工作・交渉の四つの持ち場を分け合う。一人か二人なら、それぞれ二つずつ。$(br2)務めを果たすと秘密の札が手に入る。使者の心に届く言葉は一つだけ。話をよく読もう。$(br2)札は戦いの中で指揮棒から使う。チームで$(l)20$()秒おき。空いた持ち場は士官が埋め、弱い札を全員が使える。"),
        'ko_kr': ("부서와 카드", "전투 전에 보급, 정찰, 파괴 공작, 협상의 네 부서를 나눠 맡으세요. 혼자이거나 둘이면 각자 두 개씩 맡습니다.$(br2)임무를 마치면 비밀 카드를 받습니다. 사절은 한 가지 말에만 귀를 기울이니 그의 말을 잘 읽으세요.$(br2)카드는 전투 중 지휘봉으로 쓰며, 팀 전체가 $(l)20$()초 간격입니다. 빈 부서는 장교가 맡아 모두가 쓸 약한 카드를 줍니다."),
        'zh_cn': ("岗位与计策牌", "战斗前分担四个岗位：补给、侦察、破坏、谈判。一人或两人时，每人担任两个。$(br2)完成任务可得一张秘密计策牌。使者只听得进一种话：仔细读他说的内容。$(br2)战斗中用指挥棒出牌，全队每$(l)20$()秒一张。空缺岗位由军官填补，给大家一张弱牌。"),
    },
}

def main():
    guide = os.path.join(ASSETS, 'patchouli_books', 'guide')
    for lang in sorted(PAGES['intrigue']):
        path = os.path.join(guide, lang, 'entries', 'front.json')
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
    print('intrigue guide: %d languages' % len(PAGES['intrigue']))


if __name__ == '__main__':
    main()
