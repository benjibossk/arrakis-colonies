#!/usr/bin/env python3
"""The two pages of the strongpoint, after the pages about the front, in the eleven languages: python tools/strongpoint_guide.py
The numbers come from dune_siege_engine.js (SGE_KEEP_OFF, SGE_TIME, the rent) and dune_siege_stake_engine.js (PRV);
tools/test_provoke.js compares them."""
import json, os

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                    'server', 'kubejs', 'assets', 'dune', 'patchouli_books', 'guide')
SIEGE = {
    'en_us': "$(l)The strongpoint$()$(br2)On level sand, $(l)250$() blocks from any colony, your counsellor rents you a plot for $(l)60$() solaris. Build walls, hire guards, then call the assault: hold the middle for $(l)5$() minutes at most.$(br2)If it falls, half of its blocks are lost. Your colony is never touched.",
    'fr_fr': "$(l)La place forte$()$(br2)Sur du sable plat, à $(l)250$() blocs de toute colonie, votre conseiller vous loue un terrain pour $(l)60$() solaris. Bâtissez des murs, engagez des gardes, puis appelez l'assaut : tenez le milieu $(l)5$() minutes au plus.$(br2)Si elle tombe, la moitié de ses blocs est perdue. Votre colonie n'est jamais touchée.",
    'de_de': "$(l)Die Festung$()$(br2)Auf ebenem Sand, $(l)250$() Blöcke von jeder Kolonie entfernt, vermietet dir dein Berater ein Feld für $(l)60$() Solaris. Bau Mauern, heuere Wachen an und ruf den Angriff: Halte die Mitte höchstens $(l)5$() Minuten.$(br2)Fällt sie, ist die Hälfte ihrer Blöcke verloren. Deine Kolonie bleibt immer verschont.",
    'es_es': "$(l)La plaza fuerte$()$(br2)Sobre arena llana, a $(l)250$() bloques de toda colonia, tu consejero te alquila un terreno por $(l)60$() solaris. Levanta muros, contrata guardias y llama al asalto: defiende el centro $(l)5$() minutos como máximo.$(br2)Si cae, se pierde la mitad de sus bloques. Tu colonia nunca corre peligro.",
    'it_it': "$(l)La piazzaforte$()$(br2)Su sabbia piana, a $(l)250$() blocchi da ogni colonia, il tuo consigliere ti affitta un terreno per $(l)60$() solaris. Costruisci mura, assolda guardie, poi chiama l'assalto: tieni il centro per $(l)5$() minuti al massimo.$(br2)Se cade, metà dei suoi blocchi è persa. La tua colonia non viene mai toccata.",
    'pt_br': "$(l)A praça-forte$()$(br2)Em areia plana, a $(l)250$() blocos de qualquer colônia, seu conselheiro aluga um terreno por $(l)60$() solaris. Erga muros, contrate guardas e chame o assalto: defenda o centro por no máximo $(l)5$() minutos.$(br2)Se cair, metade dos blocos se perde. Sua colônia nunca é atingida.",
    'pl_pl': "$(l)Warownia$()$(br2)Na równym piasku, $(l)250$() bloków od każdej kolonii, doradca wynajmie ci działkę za $(l)60$() solarisów. Zbuduj mury, najmij strażników i wezwij szturm: utrzymaj środek najwyżej $(l)5$() minut.$(br2)Jeśli padnie, tracisz połowę jej bloków. Twoja kolonia jest zawsze bezpieczna.",
    'ru_ru': "$(l)Крепость$()$(br2)На ровном песке, в $(l)250$() блоках от любой колонии, советник сдаст вам участок за $(l)60$() солари. Постройте стены, наймите стражу и вызовите штурм: удерживайте середину не дольше $(l)5$() минут.$(br2)Если крепость падёт, половина её блоков потеряна. Вашу колонию не тронут никогда.",
    'ja_jp': "$(l)要塞$()$(br2)どのコロニーからも$(l)250$()ブロック離れた平らな砂地で、相談役が$(l)60$()ソラリスで土地を貸してくれます。壁を築き、衛兵を雇い、襲撃を呼びましょう。最長$(l)5$()分間、中央を守ります。$(br2)落ちるとブロックの半分を失います。コロニーが襲われることはありません。",
    'ko_kr': "$(l)요새$()$(br2)어느 콜로니에서든 $(l)250$()블록 떨어진 평평한 모래땅에서 조언자가 $(l)60$()솔라리에 땅을 빌려줍니다. 벽을 쌓고 경비병을 고용한 뒤 습격을 부르세요. 최대 $(l)5$()분 동안 중앙을 지킵니다.$(br2)함락되면 블록의 절반을 잃습니다. 콜로니는 결코 공격받지 않습니다.",
    'zh_cn': "$(l)据点$()$(br2)在距任何殖民地$(l)250$()格的平坦沙地上，顾问会以$(l)60$()索拉里租给你一块地。筑墙、雇守卫，然后召来进攻：最多坚守中央$(l)5$()分钟。$(br2)若据点陷落，会失去一半方块。你的殖民地绝不会受到攻击。",
}
BELL = {
    'en_us': "$(l)The bell of the strongpoint$()$(br2)On your plot, the $(l)master-at-arms$() lets you set out spice: $(l)8$(), $(l)24$() or $(l)64$(). Ring the bell and an army comes to steal it.$(br2)What is still there at the end comes back to you, with solari for each enemy who fell. Then wait $(l)10$() minutes. The bigger the stake, the bigger the army.",
    'fr_fr': "$(l)La cloche du fortin$()$(br2)Sur votre terrain, le $(l)maître d'armes$() vous laisse exposer de l'épice : $(l)8$(), $(l)24$() ou $(l)64$(). Sonnez la cloche et une armée vient la voler.$(br2)Ce qui reste à la fin vous revient, avec des solaris par ennemi tombé. Attendez ensuite $(l)10$() minutes. Plus la mise est grosse, plus l'armée est grande.",
    'de_de': "$(l)Die Glocke des Stützpunkts$()$(br2)Auf deinem Feld lässt dich der $(l)Waffenmeister$() Spice auslegen: $(l)8$(), $(l)24$() oder $(l)64$(). Läute die Glocke, und eine Armee kommt, um es zu stehlen.$(br2)Was am Ende noch da ist, bekommst du zurück, dazu Solaris je gefallenem Feind. Danach $(l)10$() Minuten warten. Je höher der Einsatz, desto größer die Armee.",
    'es_es': "$(l)La campana del fortín$()$(br2)En tu terreno, el $(l)maestro de armas$() te deja exponer especia: $(l)8$(), $(l)24$() o $(l)64$(). Toca la campana y un ejército vendrá a robarla.$(br2)Lo que quede al final vuelve a ti, con solaris por cada enemigo caído. Luego espera $(l)10$() minutos. Cuanto mayor la apuesta, mayor el ejército.",
    'it_it': "$(l)La campana del fortino$()$(br2)Sul tuo terreno, il $(l)maestro d'armi$() ti lascia esporre spezia: $(l)8$(), $(l)24$() o $(l)64$(). Suona la campana e un esercito verrà a rubarla.$(br2)Ciò che resta alla fine torna a te, con solaris per ogni nemico caduto. Poi attendi $(l)10$() minuti. Più alta la posta, più grande l'esercito.",
    'pt_br': "$(l)O sino do fortim$()$(br2)No seu terreno, o $(l)mestre de armas$() deixa você expor especiaria: $(l)8$(), $(l)24$() ou $(l)64$(). Toque o sino e um exército virá roubá-la.$(br2)O que restar no fim volta para você, com solaris por inimigo caído. Depois espere $(l)10$() minutos. Quanto maior a aposta, maior o exército.",
    'pl_pl': "$(l)Dzwon umocnienia$()$(br2)Na twojej działce $(l)mistrz broni$() pozwala wystawić przyprawę: $(l)8$(), $(l)24$() albo $(l)64$(). Uderz w dzwon, a armia przyjdzie ją ukraść.$(br2)Co zostanie na końcu, wraca do ciebie, z solarisami za każdego poległego wroga. Potem odczekaj $(l)10$() minut. Im większa stawka, tym większa armia.",
    'ru_ru': "$(l)Колокол укрепления$()$(br2)На вашем участке $(l)мастер оружия$() позволит выставить пряность: $(l)8$(), $(l)24$() или $(l)64$(). Ударьте в колокол, и армия придёт её украсть.$(br2)Что уцелеет, вернётся к вам, и солари за каждого павшего врага. Затем ждите $(l)10$() минут. Чем больше ставка, тем больше армия.",
    'ja_jp': "$(l)砦の鐘$()$(br2)借りた土地で、$(l)武術師範$()を通じてスパイスを$(l)8$()、$(l)24$()、$(l)64$()のいずれか賭けられます。鐘を鳴らすと、軍勢が奪いに来ます。$(br2)最後まで残った分は戻り、倒れた敵ごとにソラリスも得られます。次は$(l)10$()分後です。賭けが大きいほど軍勢も大きくなります。",
    'ko_kr': "$(l)요새의 종$()$(br2)빌린 땅에서 $(l)무술 교관$()을 통해 스파이스 $(l)8$(), $(l)24$(), $(l)64$() 중 하나를 걸 수 있습니다. 종을 울리면 군대가 훔치러 옵니다.$(br2)끝까지 남은 것은 돌아오고, 쓰러진 적마다 솔라리도 받습니다. 그 뒤 $(l)10$()분을 기다리세요. 많이 걸수록 군대도 커집니다.",
    'zh_cn': "$(l)据点的警钟$()$(br2)在你租的地上，可以通过$(l)剑术大师$()摆出香料：$(l)8$()、$(l)24$()或$(l)64$()。敲响警钟，就会有军队前来抢夺。$(br2)最后剩下的香料归还给你，每倒下一名敌人还有索拉里。之后需等待$(l)10$()分钟。赌注越大，军队越大。",
}
PAGES = {'strongpoint': SIEGE, 'bell': BELL}


def main():
    for lang in SIEGE:
        path = os.path.join(ROOT, lang, 'entries', 'front.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') not in PAGES]
        for anchor, text in PAGES.items():
            entry['pages'].append({'type': 'patchouli:text', 'anchor': anchor, 'text': text[lang]})
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('strongpoint guide: %d languages' % len(SIEGE))


if __name__ == '__main__':
    main()
