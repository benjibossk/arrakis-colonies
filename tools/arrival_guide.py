"""The first pages of the guide: category "depart" (first ten minutes, choosing a House, quests, gamepad) in 11 languages.

python tools/arrival_guide.py      (safe to run again)

The six House pages are built from the quests of the oath (tools/quest_text/) and from HOUSE_KITS and FACTIONS
(server_scripts), so that the guide never promises another kit than the one the game gives.
The pages of "serment" that carry an anchor belong to other generators and are left alone.
"""
import glob
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
KUBE = os.path.join(HERE, '..', 'server', 'kubejs')
BOOK = os.path.join(KUBE, 'assets', 'dune', 'patchouli_books', 'guide')
LIMIT = 410
HOUSES = ['atreides', 'harkonnen', 'corrino', 'smugglers', 'bene_gesserit', 'fremen']  # easiest first, but for the last
SUIT = 'dunemm:stillsuit_'

# start: label of the kit. things: words the pack's own language files do not have.
# steps: title and text of each page of "the first ten minutes". houses: first page of "choosing a House".
# oath: first paragraph of the entry about the oath. LAND, WATER, HOUSES: links to the entries.
TEXT = {
 'fr_fr': {
  'depart': 'Bien débuter', 'steps_name': 'Vos dix premières minutes', 'houses_name': 'Choisir sa Maison', 'start': 'Au départ',
  'things': {'bread': 'pain', 'iron_ingot': 'fer', 'coal': 'charbon', 'spyglass': 'longue-vue', 'suit': 'distille complet'},
  'steps': [
   ('Avant de débarquer', "Vous vous éveillez dans la cale d'un long-courrier de la Guilde. Rien ne peut vous y blesser et la soif attend : prenez votre temps.$(br2)Un écran présente les six puissances. Choisissez, jurez, et votre vaisseau part.$(br2)Écran fermé ? Il revient seul, ou en parlant à un envoyé des Maisons (clic droit)."),
   ('Votre monde', "Atréides, Harkonnen, Corrino et Bene Gesserit commencent sur leur planète. Votre mission vous attend derrière le comptoir de la Guilde.$(br2)Le vaisseau pour Arrakis est gratuit et part quand vous voulez : un bouton vous l'offre, et la touche $(l)Z$() le rouvre.$(br2)Fremen et contrebandiers vont droit à leur site d'Arrakis."),
   ('Sur Arrakis', "Restez sur la roche : $(l:dune:ver)le ver$(/l) entend les pas sur le sable. Votre site est votre point de réapparition, jusqu'à ce que vous dormiez dans un lit.$(br2)La chaleur vous épargne $(l)10$() minutes. Ensuite il faut de l'ombre, $(l:dune:eau)de l'eau$(/l) et un distille."),
   ('Votre sac', "Ce guide, le livre de quêtes, une gourde, $(l)4$() eaux pures, du pain, une torche, du fer, du cuivre, du fil, des planches, des fibres de plastique.$(br2)Votre Maison ajoute $(l:dune:maisons)son équipement$(/l). Sac plein ? Le reste attend qu'une place se libère."),
   ('Les premiers gestes', "$(li)Une pioche en fer.$(li)Un piège à vent, pour l'eau.$(li)La capuche de distille : contre la chaleur, elle remplace le casque.$(li)Un coffre et un lit.$(li)Le livre de quêtes, qui donne la suite.$(br2)Perdu ? Accroupi, clic droit avec ce guide : votre conseiller répond."),
  ],
  'houses': "Six puissances, six débuts. L'équipement de départ n'est donné qu'une fois.$(br2)Première partie ? Les Atréides sont les plus faciles, les Fremen les plus durs.$(br2)Entre amis, chacun peut choisir une Maison différente ou la même.",
  'oath': "Le serment se prête à bord du long-courrier, avant de débarquer : voir $(l:dune:maisons)Choisir sa Maison$(/l). Il engage : un second serment est refusé.",
  'landing': "Celui qui contrôle l'épice contrôle l'univers.$(br2)Nouveau venu ? Ouvrez $(l)Bien débuter$() : vos dix premières minutes y sont.",
  'aboard': 'Bienvenue à bord. La Guilde vous mène vers Arrakis.', 'choose': 'Choisissez votre Maison avant de débarquer',
  'envoy': "%s : « Choisissez d'abord votre camp. Nous parlerons ensuite. »", 'owed': "Votre sac est plein : le reste de l'équipement arrivera dès qu'une place se libère."},
 'en_us': {
  'depart': 'Getting started', 'steps_name': 'Your first ten minutes', 'houses_name': 'Choosing a House', 'start': 'You start with',
  'things': {'bread': 'bread', 'iron_ingot': 'iron', 'coal': 'coal', 'spyglass': 'spyglass', 'suit': 'full stillsuit'},
  'steps': [
   ('Before you land', "You wake in the hold of a Guild Heighliner. Nothing can hurt you there and thirst waits: take your time.$(br2)A screen presents the six powers. Choose, swear, and your ship leaves.$(br2)Closed the screen? It comes back by itself, or when you talk to an envoy of the Houses (right click)."),
   ('Your world', "Atreides, Harkonnen, Corrino and Bene Gesserit start on their own planet. Your mission waits behind the Guild counter.$(br2)The ship to Arrakis is free and leaves when you want: a button offers it, and the $(l)Z$() key brings it back.$(br2)Fremen and Smugglers go straight to their site on Arrakis."),
   ('On Arrakis', "Stay on rock: $(l:dune:ver)the worm$(/l) hears steps on sand. Your site is your respawn point until you sleep in a bed.$(br2)The heat spares you for $(l)10$() minutes. After that you need shade, $(l:dune:eau)water$(/l) and a stillsuit."),
   ('Your bag', "This guide, the quest book, a canteen, $(l)4$() purified waters, bread, a torch, iron, copper, string, planks, plastic fibers.$(br2)Your House adds $(l:dune:maisons)its equipment$(/l). Bag full? The rest waits until there is room."),
   ('First things to do', "$(li)An iron pickaxe.$(li)A windtrap, for water.$(li)The stillsuit helmet: against the heat, it replaces the House's own.$(li)A chest and a bed.$(li)The quest book, which gives the next step.$(br2)Lost? Sneak and right-click with this guide: your counsellor answers."),
  ],
  'houses': "Six powers, six beginnings. The starting equipment is given only once.$(br2)First game? The Atreides are the easiest, the Fremen the hardest.$(br2)Among friends, each can choose a different House or the same one.",
  'oath': "The oath is sworn aboard the Heighliner, before landing: see $(l:dune:maisons)Choosing a House$(/l). It binds you: a second oath is refused.",
  'landing': "He who controls the spice controls the universe.$(br2)New here? Open $(l)Getting started$(): your first ten minutes are there.",
  'aboard': 'Welcome aboard. The Guild is taking you to Arrakis.', 'choose': 'Choose your House before you land',
  'envoy': '%s: "Choose your side first. We will talk after that."', 'owed': 'Your bag is full: the rest of the equipment comes as soon as there is room.'},
 'de_de': {
  'depart': 'Erste Schritte', 'steps_name': 'Deine ersten zehn Minuten', 'houses_name': 'Ein Haus wählen', 'start': 'Zum Start',
  'things': {'bread': 'Brot', 'iron_ingot': 'Eisen', 'coal': 'Kohle', 'spyglass': 'Fernrohr', 'suit': 'kompletter Destillanzug'},
  'steps': [
   ('Vor der Landung', "Du erwachst im Frachtraum eines Heighliners der Gilde. Nichts kann dich dort verletzen, der Durst wartet: Lass dir Zeit.$(br2)Ein Bildschirm stellt die sechs Mächte vor. Wähle, schwöre, und dein Schiff legt ab.$(br2)Geschlossen? Er kommt von selbst zurück oder wenn du einen Gesandten ansprichst (Rechtsklick)."),
   ('Deine Welt', "Atreides, Harkonnen, Corrino und Bene Gesserit beginnen auf ihrem Planeten. Dein Auftrag wartet hinter dem Schalter der Gilde.$(br2)Das Schiff nach Arrakis ist kostenlos und fliegt, wann du willst: Ein Knopf bietet es an, die Taste $(l)Z$() holt ihn zurück.$(br2)Fremen und Schmuggler landen direkt an ihrem Ort auf Arrakis."),
   ('Auf Arrakis', "Bleib auf Fels: $(l:dune:ver)Der Wurm$(/l) hört Schritte im Sand. Du erscheinst an deinem Landeplatz wieder, bis du in einem Bett schläfst.$(br2)Die Hitze verschont dich $(l)10$() Minuten. Danach brauchst du Schatten, $(l:dune:eau)Wasser$(/l) und einen Destillanzug."),
   ('Deine Tasche', "Dieser Führer, das Questbuch, eine Feldflasche, $(l)4$() reine Wasser, Brot, eine Fackel, Eisen, Kupfer, Faden, Bretter, Plastikfasern.$(br2)Dein Haus gibt $(l:dune:maisons)seine Ausrüstung$(/l) dazu. Tasche voll? Der Rest wartet, bis Platz ist."),
   ('Zuerst zu tun', "$(li)Eine Eisenspitzhacke.$(li)Eine Windfalle für Wasser.$(li)Die Maske des Destillanzugs: Gegen die Hitze ersetzt sie den Helm.$(li)Eine Truhe und ein Bett.$(li)Das Questbuch zeigt, wie es weitergeht.$(br2)Ratlos? Schleichen und Rechtsklick mit diesem Buch: Dein Berater hilft."),
  ],
  'houses': "Sechs Mächte, sechs Anfänge. Die Startausrüstung gibt es nur einmal.$(br2)Erstes Spiel? Die Atreides sind am leichtesten, die Fremen am schwersten.$(br2)Unter Freunden kann jeder ein anderes Haus wählen oder dasselbe.",
  'oath': "Der Eid wird an Bord des Heighliners geschworen, vor der Landung: siehe $(l:dune:maisons)Ein Haus wählen$(/l). Er bindet: Ein zweiter Eid wird abgelehnt.",
  'landing': "Wer das Spice beherrscht, beherrscht das Universum.$(br2)Neu hier? Öffne $(l)Erste Schritte$(): Dort stehen deine ersten zehn Minuten.",
  'aboard': 'Willkommen an Bord. Die Gilde bringt dich nach Arrakis.', 'choose': 'Wähle dein Haus vor der Landung',
  'envoy': '%s: „Wähle zuerst deine Seite. Danach reden wir.“', 'owed': 'Deine Tasche ist voll: Der Rest der Ausrüstung kommt, sobald Platz ist.'},
 'es_es': {
  'depart': 'Primeros pasos', 'steps_name': 'Tus primeros diez minutos', 'houses_name': 'Elegir una Casa', 'start': 'Al empezar',
  'things': {'bread': 'pan', 'iron_ingot': 'hierro', 'coal': 'carbón', 'spyglass': 'catalejo', 'suit': 'destiltraje completo'},
  'steps': [
   ('Antes de aterrizar', "Despiertas en la bodega de un crucero de la Cofradía. Nada puede herirte allí y la sed espera: tómate tu tiempo.$(br2)Una pantalla presenta las seis potencias. Elige, jura y tu nave parte.$(br2)¿La has cerrado? Vuelve sola, o al hablar con un enviado de las Casas (clic derecho)."),
   ('Tu mundo', "Atreides, Harkonnen, Corrino y Bene Gesserit empiezan en su planeta. Tu misión espera tras el mostrador de la Cofradía.$(br2)La nave a Arrakis es gratis y sale cuando quieras: un botón te la ofrece y la tecla $(l)Z$() lo reabre.$(br2)Fremen y contrabandistas van directos a su lugar en Arrakis."),
   ('En Arrakis', "Quédate en la roca: $(l:dune:ver)el gusano$(/l) oye los pasos en la arena. Reapareces en tu lugar de aterrizaje hasta que duermas en una cama.$(br2)El calor te perdona $(l)10$() minutos. Después necesitas sombra, $(l:dune:eau)agua$(/l) y un destiltraje."),
   ('Tu bolsa', "Esta guía, el libro de misiones, una cantimplora, $(l)4$() aguas puras, pan, una antorcha, hierro, cobre, hilo, tablones, fibras de plástico.$(br2)Tu Casa añade $(l:dune:maisons)su equipo$(/l). ¿Bolsa llena? El resto espera a que haya sitio."),
   ('Lo primero', "$(li)Un pico de hierro.$(li)Un atrapavientos, para el agua.$(li)La máscara del destiltraje: contra el calor, sustituye al casco.$(li)Un cofre y una cama.$(li)El libro de misiones, que da el siguiente paso.$(br2)¿Perdido? Agáchate y haz clic derecho con esta guía: tu consejero responde."),
  ],
  'houses': "Seis potencias, seis comienzos. El equipo inicial solo se da una vez.$(br2)¿Primera partida? Los Atreides son los más fáciles, los Fremen los más difíciles.$(br2)Entre amigos, cada uno puede elegir una Casa distinta o la misma.",
  'oath': "El juramento se presta a bordo del crucero, antes de aterrizar: ver $(l:dune:maisons)Elegir una Casa$(/l). Te compromete: un segundo juramento se rechaza.",
  'landing': "Quien controla la especia controla el universo.$(br2)¿Acabas de llegar? Abre $(l)Primeros pasos$(): ahí están tus primeros diez minutos.",
  'aboard': 'Bienvenido a bordo. La Cofradía te lleva a Arrakis.', 'choose': 'Elige tu Casa antes de aterrizar',
  'envoy': '%s: «Elige primero tu bando. Hablaremos después.»', 'owed': 'Tu bolsa está llena: el resto del equipo llegará en cuanto haya sitio.'},
 'it_it': {
  'depart': 'Primi passi', 'steps_name': 'I tuoi primi dieci minuti', 'houses_name': 'Scegliere una Casa', 'start': 'All\'inizio',
  'things': {'bread': 'pane', 'iron_ingot': 'ferro', 'coal': 'carbone', 'spyglass': 'cannocchiale', 'suit': 'tuta distillante completa'},
  'steps': [
   ('Prima di atterrare', "Ti svegli nella stiva di una nave di linea della Gilda. Lì nulla può ferirti e la sete aspetta: prenditi il tuo tempo.$(br2)Una schermata presenta le sei potenze. Scegli, giura e la tua nave parte.$(br2)L'hai chiusa? Torna da sola, o parlando con un inviato delle Case (clic destro)."),
   ('Il tuo mondo', "Atreides, Harkonnen, Corrino e Bene Gesserit iniziano sul loro pianeta. La tua missione ti aspetta dietro il banco della Gilda.$(br2)La nave per Arrakis è gratuita e parte quando vuoi: un pulsante te la offre e il tasto $(l)Z$() lo riapre.$(br2)Fremen e contrabbandieri vanno dritti al loro sito su Arrakis."),
   ('Su Arrakis', "Resta sulla roccia: $(l:dune:ver)il verme$(/l) sente i passi sulla sabbia. Rinasci al tuo sito finché non dormi in un letto.$(br2)Il caldo ti risparmia per $(l)10$() minuti. Poi servono ombra, $(l:dune:eau)acqua$(/l) e una tuta distillante."),
   ('La tua borsa', "Questa guida, il libro delle missioni, una borraccia, $(l)4$() acque pure, pane, una torcia, ferro, rame, filo, assi, fibre di plastica.$(br2)La tua Casa aggiunge $(l:dune:maisons)il suo equipaggiamento$(/l). Borsa piena? Il resto aspetta che ci sia posto."),
   ('Le prime cose da fare', "$(li)Un piccone di ferro.$(li)Una trappola del vento, per l'acqua.$(li)La maschera della tuta: contro il caldo, sostituisce l'elmo.$(li)Un baule e un letto.$(li)Il libro delle missioni, che indica il seguito.$(br2)Ti sei perso? Accovacciati e fai clic destro con questa guida: il tuo consigliere risponde."),
  ],
  'houses': "Sei potenze, sei inizi. L'equipaggiamento iniziale viene dato una sola volta.$(br2)Prima partita? Gli Atreides sono i più facili, i Fremen i più difficili.$(br2)Tra amici, ognuno può scegliere una Casa diversa o la stessa.",
  'oath': "Il giuramento si presta a bordo della nave di linea, prima di atterrare: vedi $(l:dune:maisons)Scegliere una Casa$(/l). Ti impegna: un secondo giuramento viene rifiutato.",
  'landing': "Chi controlla la spezia controlla l'universo.$(br2)Sei nuovo? Apri $(l)Primi passi$(): ci trovi i tuoi primi dieci minuti.",
  'aboard': 'Benvenuto a bordo. La Gilda ti porta verso Arrakis.', 'choose': 'Scegli la tua Casa prima di atterrare',
  'envoy': '%s: "Prima scegli da che parte stare. Poi parleremo."', 'owed': "La tua borsa è piena: il resto dell'equipaggiamento arriverà appena c'è posto."},
 'pl_pl': {
  'depart': 'Pierwsze kroki', 'steps_name': 'Twoje pierwsze dziesięć minut', 'houses_name': 'Wybór Rodu', 'start': 'Na start',
  'things': {'bread': 'chleb', 'iron_ingot': 'żelazo', 'coal': 'węgiel', 'spyglass': 'luneta', 'suit': 'pełny filtrfrak'},
  'steps': [
   ('Przed lądowaniem', "Budzisz się w ładowni galeonu Gildii. Nic cię tam nie zrani, a pragnienie poczeka: nie spiesz się.$(br2)Ekran przedstawia sześć potęg. Wybierz, złóż przysięgę, a twój statek odleci.$(br2)Ekran zamknięty? Wróci sam albo po rozmowie z wysłannikiem Rodów (prawy przycisk)."),
   ('Twój świat', "Atrydzi, Harkonnenowie, Corrino i Bene Gesserit zaczynają na swojej planecie. Zadanie czeka za ladą Gildii.$(br2)Statek na Arrakis jest darmowy i odlatuje, kiedy chcesz: proponuje go przycisk, a klawisz $(l)Z$() go przywraca.$(br2)Fremeni i przemytnicy lądują od razu w swoim miejscu na Arrakis."),
   ('Na Arrakis', "Trzymaj się skały: $(l:dune:ver)czerw$(/l) słyszy kroki na piasku. Odradzasz się w miejscu lądowania, dopóki nie prześpisz się w łóżku.$(br2)Upał oszczędza cię przez $(l)10$() minut. Potem potrzebujesz cienia, $(l:dune:eau)wody$(/l) i filtrfraka."),
   ('Twoja torba', "Ten przewodnik, księga zadań, manierka, $(l)4$() czyste wody, chleb, pochodnia, żelazo, miedź, nić, deski, włókna plastikowe.$(br2)Twój Ród dokłada $(l:dune:maisons)swój ekwipunek$(/l). Pełna torba? Reszta poczeka na miejsce."),
   ('Od czego zacząć', "$(li)Żelazny kilof.$(li)Łapacz wiatru, żeby mieć wodę.$(li)Maska filtrfraka: na upał zastępuje hełm.$(li)Skrzynia i łóżko.$(li)Księga zadań, która podaje następny krok.$(br2)Nie wiesz, co dalej? Kucnij i kliknij prawym z tym przewodnikiem: doradca odpowie."),
  ],
  'houses': "Sześć potęg, sześć początków. Ekwipunek startowy dostajesz tylko raz.$(br2)Pierwsza gra? Atrydzi są najłatwiejsi, Fremeni najtrudniejsi.$(br2)Wśród przyjaciół każdy może wybrać inny Ród albo ten sam.",
  'oath': "Przysięgę składa się na pokładzie galeonu, przed lądowaniem: zobacz $(l:dune:maisons)Wybór Rodu$(/l). Zobowiązuje: druga przysięga zostanie odrzucona.",
  'landing': "Kto włada przyprawą, włada wszechświatem.$(br2)Pierwszy raz tutaj? Otwórz $(l)Pierwsze kroki$(): tam jest twoje pierwsze dziesięć minut.",
  'aboard': 'Witaj na pokładzie. Gildia wiezie cię na Arrakis.', 'choose': 'Wybierz Ród przed lądowaniem',
  'envoy': '%s: „Najpierw wybierz stronę. Potem porozmawiamy”.', 'owed': 'Twoja torba jest pełna: reszta ekwipunku dotrze, gdy zwolni się miejsce.'},
 'pt_br': {
  'depart': 'Primeiros passos', 'steps_name': 'Seus primeiros dez minutos', 'houses_name': 'Escolher uma Casa', 'start': 'No início',
  'things': {'bread': 'pão', 'iron_ingot': 'ferro', 'coal': 'carvão', 'spyglass': 'luneta', 'suit': 'traje destilador completo'},
  'steps': [
   ('Antes de pousar', "Você acorda no porão de um cargueiro da Guilda. Nada pode feri-lo ali e a sede espera: vá com calma.$(br2)Uma tela apresenta as seis potências. Escolha, jure, e sua nave parte.$(br2)Fechou a tela? Ela volta sozinha, ou ao falar com um enviado das Casas (clique direito)."),
   ('Seu mundo', "Atreides, Harkonnen, Corrino e Bene Gesserit começam em seu planeta. Sua missão espera atrás do balcão da Guilda.$(br2)A nave para Arrakis é gratuita e parte quando você quiser: um botão a oferece e a tecla $(l)Z$() o reabre.$(br2)Fremen e contrabandistas vão direto ao seu local em Arrakis."),
   ('Em Arrakis', "Fique na rocha: $(l:dune:ver)o verme$(/l) ouve passos na areia. Você renasce no seu local de pouso até dormir em uma cama.$(br2)O calor poupa você por $(l)10$() minutos. Depois é preciso sombra, $(l:dune:eau)água$(/l) e um traje destilador."),
   ('Sua bolsa', "Este guia, o livro de missões, um cantil, $(l)4$() águas puras, pão, uma tocha, ferro, cobre, linha, tábuas, fibras de plástico.$(br2)Sua Casa acrescenta $(l:dune:maisons)o equipamento dela$(/l). Bolsa cheia? O resto espera até haver espaço."),
   ('O que fazer primeiro', "$(li)Uma picareta de ferro.$(li)Um coletor de vento, para a água.$(li)A máscara do traje destilador: contra o calor, ela substitui o capacete.$(li)Um baú e uma cama.$(li)O livro de missões, que dá o próximo passo.$(br2)Perdido? Agache-se e clique com o direito com este guia: seu conselheiro responde."),
  ],
  'houses': "Seis potências, seis começos. O equipamento inicial só é dado uma vez.$(br2)Primeira partida? Os Atreides são os mais fáceis, os Fremen os mais difíceis.$(br2)Entre amigos, cada um pode escolher uma Casa diferente ou a mesma.",
  'oath': "O juramento é feito a bordo do cargueiro, antes do pouso: veja $(l:dune:maisons)Escolher uma Casa$(/l). Ele compromete: um segundo juramento é recusado.",
  'landing': "Quem controla a especiaria controla o universo.$(br2)Acabou de chegar? Abra $(l)Primeiros passos$(): seus primeiros dez minutos estão lá.",
  'aboard': 'Boas-vindas a bordo. A Guilda leva você a Arrakis.', 'choose': 'Escolha sua Casa antes de pousar',
  'envoy': '%s: "Escolha primeiro o seu lado. Depois conversamos."', 'owed': 'Sua bolsa está cheia: o resto do equipamento chega assim que houver espaço.'},
 'ru_ru': {
  'depart': 'Первые шаги', 'steps_name': 'Ваши первые десять минут', 'houses_name': 'Выбор Дома', 'start': 'На старте',
  'things': {'bread': 'хлеб', 'iron_ingot': 'железо', 'coal': 'уголь', 'spyglass': 'подзорная труба', 'suit': 'полный дистикомбинезон'},
  'steps': [
   ('Перед высадкой', "Вы просыпаетесь в трюме лайнера Гильдии. Там вам ничто не грозит, и жажда подождёт: не спешите.$(br2)Экран представляет шесть сил. Выберите, поклянитесь, и ваш корабль отправится.$(br2)Закрыли экран? Он вернётся сам или после разговора с посланником Домов (правая кнопка)."),
   ('Ваш мир', "Атрейдесы, Харконнены, Коррино и Бене Гессерит начинают на своей планете. Задание ждёт за стойкой Гильдии.$(br2)Корабль на Арракис бесплатный и улетает, когда захотите: его предложит кнопка, а клавиша $(l)Z$() вернёт её.$(br2)Фремены и контрабандисты летят прямо к своему месту на Арракисе."),
   ('На Арракисе', "Держитесь скал: $(l:dune:ver)червь$(/l) слышит шаги по песку. Вы возрождаетесь на месте посадки, пока не поспите в кровати.$(br2)Жара щадит вас $(l)10$() минут. Потом нужны тень, $(l:dune:eau)вода$(/l) и дистикомбинезон."),
   ('Ваша сумка', "Этот путеводитель, книга заданий, фляга, $(l)4$() чистые воды, хлеб, факел, железо, медь, нить, доски, пластиковые волокна.$(br2)Ваш Дом добавляет $(l:dune:maisons)своё снаряжение$(/l). Сумка полна? Остальное подождёт, пока освободится место."),
   ('С чего начать', "$(li)Железная кирка.$(li)Ловушка ветра, чтобы была вода.$(li)Маска дистикомбинезона: в жару она заменяет шлем.$(li)Сундук и кровать.$(li)Книга заданий: она подскажет, что дальше.$(br2)Не знаете, что делать? Присядьте и нажмите правую кнопку с этой книгой: советник ответит."),
  ],
  'houses': "Шесть сил, шесть начал. Стартовое снаряжение даётся только один раз.$(br2)Первая игра? Атрейдесы самые лёгкие, фремены самые трудные.$(br2)Среди друзей каждый может выбрать другой Дом или тот же.",
  'oath': "Клятву приносят на борту лайнера, до высадки: см. $(l:dune:maisons)Выбор Дома$(/l). Она обязывает: вторая клятва отвергается.",
  'landing': "Кто владеет пряностью, тот владеет Вселенной.$(br2)Впервые здесь? Откройте $(l)Первые шаги$(): там ваши первые десять минут.",
  'aboard': 'Добро пожаловать на борт. Гильдия везёт вас к Арракису.', 'choose': 'Выберите Дом до высадки',
  'envoy': '%s: «Сначала выберите сторону. Потом поговорим».', 'owed': 'Ваша сумка полна: остальное снаряжение придёт, как только освободится место.'},
 'ja_jp': {
  'depart': 'はじめに', 'steps_name': '最初の十分間', 'houses_name': '家を選ぶ', 'start': '初期装備',
  'things': {'bread': 'パン', 'iron_ingot': '鉄', 'coal': '石炭', 'spyglass': '望遠鏡', 'suit': 'スティルスーツ一式'},
  'steps': [
   ('着陸の前に', "ギルドのハイライナーの船倉で目を覚ます。ここでは傷つくことも渇くこともない。ゆっくり選ぼう。$(br2)画面に六つの勢力が示される。選んで誓えば、船が出発する。$(br2)画面を閉じても自然に戻る。各家の使節に話しかけても（右クリック）また開く。"),
   ('故郷の星', "アトレイデス、ハルコンネン、コリノ、ベネ・ゲセリットは自分の星から始まる。任務はギルドのカウンターの奥で待っている。$(br2)アラキス行きの船は無料で、いつでも出発できる。ボタンが表示され、$(l)Z$()キーでもう一度開ける。$(br2)フレメンと密輸業者はアラキスの拠点へ直行する。"),
   ('アラキスにて', "岩の上にいよう。$(l:dune:ver)ワーム$(/l)は砂の上の足音を聞く。ベッドで眠るまでは着陸地点でリスポーンする。$(br2)最初の$(l)10$()分間は暑さに守られている。その後は日陰と$(l:dune:eau)水$(/l)とスティルスーツが必要だ。"),
   ('持ち物', "このガイド、クエストブック、水筒、浄水$(l)4$()本、パン、松明、鉄、銅、糸、板材、プラスチック繊維。$(br2)家からも$(l:dune:maisons)装備$(/l)が届く。持ち物がいっぱいなら、残りは空きができるまで待っている。"),
   ('最初にすること', "$(li)鉄のツルハシ。$(li)水のためのウィンドトラップ。$(li)スティルスーツのマスク。暑さにはヘルメットの代わりにこれをかぶる。$(li)チェストとベッド。$(li)次の一歩を示すクエストブック。$(br2)迷ったら、しゃがんでこの本を右クリック：相談役が答える。"),
  ],
  'houses': "六つの勢力、六つの始まり。初期装備がもらえるのは一度だけ。$(br2)初めてなら、最もやさしいのはアトレイデス、最も厳しいのはフレメン。$(br2)友人同士で違う家を選んでも、同じ家を選んでもよい。",
  'oath': "誓いは着陸の前、ハイライナーの船上で立てる。$(l:dune:maisons)家を選ぶ$(/l)を参照。誓いは重く、二度目は拒まれる。",
  'landing': "スパイスを制する者は宇宙を制す。$(br2)初めての方は$(l)はじめに$()を開こう。最初の十分間が書かれている。",
  'aboard': 'ようこそ船上へ。ギルドがあなたをアラキスへ運びます。', 'choose': '着陸の前に家を選んでください',
  'envoy': '%s：「まず陣営を選べ。話はそれからだ。」', 'owed': '持ち物がいっぱいです。残りの装備は空きができ次第届きます。'},
 'ko_kr': {
  'depart': '시작하기', 'steps_name': '처음 10분', 'houses_name': '가문 고르기', 'start': '시작 장비',
  'things': {'bread': '빵', 'iron_ingot': '철', 'coal': '석탄', 'spyglass': '망원경', 'suit': '스틸슈트 한 벌'},
  'steps': [
   ('착륙하기 전에', "길드 하이라이너의 선창에서 깨어납니다. 여기서는 다치지도 목마르지도 않으니 천천히 고르세요.$(br2)화면에 여섯 세력이 나옵니다. 고르고 맹세하면 배가 떠납니다.$(br2)화면을 닫아도 저절로 돌아오며, 가문의 사절에게 말을 걸어도(우클릭) 다시 열립니다."),
   ('당신의 행성', "아트레이데스, 하코넨, 코리노, 베네 게세리트는 자기 행성에서 시작합니다. 임무는 길드 카운터 뒤에서 기다립니다.$(br2)아라키스행 배는 무료이며 원할 때 떠납니다. 버튼이 나타나며, $(l)Z$() 키로 다시 열 수 있습니다.$(br2)프레멘과 밀수꾼은 아라키스의 거점으로 바로 갑니다."),
   ('아라키스에서', "바위 위에 머무르세요. $(l:dune:ver)웜$(/l)은 모래 위의 발소리를 듣습니다. 침대에서 자기 전까지는 착륙지에서 부활합니다.$(br2)처음 $(l)10$()분 동안은 더위를 타지 않습니다. 그 뒤에는 그늘과 $(l:dune:eau)물$(/l), 스틸슈트가 필요합니다."),
   ('가방', "이 안내서, 퀘스트 책, 수통, 정화된 물 $(l)4$()병, 빵, 횃불, 철, 구리, 실, 판자, 플라스틱 섬유.$(br2)가문이 $(l:dune:maisons)장비$(/l)를 더해 줍니다. 가방이 가득 찼다면 나머지는 자리가 날 때까지 기다립니다."),
   ('먼저 할 일', "$(li)철 곡괭이.$(li)물을 얻을 윈드트랩.$(li)스틸슈트 마스크: 더위에는 투구 대신 씁니다.$(li)상자와 침대.$(li)다음 할 일을 알려 주는 퀘스트 책.$(br2)막막한가요? 웅크리고 이 책을 우클릭하면 고문이 답합니다."),
  ],
  'houses': "여섯 세력, 여섯 가지 시작. 시작 장비는 한 번만 받습니다.$(br2)처음이신가요? 아트레이데스가 가장 쉽고 프레멘이 가장 어렵습니다.$(br2)친구끼리 서로 다른 가문을 골라도, 같은 가문을 골라도 됩니다.",
  'oath': "맹세는 착륙하기 전 하이라이너 선상에서 합니다. $(l:dune:maisons)가문 고르기$(/l)를 보세요. 맹세에는 책임이 따르며, 두 번째 맹세는 거부됩니다.",
  'landing': "스파이스를 지배하는 자가 우주를 지배한다.$(br2)처음 오셨나요? $(l)시작하기$()를 여세요. 처음 10분이 담겨 있습니다.",
  'aboard': '승선을 환영합니다. 길드가 당신을 아라키스로 데려갑니다.', 'choose': '착륙하기 전에 가문을 고르십시오',
  'envoy': '%s: "먼저 편을 고르시오. 이야기는 그다음이오."', 'owed': '가방이 가득 찼습니다. 나머지 장비는 자리가 나는 대로 도착합니다.'},
 'zh_cn': {
  'depart': '新手入门', 'steps_name': '最初的十分钟', 'houses_name': '选择家族', 'start': '初始装备',
  'things': {'bread': '面包', 'iron_ingot': '铁', 'coal': '煤炭', 'spyglass': '望远镜', 'suit': '全套蒸馏服'},
  'steps': [
   ('着陆之前', "你在公会巨型运输舰的货舱中醒来。在这里你不会受伤，也不会口渴：慢慢来。$(br2)界面会介绍六大势力。选择、宣誓，你的飞船便会启程。$(br2)关掉了界面？它会自动重新出现，与各家族的使节交谈（右键）也能再次打开。"),
   ('你的母星', "阿崔迪、哈克南、科瑞诺和贝尼·杰瑟里特从自己的星球开始。你的任务在公会柜台后面等着你。$(br2)前往厄拉科斯的飞船免费，随时可以出发：会出现一个按钮，按$(l)Z$()键可再次打开。$(br2)弗雷曼人和走私者直接前往厄拉科斯上的据点。"),
   ('在厄拉科斯', "待在岩石上：$(l:dune:ver)沙虫$(/l)听得见沙地上的脚步。在床上睡觉之前，你会在着陆点重生。$(br2)前 $(l)10$() 分钟酷热不会伤害你。之后你需要阴凉、$(l:dune:eau)水$(/l)和蒸馏服。"),
   ('你的背包', "本指南、任务书、水壶、$(l)4$() 瓶净水、面包、火把、铁、铜、线、木板、塑料纤维。$(br2)你的家族还会送来$(l:dune:maisons)装备$(/l)。背包满了？其余物品会等到有空位时再送来。"),
   ('首先要做的事', "$(li)一把铁镐。$(li)一台捕风器，用来取水。$(li)蒸馏服面罩：天热时用它代替头盔。$(li)一个箱子和一张床。$(li)任务书，它会告诉你下一步。$(br2)迷路了？潜行并手持本指南右键：你的顾问会回答。"),
  ],
  'houses': "六大势力，六种开局。初始装备只发放一次。$(br2)第一次玩？阿崔迪最简单，弗雷曼人最难。$(br2)朋友之间可以选择不同的家族，也可以选择同一个。",
  'oath': "誓言在着陆之前于巨型运输舰上立下：见$(l:dune:maisons)选择家族$(/l)。誓言有约束力：第二次誓言会被拒绝。",
  'landing': "控制香料者，控制宇宙。$(br2)初来乍到？打开$(l)新手入门$()：最初的十分钟都在那里。",
  'aboard': '欢迎登舰。公会将带你前往厄拉科斯。', 'choose': '着陆前请选择你的家族',
  'envoy': '%s：“先选好你的阵营，之后再谈。”', 'owed': '你的背包已满：其余装备会在有空位时送来。'},
}


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(data, ensure_ascii=False, indent=1) + '\n')


def kits():
    """House -> [(item, count)], the gift of the oath first, as the scripts give them."""
    scripts = os.path.join(KUBE, 'server_scripts')
    gifts = dict(re.findall(r"^  (\w+):\s+\{ couleur: .*?don: '([^']+)'", read(os.path.join(scripts, 'dune_factions.js')), re.M))
    block = re.search(r'const HOUSE_KITS = \{\n(.*?)\n\}', read(os.path.join(scripts, 'dune_houses.js')), re.S).group(1)
    out = {}
    for house, items in re.findall(r'^  (\w+): \[(.*)\],?$', block, re.M):
        out[house] = [(gifts[house], 1)] + [(i, int(n)) for i, n in re.findall(r"\['([^']+)', (\d+)\]", items)]
    assert sorted(out) == sorted(HOUSES), out.keys()
    return out


def names(lang):
    found = {}
    for path in glob.glob(os.path.join(KUBE, 'assets', '*', 'lang', lang + '.json')):
        found.update(json.loads(read(path)))
    return found


def kit_line(kit, words, things):
    out = []
    for item, n in kit:
        if item.startswith(SUIT):
            if things['suit'] not in out:
                out.append(things['suit'])
            continue
        key = item.replace(':', '.')
        name = things.get(item.split(':')[1]) or words.get('item.' + key) or words.get('block.' + key) or words.get('item.dune.' + item.split(':')[1])
        assert name, item
        out.append(name + (f' x{n}' if n > 1 else ''))
    return ', '.join(out)


def page(text, title=None, where=''):
    assert len(text) <= LIMIT, (where, len(text))
    return {'type': 'patchouli:text', **({'title': title} if title else {}), 'text': text}


def main():
    kit = kits()
    for lang, t in TEXT.items():
        root = os.path.join(BOOK, lang)
        entry = lambda name: os.path.join(root, 'entries', name + '.json')
        words = names(lang)
        quests = json.loads(read(os.path.join(HERE, 'quest_text', lang + '.json')))

        write(os.path.join(root, 'categories', 'depart.json'),
              {'name': t['depart'], 'description': t['steps_name'], 'icon': 'dune:atreides_helmet', 'sortnum': 0})
        for name, n in (('survie', 1), ('coop', 2)):
            path = os.path.join(root, 'categories', name + '.json')
            write(path, {**json.loads(read(path)), 'sortnum': n})

        write(entry('premiers_pas'), {
            'name': t['steps_name'], 'icon': 'legendarysurvivaloverhaul:canteen', 'category': 'dune:depart', 'sortnum': 0, 'priority': True,
            'pages': [page(text, title, lang + ' ' + title) for title, text in t['steps']]})

        pages = [page(t['houses'], None, lang)]
        for house in HOUSES:
            lines = quests['c00s/o_' + house][1]
            text = f"{lines[0]}$(br2){lines[6]}$(br2)$(l){t['start']}$(): {kit_line(kit[house], words, t['things'])}"
            pages.append(page(text, words['dune.house.' + house], lang + ' ' + house))
        write(entry('maisons'), {'name': t['houses_name'], 'icon': 'dune:harkonnen_helmet', 'category': 'dune:depart', 'sortnum': 1, 'pages': pages})

        for name, category, n in (('quetes', 'dune:depart', 2), ('manette', 'dune:depart', 3), ('landsraad', 'dune:coop', 7), ('bouclier_colonie', 'dune:survie', 5)):
            write(entry(name), {**json.loads(read(entry(name))), 'category': category, 'sortnum': n})

        oath = json.loads(read(entry('serment')))
        rest = oath['pages'][0]['text'].split('$(br2)')[1:]  # each swears alone; where messages are kept
        oath['pages'] = [page('$(br2)'.join([t['oath']] + rest), None, lang + ' oath')] + [p for p in oath['pages'] if p.get('anchor')]
        write(entry('serment'), oath)

        # new keys go next to their family, so that the file keeps its order
        path = os.path.join(KUBE, 'assets', 'dune', 'lang', lang + '.json')
        text = read(path)
        for key, value, after in (('dune.welcome.aboard', t['aboard'], 'dune.welcome.header'), ('dune.welcome.choose', t['choose'], 'dune.welcome.aboard'),
                                  ('dune.welcome.envoy', t['envoy'], 'dune.welcome.choose'), ('dune.oath.kit_owed', t['owed'], 'dune.oath.kit'),
                                  ('dune.guide.landing', t['landing'], None)):
            line = f'  {json.dumps(key)}: {json.dumps(value, ensure_ascii=False)}'
            old = re.compile(r'^  ' + re.escape(json.dumps(key)) + r': ".*"', re.M)
            if old.search(text):
                text = old.sub(lambda m: line, text)
            else:
                text = re.sub(r'^  ' + re.escape(json.dumps(after)) + r': ".*",\n', lambda m: m.group(0) + line + ',\n', text, count=1, flags=re.M)
            assert json.loads(text)[key] == value, (lang, key)
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(text)
    print('guide: first pages written in', len(TEXT), 'languages')


if __name__ == '__main__':
    main()
