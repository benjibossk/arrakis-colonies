# Texts of Chusuk and Ecaz (tools/chz_assets.py writes them in the 11 language files). All written by us, short and plain.
LANGS = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
T = {}


def t(key, *values):
    assert len(values) == len(LANGS), (key, len(values))
    T[key] = dict(zip(LANGS, values))


def c(key, *values):
    t('dune.chz.' + key, *values)


# ---------- the workshop ----------
t('item.dune.chz_billet', 'Luthier Billet', 'Pièce de bois de luthier', 'Lautenmacher-Rohling', 'Taco de lutier', 'Sbozzo da liutaio', 'Bloco de luthier', 'Klocek lutniczy', 'Заготовка лютника', '弦楽器用の角材', '현악기 목재', '制琴木料')
t('item.dune.chz_shell', 'Instrument Shell', 'Caisse d\'instrument', 'Instrumentenkorpus', 'Caja de instrumento', 'Cassa di strumento', 'Caixa de instrumento', 'Pudło instrumentu', 'Корпус инструмента', '楽器の胴', '악기 몸통', '琴身')
t('item.dune.chz_pegstock', 'Peg Blank', 'Ébauche de chevilles', 'Wirbel-Rohling', 'Esbozo de clavijas', 'Abbozzo di piroli', 'Esboço de cravelhas', 'Surówka kołków', 'Заготовка колков', '糸巻きの素材', '줄감개 재료', '弦轴坯')
t('item.dune.chz_pegs', 'Tuning Pegs', 'Chevilles', 'Stimmwirbel', 'Clavijas', 'Piroli', 'Cravelhas', 'Kołki strojeniowe', 'Колки', '糸巻き', '줄감개', '弦轴')
t('item.dune.chz_strings', 'String Set', 'Jeu de cordes', 'Saitensatz', 'Juego de cuerdas', 'Muta di corde', 'Jogo de cordas', 'Komplet strun', 'Комплект струн', '弦一組', '현 한 벌', '一套琴弦')
t('item.dune.chz_unfinished', 'Unfinished Instrument', 'Instrument inachevé', 'Unfertiges Instrument', 'Instrumento sin terminar', 'Strumento incompleto', 'Instrumento inacabado', 'Niedokończony instrument', 'Незаконченный инструмент', '作りかけの楽器', '미완성 악기', '未完成的乐器')
t('item.dune.chz_untuned', 'Untuned Instrument', 'Instrument non accordé', 'Ungestimmtes Instrument', 'Instrumento sin afinar', 'Strumento scordato', 'Instrumento desafinado', 'Nienastrojony instrument', 'Ненастроенный инструмент', '未調律の楽器', '조율 전 악기', '未调音的乐器')
t('item.dune.chz_baliset', 'Chusuk Baliset', 'Balisette de Chusuk', 'Chusuk-Baliset', 'Baliset de Chusuk', 'Baliset di Chusuk', 'Baliset de Chusuk', 'Baliset z Chusuk', 'Бализет с Чусука', 'チュスクのバリセット', '추수크 발리셋', '丘苏克九弦琴')

# ---------- the two people and their clothes ----------
t('entity.dune.npc_chz_luthier', 'Chusuk Luthier', 'Luthier de Chusuk', 'Lautenmacher von Chusuk', 'Lutier de Chusuk', 'Liutaio di Chusuk', 'Luthier de Chusuk', 'Lutnik z Chusuk', 'Мастер с Чусука', 'チュスクの弦楽器職人', '추수크의 현악기 장인', '丘苏克制琴师')
t('entity.dune.npc_chz_envoy', 'Envoy of Ecaz', 'Envoyée d\'Ecaz', 'Gesandte von Ecaz', 'Enviada de Ecaz', 'Inviata di Ecaz', 'Enviada de Ecaz', 'Wysłanniczka Ecazu', 'Посланница Эказа', 'エカズの使者', '에카즈의 사절', '埃卡兹使者')
SLOTS = {
    'helmet': ('Cap', 'Calot', 'Kappe', 'Gorro', 'Calotta', 'Barrete', 'Czapka', 'Шапочка', '帽子', '모자', '帽'),
    'chestplate': ('Tunic', 'Tunique', 'Tunika', 'Túnica', 'Tunica', 'Túnica', 'Tunika', 'Туника', '上衣', '튜닉', '上衣'),
    'leggings': ('Apron', 'Tablier', 'Schürze', 'Mandil', 'Grembiule', 'Avental', 'Fartuch', 'Фартук', '前掛け', '앞치마', '围裙'),
    'boots': ('Boots', 'Bottes', 'Stiefel', 'Botas', 'Stivali', 'Botas', 'Buty', 'Сапоги', '靴', '장화', '靴'),
}
WHO = {
    'luthier': ('%s (luthier)', '%s de luthier', 'Lautenmacher: %s', '%s de lutier', '%s da liutaio', '%s de luthier', '%s lutnika', '%s мастера', '職人の%s', '장인의 %s', '制琴师%s'),
    'envoy': ('%s (Ecaz)', '%s d\'Ecaz', 'Ecaz: %s', '%s de Ecaz', '%s di Ecaz', '%s de Ecaz', '%s z Ecazu', '%s Эказа', 'エカズの%s', '에카즈의 %s', '埃卡兹%s'),
}
for who, names in WHO.items():
    for slot, words in SLOTS.items():
        w = words
        if who == 'envoy' and slot == 'helmet':
            w = ('Head Cloth', 'Voile', 'Kopftuch', 'Tocado', 'Velo', 'Véu', 'Chusta', 'Платок', '頭布', '머릿수건', '头巾')
        if who == 'envoy' and slot == 'chestplate':
            w = ('Robe', 'Robe', 'Gewand', 'Vestido', 'Veste', 'Veste', 'Szata', 'Одеяние', '長衣', '예복', '长袍')
        t('item.dune.chz_%s_%s' % (who, slot), *[n % x for n, x in zip(names, w)])

t('dune.why.chz', 'your craft', 'votre artisanat', 'dein Handwerk', 'tu artesanía', 'il tuo mestiere', 'seu ofício', 'twoje rzemiosło', 'ваше ремесло', 'あなたの手仕事', '당신의 솜씨', '你的手艺')

# ---------- gate ----------
c('closed', 'Not open on this server.', 'Fermé sur ce serveur.', 'Auf diesem Server geschlossen.', 'Cerrado en este servidor.', 'Chiuso su questo server.', 'Fechado neste servidor.', 'Zamknięte na tym serwerze.', 'На этом сервере закрыто.', 'このサーバーでは未開放です。', '이 서버에서는 닫혀 있습니다.', '本服务器未开放。')
c('far', 'Stand next to: %s', 'Placez-vous près de : %s', 'Stell dich neben: %s', 'Ponte junto a: %s', 'Avvicinati a: %s', 'Fique ao lado de: %s', 'Stań obok: %s', 'Подойдите к: %s', '近くに立ってください：%s', '가까이 서세요: %s', '请站到旁边：%s')
c('opened', 'Chusuk and Ecaz are now open.', 'Chusuk et Ecaz sont ouverts.', 'Chusuk und Ecaz sind geöffnet.', 'Chusuk y Ecaz están abiertos.', 'Chusuk ed Ecaz sono aperti.', 'Chusuk e Ecaz estão abertos.', 'Chusuk i Ecaz są otwarte.', 'Чусук и Эказ открыты.', 'チュスクとエカズを開放しました。', '추수크와 에카즈를 열었습니다.', '丘苏克与埃卡兹已开放。')
c('shut', 'Chusuk and Ecaz are now closed.', 'Chusuk et Ecaz sont fermés.', 'Chusuk und Ecaz sind geschlossen.', 'Chusuk y Ecaz están cerrados.', 'Chusuk ed Ecaz sono chiusi.', 'Chusuk e Ecaz estão fechados.', 'Chusuk i Ecaz są zamknięte.', 'Чусук и Эказ закрыты.', 'チュスクとエカズを閉じました。', '추수크와 에카즈를 닫았습니다.', '丘苏克与埃卡兹已关闭。')
c('status.open', 'Open. Vines: %s. Fogwood boxes: %s.', 'Ouvert. Lianes : %s. Caisses de bois-brouillard : %s.', 'Offen. Reben: %s. Nebelholzkisten: %s.', 'Abierto. Lianas: %s. Cajas de bosqueniebla: %s.', 'Aperto. Liane: %s. Casse di legno-nebbia: %s.', 'Aberto. Cipós: %s. Caixas de madeira-névoa: %s.', 'Otwarte. Pnącza: %s. Skrzynie mglistego drewna: %s.', 'Открыто. Лианы: %s. Ящики туманного дерева: %s.', '開放中。つる：%s。霧の木の箱：%s。', '열림. 덩굴: %s. 안개나무 상자: %s.', '已开放。藤蔓：%s。雾木箱：%s。')
c('status.closed', 'Closed. Vines: %s. Fogwood boxes: %s.', 'Fermé. Lianes : %s. Caisses de bois-brouillard : %s.', 'Geschlossen. Reben: %s. Nebelholzkisten: %s.', 'Cerrado. Lianas: %s. Cajas de bosqueniebla: %s.', 'Chiuso. Liane: %s. Casse di legno-nebbia: %s.', 'Fechado. Cipós: %s. Caixas de madeira-névoa: %s.', 'Zamknięte. Pnącza: %s. Skrzynie mglistego drewna: %s.', 'Закрыто. Лианы: %s. Ящики туманного дерева: %s.', '閉鎖中。つる：%s。霧の木の箱：%s。', '닫힘. 덩굴: %s. 안개나무 상자: %s.', '已关闭。藤蔓：%s。雾木箱：%s。')

# ---------- the luthier ----------
c('lut.hello', 'On Chusuk we make instruments. Want to learn?', 'Sur Chusuk, on fait des instruments. Vous voulez apprendre ?', 'Auf Chusuk bauen wir Instrumente. Willst du es lernen?', 'En Chusuk hacemos instrumentos. ¿Quieres aprender?', 'Su Chusuk costruiamo strumenti. Vuoi imparare?', 'Em Chusuk fazemos instrumentos. Quer aprender?', 'Na Chusuk budujemy instrumenty. Chcesz się nauczyć?', 'На Чусуке делают инструменты. Хотите научиться?', 'チュスクでは楽器を作る。学びたいか？', '추수크에서는 악기를 만듭니다. 배우겠습니까?', '丘苏克以制琴为业。想学吗？')
c('lut.again', 'Another instrument to make?', 'Un autre instrument à faire ?', 'Noch ein Instrument bauen?', '¿Hacemos otro instrumento?', 'Un altro strumento da fare?', 'Fazer outro instrumento?', 'Robimy kolejny instrument?', 'Сделаем ещё инструмент?', 'もう一つ作るか？', '악기를 하나 더 만들까요?', '再做一把吗？')
c('lut.order', 'Order: bring %s of %s. Pay: %s solaris.', 'Commande : apportez %s de %s. Paie : %s solaris.', 'Auftrag: Bring %s Stück %s. Lohn: %s Solari.', 'Encargo: trae %s de %s. Paga: %s solaris.', 'Ordine: porta %s di %s. Paga: %s solari.', 'Encomenda: traga %s de %s. Pagamento: %s solaris.', 'Zlecenie: przynieś %s szt. %s. Zapłata: %s solari.', 'Заказ: принесите %s шт. %s. Плата: %s солари.', '注文：%s個の%sを持ってきて。報酬：%sソラリ。', '주문: %s개의 %s을 가져오세요. 보수: %s 솔라리.', '订单：带来%s个%s。报酬：%s索拉里。')
c('lut.tomorrow', 'No more orders today. Come back tomorrow.', 'Plus de commande aujourd\'hui. Revenez demain.', 'Heute kein Auftrag mehr. Komm morgen wieder.', 'No hay más encargos hoy. Vuelve mañana.', 'Niente più ordini oggi. Torna domani.', 'Sem mais encomendas hoje. Volte amanhã.', 'Na dziś koniec zleceń. Wróć jutro.', 'На сегодня заказов нет. Приходите завтра.', '今日の注文はもうない。明日また来て。', '오늘 주문은 끝났습니다. 내일 오세요.', '今天没有订单了，明天再来。')
c('lut.busy', 'Cut the billet, fit pegs and strings, then bring it to me.', 'Sciez la pièce, posez chevilles et cordes, puis apportez-le-moi.', 'Säge den Rohling, setze Wirbel und Saiten ein, dann bring es mir.', 'Sierra el taco, pon clavijas y cuerdas y tráemelo.', 'Sega lo sbozzo, monta piroli e corde, poi portamelo.', 'Serre o bloco, ponha cravelhas e cordas e traga-me.', 'Przetnij klocek, załóż kołki i struny, potem przynieś.', 'Распилите заготовку, поставьте колки и струны и несите мне.', '角材を切り、糸巻きと弦を付けて持ってきて。', '목재를 켜고 줄감개와 현을 달아 가져오세요.', '锯好木料，装上弦轴和琴弦，再拿来。')
c('lut.wood', 'I need %s of %s.', 'Il me faut %s de %s.', 'Ich brauche %s Stück %s.', 'Necesito %s de %s.', 'Mi servono %s di %s.', 'Preciso de %s de %s.', 'Potrzebuję %s szt. %s.', 'Нужно %s шт. %s.', '%s個の%sが必要だ。', '%s개의 %s이 필요합니다.', '需要%s个%s。')
c('lut.billet', 'Here is your billet. Cut it on a saw.', 'Voici votre pièce de bois. Passez-la à la scie.', 'Hier ist dein Rohling. Schneide ihn mit der Säge.', 'Aquí tienes el taco. Córtalo en la sierra.', 'Ecco lo sbozzo. Taglialo con la sega.', 'Aqui está o bloco. Corte na serra.', 'Oto klocek. Przetnij go na pile.', 'Вот заготовка. Распилите её на пиле.', 'これが角材だ。のこぎりで切りなさい。', '목재입니다. 톱으로 켜세요.', '这是木料，用锯切开。')
c('lut.nothing', 'I have nothing of yours to tune.', 'Je n\'ai rien à vous accorder.', 'Ich habe nichts von dir zu stimmen.', 'No tengo nada tuyo que afinar.', 'Non ho nulla di tuo da accordare.', 'Não tenho nada seu para afinar.', 'Nie mam nic twojego do strojenia.', 'Настраивать нечего.', '調律するものがない。', '조율할 것이 없습니다.', '没有可调音的东西。')
c('lut.false', 'Listen again: a string is still off.', 'Écoutez encore : une corde est fausse.', 'Hör noch einmal hin: Eine Saite ist verstimmt.', 'Escucha otra vez: una cuerda desafina.', 'Ascolta ancora: una corda è stonata.', 'Ouça de novo: uma corda está desafinada.', 'Posłuchaj jeszcze: jedna struna fałszuje.', 'Послушайте ещё: струна фальшивит.', 'もう一度聞いて。弦が一本ずれている。', '다시 들어 보세요. 현 하나가 틀렸습니다.', '再听听，有根弦不准。')
c('lut.thanks', 'Good work. Here is your pay.', 'Bon travail. Voici votre paie.', 'Gute Arbeit. Hier ist dein Lohn.', 'Buen trabajo. Aquí está tu paga.', 'Ottimo lavoro. Ecco la paga.', 'Bom trabalho. Eis o pagamento.', 'Dobra robota. Oto zapłata.', 'Хорошая работа. Вот плата.', 'よくできた。報酬だ。', '잘했습니다. 보수입니다.', '做得好，这是报酬。')
c('lut.master', 'Four instruments. Take this baliset and my coat.', 'Quatre instruments. Prenez cette balisette et mon habit.', 'Vier Instrumente. Nimm diese Baliset und mein Gewand.', 'Cuatro instrumentos. Toma este baliset y mi ropa.', 'Quattro strumenti. Prendi questo baliset e la mia veste.', 'Quatro instrumentos. Leve este baliset e minha roupa.', 'Cztery instrumenty. Weź ten baliset i mój strój.', 'Четыре инструмента. Возьмите бализет и мою одежду.', '楽器が四つ。このバリセットと服を受け取れ。', '악기 네 개. 이 발리셋과 내 옷을 가져가세요.', '四把琴了。收下这把琴和我的衣服。')
c('button.order', '[Take the order]', '[Prendre la commande]', '[Auftrag annehmen]', '[Aceptar encargo]', '[Accetta l\'ordine]', '[Aceitar encomenda]', '[Przyjmij zlecenie]', '[Взять заказ]', '[注文を受ける]', '[주문 받기]', '[接受订单]')
c('button.hear', '[Listen]', '[Écouter]', '[Anhören]', '[Escuchar]', '[Ascolta]', '[Ouvir]', '[Posłuchaj]', '[Слушать]', '[聞く]', '[듣기]', '[试听]')
c('button.up', '[Tighten]', '[Tendre]', '[Spannen]', '[Tensar]', '[Tendi]', '[Apertar]', '[Napnij]', '[Натянуть]', '[締める]', '[조이기]', '[拧紧]')
c('button.down', '[Loosen]', '[Détendre]', '[Lockern]', '[Aflojar]', '[Allenta]', '[Afrouxar]', '[Poluzuj]', '[Ослабить]', '[緩める]', '[풀기]', '[放松]')
c('button.deliver', '[Hand it over]', '[Remettre]', '[Abgeben]', '[Entregar]', '[Consegna]', '[Entregar]', '[Oddaj]', '[Сдать]', '[渡す]', '[건네기]', '[交付]')
c('string', 'String %s:', 'Corde %s :', 'Saite %s:', 'Cuerda %s:', 'Corda %s:', 'Corda %s:', 'Struna %s:', 'Струна %s:', '弦%s：', '현 %s:', '弦%s：')
c('tune.high', 'String %s: too high.', 'Corde %s : trop haute.', 'Saite %s: zu hoch.', 'Cuerda %s: demasiado aguda.', 'Corda %s: troppo alta.', 'Corda %s: aguda demais.', 'Struna %s: za wysoko.', 'Струна %s: слишком высоко.', '弦%s：高すぎる。', '현 %s: 너무 높음.', '弦%s：偏高。')
c('tune.low', 'String %s: too low.', 'Corde %s : trop basse.', 'Saite %s: zu tief.', 'Cuerda %s: demasiado grave.', 'Corda %s: troppo bassa.', 'Corda %s: grave demais.', 'Struna %s: za nisko.', 'Струна %s: слишком низко.', '弦%s：低すぎる。', '현 %s: 너무 낮음.', '弦%s：偏低。')
c('tune.right', 'String %s: right.', 'Corde %s : juste.', 'Saite %s: richtig.', 'Cuerda %s: afinada.', 'Corda %s: giusta.', 'Corda %s: afinada.', 'Struna %s: dobrze.', 'Струна %s: верно.', '弦%s：ぴったり。', '현 %s: 맞음.', '弦%s：准了。')
c('tune.done', 'All three strings are right.', 'Les trois cordes sont justes.', 'Alle drei Saiten stimmen.', 'Las tres cuerdas están afinadas.', 'Tutte e tre le corde sono giuste.', 'As três cordas estão afinadas.', 'Wszystkie trzy struny grają czysto.', 'Все три струны настроены.', '三本とも合った。', '세 현 모두 맞습니다.', '三根弦都准了。')

# ---------- the airs ----------
c('air.choose', 'Your air:', 'Votre air :', 'Deine Weise:', 'Tu melodía:', 'La tua aria:', 'Sua melodia:', 'Twoja melodia:', 'Ваш напев:', '曲：', '곡:', '曲目：')
c('air.march', 'March', 'Marche', 'Marsch', 'Marcha', 'Marcia', 'Marcha', 'Marsz', 'Марш', '行進曲', '행진곡', '进行曲')
c('air.vigil', 'Vigil', 'Veillée', 'Nachtwache', 'Velada', 'Veglia', 'Vigília', 'Czuwanie', 'Бдение', '夜伽の歌', '밤샘의 노래', '守夜曲')
c('air.work', 'Work Song', 'Chant de travail', 'Arbeitslied', 'Canto de trabajo', 'Canto di lavoro', 'Canto de trabalho', 'Pieśń pracy', 'Рабочая песня', '労働歌', '노동요', '劳动歌')
c('air.none', 'Desert rest', 'Repos du désert', 'Wüstenruhe', 'Descanso del desierto', 'Riposo del deserto', 'Descanso do deserto', 'Pustynny odpoczynek', 'Отдых пустыни', '砂漠の安らぎ', '사막의 휴식', '沙漠小憩')
c('air.learned', 'You learned an air: %s. Play it on a baliset.', 'Air appris : %s. Jouez-le à la balisette.', 'Neue Weise gelernt: %s. Spiel sie auf der Baliset.', 'Has aprendido: %s. Tócala en un baliset.', 'Aria appresa: %s. Suonala al baliset.', 'Melodia aprendida: %s. Toque num baliset.', 'Nowa melodia: %s. Zagraj ją na balisecie.', 'Выучен напев: %s. Сыграйте на бализете.', '曲を覚えた：%s。バリセットで弾こう。', '곡을 배웠습니다: %s. 발리셋으로 연주하세요.', '学会了：%s。用琴弹奏。')
c('air.chosen', 'Next air: %s', 'Prochain air : %s', 'Nächste Weise: %s', 'Próxima melodía: %s', 'Prossima aria: %s', 'Próxima melodia: %s', 'Następna melodia: %s', 'Следующий напев: %s', '次の曲：%s', '다음 곡: %s', '下一曲：%s')
c('air.unknown', 'You have not learned that air.', 'Vous n\'avez pas appris cet air.', 'Diese Weise kennst du noch nicht.', 'No has aprendido esa melodía.', 'Non conosci quest\'aria.', 'Você não aprendeu essa melodia.', 'Nie znasz tej melodii.', 'Этот напев вам неизвестен.', 'その曲はまだ知らない。', '아직 배우지 않은 곡입니다.', '你还没学会这首。')
c('air.heard', 'You rest to the air: %s', 'Vous écoutez : %s', 'Du lauschst: %s', 'Descansas escuchando: %s', 'Ti riposi ascoltando: %s', 'Você descansa ouvindo: %s', 'Odpoczywasz przy: %s', 'Вы отдыхаете под напев: %s', '曲に聞き入る：%s', '곡을 들으며 쉽니다: %s', '聆听小憩：%s')
