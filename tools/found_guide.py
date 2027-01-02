"""The guide entry "The right to found" (category depart), in 11 languages: what is asked, one line a House, friends.

python tools/found_guide.py      (safe to run again)

Who keeps the right comes from the language files (dune.found.<house>.who), the numbers from dune_found.js and
dune_found_houses.js.
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, '..', 'server', 'kubejs', 'assets', 'dune')
SCRIPTS = os.path.join(HERE, '..', 'server', 'kubejs', 'server_scripts')
LIMIT = 410
WHO = {'H': 'har.who', 'C': 'cor.who', 'B': 'ben.who', 'F': 'fre.who', 'S': 'smu.who'}

OFFICER = {
 'en_us': "the Duke's officer, on Caladan",
 'fr_fr': "l'officier du duc, sur Caladan",
 'de_de': 'der Offizier des Herzogs, auf Caladan',
 'es_es': 'el oficial del duque, en Caladan',
 'it_it': "l'ufficiale del duca, su Caladan",
 'pt_br': 'o oficial do duque, em Caladan',
 'pl_pl': 'oficer księcia, na Kaladanie',
 'ru_ru': 'офицер герцога, на Каладане',
 'ja_jp': '公爵の士官（カラダン）',
 'ko_kr': '공작의 장교, 칼라단',
 'zh_cn': '公爵的军官，在卡拉丹',
}

# name of the entry, what is asked, the six missions (A H C, then B F S), friends
TEXT = {
 'en_us': ('The right to found', "No House gives a town to a stranger. Before your first colony:$(br2)$(li)$(l)%d$() small requests of its people.$(li)One mission.$(li)The title, $(l)%d$() solaris. The town hall and the build tool come with it.$(br2)Your counsellor always says where to go next: sneak and right-click with this guide.",
  {'A': 'hold the castle, take a cache.', 'H': 'three shifts have stopped: feed them or break them.', 'C': 'five banners against time, then a duel.', 'B': 'four sisters speak, one lies.', 'F': 'draw water by stealth, bring it back before the sun drinks it.', 'S': 'crates to lift behind the backs of the guards.'},
  "All of it is shared by your team: each can do a part, several can pay for the title, and it frees everybody.$(br2)The enemies grow with the number of friends, and alone it stays possible.$(br2)Already sworn in an older world? Nothing is asked of you."),
 'fr_fr': ('Le droit de fonder', "Aucune Maison ne confie une ville à un inconnu. Avant votre première colonie :$(br2)$(li)$(l)%d$() petites demandes de ses habitants.$(li)Une mission.$(li)Le titre, $(l)%d$() solaris. L'hôtel de ville et l'outil de construction viennent avec.$(br2)Votre conseiller dit toujours où aller : accroupi, clic droit avec ce guide.",
  {'A': 'tenir le château, prendre une cache.', 'H': 'trois équipes ont cessé le travail : nourrir ou briser.', 'C': 'cinq bannières contre la montre, puis un duel.', 'B': 'quatre sœurs parlent, une ment.', 'F': "puiser l'eau sans bruit, la rapporter avant que le soleil la boive.", 'S': 'des caisses à prendre dans le dos des gardes.'},
  "Tout est partagé dans l'équipe : chacun fait une part, plusieurs peuvent payer le titre, et il libère tout le monde.$(br2)Les ennemis augmentent avec le nombre d'amis ; seul, cela reste possible.$(br2)Vous aviez déjà juré dans un ancien monde ? Rien ne vous est demandé."),
 'de_de': ('Das Gründungsrecht', "Kein Haus gibt einem Fremden eine Stadt. Vor eurer ersten Kolonie:$(br2)$(li)$(l)%d$() kleine Bitten der Leute.$(li)Ein Auftrag.$(li)Der Titel, $(l)%d$() Solaris. Rathaus und Bauwerkzeug gehören dazu.$(br2)Euer Ratgeber sagt immer, wohin: schleichen und Rechtsklick mit diesem Buch.",
  {'A': 'die Burg halten, ein Lager nehmen.', 'H': 'drei Schichten stehen still: füttern oder brechen.', 'C': 'fünf Banner gegen die Zeit, dann ein Duell.', 'B': 'vier Schwestern sprechen, eine lügt.', 'F': 'leise Wasser schöpfen und heimbringen, ehe die Sonne es trinkt.', 'S': 'Kisten hinter dem Rücken der Wachen holen.'},
  "Alles zählt für das ganze Team: Jeder tut einen Teil, mehrere können den Titel zahlen, und er befreit alle.$(br2)Mit mehr Freunden kommen mehr Gegner; allein bleibt es möglich.$(br2)Schon in einer älteren Welt geschworen? Dann wird nichts verlangt."),
 'es_es': ('El derecho a fundar', "Ninguna Casa da una ciudad a un extraño. Antes de tu primera colonia:$(br2)$(li)$(l)%d$() pequeños encargos de su gente.$(li)Una misión.$(li)El título, $(l)%d$() solaris. Incluye el ayuntamiento y la herramienta de construcción.$(br2)Tu consejero siempre dice adónde ir: agáchate y haz clic derecho con esta guía.",
  {'A': 'defender el castillo, tomar un alijo.', 'H': 'tres turnos parados: dales pan o dóblegalos.', 'C': 'cinco estandartes contra reloj y un duelo.', 'B': 'cuatro hermanas hablan, una miente.', 'F': 'sacar agua con sigilo y traerla antes de que el sol la beba.', 'S': 'cajas que coger a espaldas de los guardias.'},
  "Todo se comparte en el equipo: cada uno hace una parte, varios pueden pagar el título y libera a todos.$(br2)Los enemigos aumentan con los amigos; en solitario sigue siendo posible.$(br2)¿Ya habías jurado en un mundo antiguo? No se te pide nada."),
 'it_it': ('Il diritto di fondare', "Nessuna Casata affida una città a un estraneo. Prima della tua prima colonia:$(br2)$(li)$(l)%d$() piccole richieste della gente.$(li)Una missione.$(li)Il titolo, $(l)%d$() solaris. Comprende il municipio e lo strumento di costruzione.$(br2)Il tuo consigliere dice sempre dove andare: accovacciati e clic destro con questa guida.",
  {'A': 'tenere il castello, prendere un deposito.', 'H': 'tre turni fermi: sfamali o piegali.', 'C': 'cinque stendardi contro il tempo, poi un duello.', 'B': 'quattro sorelle parlano, una mente.', 'F': "attingere acqua di nascosto e portarla prima che il sole la beva.", 'S': 'casse da prendere alle spalle delle guardie.'},
  "Tutto è condiviso dalla squadra: ognuno fa una parte, in più si può pagare il titolo, e libera tutti.$(br2)I nemici crescono con gli amici; da soli resta possibile.$(br2)Avevi già giurato in un vecchio mondo? Non ti è chiesto nulla."),
 'pt_br': ('O direito de fundar', "Nenhuma Casa dá uma cidade a um estranho. Antes da sua primeira colônia:$(br2)$(li)$(l)%d$() pequenos pedidos do povo.$(li)Uma missão.$(li)O título, $(l)%d$() solaris. Inclui a prefeitura e a ferramenta de construção.$(br2)Seu conselheiro sempre diz aonde ir: agache e clique direito com este guia.",
  {'A': 'defender o castelo, tomar um esconderijo.', 'H': 'três turnos parados: alimente-os ou dobre-os.', 'C': 'cinco estandartes contra o tempo, depois um duelo.', 'B': 'quatro irmãs falam, uma mente.', 'F': 'tirar água em silêncio e trazê-la antes que o sol a beba.', 'S': 'caixas a pegar pelas costas dos guardas.'},
  "Tudo é compartilhado pela equipe: cada um faz uma parte, vários podem pagar o título, e ele libera todos.$(br2)Os inimigos aumentam com os amigos; sozinho, continua possível.$(br2)Já tinha jurado em um mundo antigo? Nada é pedido a você."),
 'pl_pl': ('Prawo założenia', "Żaden Ród nie da miasta obcemu. Przed pierwszą kolonią:$(br2)$(li)$(l)%d$() drobne prośby mieszkańców.$(li)Jedna misja.$(li)Tytuł, $(l)%d$() solarisów. Wraz z nim ratusz i narzędzie budowlane.$(br2)Doradca zawsze powie, dokąd iść: skradaj się i kliknij prawym z tą księgą.",
  {'A': 'utrzymać zamek, zdobyć skrytkę.', 'H': 'trzy zmiany stoją: nakarm je albo złam.', 'C': 'pięć sztandarów na czas, potem pojedynek.', 'B': 'cztery siostry mówią, jedna kłamie.', 'F': 'po cichu nabrać wody i donieść, nim wypije ją słońce.', 'S': 'skrzynie do zabrania za plecami straży.'},
  "Wszystko liczy się dla całej drużyny: każdy robi część, kilku może zapłacić za tytuł, a on uwalnia wszystkich.$(br2)Im więcej przyjaciół, tym więcej wrogów; samemu też się da.$(br2)Przysięga w starszym świecie? Nic nie trzeba robić."),
 'ru_ru': ('Право основать', "Ни один Дом не даст город чужаку. Перед первой колонией:$(br2)$(li)$(l)%d$() мелкие просьбы жителей.$(li)Одно задание.$(li)Титул, $(l)%d$() соляриев. С ним ратуша и строительный инструмент.$(br2)Советник всегда скажет, куда идти: присядьте и нажмите правую кнопку с этой книгой.",
  {'A': 'удержать замок, взять тайник.', 'H': 'три смены встали: накормить или сломить.', 'C': 'пять знамён на время, затем поединок.', 'B': 'четыре сестры говорят, одна лжёт.', 'F': 'тайком набрать воды и донести, пока её не выпило солнце.', 'S': 'ящики, которые берут за спиной у стражи.'},
  "Всё общее для команды: каждый делает часть, платить за титул могут несколько, и он освобождает всех.$(br2)Чем больше друзей, тем больше врагов; в одиночку тоже можно.$(br2)Клялись ещё в старом мире? От вас ничего не требуют."),
 'ja_jp': ('建設の権利', "よそ者に町を任せる家はない。最初のコロニーの前に：$(br2)$(li)住民の小さな頼みを$(l)%d$()件。$(li)任務を一つ。$(li)称号、$(l)%d$()ソラリ。市庁舎と建築ツールが付いてくる。$(br2)次の行き先はいつも相談役が教える。しゃがんで、このガイドを右クリック。",
  {'A': '城を守り、隠し物資を奪う。', 'H': '止まった三つの班。食べさせるか、力で従わせるか。', 'C': '時間との勝負で五つの旗、そして決闘。', 'B': '四人の修道女が語り、一人が嘘をつく。', 'F': '忍んで水を汲み、太陽に飲まれる前に持ち帰る。', 'S': '見張りの背後で木箱を運び出す。'},
  "すべてチームで共有される。分担でき、称号の代金も出し合え、全員が自由になる。$(br2)仲間が増えると敵も増える。一人でも達成できる。$(br2)古いワールドですでに誓った人には、何も求められない。"),
 'ko_kr': ('세울 권리', "낯선 이에게 마을을 맡기는 가문은 없습니다. 첫 식민지를 세우기 전에:$(br2)$(li)주민의 작은 부탁 $(l)%d$()가지.$(li)임무 하나.$(li)칭호, $(l)%d$() 솔라리. 마을회관과 건축 도구가 함께 옵니다.$(br2)갈 곳은 언제나 조언자가 알려 줍니다. 웅크리고 이 책을 우클릭하세요.",
  {'A': '성을 지키고 은닉처를 빼앗는다.', 'H': '멈춘 세 작업조: 먹이거나 굴복시킨다.', 'C': '시간과 겨루는 깃발 다섯, 그리고 결투.', 'B': '네 자매가 말하고 하나가 거짓말한다.', 'F': '몰래 물을 길어 태양이 마시기 전에 가져온다.', 'S': '경비의 등 뒤에서 상자를 옮긴다.'},
  "모든 것은 팀이 함께 나눕니다. 각자 일부를 맡고, 칭호 값도 여럿이 낼 수 있으며, 모두가 자유로워집니다.$(br2)친구가 많을수록 적도 늘지만 혼자서도 할 수 있습니다.$(br2)예전 월드에서 이미 맹세했다면 아무것도 요구되지 않습니다."),
 'zh_cn': ('建城之权', "没有哪个家族会把城镇交给陌生人。建立第一个殖民地之前：$(br2)$(li)完成居民的$(l)%d$()个小请求。$(li)一项任务。$(li)头衔，$(l)%d$()索拉里，附带市政厅和建筑工具。$(br2)顾问总会告诉你下一步去哪里：潜行并右键使用本指南。",
  {'A': '守住城堡，夺取藏匿物资。', 'H': '三班工人停工：喂饱他们，或制服他们。', 'C': '限时五面旗帜，然后决斗。', 'B': '四位姐妹开口，一人说谎。', 'F': '悄悄取水，在太阳喝干之前带回。', 'S': '在守卫背后搬走货箱。'},
  "一切由全队共享：各做一部分，头衔可以几人合付，所有人都得到自由。$(br2)朋友越多，敌人越多；独自一人也能完成。$(br2)早已在旧世界宣誓？对你没有任何要求。"),
}


def number(name):
    with open(os.path.join(SCRIPTS, 'dune_found.js'), encoding='utf-8') as f:
        return int(re.search(r'\b' + name + r': (\d+)', f.read()).group(1))


def main():
    for lang, (name, intro, missions, friends) in TEXT.items():
        with open(os.path.join(ASSETS, 'lang', lang + '.json'), encoding='utf-8') as f:
            words = json.load(f)
        capital = lambda t: t[:1].upper() + t[1:]
        line = lambda h: '$(l)' + capital(OFFICER[lang] if h == 'A' else words['dune.found.' + WHO[h]]) + '$(): ' + missions[h]
        bodies = [intro % (number('trust'), number('price')), '$(br2)'.join(map(line, 'AHC')), '$(br2)'.join(map(line, 'BFS')), friends]
        pages = []
        for body in bodies:
            size = len(re.sub(r'\$\([^)]*\)', '', body))
            assert size <= LIMIT, (lang, size, body)
            pages.append({'type': 'patchouli:text', 'text': body})
        entry = {'name': name, 'icon': 'minecolonies:blockhuttownhall', 'category': 'dune:depart', 'sortnum': 4, 'pages': pages}
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'fondation.json')
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('guide: the right to found in', len(TEXT), 'languages')


if __name__ == '__main__':
    main()
