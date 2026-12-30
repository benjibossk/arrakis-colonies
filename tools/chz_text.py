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

# ---------- the hufuf vine, the krimskell snare and the envoy ----------
t('item.dune.chz_stems', 'Hufuf Vine Stems', 'Tiges de liane hufuf', 'Hufuf-Ranken', 'Tallos de liana hufuf', 'Steli di liana hufuf', 'Talos de cipó hufuf', 'Pędy pnącza hufuf', 'Стебли лозы хуфуф', 'フフーフの蔓の茎', '후푸프 덩굴 줄기', '胡芙藤茎')
t('item.dune.chz_retted', 'Retted Stems', 'Tiges rouies', 'Geröstete Ranken', 'Tallos enriados', 'Steli macerati', 'Talos macerados', 'Wymoczone pędy', 'Вымоченные стебли', '水に浸した茎', '물에 불린 줄기', '沤过的藤茎')
t('item.dune.chz_fibre', 'Krimskell Fibre', 'Fibre krimskell', 'Krimskell-Faser', 'Fibra krimskell', 'Fibra krimskell', 'Fibra krimskell', 'Włókno krimskell', 'Волокно кримскелл', 'クリムスケル繊維', '크림스켈 섬유', '克里姆斯凯纤维')
t('item.dune.chz_rope', 'Krimskell Rope', 'Corde krimskell', 'Krimskell-Seil', 'Cuerda krimskell', 'Corda krimskell', 'Corda krimskell', 'Lina krimskell', 'Верёвка кримскелл', 'クリムスケル縄', '크림스켈 밧줄', '克里姆斯凯绳')
t('item.dune.chz_snare', 'Krimskell Snare', 'Collet krimskell', 'Krimskell-Schlinge', 'Lazo krimskell', 'Laccio krimskell', 'Laço krimskell', 'Sidła krimskell', 'Силок кримскелл', 'クリムスケルの罠', '크림스켈 올가미', '克里姆斯凯套索')
t('block.dune.chz_trellis', 'Vine Trellis', 'Treillis à liane', 'Rankgitter', 'Espaldera', 'Graticcio', 'Treliça', 'Kratownica', 'Шпалера', 'つる棚', '덩굴 시렁', '藤架')
t('block.dune.chz_vine', 'Hufuf Vine Cutting', 'Bouture de liane hufuf', 'Hufuf-Steckling', 'Esqueje de liana hufuf', 'Talea di liana hufuf', 'Estaca de cipó hufuf', 'Sadzonka pnącza hufuf', 'Черенок лозы хуфуф', 'フフーフの挿し木', '후푸프 꺾꽂이 가지', '胡芙藤插条')
t('block.dune.chz_vine_grow', 'Growing Hufuf Vine', 'Liane hufuf en pousse', 'Wachsende Hufuf-Ranke', 'Liana hufuf creciendo', 'Liana hufuf in crescita', 'Cipó hufuf crescendo', 'Rosnące pnącze hufuf', 'Растущая лоза хуфуф', '育つフフーフの蔓', '자라는 후푸프 덩굴', '生长中的胡芙藤')
t('block.dune.chz_vine_ripe', 'Ripe Hufuf Vine', 'Liane hufuf mûre', 'Reife Hufuf-Ranke', 'Liana hufuf madura', 'Liana hufuf matura', 'Cipó hufuf maduro', 'Dojrzałe pnącze hufuf', 'Спелая лоза хуфуф', '熟したフフーフの蔓', '다 자란 후푸프 덩굴', '成熟的胡芙藤')
c('env.hello', 'Ecaz sends its greetings. What we grow, you may grow.', 'Ecaz vous salue. Ce que nous cultivons, vous pouvez le cultiver.', 'Ecaz grüßt. Was wir ziehen, dürft auch Ihr ziehen.', 'Ecaz os saluda. Lo que cultivamos, podéis cultivarlo.', 'Ecaz vi saluta. Ciò che coltiviamo, potete coltivarlo.', 'Ecaz saúda você. O que cultivamos, você pode cultivar.', 'Ecaz pozdrawia. Co my hodujemy, wy też możecie.', 'Эказ приветствует вас. Что растим мы, можете растить и вы.', 'エカズよりご挨拶を。我らが育てるものは、あなたも育てられます。', '에카즈가 인사드립니다. 우리가 기르는 것은 당신도 기를 수 있습니다.', '艾卡兹向您问好。我们种的，您也能种。')
c('env.cutting', 'A vine cutting: %s solari. Plant it under a trellis.', 'Une bouture : %s solaris. Plantez-la sous un treillis.', 'Ein Steckling: %s Solari. Pflanzt ihn unter ein Rankgitter.', 'Un esqueje: %s solaris. Plántalo bajo una espaldera.', 'Una talea: %s solari. Piantala sotto un graticcio.', 'Uma estaca: %s solaris. Plante sob uma treliça.', 'Sadzonka: %s solari. Posadź ją pod kratownicą.', 'Черенок: %s солари. Сажайте под шпалерой.', '挿し木は%sソラリ。つる棚の下に植えてください。', '꺾꽂이 가지: %s 솔라리. 덩굴 시렁 아래에 심으세요.', '插条：%s索拉里。种在藤架下面。')
c('env.poor', 'It costs %s solari.', 'Cela coûte %s solaris.', 'Das kostet %s Solari.', 'Cuesta %s solaris.', 'Costa %s solari.', 'Custa %s solaris.', 'To kosztuje %s solari.', 'Это стоит %s солари.', '%sソラリいただきます。', '%s 솔라리입니다.', '需要%s索拉里。')
c('env.sold', 'It is yours.', "C'est à vous.", 'Es gehört Euch.', 'Es tuyo.', 'È vostro.', 'É seu.', 'Jest wasze.', 'Это ваше.', 'お受け取りください。', '가져가십시오.', '归您了。')
c('button.cutting', '[Buy a cutting]', '[Acheter une bouture]', '[Steckling kaufen]', '[Comprar un esqueje]', '[Comprare una talea]', '[Comprar uma estaca]', '[Kup sadzonkę]', '[Купить черенок]', '[挿し木を買う]', '[꺾꽂이 가지 구매]', '[购买插条]')
c('vine.planted', 'Planted. It takes most of a day to ripen.', 'Plantée. Il lui faut presque une journée pour mûrir.', 'Gepflanzt. Sie braucht fast einen Tag zum Reifen.', 'Plantada. Tarda casi un día en madurar.', 'Piantata. Le serve quasi un giorno per maturare.', 'Plantado. Leva quase um dia para amadurecer.', 'Posadzone. Dojrzeje w prawie dobę.', 'Посажено. Созреет почти за день.', '植えました。熟すまで一日近くかかります。', '심었습니다. 익는 데 거의 하루가 걸립니다.', '已种下。大约一天后成熟。')
c('vine.trellis', 'A vine needs a trellis just above it.', 'Il faut un treillis juste au-dessus.', 'Darüber muss ein Rankgitter sein.', 'Necesita una espaldera justo encima.', 'Serve un graticcio subito sopra.', 'Precisa de uma treliça logo acima.', 'Potrzebna kratownica tuż nad nią.', 'Прямо над ней нужна шпалера.', '真上につる棚が必要です。', '바로 위에 덩굴 시렁이 있어야 합니다.', '正上方需要藤架。')
c('vine.each', 'You have planted all the vines you can tend.', 'Vous avez déjà planté autant de lianes que vous pouvez en soigner.', 'Mehr Ranken könnt Ihr nicht pflegen.', 'No puedes cuidar más lianas.', 'Non puoi curare altre liane.', 'Você não pode cuidar de mais cipós.', 'Więcej pnączy nie zdołasz pielęgnować.', 'Больше лоз вам не выходить.', 'これ以上の蔓は世話できません。', '더 이상의 덩굴은 돌볼 수 없습니다.', '您照料不了更多藤蔓了。')
c('vine.full', 'The server holds no more vines.', 'Le serveur ne garde pas plus de lianes.', 'Der Server fasst keine weiteren Ranken.', 'El servidor no admite más lianas.', 'Il server non regge altre liane.', 'O servidor não comporta mais cipós.', 'Serwer nie przyjmie więcej pnączy.', 'Сервер не вмещает больше лоз.', 'サーバーにはこれ以上植えられません。', '서버에 더는 심을 수 없습니다.', '服务器无法容纳更多藤蔓。')
c('vine.young', 'Freshly planted.', 'Fraîchement plantée.', 'Frisch gepflanzt.', 'Recién plantada.', 'Appena piantata.', 'Recém-plantado.', 'Świeżo posadzone.', 'Только посажена.', '植えたばかりです。', '갓 심었습니다.', '刚种下。')
c('vine.growing', 'It is growing.', 'Elle pousse.', 'Sie wächst.', 'Está creciendo.', 'Sta crescendo.', 'Está crescendo.', 'Rośnie.', 'Растёт.', '育っています。', '자라는 중입니다.', '正在生长。')
c('vine.notyours', 'Someone else planted this vine.', "Cette liane a été plantée par quelqu'un d'autre.", 'Diese Ranke hat jemand anderes gepflanzt.', 'Esta liana la plantó otra persona.', "Questa liana l'ha piantata qualcun altro.", 'Outra pessoa plantou este cipó.', 'To pnącze posadził ktoś inny.', 'Эту лозу посадил другой.', 'これは他の人が植えた蔓です。', '다른 사람이 심은 덩굴입니다.', '这藤是别人种的。')
c('snare.no', 'The snare will not hold this one.', 'Le collet ne retiendra pas celui-là.', 'Die Schlinge hält dieses Wesen nicht.', 'El lazo no retendrá a este.', 'Il laccio non tratterrà questo.', 'O laço não segura este.', 'Sidła go nie utrzymają.', 'Силок его не удержит.', 'この相手は罠では捕らえられません。', '이 상대는 올가미로 잡을 수 없습니다.', '套索困不住它。')
c('snare.wait', 'Not yet: your hands need a moment.', 'Pas encore : laissez-vous un instant.', 'Noch nicht: einen Moment Geduld.', 'Todavía no: espera un momento.', 'Non ancora: un attimo.', 'Ainda não: um momento.', 'Jeszcze nie: chwila.', 'Ещё рано: подождите немного.', 'まだです。少し待ってください。', '아직입니다. 잠시 기다리세요.', '还不行，稍等片刻。')
