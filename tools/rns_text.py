# Create: Rock & Stone in the languages of the pack: the mod only ships English, Russian and Chinese (both incomplete).
# Writes assets/create_rns/lang/<lang>.json. The operator commands and the data packs of the mod stay in English.
# Run it again after a change; checked by tools/test_resources.js.
import json
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server', 'kubejs', 'assets', 'create_rns', 'lang')
LANGS = ['fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ja_jp', 'ko_kr']
D = {l: {} for l in LANGS + ['ru_ru', 'zh_cn']}

# names of the deposits: the sentence, then the metals (in the order of METALS)
METALS = 'coal iron copper zinc gold lapis redstone tin osmium lead nickel silver platinum uranium thorium quartz cobalt wolframite'.split()
NETHER = ['gold', 'quartz', 'cobalt', 'wolframite']
NAMES = {
    'fr_fr': ('Gisement %s', "de charbon|de fer|de cuivre|de zinc|d'or|de lapis-lazuli|de redstone|d'étain|d'osmium|de plomb|de nickel|d'argent|de platine|d'uranium|de thorium|de quartz|de cobalt|de wolframite"),
    'de_de': ('%svorkommen', 'Kohle|Eisen|Kupfer|Zink|Gold|Lapislazuli|Redstone|Zinn|Osmium|Blei|Nickel|Silber|Platin|Uran|Thorium|Quarz|Kobalt|Wolframit'),
    'es_es': ('Yacimiento de %s', 'carbón|hierro|cobre|zinc|oro|lapislázuli|redstone|estaño|osmio|plomo|níquel|plata|platino|uranio|torio|cuarzo|cobalto|wolframita'),
    'it_it': ('Deposito di %s', 'carbone|ferro|rame|zinco|oro|lapislazzuli|redstone|stagno|osmio|piombo|nichel|argento|platino|uranio|torio|quarzo|cobalto|wolframite'),
    'pt_br': ('Jazida de %s', 'carvão|ferro|cobre|zinco|ouro|lápis-lazúli|redstone|estanho|ósmio|chumbo|níquel|prata|platina|urânio|tório|quartzo|cobalto|wolframita'),
    'pl_pl': ('Złoże %s', 'węgla|żelaza|miedzi|cynku|złota|lazurytu|czerwonego pyłu|cyny|osmu|ołowiu|niklu|srebra|platyny|uranu|toru|kwarcu|kobaltu|wolframitu'),
    'ja_jp': ('%sの鉱床', '石炭|鉄|銅|亜鉛|金|ラピスラズリ|レッドストーン|スズ|オスミウム|鉛|ニッケル|銀|プラチナ|ウラン|トリウム|クォーツ|コバルト|鉄マンガン重石'),
    'ko_kr': ('%s 광상', '석탄|철|구리|아연|금|청금석|레드스톤|주석|오스뮴|납|니켈|은|백금|우라늄|토륨|석영|코발트|철망가니즈석'),
}
for lang, (form, metals) in NAMES.items():
    metals = metals.split('|')
    assert len(metals) == len(METALS), lang
    for m, word in zip(METALS, metals):
        D[lang]['block.create_rns.%s_deposit_block' % m] = form % word
        if m not in ('quartz', 'cobalt', 'wolframite'): D[lang]['create_rns.structure.deposit_' + m] = form % word
        if m in NETHER: D[lang]['create_rns.structure.deposit_nether_' + m] = form % word
# what the mod leaves out in Russian and Chinese
for lang, names in {
    'ru_ru': {'coal': 'Месторождение угля', 'lapis': 'Месторождение лазурита', 'osmium': 'Месторождение осмия', 'platinum': 'Месторождение платины', 'wolframite': 'Месторождение вольфрамита'},
    'zh_cn': {'coal': '煤矿矿藏', 'lapis': '青金石矿藏', 'osmium': '锇矿矿藏', 'platinum': '铂矿矿藏', 'wolframite': '黑钨矿矿藏'}}.items():
    for m, word in names.items():
        D[lang]['block.create_rns.%s_deposit_block' % m] = word
        D[lang]['create_rns.structure.deposit_' + ('nether_' if m == 'wolframite' else '') + m] = word
D['ru_ru']['subtitle.create_rns.mining_large_head_accent'] = 'Большой шахтёрный бур бурит'
D['zh_cn']['subtitle.create_rns.mining_large_head_accent'] = '大型采矿钻头:开采'


# one line: the 8 languages separated by |, in the order of LANGS
def t(key, line):
    values = line.split('|')
    assert len(values) == len(LANGS), (key, len(values))
    for lang, v in zip(LANGS, values):
        assert key not in D[lang], key
        D[lang][key] = v


B, I = 'block.create_rns.', 'item.create_rns.'
t(B + 'depleted_deposit_block', 'Gisement épuisé|Erschöpftes Vorkommen|Yacimiento agotado|Deposito esaurito|Jazida esgotada|Wyczerpane złoże|枯れた鉱床|고갈된 광상')
t(B + 'miner_bearing', 'Roulement de foreuse|Bohranlagenlager|Rodamiento de perforadora|Supporto della trivella|Rolamento de perfuratriz|Łożysko wiertnicy|採掘ベアリング|채굴 베어링')
for k in ('mine_head', 'mine_head_part'):
    t(B + k, 'Tête de forage|Bohrkopf|Cabezal de perforación|Testa di trivellazione|Cabeça de perfuração|Głowica wiertnicza|採掘ヘッド|채굴 헤드')
t(B + 'resonator', 'Résonateur|Resonator|Resonador|Risonatore|Ressonador|Rezonator|共鳴器|공명기')
t(B + 'shattering_resonator', 'Résonateur de rupture|Zersplitternder Resonator|Resonador fragmentador|Risonatore frantumante|Ressonador estilhaçante|Rezonator kruszący|破砕共鳴器|파쇄 공명기')
t(B + 'stabilizing_resonator', 'Résonateur stabilisant|Stabilisierender Resonator|Resonador estabilizador|Risonatore stabilizzante|Ressonador estabilizante|Rezonator stabilizujący|安定化共鳴器|안정화 공명기')
t(B + 'resonance_buffer', 'Tampon de résonance|Resonanzpuffer|Amortiguador de resonancia|Tampone di risonanza|Amortecedor de ressonância|Bufor rezonansu|共鳴バッファ|공명 완충기')
t(I + 'deposit_scanner', 'Détecteur de gisements|Vorkommensucher|Detector de yacimientos|Rilevatore di depositi|Detector de jazidas|Wykrywacz złóż|鉱床探知機|광상 탐지기')
t(I + 'resonant_amethyst', 'Améthyste résonante|Resonanter Amethyst|Amatista resonante|Ametista risonante|Ametista ressonante|Rezonujący ametyst|共鳴アメジスト|공명 자수정')
t(I + 'polished_resonant_amethyst', 'Améthyste résonante polie|Polierter resonanter Amethyst|Amatista resonante pulida|Ametista risonante levigata|Ametista ressonante polida|Wypolerowany rezonujący ametyst|磨かれた共鳴アメジスト|윤나는 공명 자수정')
t(I + 'redstone_small_dust', 'Petit tas de redstone|Kleines Häufchen Redstone|Montoncito de redstone|Mucchietto di redstone|Montinho de redstone|Kupka czerwonego pyłu|レッドストーンの小さな山|작은 레드스톤 더미')
S = I + 'deposit_scanner.tooltip.'
t(S + 'summary', '_Repère les gisements souterrains_ de matières précieuses.|_Findet unterirdische Vorkommen_ wertvoller Rohstoffe.|_Localiza yacimientos subterráneos_ de materiales valiosos.|_Individua i depositi sotterranei_ di materiali preziosi.|_Localiza jazidas subterrâneas_ de materiais preciosos.|_Wykrywa podziemne złoża_ cennych surowców.|貴重な資源の_地下鉱床を探し出す_。|귀중한 자원의 _지하 광상을 찾아낸다_.')
t(S + 'condition1', 'Au clic droit|Bei Rechtsklick|Al hacer clic derecho|Con il clic destro|Ao clicar com o botão direito|Po kliknięciu prawym przyciskiem|右クリックした時|우클릭하면')
t(S + 'behaviour1', "Envoie un signal qui verrouille le détecteur sur un gisement proche du type choisi.|Sendet ein Signal aus, das den Sucher auf ein nahes Vorkommen der gewählten Art ausrichtet.|Envía una señal que fija el detector en un yacimiento cercano del tipo elegido.|Invia un segnale che aggancia il rilevatore a un deposito vicino del tipo scelto.|Envia um sinal que fixa o detector em uma jazida próxima do tipo escolhido.|Wysyła sygnał, który namierza pobliskie złoże wybranego rodzaju.|信号を送り、選んだ種類の近くの鉱床に照準を合わせる。|신호를 보내 선택한 종류의 가까운 광상을 추적한다.")
t(S + 'condition2', "À la molette, accroupi|Beim Scrollen im Schleichen|Al girar la rueda agachado|Con la rotellina da accovacciati|Ao girar a roda agachado|Po przewinięciu kółkiem podczas skradania|スニーク中にホイールを回した時|웅크린 채 휠을 돌리면")
t(S + 'behaviour2', 'Change le type de gisement cherché.|Wechselt die gesuchte Art von Vorkommen.|Cambia el tipo de yacimiento buscado.|Cambia il tipo di deposito cercato.|Muda o tipo de jazida procurada.|Zmienia rodzaj szukanego złoża.|探す鉱床の種類を変える。|찾을 광상의 종류를 바꾼다.')

# resonances: their names serve in the tooltips of the resonators and in the lists of catalysts
RES = {
    'faint_resonance': ('§d', 'Faible résonance|Schwache Resonanz|Resonancia débil|Risonanza debole|Ressonância fraca|Słaby rezonans|弱い共鳴|약한 공명'),
    'resonance': ('§d', 'Résonance|Resonanz|Resonancia|Risonanza|Ressonância|Rezonans|共鳴|공명'),
    'faint_shattering_resonance': ('§c', 'Faible résonance de rupture|Schwache zersplitternde Resonanz|Resonancia fragmentadora débil|Risonanza frantumante debole|Ressonância estilhaçante fraca|Słaby rezonans kruszący|弱い破砕共鳴|약한 파쇄 공명'),
    'shattering_resonance': ('§c', 'Résonance de rupture|Zersplitternde Resonanz|Resonancia fragmentadora|Risonanza frantumante|Ressonância estilhaçante|Rezonans kruszący|破砕共鳴|파쇄 공명'),
    'faint_stabilizing_resonance': ('§b', 'Faible résonance stabilisante|Schwache stabilisierende Resonanz|Resonancia estabilizadora débil|Risonanza stabilizzante debole|Ressonância estabilizante fraca|Słaby rezonans stabilizujący|弱い安定化共鳴|약한 안정화 공명'),
    'stabilizing_resonance': ('§b', 'Résonance stabilisante|Stabilisierende Resonanz|Resonancia estabilizadora|Risonanza stabilizzante|Ressonância estabilizante|Rezonans stabilizujący|安定化共鳴|안정화 공명'),
}
def tip(key, before, name):
    color, line = RES[name]
    t(key, '|'.join(before + color + v for v in line.split('|')))
for name in RES: tip('create_rns.catalyst.%s.name' % name, '', name)
for i, name in enumerate(['faint_resonance', 'resonance']): t(I + 'resonator.tooltip.always%d' % (i + 1), '|'.join('§d+ ' + v for v in RES[name][1].split('|')))
for kind in ('shattering', 'stabilizing'):
    for i, name in enumerate(['faint_resonance', 'resonance', 'faint_%s_resonance' % kind, kind + '_resonance']):
        tip(I + '%s_resonator.tooltip.always%d' % (kind, i + 1), '§7+ ', name)
t(I + 'resonance_buffer.tooltip.always1', '§7+ Limite de résonateurs|§7+ Resonatorgrenze|§7+ Límite de resonadores|§7+ Limite di risonatori|§7+ Limite de ressonadores|§7+ Limit rezonatorów|§7+ 共鳴器の上限|§7+ 공명기 한도')
ANY = {
    2: 'Au moins deux résonateurs%s fixés à la foreuse.|Mindestens zwei%s Resonatoren an der Bohranlage.|Al menos dos resonadores%s fijados a la perforadora.|Almeno due risonatori%s fissati alla trivella.|Ao menos dois ressonadores%s presos à perfuratriz.|Co najmniej dwa%s rezonatory przy wiertnicy.|採掘機に%s共鳴器を2つ以上取り付ける。|채굴기에%s 공명기를 두 개 이상 붙인다.',
    4: 'Au moins quatre résonateurs%s fixés à la foreuse.|Mindestens vier%s Resonatoren an der Bohranlage.|Al menos cuatro resonadores%s fijados a la perforadora.|Almeno quattro risonatori%s fissati alla trivella.|Ao menos quatro ressonadores%s presos à perfuratriz.|Co najmniej cztery%s rezonatory przy wiertnicy.|採掘機に%s共鳴器を4つ以上取り付ける。|채굴기에%s 공명기를 네 개 이상 붙인다.',
}
KIND = {
    '': ' de tout type| beliebige| de cualquier tipo| di qualsiasi tipo| de qualquer tipo| dowolne|種類を問わず| 종류에 상관없이',
    'shattering_': ' de rupture| zersplitternde| fragmentadores| frantumanti| estilhaçantes| kruszące|破砕| 파쇄',
    'stabilizing_': ' stabilisants| stabilisierende| estabilizadores| stabilizzanti| estabilizantes| stabilizujące|安定化| 안정화',
}
for kind, words in KIND.items():
    for count, faint in ((2, 'faint_'), (4, '')):
        t('create_rns.catalyst.%s%sresonance.description' % (faint, kind), '|'.join(a % b for a, b in zip(ANY[count].split('|'), words.split('|'))))
t('create_rns.catalyst.overclock.name', '§6Surcadencée|§6Übertaktet|§6Acelerada|§6Accelerata|§6Acelerada|§6Przyspieszona|§6オーバークロック|§6과속')
t('create_rns.catalyst.overclock.description', "Un réservoir de fluide rempli de lave fixé à la foreuse. La lave est consommée pendant le travail.|Ein mit Lava gefüllter Flüssigkeitsbehälter an der Bohranlage. Die Lava wird bei der Arbeit verbraucht.|Un depósito de fluidos lleno de lava fijado a la perforadora. La lava se consume mientras trabaja.|Un serbatoio per fluidi pieno di lava fissato alla trivella. La lava si consuma durante il lavoro.|Um tanque de fluidos cheio de lava preso à perfuratriz. A lava é consumida durante o trabalho.|Zbiornik wypełniony lawą przy wiertnicy. Lawa zużywa się podczas pracy.|溶岩を満たした液体タンクを採掘機に取り付ける。稼働中は溶岩を消費する。|용암을 채운 유체 탱크를 채굴기에 붙인다. 작동하는 동안 용암을 소모한다.")

t('create_rns.creativetab', '|'.join(['Create: Rock & Stone'] * 8))
U = 'subtitle.create_rns.'
t(U + 'deposit_found', 'Gisement trouvé !|Vorkommen gefunden!|¡Yacimiento encontrado!|Deposito trovato!|Jazida encontrada!|Znaleziono złoże!|鉱床を発見！|광상 발견!')
t(U + 'scanner_scroll', 'Le détecteur défile|Sucher dreht sich|El detector gira|Il rilevatore scorre|O detector gira|Wykrywacz się przewija|探知機が切り替わる|탐지기가 돌아감')
t(U + 'scanner_click', 'Le détecteur cliquette|Sucher klickt|El detector hace clic|Il rilevatore scatta|O detector estala|Wykrywacz klika|探知機が鳴る|탐지기가 딸깍거림')
t(U + 'scanner_discovery_ping', 'Signal de recherche|Suchsignal|Señal de búsqueda|Segnale di ricerca|Sinal de busca|Sygnał poszukiwania|探索信号|탐색 신호')
t(U + 'scanner_discovery_success', 'Un tintement persiste|Nachklingendes Läuten|Un tintineo perdura|Un rintocco persiste|Um tinido persiste|Dźwięk wybrzmiewa|余韻が響く|여운이 울림')
t(U + 'scanner_tracking_ping', 'Signal de suivi|Ortungssignal|Señal de rastreo|Segnale di tracciamento|Sinal de rastreio|Sygnał namierzania|追跡信号|추적 신호')
t(U + 'mining_1', 'La tête de forage tourne|Bohrkopf bohrt|El cabezal perfora|La testa trivella|A cabeça perfura|Głowica wierci|採掘ヘッドが掘る|채굴 헤드가 뚫음')
t(U + 'mining_large_head_accent', 'La grande tête de forage tourne|Großer Bohrkopf bohrt|El cabezal grande perfora|La testa grande trivella|A cabeça grande perfura|Duża głowica wierci|大型採掘ヘッドが掘る|큰 채굴 헤드가 뚫음')
t(U + 'mining_resonance_accent', 'La tête de forage résonne|Bohrkopf schwingt mit|El cabezal resuena|La testa risuona|A cabeça ressoa|Głowica rezonuje|採掘ヘッドが共鳴する|채굴 헤드가 공명함')
t(U + 'mining_overclocked_accent', 'La tête de forage gronde|Bohrkopf brummt bedrohlich|El cabezal zumba amenazante|La testa ronza minacciosa|A cabeça zumbe ameaçadora|Głowica groźnie buczy|採掘ヘッドが不穏にうなる|채굴 헤드가 위협적으로 웅웅거림')
t(U + 'mined', 'Le gisement donne|Vorkommen abgebaut|Yacimiento explotado|Deposito estratto|Jazida explorada|Wydobyto ze złoża|鉱床から採掘|광상에서 채굴함')

M = 'create_rns.mining.'
t(M + 'contents', 'Contenu de la foreuse :|Inhalt der Bohranlage:|Contenido de la perforadora:|Contenuto della trivella:|Conteúdo da perfuratriz:|Zawartość wiertnicy:|採掘機の中身：|채굴기 내용물:')
t(M + 'production_rates', 'Production :|Förderleistung:|Producción:|Produzione:|Produção:|Wydajność:|生産量：|생산량:')
t(M + 'remaining_deposit_uses', 'Ressources restantes :|Verbleibende Rohstoffe:|Recursos restantes:|Risorse rimanenti:|Recursos restantes:|Pozostałe zasoby:|残りの資源：|남은 자원:')
t(M + 'per_hour', '/h|/Std.|/h|/h|/h|na godz.|/時|/시간')
t(M + 'infinite', 'Infini|Unendlich|Infinito|Infinito|Infinito|Nieskończone|無限|무한')
t(M + 'none_estimated', 'Estimation...|Wird geschätzt...|Estimando...|Stima in corso...|Estimando...|Szacowanie...|推定中...|추정 중...')
t(M + 'some_estimated', 'Estimation en cours...|Schätzung läuft noch...|Aún estimando...|Stima ancora in corso...|Ainda estimando...|Szacowanie wciąż trwa...|まだ推定中...|아직 추정 중...')
t(M + 'area', 'Zone de forage %1$sx%1$sx%2$s|Abbaubereich %1$sx%1$sx%2$s|Zona de perforación %1$sx%1$sx%2$s|Area di trivellazione %1$sx%1$sx%2$s|Área de perfuração %1$sx%1$sx%2$s|Obszar wiercenia %1$sx%1$sx%2$s|採掘範囲 %1$sx%1$sx%2$s|채굴 범위 %1$sx%1$sx%2$s')
t('create_rns.contraption_mining.info', 'La foreuse :|Bohranlage:|La perforadora:|La trivella:|A perfuratriz:|Wiertnica:|採掘機の情報：|채굴기 정보:')
t('create_rns.recipe.catalyst_info', 'Catalyseurs|Katalysatoren|Catalizadores|Catalizzatori|Catalisadores|Katalizatory|触媒の情報|촉매 정보')
A = 'create_rns.gui.assembly.exception.'
t(A + 'not_one_minehead', "Il faut exactement _une_ tête de forage.|Es muss genau _ein_ Bohrkopf vorhanden sein.|Debe haber exactamente _un_ cabezal de perforación.|Serve esattamente _una_ testa di trivellazione.|É preciso ter exatamente _uma_ cabeça de perfuração.|Musi być dokładnie _jedna_ głowica wiertnicza.|採掘ヘッドはちょうど_1つ_必要。|채굴 헤드가 정확히 _하나_ 있어야 한다.")
t(A + 'wrong_minehead_direction', "La tête de forage doit être tournée vers l'avant.|Der Bohrkopf muss nach vorne zeigen.|El cabezal debe mirar hacia delante.|La testa deve essere rivolta in avanti.|A cabeça deve estar voltada para a frente.|Głowica musi być skierowana do przodu.|採掘ヘッドは前を向いていなければならない。|채굴 헤드는 앞을 향해야 한다.")
t(A + 'minehead_not_aligned', "La tête de forage doit être alignée avec le roulement.|Der Bohrkopf muss mit dem Lager in einer Linie stehen.|El cabezal debe estar alineado con el rodamiento.|La testa deve essere allineata con il supporto.|A cabeça deve estar alinhada com o rolamento.|Głowica musi być w jednej linii z łożyskiem.|採掘ヘッドはベアリングと一直線でなければならない。|채굴 헤드는 베어링과 일직선이어야 한다.")
t(A + 'too_many_resonators', 'Trop de résonateurs (%1$s au plus)|Zu viele Resonatoren (höchstens %1$s)|Demasiados resonadores (%1$s como máximo)|Troppi risonatori (massimo %1$s)|Ressonadores demais (máximo %1$s)|Za dużo rezonatorów (najwyżej %1$s)|共鳴器が多すぎる（最大%1$s）|공명기가 너무 많다 (최대 %1$s)')
t(A + 'too_many_buffers', 'Trop de tampons de résonance (%1$s au plus)|Zu viele Resonanzpuffer (höchstens %1$s)|Demasiados amortiguadores de resonancia (%1$s como máximo)|Troppi tamponi di risonanza (massimo %1$s)|Amortecedores de ressonância demais (máximo %1$s)|Za dużo buforów rezonansu (najwyżej %1$s)|共鳴バッファが多すぎる（最大%1$s）|공명 완충기가 너무 많다 (최대 %1$s)')
J = 'create_rns.jei.'
t(J + 'catalyst.required', 'Demande|Benötigt|Requiere|Richiede|Exige|Wymaga|必要|필요')
t(J + 'catalyst.optional', 'Plus de chances avec|Höhere Chance mit|Más probable con|Più probabile con|Mais chance com|Większa szansa z|確率が上がる|확률 증가')
t(J + 'chance', '%1$s de chances|%1$s Chance|%1$s de probabilidad|%1$s di probabilità|%1$s de chance|Szansa: %1$s|確率 %1$s|확률 %1$s')
t(J + 'title.mining', 'Forage|Bohrung|Perforación|Trivellazione|Perfuração|Wiercenie|採掘|채굴')
t(J + 'title.mining_minecraft_the_nether', 'Forage dans le Nether|Bohrung im Nether|Perforación en el Nether|Trivellazione nel Nether|Perfuração no Nether|Wiercenie w Netherze|ネザーの採掘|네더 채굴')
t(J + 'title.mining_minecraft_the_end', "Forage dans l'End|Bohrung im Ende|Perforación en el End|Trivellazione nell'End|Perfuração no End|Wiercenie w Endzie|エンドの採掘|엔드 채굴")
t('create_rns.jade.deposit_not_generated', 'Pas encore généré|Noch nicht erzeugt|Aún no generado|Non ancora generato|Ainda não gerada|Jeszcze nie wygenerowano|未生成|아직 생성되지 않음')
t('create_rns.map.toggle', 'Afficher les gisements|Vorkommen anzeigen|Mostrar yacimientos|Mostra i depositi|Mostrar jazidas|Pokaż złoża|鉱床を表示|광상 표시')
t('config.jade.plugin_create_rns.deposit_block_info', 'Infos sur les gisements|Infos zu Vorkommen|Información de yacimientos|Informazioni sui depositi|Informações das jazidas|Informacje o złożach|鉱床の情報|광상 정보')

P = 'create_rns.ponder.'
t(P + 'mining.header', 'Exploiter un gisement|Vorkommen abbauen|Explotar un yacimiento|Sfruttare un deposito|Explorar uma jazida|Eksploatacja złoża|鉱床を掘る|광상 채굴하기')
t(P + 'shared.mining_infinite', "Un gisement ne s'épuise pas, mais on ne peut pas le miner à la main|Ein Vorkommen ist unerschöpflich, lässt sich aber nicht von Hand abbauen|Un yacimiento no se agota, pero no se puede picar a mano|Un deposito non si esaurisce, ma non si può scavare a mano|Uma jazida não se esgota, mas não pode ser minerada à mão|Złoże jest niewyczerpane, ale nie da się go wydobyć ręcznie|鉱床は尽きないが、手では掘れない|광상은 마르지 않지만 손으로는 캘 수 없다")
t(P + 'shared.mining_finite', 'Un gisement ne se mine pas à la main|Ein Vorkommen lässt sich nicht von Hand abbauen|Un yacimiento no se puede picar a mano|Un deposito non si può scavare a mano|Uma jazida não pode ser minerada à mão|Złoża nie da się wydobyć ręcznie|鉱床は手では掘れない|광상은 손으로 캘 수 없다')
t(P + 'mining.text_1', 'Le roulement de foreuse assemble une foreuse|Das Bohranlagenlager bildet eine Bohranlage|El rodamiento de perforadora monta una perforadora|Il supporto della trivella assembla una trivella|O rolamento de perfuratriz monta uma perfuratriz|Łożysko wiertnicy składa wiertnicę|採掘ベアリングは採掘機を組み立てる|채굴 베어링은 채굴기를 조립한다')
t(P + 'mining.text_2', 'Il faut exactement une tête de forage, juste en dessous|Genau ein Bohrkopf muss direkt darunter sitzen|Hace falta exactamente un cabezal, justo debajo|Serve esattamente una testa di trivellazione, subito sotto|É preciso exatamente uma cabeça de perfuração, logo abaixo|Potrzebna jest dokładnie jedna głowica, tuż pod spodem|真下に採掘ヘッドがちょうど1つ必要|바로 아래에 채굴 헤드가 정확히 하나 있어야 한다')
t(P + 'mining.text_3', 'Une fois assemblée, la foreuse prend les blocs du gisement situés sous elle|Zusammengebaut beansprucht die Anlage die Vorkommenblöcke unter sich|Una vez montada, la perforadora toma los bloques del yacimiento que tiene debajo|Una volta assemblata, la trivella occupa i blocchi del deposito sotto di sé|Montada, a perfuratriz toma os blocos da jazida abaixo dela|Złożona wiertnica zajmuje bloki złoża pod sobą|組み立てると、下の一定範囲の鉱床ブロックを確保する|조립하면 아래 일정 범위의 광상 블록을 차지한다')
t(P + 'mining.text_4', "Un bloc de gisement ne sert qu'à une seule foreuse|Jeder Vorkommenblock gehört nur einer Bohranlage|Cada bloque de yacimiento sirve a una sola perforadora|Ogni blocco di deposito serve una sola trivella|Cada bloco de jazida serve a uma só perfuratriz|Każdy blok złoża służy tylko jednej wiertnicy|鉱床ブロック1つを使える採掘機は1台だけ|광상 블록 하나는 채굴기 한 대만 쓸 수 있다")
t(P + 'mining.text_5', "Certaines ressources s'obtiennent sans rien ajouter...|Manche Rohstoffe brauchen keine Anbauten...|Algunos recursos salen sin añadir nada...|Alcune risorse si ottengono senza aggiunte...|Alguns recursos saem sem acréscimos...|Niektóre surowce nie wymagają dodatków...|追加部品なしで採れるものもあるが…|추가 장치 없이 캘 수 있는 것도 있지만...")
t(P + 'mining.text_6', "D'autres demandent un catalyseur actif|Andere brauchen einen aktiven Katalysator|Otros piden un catalizador activo|Altre richiedono un catalizzatore attivo|Outros exigem um catalisador ativo|Inne wymagają aktywnego katalizatora|作動中の触媒が必要なものもある|작동 중인 촉매가 필요한 것도 있다")
t(P + 'mining.text_7', "Posée sur une couche de blocs de fer, la tête de forage s'agrandit|Auf einer Schicht Eisenblöcke wird der Bohrkopf größer|Sobre una capa de bloques de hierro, el cabezal se agranda|Su uno strato di blocchi di ferro, la testa si ingrandisce|Sobre uma camada de blocos de ferro, a cabeça aumenta|Na warstwie bloków żelaza głowica się powiększa|鉄ブロックの層に置くと採掘ヘッドは大きくなる|철 블록 층 위에 놓으면 채굴 헤드가 커진다")
t(P + 'mining.text_8', 'La zone de forage grandit avec elle|Der Abbaubereich wächst mit|La zona de perforación crece con él|Anche l\'area di trivellazione cresce|A área de perfuração cresce com ela|Rośnie też obszar wiercenia|大きさに応じて採掘範囲も広がる|크기에 따라 채굴 범위도 넓어진다')
t(P + 'mining.text_9', 'Voilà une vraie foreuse !|Das ist eine richtige Bohranlage!|¡Esto sí que es una perforadora!|Questa sì che è una trivella!|Isto sim é uma perfuratriz!|To jest prawdziwa wiertnica!|これぞ本物の採掘機！|이것이 진짜 채굴기다!')
t(P + 'extracting.header', 'Sortir les ressources|Rohstoffe entnehmen|Extraer los recursos|Estrarre le risorse|Retirar os recursos|Odbieranie surowców|資源を取り出す|자원 꺼내기')
t(P + 'extracting.text_1', "Une foreuse donne le mieux quand elle tourne sans s'arrêter|Bohranlagen arbeiten am besten ohne Unterbrechung|Una perforadora rinde más si gira sin parar|Una trivella rende di più se gira senza soste|Uma perfuratriz rende mais sem interrupções|Wiertnica działa najlepiej bez przerw|採掘機は止めずに回し続けるのが一番|채굴기는 멈추지 않고 돌 때 가장 잘 캔다")
t(P + 'extracting.text_2', 'Une interface de stockage portable peut beaucoup la ralentir|Eine portable Lagerschnittstelle kann sie stark verlangsamen|Una interfaz de almacenamiento portátil puede frenarla mucho|Un\'interfaccia di stoccaggio portatile può rallentarla molto|Uma interface de armazenamento portátil pode atrasá-la muito|Przenośny interfejs magazynu może ją mocno spowolnić|ポータブルストレージインターフェースを付けると大きく遅くなることがある|아이템 인터페이스를 붙이면 많이 느려질 수 있다')
t(P + 'extracting.text_3', "Commander l'interface par la redstone permet le meilleur rendement|Mit Redstone gesteuerte Schnittstellen bringen die beste Leistung|Controlar la interfaz con redstone da el mejor rendimiento|Comandare l'interfaccia con la redstone dà la resa migliore|Controlar a interface com redstone dá o melhor rendimento|Sterowanie interfejsem za pomocą czerwonego pyłu daje najlepszą wydajność|レッドストーンでインターフェースを制御するのが効率の鍵|레드스톤으로 인터페이스를 제어하는 것이 효율의 핵심이다")

os.makedirs(OUT, exist_ok=True)
for lang, texts in D.items():
    with open(os.path.join(OUT, lang + '.json'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(texts, ensure_ascii=False, indent=2) + '\n')
print('ok', {l: len(v) for l, v in D.items()})
