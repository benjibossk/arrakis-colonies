# Texts of the player's own spice harvest (server_scripts/dune_spr.js), written into the 11 language files.
# All written by us. Run it again after a change: python tools/spicerun_text.py
import io
import json
import os
import re

LANGS = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
T = {}


def t(key, *values):
    assert len(values) == len(LANGS), (key, len(values))
    T['dune.spr.' + key] = dict(zip(LANGS, values))


# ---------- leasing and fields ----------
t('offer',
  'Spice campaign: lease a harvester and its six men for %1$s solari. Choose your field:',
  'Campagne d\'épice : louez une moissonneuse et ses six hommes pour %1$s solari. Choisissez votre champ :',
  'Gewürzfeldzug: Mieten Sie einen Ernter samt sechs Mann für %1$s Solari. Wählen Sie Ihr Feld:',
  'Campaña de especia: alquile una cosechadora y sus seis hombres por %1$s solaris. Elija su campo:',
  'Campagna della spezia: noleggi una mietitrice con sei uomini per %1$s solari. Scelga il campo:',
  'Campanha da especiaria: alugue uma colheitadeira e seis homens por %1$s solari. Escolha o campo:',
  'Kampania przyprawy: wynajmij żniwiarkę z sześcioma ludźmi za %1$s solari. Wybierz pole:',
  'Кампания пряности: арендуйте харвестер с шестью людьми за %1$s соляри. Выберите поле:',
  'スパイス作戦：採掘機と6人の乗員を%1$sソラリで借ります。採掘地を選んでください：',
  '스파이스 작전: 수확기와 여섯 명의 승무원을 %1$s 솔라리에 빌립니다. 채굴지를 고르세요:',
  '香料行动：花%1$s索拉里租一台采集机和六名人员。请选择矿区：')
t('field_calm',
  'Calm field, %1$s blocks %2$s: thin spice, the worm is slow to hear.',
  'Champ calme, à %1$s blocs au %2$s : épice maigre, le ver entend tard.',
  'Ruhiges Feld, %1$s Blöcke %2$s: wenig Gewürz, der Wurm hört erst spät.',
  'Campo tranquilo, a %1$s bloques al %2$s: poca especia, el gusano tarda en oír.',
  'Campo calmo, a %1$s blocchi a %2$s: poca spezia, il verme sente tardi.',
  'Campo calmo, a %1$s blocos a %2$s: pouca especiaria, o verme demora a ouvir.',
  'Spokojne pole, %1$s bloków na %2$s: mało przyprawy, czerw słyszy późno.',
  'Спокойное поле, %1$s блоков на %2$s: пряности мало, червь услышит нескоро.',
  '穏やかな採掘地（%2$sへ%1$sブロック）：スパイスは少なめ、砂虫はなかなか気づきません。',
  '조용한 채굴지, %2$s쪽 %1$s블록: 스파이스는 적고 모래벌레는 늦게 알아챕니다.',
  '平静矿区，%2$s方向%1$s格：香料稀薄，沙虫察觉得晚。')
t('field_rich',
  'Rich field, %1$s blocks %2$s: much spice, two raids, the worm hears early.',
  'Champ riche, à %1$s blocs au %2$s : beaucoup d\'épice, deux raids, le ver entend tôt.',
  'Reiches Feld, %1$s Blöcke %2$s: viel Gewürz, zwei Überfälle, der Wurm hört früh.',
  'Campo rico, a %1$s bloques al %2$s: mucha especia, dos asaltos, el gusano oye pronto.',
  'Campo ricco, a %1$s blocchi a %2$s: molta spezia, due assalti, il verme sente presto.',
  'Campo rico, a %1$s blocos a %2$s: muita especiaria, dois ataques, o verme ouve cedo.',
  'Bogate pole, %1$s bloków na %2$s: dużo przyprawy, dwa napady, czerw słyszy wcześnie.',
  'Богатое поле, %1$s блоков на %2$s: много пряности, два налёта, червь услышит рано.',
  '豊かな採掘地（%2$sへ%1$sブロック）：スパイスが豊富、襲撃2回、砂虫は早く気づきます。',
  '풍부한 채굴지, %2$s쪽 %1$s블록: 스파이스가 많고 습격 두 번, 모래벌레가 일찍 알아챕니다.',
  '富矿区，%2$s方向%1$s格：香料丰富，两次袭击，沙虫察觉得早。')
t('field_contested',
  'Contested field, %1$s blocks %2$s: much spice, three raids.',
  'Champ disputé, à %1$s blocs au %2$s : beaucoup d\'épice, trois raids.',
  'Umkämpftes Feld, %1$s Blöcke %2$s: viel Gewürz, drei Überfälle.',
  'Campo disputado, a %1$s bloques al %2$s: mucha especia, tres asaltos.',
  'Campo conteso, a %1$s blocchi a %2$s: molta spezia, tre assalti.',
  'Campo disputado, a %1$s blocos a %2$s: muita especiaria, três ataques.',
  'Sporne pole, %1$s bloków na %2$s: dużo przyprawy, trzy napady.',
  'Спорное поле, %1$s блоков на %2$s: много пряности, три налёта.',
  '争奪地（%2$sへ%1$sブロック）：スパイスが豊富、襲撃3回。',
  '분쟁 채굴지, %2$s쪽 %1$s블록: 스파이스가 많고 습격 세 번.',
  '争夺矿区，%2$s方向%1$s格：香料丰富，三次袭击。')
t('field_open',
  'Open sand, %1$s blocks %2$s: the worm hears very early, one raid.',
  'Sable ouvert, à %1$s blocs au %2$s : le ver entend très tôt, un seul raid.',
  'Offener Sand, %1$s Blöcke %2$s: Der Wurm hört sehr früh, ein Überfall.',
  'Arena abierta, a %1$s bloques al %2$s: el gusano oye muy pronto, un asalto.',
  'Sabbia aperta, a %1$s blocchi a %2$s: il verme sente prestissimo, un assalto.',
  'Areia aberta, a %1$s blocos a %2$s: o verme ouve muito cedo, um ataque.',
  'Otwarty piach, %1$s bloków na %2$s: czerw słyszy bardzo wcześnie, jeden napad.',
  'Открытые пески, %1$s блоков на %2$s: червь услышит очень рано, один налёт.',
  '開けた砂地（%2$sへ%1$sブロック）：砂虫はすぐ気づきます。襲撃1回。',
  '트인 모래밭, %2$s쪽 %1$s블록: 모래벌레가 아주 일찍 알아챕니다. 습격 한 번.',
  '开阔沙地，%2$s方向%1$s格：沙虫很早察觉，一次袭击。')
t('field_storm',
  'Storm edge, %1$s blocks %2$s: the carryall flies 40 s longer, one raid.',
  'Bord de tempête, à %1$s blocs au %2$s : le porteur met 40 s de plus, un raid.',
  'Sturmrand, %1$s Blöcke %2$s: Der Carryall braucht 40 s länger, ein Überfall.',
  'Borde de tormenta, a %1$s bloques al %2$s: el carryall tarda 40 s más, un asalto.',
  'Margine di tempesta, a %1$s blocchi a %2$s: il carryall impiega 40 s in più, un assalto.',
  'Beira de tempestade, a %1$s blocos a %2$s: o carryall leva 40 s a mais, um ataque.',
  'Skraj burzy, %1$s bloków na %2$s: carryall leci 40 s dłużej, jeden napad.',
  'Край бури, %1$s блоков на %2$s: каргон летит на 40 с дольше, один налёт.',
  '嵐の縁（%2$sへ%1$sブロック）：キャリーオールは40秒余分にかかります。襲撃1回。',
  '폭풍 가장자리, %2$s쪽 %1$s블록: 캐리올이 40초 더 걸립니다. 습격 한 번.',
  '风暴边缘，%2$s方向%1$s格：运载机多花40秒，一次袭击。')
t('field_figures',
  '%1$s spice a minute, worm sign after %2$s min, raids: %3$s.',
  '%1$s épices par minute, signe du ver après %2$s min, raids : %3$s.',
  '%1$s Gewürz pro Minute, Wurmzeichen nach %2$s Min., Überfälle: %3$s.',
  '%1$s de especia por minuto, señal de gusano a los %2$s min, asaltos: %3$s.',
  '%1$s spezia al minuto, segno del verme dopo %2$s min, assalti: %3$s.',
  '%1$s de especiaria por minuto, sinal do verme após %2$s min, ataques: %3$s.',
  '%1$s przyprawy na minutę, znak czerwia po %2$s min, napady: %3$s.',
  '%1$s пряности в минуту, знак червя через %2$s мин, налётов: %3$s.',
  '毎分スパイス%1$s、%2$s分後に砂虫の兆候、襲撃：%3$s回。',
  '분당 스파이스 %1$s, %2$s분 뒤 모래벌레 징후, 습격: %3$s회.',
  '每分钟香料%1$s，%2$s分钟后出现虫兆，袭击：%3$s次。')
t('btn_hire', '[Lease]', '[Louer]', '[Mieten]', '[Alquilar]', '[Noleggia]', '[Alugar]', '[Wynajmij]', '[Арендовать]', '[借りる]', '[임대]', '[租用]')
t('closed',
  'The spice campaign is not open on this server.',
  'La campagne d\'épice n\'est pas ouverte sur ce serveur.',
  'Der Gewürzfeldzug ist auf diesem Server nicht freigeschaltet.',
  'La campaña de especia no está abierta en este servidor.',
  'La campagna della spezia non è aperta su questo server.',
  'A campanha da especiaria não está aberta neste servidor.',
  'Kampania przyprawy nie jest otwarta na tym serwerze.',
  'Кампания пряности на этом сервере не открыта.',
  'このサーバーではスパイス作戦は開放されていません。',
  '이 서버에서는 스파이스 작전이 열려 있지 않습니다.',
  '本服务器尚未开放香料行动。')
t('busy',
  'A harvest is already under way. Join it with /dune_spicerun join.',
  'Une récolte est déjà en cours. Rejoignez-la avec /dune_spicerun join.',
  'Eine Ernte läuft bereits. Treten Sie mit /dune_spicerun join bei.',
  'Ya hay una cosecha en curso. Únase con /dune_spicerun join.',
  'C\'è già un raccolto in corso. Si unisca con /dune_spicerun join.',
  'Já há uma colheita em andamento. Entre com /dune_spicerun join.',
  'Żniwa już trwają. Dołącz przez /dune_spicerun join.',
  'Сбор уже идёт. Присоединяйтесь: /dune_spicerun join.',
  'すでに採掘中です。/dune_spicerun join で参加してください。',
  '이미 수확이 진행 중입니다. /dune_spicerun join 으로 참여하세요.',
  '已有一场采集正在进行。用 /dune_spicerun join 加入。')
t('not_here',
  'You lease a harvester on Arrakis.',
  'La moissonneuse se loue sur Arrakis.',
  'Einen Ernter mietet man auf Arrakis.',
  'La cosechadora se alquila en Arrakis.',
  'La mietitrice si noleggia su Arrakis.',
  'A colheitadeira se aluga em Arrakis.',
  'Żniwiarkę wynajmuje się na Arrakis.',
  'Харвестер арендуют на Арракисе.',
  '採掘機はアラキスで借りられます。',
  '수확기는 아라키스에서 빌립니다.',
  '采集机只能在厄拉科斯租用。')
t('no_offer',
  'Ask for the fields first: /dune_spicerun offer.',
  'Demandez d\'abord les champs : /dune_spicerun offer.',
  'Fragen Sie zuerst nach den Feldern: /dune_spicerun offer.',
  'Pida primero los campos: /dune_spicerun offer.',
  'Chieda prima i campi: /dune_spicerun offer.',
  'Peça primeiro os campos: /dune_spicerun offer.',
  'Najpierw zapytaj o pola: /dune_spicerun offer.',
  'Сначала запросите поля: /dune_spicerun offer.',
  '先に /dune_spicerun offer で採掘地を確認してください。',
  '먼저 /dune_spicerun offer 로 채굴지를 확인하세요.',
  '请先用 /dune_spicerun offer 查看矿区。')
t('rest',
  'The next harvester can be leased in %1$s min.',
  'La prochaine moissonneuse sera louable dans %1$s min.',
  'Der nächste Ernter ist in %1$s Min. zu mieten.',
  'La próxima cosechadora se podrá alquilar en %1$s min.',
  'La prossima mietitrice sarà disponibile tra %1$s min.',
  'A próxima colheitadeira estará disponível em %1$s min.',
  'Następną żniwiarkę można wynająć za %1$s min.',
  'Следующий харвестер можно арендовать через %1$s мин.',
  '次の採掘機は%1$s分後に借りられます。',
  '다음 수확기는 %1$s분 뒤에 빌릴 수 있습니다.',
  '%1$s分钟后可租下一台采集机。')
t('no_money',
  'Not enough solari.', 'Vous n\'avez pas assez de solari.', 'Nicht genug Solari.', 'No tiene suficientes solaris.',
  'Non ha abbastanza solari.', 'Você não tem solari suficientes.', 'Za mało solari.', 'Не хватает соляри.',
  'ソラリが足りません。', '솔라리가 부족합니다.', '索拉里不足。')
t('hired',
  'Lease signed. The harvester is being set down: stay on Arrakis.',
  'Contrat signé. La moissonneuse est en cours de dépose : restez sur Arrakis.',
  'Vertrag geschlossen. Der Ernter wird abgesetzt: Bleiben Sie auf Arrakis.',
  'Contrato firmado. Están depositando la cosechadora: quédese en Arrakis.',
  'Contratto firmato. La mietitrice viene posata: resti su Arrakis.',
  'Contrato assinado. A colheitadeira está sendo pousada: fique em Arrakis.',
  'Umowa zawarta. Żniwiarka jest stawiana na piasku: zostań na Arrakis.',
  'Договор заключён. Харвестер доставляют на место: оставайтесь на Арракисе.',
  '契約成立。採掘機を降ろしています。アラキスに留まってください。',
  '계약이 체결되었습니다. 수확기를 내려놓는 중이니 아라키스에 머무르세요.',
  '租约已签。采集机正在投放：请留在厄拉科斯。')
t('nowhere',
  'No open field could be found. The lease is paid back.',
  'Aucun champ libre n\'a été trouvé. La location vous est remboursée.',
  'Kein freies Feld gefunden. Die Miete wird erstattet.',
  'No se encontró ningún campo libre. Se le devuelve el alquiler.',
  'Nessun campo libero trovato. Il noleggio le viene rimborsato.',
  'Nenhum campo livre foi encontrado. O aluguel é devolvido.',
  'Nie znaleziono wolnego pola. Opłata wraca do ciebie.',
  'Свободное поле не найдено. Плата возвращена.',
  '空いた採掘地が見つかりません。料金は返金されます。',
  '비어 있는 채굴지를 찾지 못했습니다. 임대료를 돌려드립니다.',
  '找不到空闲矿区。租金已退还。')
t('ready',
  'The harvester stands at %1$s, %2$s with %3$s men. Place them, then start.',
  'La moissonneuse attend en %1$s, %2$s avec %3$s hommes. Placez-les, puis lancez la récolte.',
  'Der Ernter steht bei %1$s, %2$s mit %3$s Mann. Stellen Sie die Leute auf und beginnen Sie.',
  'La cosechadora espera en %1$s, %2$s con %3$s hombres. Colóquelos y empiece.',
  'La mietitrice aspetta a %1$s, %2$s con %3$s uomini. Li disponga e avvii.',
  'A colheitadeira espera em %1$s, %2$s com %3$s homens. Posicione-os e comece.',
  'Żniwiarka czeka w %1$s, %2$s z %3$s ludźmi. Rozstaw ich i zacznij.',
  'Харвестер стоит в %1$s, %2$s, людей: %3$s. Расставьте их и начинайте.',
  '採掘機は%1$s, %2$sにあり、乗員は%3$s人です。配置してから開始してください。',
  '수확기가 %1$s, %2$s에 있고 인원은 %3$s명입니다. 배치한 뒤 시작하세요.',
  '采集机停在%1$s，%2$s，人员%3$s名。布置好后开始。')
t('ready_how',
  '/dune_spicerun post machine|watch|north|east|south|west|follow <men>. Without a man on watch you hear the worm late.',
  '/dune_spicerun post machine|watch|north|east|south|west|follow <hommes>. Sans guetteur (watch), vous entendrez le ver tard.',
  '/dune_spicerun post machine|watch|north|east|south|west|follow <Mann>. Ohne Wache (watch) hören Sie den Wurm spät.',
  '/dune_spicerun post machine|watch|north|east|south|west|follow <hombres>. Sin vigía (watch) oirá tarde al gusano.',
  '/dune_spicerun post machine|watch|north|east|south|west|follow <uomini>. Senza vedetta (watch) sentirà tardi il verme.',
  '/dune_spicerun post machine|watch|north|east|south|west|follow <homens>. Sem vigia (watch) você ouvirá o verme tarde.',
  '/dune_spicerun post machine|watch|north|east|south|west|follow <ludzie>. Bez czujki (watch) usłyszysz czerwia późno.',
  '/dune_spicerun post machine|watch|north|east|south|west|follow <число>. Без дозорного (watch) вы услышите червя поздно.',
  '/dune_spicerun post machine|watch|north|east|south|west|follow <人数>。見張り（watch）がいないと砂虫に気づくのが遅れます。',
  '/dune_spicerun post machine|watch|north|east|south|west|follow <인원>. 망보기(watch)가 없으면 모래벌레를 늦게 알게 됩니다.',
  '/dune_spicerun post machine|watch|north|east|south|west|follow <人数>。没有瞭望员（watch）就会很晚才发现沙虫。')
t('btn_go', '[Start]', '[Lancer]', '[Beginnen]', '[Empezar]', '[Avvia]', '[Começar]', '[Start]', '[Начать]', '[開始]', '[시작]', '[开始]')
t('saved',
  'The carryall has the machine clear of the sand.',
  'Le porteur a arraché la moissonneuse au sable.',
  'Der Carryall hat die Maschine aus dem Sand gehoben.',
  'El carryall ha sacado la máquina de la arena.',
  'Il carryall ha strappato la macchina alla sabbia.',
  'O carryall tirou a máquina da areia.',
  'Carryall zabrał maszynę z piasku.',
  'Каргон поднял машину из песков.',
  'キャリーオールが機体を砂から引き上げました。',
  '캐리올이 기계를 모래에서 들어 올렸습니다.',
  '运载机已把机器吊离沙面。')
t('taken',
  'The worm has taken the harvester and its hold.',
  'Le ver a englouti la moissonneuse et sa soute.',
  'Der Wurm hat den Ernter samt Laderaum verschlungen.',
  'El gusano se ha tragado la cosechadora y su bodega.',
  'Il verme ha inghiottito la mietitrice e il suo carico.',
  'O verme engoliu a colheitadeira e sua carga.',
  'Czerw pochłonął żniwiarkę z ładunkiem.',
  'Червь поглотил харвестер вместе с грузом.',
  '砂虫が採掘機を積荷ごと呑み込みました。',
  '모래벌레가 수확기를 화물째 삼켰습니다.',
  '沙虫吞掉了采集机和货舱。')
t('recalled',
  'The harvester is towed home without the carryall: half the hold is kept.',
  'La moissonneuse est remorquée sans le porteur : vous gardez la moitié de la soute.',
  'Der Ernter wird ohne Carryall abgeschleppt: Die halbe Ladung bleibt Ihnen.',
  'La cosechadora es remolcada sin el carryall: se conserva la mitad de la bodega.',
  'La mietitrice viene trainata via senza carryall: resta metà del carico.',
  'A colheitadeira é rebocada sem o carryall: metade do porão fica com você.',
  'Żniwiarka wraca na holu, bez carryalla: zostaje połowa ładunku.',
  'Харвестер отбуксирован без каргона: остаётся половина груза.',
  'キャリーオールなしで採掘機を曳いて戻しました。積荷は半分だけ残ります。',
  '캐리올 없이 수확기를 견인했습니다. 화물의 절반만 남습니다.',
  '采集机未经运载机拖回：货舱只保留一半。')
t('paid',
  'Your share: %1$s spice.', 'Votre part : %1$s épices.', 'Ihr Anteil: %1$s Gewürz.', 'Su parte: %1$s de especia.',
  'La sua parte: %1$s spezia.', 'Sua parte: %1$s de especiaria.', 'Twój udział: %1$s przyprawy.', 'Ваша доля: %1$s пряности.',
  'あなたの取り分：スパイス%1$s。', '당신의 몫: 스파이스 %1$s.', '您的份额：香料%1$s。')
t('too_long',
  'The crew waited too long. The lease is paid back.',
  'L\'équipage a trop attendu. La location vous est remboursée.',
  'Die Mannschaft hat zu lange gewartet. Die Miete wird erstattet.',
  'La tripulación esperó demasiado. Se le devuelve el alquiler.',
  'L\'equipaggio ha atteso troppo. Il noleggio le viene rimborsato.',
  'A tripulação esperou demais. O aluguel é devolvido.',
  'Załoga czekała zbyt długo. Opłata wraca do ciebie.',
  'Экипаж ждал слишком долго. Плата возвращена.',
  '乗員を待たせすぎました。料金は返金されます。',
  '승무원이 너무 오래 기다렸습니다. 임대료를 돌려드립니다.',
  '机组等得太久了。租金已退还。')
t('called_off',
  'The harvest is called off.', 'La récolte est annulée.', 'Die Ernte ist abgesagt.', 'La cosecha queda cancelada.',
  'Il raccolto è annullato.', 'A colheita foi cancelada.', 'Żniwa odwołane.', 'Сбор отменён.',
  '採掘は中止されました。', '수확이 취소되었습니다.', '采集取消。')

# ---------- the calls of the harvester ----------
t('call_push',
  'Engineer: "Push the engines?" 30% more spice for 150 s, but the worm hears 45 s sooner.',
  'Le mécanicien : « On pousse les moteurs ? » 30 % d\'épice en plus pendant 150 s, mais le ver entend 45 s plus tôt.',
  'Maschinist: „Motoren hochfahren?“ 30 % mehr Gewürz für 150 s, aber der Wurm hört 45 s früher.',
  'Maquinista: «¿Forzamos los motores?» 30 % más de especia durante 150 s, pero el gusano oye 45 s antes.',
  'Il macchinista: «Spingiamo i motori?» 30% di spezia in più per 150 s, ma il verme sente 45 s prima.',
  'Maquinista: "Forçamos os motores?" 30% mais especiaria por 150 s, mas o verme ouve 45 s antes.',
  'Mechanik: „Podkręcić silniki?” 30% więcej przyprawy przez 150 s, lecz czerw usłyszy 45 s wcześniej.',
  'Механик: «Прибавить обороты?» На 30% больше пряности 150 с, но червь услышит на 45 с раньше.',
  '機関士「出力を上げますか？」150秒間スパイス30%増。ただし砂虫が45秒早く気づきます。',
  '기관사: "엔진 출력을 올릴까요?" 150초 동안 스파이스 30% 증가, 대신 모래벌레가 45초 일찍 알아챕니다.',
  '机械师：“要加大马力吗？”150秒内香料增加30%，但沙虫会早45秒察觉。')
t('call_scout',
  'A scout offers to forget you for 10 solari. Refused, the next raiders come with one man more.',
  'Un éclaireur propose de vous oublier pour 10 solari. Refusé, les prochains pillards viendront avec un homme de plus.',
  'Ein Späher will Sie für 10 Solari vergessen. Lehnen Sie ab, kommen die nächsten Räuber mit einem Mann mehr.',
  'Un explorador ofrece olvidarlo por 10 solaris. Si se niega, los próximos saqueadores vendrán con un hombre más.',
  'Un esploratore offre di dimenticarla per 10 solari. Se rifiuta, i prossimi predoni avranno un uomo in più.',
  'Um batedor oferece esquecer você por 10 solari. Se recusar, os próximos saqueadores virão com um homem a mais.',
  'Zwiadowca chce o tobie zapomnieć za 10 solari. Odmów, a następni łupieżcy przyjdą z jednym więcej.',
  'Разведчик готов забыть о вас за 10 соляри. Откажете — в следующем налёте будет на человека больше.',
  '斥候が10ソラリで見逃すと言っています。断ると次の襲撃は1人増えます。',
  '정찰병이 10 솔라리에 눈감아 주겠다고 합니다. 거절하면 다음 습격대가 한 명 늘어납니다.',
  '一名斥候愿以10索拉里装作没看见。拒绝的话，下一批劫匪会多一人。')
t('call_filter',
  'The filters clog. Clean them (40 s stopped, worm sign 30 s later) or run on (30% less spice for 120 s)?',
  'Les filtres s\'encrassent. Les nettoyer (40 s d\'arrêt, signe du ver 30 s plus tard) ou continuer (30 % d\'épice en moins pendant 120 s) ?',
  'Die Filter verstopfen. Reinigen (40 s Halt, Wurmzeichen 30 s später) oder weiterfahren (30 % weniger Gewürz für 120 s)?',
  'Los filtros se atascan. ¿Limpiarlos (40 s parado, señal de gusano 30 s más tarde) o seguir (30 % menos especia durante 120 s)?',
  'I filtri si intasano. Pulirli (40 s di fermo, segno del verme 30 s più tardi) o proseguire (30% di spezia in meno per 120 s)?',
  'Os filtros entopem. Limpar (40 s parado, sinal do verme 30 s depois) ou seguir (30% menos especiaria por 120 s)?',
  'Filtry się zapychają. Czyścić (40 s postoju, znak czerwia 30 s później) czy jechać dalej (30% mniej przyprawy przez 120 s)?',
  'Фильтры забиваются. Чистить (стоянка 40 с, знак червя на 30 с позже) или работать дальше (на 30% меньше пряности 120 с)?',
  'フィルターが詰まります。掃除しますか（40秒停止、兆候が30秒遅れる）、続けますか（120秒間スパイス30%減）？',
  '필터가 막혔습니다. 청소할까요(40초 정지, 징후 30초 지연) 아니면 계속할까요(120초 동안 스파이스 30% 감소)?',
  '过滤器堵了。清理（停机40秒，虫兆推迟30秒）还是继续（120秒内香料减少30%）？')
t('call_vein',
  'A thicker vein lies beside you: 16 spice at once, but the carryall will need 30 s more.',
  'Une veine plus épaisse affleure : 16 épices d\'un coup, mais le porteur mettra 30 s de plus.',
  'Nebenan liegt eine dickere Ader: sofort 16 Gewürz, aber der Carryall braucht 30 s länger.',
  'Hay una veta más densa al lado: 16 de especia de golpe, pero el carryall tardará 30 s más.',
  'C\'è una vena più ricca accanto: 16 spezia subito, ma il carryall impiegherà 30 s in più.',
  'Há um veio mais grosso ao lado: 16 de especiaria de uma vez, mas o carryall levará 30 s a mais.',
  'Obok leży grubsza żyła: 16 przyprawy od razu, ale carryall będzie leciał 30 s dłużej.',
  'Рядом жила побогаче: сразу 16 пряности, но каргону понадобится на 30 с больше.',
  '近くに濃い鉱脈があります。すぐにスパイス16、ただしキャリーオールは30秒余分にかかります。',
  '옆에 더 굵은 광맥이 있습니다. 즉시 스파이스 16, 대신 캐리올이 30초 더 걸립니다.',
  '旁边有一条更厚的矿脉：立得香料16，但运载机要多花30秒。')
t('call_rumble',
  'The sand rumbles. Stop the engines for 30 s and the worm hears 60 s later.',
  'Le sable gronde. Coupez les moteurs 30 s et le ver entendra 60 s plus tard.',
  'Der Sand grollt. Motoren 30 s aus, und der Wurm hört 60 s später.',
  'La arena retumba. Pare los motores 30 s y el gusano oirá 60 s más tarde.',
  'La sabbia rimbomba. Fermi i motori per 30 s e il verme sentirà 60 s più tardi.',
  'A areia ronca. Pare os motores por 30 s e o verme ouvirá 60 s depois.',
  'Piach dudni. Wyłącz silniki na 30 s, a czerw usłyszy 60 s później.',
  'Песок гудит. Заглушите моторы на 30 с — червь услышит на 60 с позже.',
  '砂が鳴っています。30秒エンジンを止めれば、砂虫が気づくのが60秒遅れます。',
  '모래가 울립니다. 엔진을 30초 멈추면 모래벌레가 60초 늦게 알아챕니다.',
  '沙面轰鸣。停机30秒，沙虫会晚60秒察觉。')
t('btn_yes', '[Yes]', '[Oui]', '[Ja]', '[Sí]', '[Sì]', '[Sim]', '[Tak]', '[Да]', '[はい]', '[예]', '[是]')
t('btn_no', '[No]', '[Non]', '[Nein]', '[No]', '[No]', '[Não]', '[Nie]', '[Нет]', '[いいえ]', '[아니요]', '[否]')
t('lapsed',
  'No answer: the crew leaves things as they are.',
  'Sans réponse, l\'équipage ne change rien.',
  'Keine Antwort: Die Mannschaft ändert nichts.',
  'Sin respuesta: la tripulación no cambia nada.',
  'Nessuna risposta: l\'equipaggio non cambia nulla.',
  'Sem resposta: a tripulação não muda nada.',
  'Brak odpowiedzi: załoga niczego nie zmienia.',
  'Ответа нет: экипаж ничего не меняет.',
  '返答がないため、乗員は何も変えません。',
  '대답이 없어 승무원은 그대로 둡니다.',
  '无人回应：机组维持原状。')
for key, values in (
    ('yes_push', ('Engines pushed.', 'Moteurs poussés.', 'Motoren auf voller Kraft.', 'Motores forzados.', 'Motori spinti.', 'Motores forçados.', 'Silniki podkręcone.', 'Обороты прибавлены.', '出力を上げました。', '출력을 올렸습니다.', '已加大马力。')),
    ('no_push', ('Engines unchanged.', 'Moteurs inchangés.', 'Motoren unverändert.', 'Motores sin cambios.', 'Motori invariati.', 'Motores sem mudança.', 'Silniki bez zmian.', 'Обороты прежние.', '出力はそのままです。', '출력은 그대로입니다.', '马力不变。')),
    ('yes_scout', ('The scout takes the money and leaves.', 'L\'éclaireur prend l\'argent et s\'en va.', 'Der Späher nimmt das Geld und geht.', 'El explorador coge el dinero y se va.', 'L\'esploratore prende il denaro e se ne va.', 'O batedor pega o dinheiro e vai embora.', 'Zwiadowca bierze pieniądze i odchodzi.', 'Разведчик берёт деньги и уходит.', '斥候は金を受け取って去りました。', '정찰병이 돈을 받고 떠났습니다.', '斥候收钱走了。')),
    ('no_scout', ('The scout leaves to report you.', 'L\'éclaireur part vous signaler.', 'Der Späher geht Sie melden.', 'El explorador se va a delatarlo.', 'L\'esploratore va a segnalarla.', 'O batedor vai denunciar você.', 'Zwiadowca idzie o tobie donieść.', 'Разведчик уходит доложить о вас.', '斥候は通報しに行きました。', '정찰병이 보고하러 갔습니다.', '斥候回去报信了。')),
    ('yes_filter', ('Stopped to clean the filters.', 'Arrêt pour nettoyer les filtres.', 'Halt zur Filterreinigung.', 'Parada para limpiar los filtros.', 'Fermi per pulire i filtri.', 'Parada para limpar os filtros.', 'Postój na czyszczenie filtrów.', 'Остановка на чистку фильтров.', '停止してフィルターを掃除します。', '멈춰서 필터를 청소합니다.', '停机清理过滤器。')),
    ('no_filter', ('Running with clogged filters.', 'On continue, filtres encrassés.', 'Weiter mit verstopften Filtern.', 'Seguimos con los filtros atascados.', 'Si continua con i filtri intasati.', 'Seguindo com os filtros entupidos.', 'Praca z zapchanymi filtrami.', 'Работаем с забитыми фильтрами.', 'フィルターが詰まったまま続けます。', '막힌 필터로 계속합니다.', '带着堵塞的过滤器继续。')),
    ('yes_vein', ('On the vein: 16 spice in the hold.', 'Sur la veine : 16 épices en soute.', 'Auf der Ader: 16 Gewürz im Laderaum.', 'Sobre la veta: 16 de especia en la bodega.', 'Sulla vena: 16 spezia nella stiva.', 'No veio: 16 de especiaria no porão.', 'Na żyle: 16 przyprawy w ładowni.', 'На жиле: 16 пряности в трюме.', '鉱脈に到達：スパイス16を積みました。', '광맥 위: 화물칸에 스파이스 16.', '开上矿脉：货舱增加香料16。')),
    ('no_vein', ('The vein is left alone.', 'La veine est laissée de côté.', 'Die Ader bleibt liegen.', 'La veta se deja.', 'La vena si lascia.', 'O veio fica de lado.', 'Żyła zostaje.', 'Жилу не трогаем.', '鉱脈は見送ります。', '광맥은 두고 갑니다.', '放弃这条矿脉。')),
    ('yes_rumble', ('Engines off until the sand settles.', 'Moteurs coupés le temps que le sable se calme.', 'Motoren aus, bis sich der Sand beruhigt.', 'Motores parados hasta que la arena se calme.', 'Motori spenti finché la sabbia si calma.', 'Motores desligados até a areia acalmar.', 'Silniki stoją, aż piach ucichnie.', 'Моторы заглушены, пока пески не стихнут.', '砂が静まるまでエンジンを切ります。', '모래가 잠잠해질 때까지 엔진을 끕니다.', '停机，等沙面平静。')),
    ('no_rumble', ('The work goes on.', 'Le travail continue.', 'Die Arbeit geht weiter.', 'El trabajo sigue.', 'Il lavoro continua.', 'O trabalho continua.', 'Praca trwa.', 'Работа продолжается.', '作業を続けます。', '작업을 계속합니다.', '作业继续。'))):
    t(key, *values)

# ---------- raiders and the worm ----------
for key, values in (
    ('side_north', ('north', 'nord', 'Norden', 'norte', 'nord', 'norte', 'północ', 'север', '北', '북', '北')),
    ('side_east', ('east', 'est', 'Osten', 'este', 'est', 'leste', 'wschód', 'восток', '東', '동', '东')),
    ('side_south', ('south', 'sud', 'Süden', 'sur', 'sud', 'sul', 'południe', 'юг', '南', '남', '南')),
    ('side_west', ('west', 'ouest', 'Westen', 'oeste', 'ovest', 'oeste', 'zachód', 'запад', '西', '서', '西'))):
    t(key, *values)
t('scouted',
  'Lookout: raiders to the %1$s, %2$s s away.',
  'Le guetteur : des pillards au %1$s, à %2$s s d\'ici.',
  'Ausguck: Räuber im %1$s, noch %2$s s.',
  'Vigía: saqueadores al %1$s, a %2$s s.',
  'Vedetta: predoni a %1$s, a %2$s s.',
  'Vigia: saqueadores a %1$s, a %2$s s.',
  'Czujka: łupieżcy na kierunku %1$s, za %2$s s.',
  'Дозорный: налётчики с направления %1$s, будут через %2$s с.',
  '見張り：%1$sから略奪者、あと%2$s秒。',
  '망보기: %1$s쪽에 약탈자, %2$s초 거리.',
  '瞭望员：%1$s面有劫匪，还有%2$s秒。')
t('wave',
  'Raiders! %1$s come from the %2$s. At the machine, they drain the hold.',
  'Des pillards ! %1$s arrivent par le %2$s. Contre la moissonneuse, ils vident la soute.',
  'Räuber! %1$s kommen aus %2$s. An der Maschine leeren sie den Laderaum.',
  '¡Saqueadores! %1$s vienen por el %2$s. Junto a la máquina vacían la bodega.',
  'Predoni! %1$s arrivano da %2$s. Alla macchina svuotano la stiva.',
  'Saqueadores! %1$s vêm do %2$s. Junto à máquina, esvaziam o porão.',
  'Łupieżcy! Kierunek %2$s, liczba: %1$s. Przy maszynie opróżniają ładownię.',
  'Налётчики! Направление: %2$s, число: %1$s. У машины они опустошают трюм.',
  '略奪者！%2$sから%1$s人。機体に取りつくと積荷を奪われます。',
  '약탈자! %2$s쪽에서 %1$s명. 기계에 붙으면 화물을 빼 갑니다.',
  '劫匪！%2$s面来了%1$s人。贴上机器就会掏空货舱。')
t('bought',
  'The raiders never come: the scout kept his word.',
  'Les pillards ne viennent pas : l\'éclaireur a tenu parole.',
  'Die Räuber bleiben aus: Der Späher hat Wort gehalten.',
  'Los saqueadores no vienen: el explorador cumplió.',
  'I predoni non arrivano: l\'esploratore ha mantenuto la parola.',
  'Os saqueadores não vêm: o batedor cumpriu a palavra.',
  'Łupieżcy nie przychodzą: zwiadowca dotrzymał słowa.',
  'Налётчики не пришли: разведчик сдержал слово.',
  '略奪者は来ません。斥候は約束を守りました。',
  '약탈자가 오지 않습니다. 정찰병이 약속을 지켰습니다.',
  '劫匪没有来：斥候守了信。')
t('spotted',
  'Air spotter: a wake is forming. Worm sign in %1$s s.',
  'Repéré depuis les airs : un sillage se forme. Signe du ver dans %1$s s.',
  'Aus der Luft gesichtet: Eine Spur bildet sich. Wurmzeichen in %1$s s.',
  'Visto desde el aire: se forma una estela. Señal de gusano en %1$s s.',
  'Avvistato dall\'aria: si forma una scia. Segno del verme tra %1$s s.',
  'Visto do ar: um rastro está se formando. Sinal do verme em %1$s s.',
  'Z powietrza widać tworzący się ślad. Znak czerwia za %1$s s.',
  'Наблюдение с воздуха: образуется след. Знак червя через %1$s с.',
  '上空から航跡を確認。%1$s秒後に砂虫の兆候。',
  '공중 관측: 항적이 생깁니다. %1$s초 뒤 모래벌레 징후.',
  '空中观察：沙面正在起痕。%1$s秒后出现虫兆。')
t('warn',
  'Lookout: wormsign! The worm is %1$s s away.',
  'Le guetteur : signe du ver ! Il sera là dans %1$s s.',
  'Ausguck: Wurmzeichen! Der Wurm ist in %1$s s hier.',
  'Vigía: ¡señal de gusano! Llega en %1$s s.',
  'Vedetta: segno del verme! Arriva tra %1$s s.',
  'Vigia: sinal do verme! Chega em %1$s s.',
  'Czujka: znak czerwia! Będzie za %1$s s.',
  'Дозорный: знак червя! Он будет здесь через %1$s с.',
  '見張り：砂虫の兆候！あと%1$s秒で来ます。',
  '망보기: 모래벌레 징후! %1$s초 뒤 도착합니다.',
  '瞭望员：虫兆！沙虫%1$s秒后到。')
t('warn_late',
  'The sand shakes under you: the worm is %1$s s away. Nobody was on watch.',
  'Le sable tremble sous vous : le ver sera là dans %1$s s. Personne ne guettait.',
  'Der Sand bebt: Der Wurm ist in %1$s s hier. Niemand hielt Wache.',
  'La arena tiembla: el gusano llega en %1$s s. Nadie vigilaba.',
  'La sabbia trema: il verme arriva tra %1$s s. Nessuno era di vedetta.',
  'A areia treme: o verme chega em %1$s s. Ninguém estava de vigia.',
  'Piach drży pod wami: czerw będzie za %1$s s. Nikt nie stał na czatach.',
  'Песок дрожит: червь будет через %1$s с. Никто не стоял в дозоре.',
  '足元の砂が震えます。あと%1$s秒で砂虫が来ます。見張りがいませんでした。',
  '발밑의 모래가 떨립니다. %1$s초 뒤 모래벌레가 옵니다. 망보는 사람이 없었습니다.',
  '脚下沙地震动：沙虫%1$s秒后到。之前无人瞭望。')
t('lift_now',
  'Call the carryall now? It needs %1$s s.',
  'Rappeler le porteur maintenant ? Il lui faut %1$s s.',
  'Den Carryall jetzt rufen? Er braucht %1$s s.',
  '¿Llamar ya al carryall? Necesita %1$s s.',
  'Chiamare ora il carryall? Gli servono %1$s s.',
  'Chamar o carryall agora? Ele precisa de %1$s s.',
  'Wezwać teraz carryalla? Potrzebuje %1$s s.',
  'Вызвать каргон сейчас? Ему нужно %1$s с.',
  'キャリーオールを今呼びますか？到着まで%1$s秒。',
  '지금 캐리올을 부를까요? %1$s초 걸립니다.',
  '现在呼叫运载机吗？需要%1$s秒。')
t('btn_lift', '[Call the carryall]', '[Rappeler le porteur]', '[Carryall rufen]', '[Llamar al carryall]', '[Chiama il carryall]', '[Chamar o carryall]', '[Wezwij carryalla]', '[Вызвать каргон]', '[キャリーオールを呼ぶ]', '[캐리올 호출]', '[呼叫运载机]')
t('air', 'overhead', 'en attente au-dessus', 'kreist oben', 'en el aire', 'in volo sopra', 'sobrevoando', 'krąży nad wami', 'кружит над вами', '上空待機', '상공 대기', '上空盘旋')
t('ground', 'at base', 'à la base', 'am Stützpunkt', 'en la base', 'alla base', 'na base', 'w bazie', 'на базе', '基地待機', '기지 대기', '在基地')
t('coming', 'here in %1$s s', 'là dans %1$s s', 'da in %1$s s', 'llega en %1$s s', 'qui tra %1$s s', 'chega em %1$s s', 'będzie za %1$s s', 'будет через %1$s с', 'あと%1$s秒', '%1$s초 뒤 도착', '%1$s秒后到')
t('bar',
  'Hold %1$s/%2$s spice. Carryall: %3$s',
  'Soute %1$s/%2$s épices. Porteur : %3$s',
  'Laderaum %1$s/%2$s Gewürz. Carryall: %3$s',
  'Bodega %1$s/%2$s de especia. Carryall: %3$s',
  'Stiva %1$s/%2$s spezia. Carryall: %3$s',
  'Porão %1$s/%2$s de especiaria. Carryall: %3$s',
  'Ładownia %1$s/%2$s przyprawy. Carryall: %3$s',
  'Трюм %1$s/%2$s пряности. Каргон: %3$s',
  '積荷スパイス%1$s/%2$s。キャリーオール：%3$s',
  '화물 스파이스 %1$s/%2$s. 캐리올: %3$s',
  '货舱香料%1$s/%2$s。运载机：%3$s')
t('man_down',
  'One of your men has fallen. %1$s left.',
  'Un de vos hommes est tombé. Il en reste %1$s.',
  'Einer Ihrer Leute ist gefallen. Noch %1$s.',
  'Ha caído uno de sus hombres. Quedan %1$s.',
  'Uno dei suoi uomini è caduto. Ne restano %1$s.',
  'Um dos seus homens caiu. Restam %1$s.',
  'Poległ jeden z twoich ludzi. Zostało: %1$s.',
  'Один из ваших людей пал. Осталось: %1$s.',
  '乗員が1人倒れました。残り%1$s人。',
  '당신의 부하 한 명이 쓰러졌습니다. %1$s명 남음.',
  '您的一名部下倒下了。还剩%1$s人。')
t('leased',
  'The machine is leased: take nothing from it and build nothing on it.',
  'La moissonneuse est louée : n\'y prenez rien et n\'y construisez rien.',
  'Die Maschine ist gemietet: nichts entnehmen, nichts daran bauen.',
  'La máquina es alquilada: no tome nada ni construya en ella.',
  'La macchina è a noleggio: non prenda nulla e non costruisca.',
  'A máquina é alugada: não retire nem construa nada nela.',
  'Maszyna jest wynajęta: nic z niej nie bierz i nic na niej nie buduj.',
  'Машина арендована: ничего с неё не берите и ничего на ней не стройте.',
  '借り物の機体です。何も持ち出さず、何も建てないでください。',
  '임대한 기계입니다. 아무것도 가져가거나 짓지 마세요.',
  '这是租来的机器：请勿拿取或在上面建造。')

# ---------- the depot ----------
t('depot_sand',
  'A depot stands on solid ground, not on sand.',
  'Un dépôt se pose sur un sol dur, pas sur le sable.',
  'Ein Depot steht auf festem Boden, nicht auf Sand.',
  'El depósito va sobre suelo firme, no sobre arena.',
  'Il deposito sta su terreno solido, non sulla sabbia.',
  'O depósito fica em chão firme, não na areia.',
  'Skład stoi na twardym gruncie, nie na piasku.',
  'Склад ставят на твёрдой земле, не на песке.',
  '集積所は砂ではなく固い地面に置いてください。',
  '창고는 모래가 아닌 단단한 땅에 두어야 합니다.',
  '仓库要设在硬地上，不能在沙地。')
t('depot_set',
  'Depot noted. Repairs (anvil): %1$s. Fuel (barrel): %2$s. Sorting (hopper): %3$s.',
  'Dépôt enregistré. Réparations (enclume) : %1$s. Carburant (tonneau) : %2$s. Tri (entonnoir) : %3$s.',
  'Depot vermerkt. Reparatur (Amboss): %1$s. Treibstoff (Fass): %2$s. Sortierung (Trichter): %3$s.',
  'Depósito anotado. Reparaciones (yunque): %1$s. Combustible (barril): %2$s. Clasificación (tolva): %3$s.',
  'Deposito registrato. Riparazioni (incudine): %1$s. Carburante (barile): %2$s. Cernita (tramoggia): %3$s.',
  'Depósito anotado. Reparos (bigorna): %1$s. Combustível (barril): %2$s. Triagem (funil): %3$s.',
  'Skład zapisany. Naprawy (kowadło): %1$s. Paliwo (beczka): %2$s. Sortowanie (lej): %3$s.',
  'Склад отмечен. Ремонт (наковальня): %1$s. Топливо (бочка): %2$s. Сортировка (воронка): %3$s.',
  '集積所を登録しました。修理（金床）：%1$s。燃料（樽）：%2$s。選別（ホッパー）：%3$s。',
  '창고를 등록했습니다. 수리(모루): %1$s. 연료(통): %2$s. 선별(호퍼): %3$s.',
  '仓库已登记。维修（铁砧）：%1$s。燃料（木桶）：%2$s。分拣（漏斗）：%3$s。')
t('yes', 'yes', 'oui', 'ja', 'sí', 'sì', 'sim', 'tak', 'да', 'あり', '있음', '有')
t('no', 'no', 'non', 'nein', 'no', 'no', 'não', 'nie', 'нет', 'なし', '없음', '无')

# ---------- the crew ----------
t('joined', '%1$s joins the crew (%2$s).', '%1$s rejoint l\'équipage (%2$s).', '%1$s tritt der Mannschaft bei (%2$s).',
  '%1$s se une a la tripulación (%2$s).', '%1$s si unisce all\'equipaggio (%2$s).', '%1$s entra na tripulação (%2$s).',
  '%1$s dołącza do załogi (%2$s).', '%1$s присоединяется к экипажу (%2$s).', '%1$sが乗員に加わりました（%2$s）。',
  '%1$s 님이 승무원이 되었습니다 (%2$s).', '%1$s加入了机组（%2$s）。')
t('joined_already', 'You are already in the crew.', 'Vous êtes déjà dans l\'équipage.', 'Sie gehören schon zur Mannschaft.',
  'Ya está en la tripulación.', 'Fa già parte dell\'equipaggio.', 'Você já está na tripulação.', 'Już jesteś w załodze.',
  'Вы уже в экипаже.', 'すでに乗員です。', '이미 승무원입니다.', '您已在机组中。')
t('too_late', 'Too late to join: the worm has been heard.', 'Trop tard pour rejoindre : le ver a été entendu.',
  'Zu spät zum Beitreten: Der Wurm ist gemeldet.', 'Demasiado tarde: ya se ha oído al gusano.',
  'Troppo tardi: il verme è stato sentito.', 'Tarde demais: o verme já foi ouvido.', 'Za późno: czerw już nadciąga.',
  'Поздно: червь уже услышал.', '砂虫が来ているため、もう参加できません。', '너무 늦었습니다. 모래벌레가 이미 옵니다.', '来不及加入了：沙虫已经察觉。')
t('join_far', 'Walk up to the harvester to join its crew.', 'Rejoignez la moissonneuse à pied pour entrer dans l\'équipage.',
  'Gehen Sie zum Ernter, um der Mannschaft beizutreten.', 'Acérquese a la cosechadora para unirse a la tripulación.',
  'Si avvicini alla mietitrice per unirsi all\'equipaggio.', 'Chegue até a colheitadeira para entrar na tripulação.',
  'Podejdź do żniwiarki, aby dołączyć do załogi.', 'Подойдите к харвестеру, чтобы войти в экипаж.',
  '採掘機のそばに行くと乗員に加われます。', '수확기 가까이 가야 승무원이 될 수 있습니다.', '走到采集机旁才能加入机组。')
t('not_crew', 'You are not in this crew.', 'Vous n\'êtes pas de cet équipage.', 'Sie gehören nicht zu dieser Mannschaft.',
  'No pertenece a esta tripulación.', 'Non fa parte di questo equipaggio.', 'Você não é desta tripulação.', 'Nie należysz do tej załogi.',
  'Вы не из этого экипажа.', 'あなたはこの乗員ではありません。', '이 승무원이 아닙니다.', '您不属于该机组。')
t('not_owner', 'Only the one who leased it can do that.', 'Seul le locataire peut le faire.', 'Das kann nur der Mieter.',
  'Solo puede hacerlo quien la alquiló.', 'Può farlo solo chi l\'ha noleggiata.', 'Só quem alugou pode fazer isso.', 'Może to tylko najemca.',
  'Это может только арендатор.', '借りた本人だけができます。', '빌린 사람만 할 수 있습니다.', '只有租用人可以这样做。')
t('looking', 'The harvester is not down yet.', 'La moissonneuse n\'est pas encore posée.', 'Der Ernter ist noch nicht abgesetzt.',
  'La cosechadora aún no está en el suelo.', 'La mietitrice non è ancora posata.', 'A colheitadeira ainda não pousou.', 'Żniwiarka jeszcze nie stoi.',
  'Харвестер ещё не доставлен.', '採掘機はまだ着いていません。', '수확기가 아직 내려오지 않았습니다.', '采集机尚未落地。')
t('none', 'You have no harvest. /dune_spicerun offer', 'Vous n\'avez pas de récolte. /dune_spicerun offer', 'Sie haben keine Ernte. /dune_spicerun offer',
  'No tiene ninguna cosecha. /dune_spicerun offer', 'Non ha alcun raccolto. /dune_spicerun offer', 'Você não tem colheita. /dune_spicerun offer',
  'Nie masz żniw. /dune_spicerun offer', 'У вас нет сбора. /dune_spicerun offer', '採掘はありません。/dune_spicerun offer',
  '진행 중인 수확이 없습니다. /dune_spicerun offer', '您没有进行中的采集。/dune_spicerun offer')
t('status', 'Harvester at %1$s, %2$s. Hold: %3$s spice. Men: %4$s.', 'Moissonneuse en %1$s, %2$s. Soute : %3$s épices. Hommes : %4$s.',
  'Ernter bei %1$s, %2$s. Laderaum: %3$s Gewürz. Mann: %4$s.', 'Cosechadora en %1$s, %2$s. Bodega: %3$s de especia. Hombres: %4$s.',
  'Mietitrice a %1$s, %2$s. Stiva: %3$s spezia. Uomini: %4$s.', 'Colheitadeira em %1$s, %2$s. Porão: %3$s de especiaria. Homens: %4$s.',
  'Żniwiarka w %1$s, %2$s. Ładownia: %3$s przyprawy. Ludzie: %4$s.', 'Харвестер в %1$s, %2$s. Трюм: %3$s пряности. Людей: %4$s.',
  '採掘機：%1$s, %2$s。積荷：%3$s。乗員：%4$s。', '수확기 %1$s, %2$s. 화물: 스파이스 %3$s. 인원: %4$s.', '采集机位于%1$s，%2$s。货舱香料%3$s。人员%4$s。')
t('stands', '%1$s: %2$s men.', '%1$s : %2$s hommes.', '%1$s: %2$s Mann.', '%1$s: %2$s hombres.', '%1$s: %2$s uomini.', '%1$s: %2$s homens.',
  '%1$s: %2$s ludzi.', '%1$s: %2$s чел.', '%1$s：%2$s人。', '%1$s: %2$s명.', '%1$s：%2$s人。')
for key, values in (
    ('post_machine', ('By the machine', 'Auprès de la machine', 'Bei der Maschine', 'Junto a la máquina', 'Accanto alla macchina', 'Junto à máquina', 'Przy maszynie', 'У машины', '機体のそば', '기계 곁', '机器旁')),
    ('post_watch', ('Lookout', 'Guetteur', 'Ausguck', 'Vigía', 'Vedetta', 'Vigia', 'Czujka', 'Дозор', '見張り', '망보기', '瞭望')),
    ('post_north', ('North', 'Nord', 'Norden', 'Norte', 'Nord', 'Norte', 'Północ', 'Север', '北', '북쪽', '北面')),
    ('post_east', ('East', 'Est', 'Osten', 'Este', 'Est', 'Leste', 'Wschód', 'Восток', '東', '동쪽', '东面')),
    ('post_south', ('South', 'Sud', 'Süden', 'Sur', 'Sud', 'Sul', 'Południe', 'Юг', '南', '남쪽', '南面')),
    ('post_west', ('West', 'Ouest', 'Westen', 'Oeste', 'Ovest', 'Oeste', 'Zachód', 'Запад', '西', '서쪽', '西面')),
    ('post_follow', ('With you', 'Avec vous', 'Bei Ihnen', 'Con usted', 'Con lei', 'Com você', 'Przy tobie', 'С вами', '同行', '당신과 함께', '随您行动'))):
    t(key, *values)
t('bad_post', 'No such post.', 'Ce poste n\'existe pas.', 'Diesen Posten gibt es nicht.', 'Ese puesto no existe.', 'Quel posto non esiste.',
  'Esse posto não existe.', 'Nie ma takiego posterunku.', 'Такого поста нет.', 'その持ち場はありません。', '그런 위치는 없습니다.', '没有这个岗位。')
t('already', 'That is already done.', 'C\'est déjà fait.', 'Das ist schon geschehen.', 'Eso ya está hecho.', 'È già stato fatto.',
  'Isso já foi feito.', 'To już zrobione.', 'Это уже сделано.', 'すでに済んでいます。', '이미 끝났습니다.', '已经做过了。')
t('started', 'The harvester starts. The carryall needs %1$s s from base.', 'La récolte commence. Depuis la base, il faut %1$s s au porteur.',
  'Die Ernte beginnt. Vom Stützpunkt braucht der Carryall %1$s s.', 'Empieza la cosecha. Desde la base, el carryall necesita %1$s s.',
  'Il raccolto comincia. Dalla base il carryall impiega %1$s s.', 'A colheita começa. Da base, o carryall leva %1$s s.',
  'Żniwa ruszają. Z bazy carryall potrzebuje %1$s s.', 'Сбор начался. С базы каргону нужно %1$s с.',
  '採掘開始。基地からキャリーオールは%1$s秒かかります。', '수확을 시작합니다. 캐리올은 기지에서 %1$s초 걸립니다.', '采集开始。运载机从基地赶来需%1$s秒。')
t('use_lift', 'The worm has heard: call the carryall with /dune_spicerun lift.', 'Le ver a entendu : rappelez le porteur avec /dune_spicerun lift.',
  'Der Wurm hat gehört: Rufen Sie den Carryall mit /dune_spicerun lift.', 'El gusano ha oído: llame al carryall con /dune_spicerun lift.',
  'Il verme ha sentito: chiami il carryall con /dune_spicerun lift.', 'O verme ouviu: chame o carryall com /dune_spicerun lift.',
  'Czerw usłyszał: wezwij carryalla przez /dune_spicerun lift.', 'Червь услышал: вызовите каргон командой /dune_spicerun lift.',
  '砂虫に気づかれました。/dune_spicerun lift でキャリーオールを呼んでください。', '모래벌레가 들었습니다. /dune_spicerun lift 로 캐리올을 부르세요.', '沙虫已察觉：用 /dune_spicerun lift 呼叫运载机。')
t('not_started', 'The harvest has not started.', 'La récolte n\'a pas commencé.', 'Die Ernte hat noch nicht begonnen.', 'La cosecha no ha empezado.',
  'Il raccolto non è iniziato.', 'A colheita não começou.', 'Żniwa się nie zaczęły.', 'Сбор ещё не начат.', '採掘はまだ始まっていません。', '수확이 시작되지 않았습니다.', '采集尚未开始。')
t('no_call', 'Nobody is asking you anything.', 'Personne ne vous demande rien.', 'Niemand fragt Sie etwas.', 'Nadie le pregunta nada.',
  'Nessuno le sta chiedendo nulla.', 'Ninguém está perguntando nada.', 'Nikt o nic nie pyta.', 'Вас ни о чём не спрашивают.', '今は質問がありません。', '지금은 묻는 것이 없습니다.', '目前没有要决定的事。')
t('carry_circle', 'The carryall circles overhead: %1$s s to the hook. It burns a little spice.', 'Le porteur tourne au-dessus : %1$s s avant l\'accrochage. Il brûle un peu d\'épice.',
  'Der Carryall kreist: %1$s s bis zum Haken. Er verbraucht etwas Gewürz.', 'El carryall da vueltas: %1$s s hasta el enganche. Gasta algo de especia.',
  'Il carryall gira sopra: %1$s s all\'aggancio. Consuma un po\' di spezia.', 'O carryall sobrevoa: %1$s s até o engate. Gasta um pouco de especiaria.',
  'Carryall krąży: %1$s s do zaczepienia. Spala trochę przyprawy.', 'Каргон кружит: до зацепа %1$s с. Он расходует немного пряности.',
  'キャリーオールが上空待機：吊り上げまで%1$s秒。少しスパイスを消費します。', '캐리올이 상공에서 대기: 연결까지 %1$s초. 스파이스를 조금 소모합니다.', '运载机在上空盘旋：%1$s秒可挂钩，会消耗少量香料。')
t('carry_ground', 'The carryall goes back to base: %1$s s to the hook.', 'Le porteur retourne à la base : %1$s s avant l\'accrochage.',
  'Der Carryall fliegt zum Stützpunkt: %1$s s bis zum Haken.', 'El carryall vuelve a la base: %1$s s hasta el enganche.',
  'Il carryall torna alla base: %1$s s all\'aggancio.', 'O carryall volta à base: %1$s s até o engate.',
  'Carryall wraca do bazy: %1$s s do zaczepienia.', 'Каргон возвращается на базу: до зацепа %1$s с.',
  'キャリーオールは基地へ戻ります：吊り上げまで%1$s秒。', '캐리올이 기지로 돌아갑니다: 연결까지 %1$s초.', '运载机返回基地：%1$s秒可挂钩。')
t('lift_called', 'The carryall is on its way: %1$s s. There is no calling it back.', 'Le porteur arrive : %1$s s. Plus de retour en arrière.',
  'Der Carryall ist unterwegs: %1$s s. Zurückrufen geht nicht.', 'El carryall está en camino: %1$s s. No hay vuelta atrás.',
  'Il carryall è in arrivo: %1$s s. Non si torna indietro.', 'O carryall está a caminho: %1$s s. Não há volta.',
  'Carryall już leci: %1$s s. Nie da się go zawrócić.', 'Каргон в пути: %1$s с. Отозвать нельзя.',
  'キャリーオールが向かっています：%1$s秒。取り消せません。', '캐리올이 오고 있습니다: %1$s초. 취소할 수 없습니다.', '运载机已出发：%1$s秒。无法召回。')


def write():
    here = os.path.dirname(os.path.abspath(__file__))
    folder = os.path.join(here, '..', 'server', 'kubejs', 'assets', 'dune', 'lang')
    for lang in LANGS:
        path = os.path.join(folder, lang + '.json')
        with io.open(path, encoding='utf-8', newline='') as f:
            text = f.read()
        nl = '\r\n' if '\r\n' in text else '\n'
        lines = [line for line in text.split(nl) if not re.match(r'\s*"dune\.spr\.', line)]
        end = max(i for i, line in enumerate(lines) if line.strip() == '}')
        last = end - 1
        lines[last] = lines[last].rstrip(',') + ','
        block = ['  %s: %s,' % (json.dumps(k), json.dumps(v[lang], ensure_ascii=False)) for k, v in T.items()]
        block[-1] = block[-1][:-1]
        lines[end:end] = block
        text = nl.join(lines)
        json.loads(text)
        with io.open(path, 'w', encoding='utf-8', newline='') as f:
            f.write(text)
    print(len(T), 'keys in', len(LANGS), 'languages')


if __name__ == '__main__':
    write()
