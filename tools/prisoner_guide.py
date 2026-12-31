#!/usr/bin/env python3
"""The page of the cells of Carthag, last of the front entry, in the eleven languages: python tools/prisoner_guide.py
The numbers come from dune_prisoner_engine.js; tools/test_prisoner.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'prisoner'
TITLE = {
    'en_us': "Prisoner",
    'fr_fr': "Prisonnier",
    'de_de': "Gefangen",
    'es_es': "Prisionero",
    'it_it': "Prigioniero",
    'pt_br': "Prisioneiro",
    'pl_pl': "Jeniec",
    'ru_ru': "Пленник",
    'ja_jp': "捕虜",
    'ko_kr': "포로",
    'zh_cn': "俘虏",
}
TEXT = {
    'en_us': "When a Harkonnen or a Sardaukar strikes you down, you have $(l)20$() seconds to surrender. Say nothing and you die as usual.$(br2)If you yield, you wake in a cell near Carthag with all you carry. Speak with the Fremen next door, scrape the cracked stone crouched, and stand when the jailer comes. Friends can beat the guards. After $(l)10$() minutes you are thrown out.",
    'fr_fr': "Quand un Harkonnen ou un Sardaukar vous abat, vous avez $(l)20$() secondes pour vous rendre. Sans réponse, vous mourez comme d'habitude.$(br2)Rendu, vous vous réveillez dans une cellule près de Carthag avec vos affaires. Parlez au Fremen voisin, grattez accroupi la pierre fendue, levez-vous quand le geôlier vient. Des amis peuvent battre les gardes. Après $(l)10$() minutes, on vous jette dehors.",
    'de_de': "Streckt dich ein Harkonnen oder Sardaukar nieder, hast du $(l)20$() Sekunden, um dich zu ergeben. Schweigst du, stirbst du wie sonst.$(br2)Ergibst du dich, erwachst du mit deiner Habe in einer Zelle bei Carthag. Sprich mit dem Fremen nebenan, schab geduckt am rissigen Stein und steh auf, wenn der Wärter kommt. Freunde können die Wachen schlagen. Nach $(l)10$() Minuten wirft man dich hinaus.",
    'es_es': "Cuando un Harkonnen o un Sardaukar te abate, tienes $(l)20$() segundos para rendirte. Si callas, mueres como siempre.$(br2)Si te rindes, despiertas en una celda cerca de Carthag con todo lo tuyo. Habla con el Fremen de al lado, raspa agachado la piedra agrietada y levántate cuando venga el carcelero. Tus amigos pueden vencer a los guardias. Tras $(l)10$() minutos te echan.",
    'it_it': "Quando un Harkonnen o un Sardaukar ti abbatte, hai $(l)20$() secondi per arrenderti. Se taci, muori come sempre.$(br2)Se ti arrendi, ti svegli in una cella vicino a Carthag con tutte le tue cose. Parla col Fremen accanto, raschia accovacciato la pietra crepata e alzati quando arriva il carceriere. Gli amici possono battere le guardie. Dopo $(l)10$() minuti ti buttano fuori.",
    'pt_br': "Quando um Harkonnen ou um Sardaukar o derruba, você tem $(l)20$() segundos para se render. Sem resposta, morre como sempre.$(br2)Rendido, você acorda numa cela perto de Carthag com tudo o que carrega. Fale com o Fremen ao lado, raspe agachado a pedra rachada e levante quando o carcereiro vier. Amigos podem vencer os guardas. Após $(l)10$() minutos, você é posto para fora.",
    'pl_pl': "Gdy powali cię Harkonnen lub Sardaukar, masz $(l)20$() sekund, by się poddać. Milczenie to zwykła śmierć.$(br2)Poddany budzisz się w celi pod Carthag z całym dobytkiem. Pomów z Fremenem obok, skrob w kucki pęknięty kamień i wstań, gdy nadchodzi strażnik. Przyjaciele mogą pokonać straże. Po $(l)10$() minutach cię wyrzucą.",
    'ru_ru': "Когда вас сражает Харконнен или сардаукар, у вас есть $(l)20$() секунд, чтобы сдаться. Промолчите — умрёте как обычно.$(br2)Сдавшись, вы очнётесь в камере у Карфага со всеми вещами. Поговорите с фрименом по соседству, скребите треснувший камень пригнувшись и вставайте, когда идёт тюремщик. Друзья могут одолеть стражу. Через $(l)10$() минут вас вышвырнут.",
    'ja_jp': "ハルコンネンかサルダウカーに倒されると、$(l)20$()秒のあいだ降伏できます。答えなければ、いつも通り死にます。$(br2)降伏すると、持ち物はそのままでカルタグ近くの牢で目覚めます。隣のフレメンと話し、しゃがんでひび割れた石を削り、看守が来たら立ちましょう。仲間が衛兵を倒して助けることもできます。$(l)10$()分たつと外へ放り出されます。",
    'ko_kr': "하코넨이나 사다우카에게 쓰러지면 $(l)20$()초 안에 항복할 수 있습니다. 답하지 않으면 평소처럼 죽습니다.$(br2)항복하면 소지품을 그대로 지닌 채 카르타그 근처 감방에서 깨어납니다. 옆방 프레멘과 이야기하고, 웅크려 금 간 돌을 긁고, 간수가 오면 일어서세요. 친구들이 경비병을 물리칠 수도 있습니다. $(l)10$()분이 지나면 쫓겨납니다.",
    'zh_cn': "被哈克南人或萨多卡击倒时，你有$(l)20$()秒可以投降。不作回答，就照常死去。$(br2)投降后，你会在迦太格附近的牢房里醒来，随身物品都在。和隔壁的弗雷曼人谈谈，蹲下刮那块裂开的石头，狱卒来时就站起来。朋友可以打败守卫救你。$(l)10$()分钟后你会被赶出去。",
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'front.json')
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
    print('prisoner guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
