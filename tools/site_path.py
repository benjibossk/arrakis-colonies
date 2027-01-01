"""The page docs/parcours.html: the path of a new game, step by step, and the open questions on the vision of the pack.
In French, for the people who make the pack: it is not in the menu, not in the sitemap, and search engines are asked to skip it.
Called by build_site.py. Nothing is sent anywhere: the answers stay in the browser until somebody copies them.

Titles use the pixel font, which has no accents: keep the step titles free of them.
"""
import html,json
e=lambda s:html.escape(s,quote=True)
V,C,D="vu","code","faire"      # seen in the game / coded, not seen in a real game yet / being made or to do
STATE={V:"Vu en jeu",C:"Codé, à voir",D:"En cours ou à faire"}

# (id, moment, title, style, picture, its alt text, what the players do, [(state, text)...])
STEPS=[
("serment","Minute 0","Le serment","corrino","dune-interface-1","Le choix plein écran entre les six Maisons, chacune avec sa bannière",
 "Tu arrives dans la soute d'un long-courrier de la Guilde. Tu choisis une des six Maisons : c'est aussi le choix de la difficulté.",
 [(V,"Le choix plein écran et l'arrivée dans la soute"),(V,"Un équipement de départ propre à chaque Maison"),
  (C,"Arriver à plusieurs en même temps, avec de vrais joueurs")]),
("premiers","Première heure","Les premiers pas","atreides","other-planets-1","Un donjon des Atréides sur la côte",
 "Tu commences sur la planète de ta Maison : Caladan, Giedi Prime, Kaitain ou Wallach IX. Les Fremen et les contrebandiers commencent directement sur Arrakis. Un vaisseau gratuit t'emmène ensuite vers le désert.",
 [(V,"Les planètes de départ et le premier voyage"),(V,"Le livre de quêtes : plus de 200 quêtes en 22 chapitres")]),
("eau","Premiers jours","Trouver de l'eau","fremen","dune-interface-3","L'écran de jeu : barre d'objets, jauges et carte dans le style de Dune",
 "La chaleur et la soif tuent vite. Tu fabriques un literjon, un piège à vent, une distille, puis une citerne.",
 [(V,"Chaleur, soif, distille, piège à vent"),(V,"L'eau des morts, rendue à la tribu des Fremen")]),
("camp","Premiers jours","Le premier camp","smugglers","ecological-stations-1","Une station écologique dans les dunes",
 "Un abri dans la roche, loin du sable ouvert. Les premières machines Create : presse, pompe, laiton. Un docteur Suk pour se soigner.",
 [(V,"Le camp et les premières machines"),(C,"Le forage avec Create")]),
("colonie","Après le camp","Fonder la colonie","atreides","style-atreides-1","Un bâtiment de colonie dans le style des Atréides",
 "Un camp de ravitaillement, un hôtel de ville, un bâtisseur, des maisons, à manger, un garde. L'étape finit quand la ville passe au niveau 2.",
 [(V,"Six styles de bâtiments, un par Maison"),(V,"Des habitants et des gardes habillés par leur Maison"),
  (C,"Payer double en solaris pour qu'un chantier aille plus vite"),(D,"Cinq niveaux d'armure par Maison, à fabriquer pour toi et tes gardes")]),
("acier","Milieu du début","Acier et bouclier","corrino","holtzman-shields-2","Le bouclier Holtzman avant et pendant un coup",
 "L'acier, le plastacier, le bouclier Holtzman qui arrête les coups rapides, le découpeur laser.",
 [(V,"Le bouclier et ses règles : la lame lente passe"),(V,"Lances, épées et tenues des Maisons")]),
("epice","Milieu du début","Le sable et le ver","fremen","worm-approach-2","Une colonne de poussière à l'horizon annonce un ver",
 "La première récolte d'épice ouvre les voyages. Le bruit appelle le ver. Plus tard, un marteleur et des crochets permettent de le monter.",
 [(V,"Le ver entend les pas et les machines"),(V,"Appeler le ver et le monter"),(C,"Sauver une moissonneuse avant que le ver arrive, à plusieurs")]),
("tribut","Dès la première épice","Le tribut de l'Empereur","corrino","sardaukar-ranks-1","Des Sardaukar de rangs différents",
 "L'Empereur veut de l'épice tous les cinq jours. Sans tribut, les Sardaukar viennent te chercher. Chaque livraison ouvre de nouveaux plans.",
 [(V,"Le tribut et la visite des Sardaukar"),(V,"Le tribut change selon la Maison")]),
("villages","Dès les premiers trajets","Les villages","smugglers","other-planets-2","Un hameau de pêcheurs",
 "Des villages habités sur chaque planète, avec des routes et des caravanes. Tu rends service, tu gagnes leur confiance, puis tu peux prendre le pouvoir.",
 [(V,"Villages, routes, marchands, caravanes, rumeurs"),(V,"Prendre un village chez les Fremen"),
  (C,"Prendre un village dans les cinq autres Maisons"),(C,"Escorter un convoi")]),
("raids","Dès que tu as des gardes","Les premiers raids","harkonnen","war-of-the-houses-2","Une patrouille Harkonnen",
 "Une colonie sans garde est laissée tranquille. Quand tu en as, une alerte prévient, puis l'ennemi arrive.",
 [(V,"L'alerte avant le raid"),(V,"La défense d'un village ; elle est encore trop dure seul"),(C,"L'arrivée d'un raid sur ta propre colonie"),
  (D,"Radars, canons anti-aériens et bouclier de ville")]),
("machines","Milieu de partie","Les machines","bene","carryall-lift-1","Un porteur en vol avec une moissonneuse accrochée dessous",
 "Moto des sables, buggy, ornithoptère, moissonneuse, porteur. Les plans viennent du tribut, des contrebandiers ou d'une machine capturée.",
 [(V,"Ornithoptère, moto, buggy, porteur"),(C,"La moissonneuse dans une vraie partie"),(C,"Les industries de chaque Maison")]),
("mondes","Milieu de partie","Les autres mondes","bene","other-planets-3","Une fonderie sur Giedi Prime",
 "La Guilde t'emmène sur sept mondes. Certaines ressources n'existent que sur une planète : il faut voyager ou faire du commerce.",
 [(V,"Sept mondes et leurs spatioports"),(V,"Le commerce et l'arène de Giedi Prime"),(C,"Les voyages marchands à plusieurs")]),
("armee","Milieu de partie","Lever une armée","atreides","lands-battle-1","Des soldats atréides face à des soldats harkonnens sur une pente de sable",
 "Tu recrutes, tu nommes tes vétérans, tu lèves une bannière et tu appelles les villages à la guerre. Aujourd'hui tu mènes 3 groupes de 3 hommes, et un front compte 12 hommes par camp.",
 [(V,"Soldats, vétérans, bannière portée"),(V,"Camp de guerre et compagnies des villages"),(C,"Une bataille à 8 joueurs et 120 soldats")]),
("guerre","Deuxième moitié","La guerre des Maisons","harkonnen","war-story-2","Des soldats et des bannières sur un champ de bataille clair",
 "Ta Maison ouvre des fronts et donne des ordres : tu obéis ou tu trahis. Missions, raids discrets, sièges, intrigues, duels, votes du Landsraad.",
 [(V,"Le front, les missions, les duels, l'intrigue"),(V,"Un siège de ta base, gagné et perdu"),
  (D,"Le réglage du siège selon le nombre de tes gardes"),(C,"La grande bataille avec de vrais joueurs")]),
("histoire","En parallèle","L'histoire de ta Maison","bene","house-quests-1","Le chapitre des Atréides dans le livre de quêtes",
 "Chaque Maison a sa propre histoire : 24 à 29 quêtes, avec ses personnages.",
 [(V,"Les six chapitres sont écrits et dans le jeu"),(C,"Une histoire jouée du début à la fin par une vraie personne")]),
("finale","Fin du premier acte","La bataille finale","harkonnen","harkonnen-warden-1","Le gardien harkonnen",
 "L'histoire de ta Maison est finie et tu as voyagé : tu affrontes le dernier ennemi et le désert te juge.",
 [(V,"Le gardien et la dernière bataille"),(C,"La fin jouée à plusieurs")]),
("ages","Après la victoire","Six ages, puis un nouveau cycle","fremen","green-arrakis-1","De la mousse descend une dune depuis les premiers arbres",
 "Le monde avance : Dune, Messie, Régence, Empereur-Dieu, Hérétiques, Chapitre. Arrakis verdit, puis meurt. À la fin, le groupe vote ce qu'il garde et recommence.",
 [(V,"Les six âges et leurs conseils, essayés un par un"),(C,"Les six âges à la suite, dans la même partie")]),
]

DECIDED=["Pour la soirée, tout le monde prend la même Maison.","La difficulté est la même seul ou à plusieurs.",
"Une colonie est attaquée seulement quand elle a des gardes, et après une alerte.","La colonie et une grande armée sont obligatoires pour finir.",
"On peut payer en solaris pour aller plus vite.","Les joueurs passent par des personnages et des boutons, pas par des commandes.",
"Il y a des villages sur chaque planète, et six Maisons finies.","Le but est de 200 heures entre amis, sans pouvoir finir en courant."]

# (id, group, question, why it is asked, [answers], index of the answer we would pick or None, several answers allowed)
Q=[
("A1","La soirée","Vous serez combien ?","Cela règle le serveur et la taille des combats.",["2","3","4","5 ou plus"],None,0),
("A2","La soirée","Quelle Maison pour tout le monde ?","Atréides est la plus facile. Fremen est très difficile.",["Atréides","Harkonnen","Corrino","Fremen","Contrebandiers","Bene Gesserit"],0,0),
("A3","La soirée","La soirée dure combien de temps ?","En une soirée on voit le début, pas la guerre. Si tu veux tout montrer, il faut une partie déjà avancée.",["2 à 3 heures","4 à 6 heures","Tout un week-end"],None,0),
("A4","La soirée","On joue quoi ce soir-là ?","",["Une partie neuve depuis le serment","Une partie préparée avec une ville déjà debout","Le début, puis un saut vers une bataille"],0,0),
("A5","La soirée","Quel jour ?","Écris la date dans la case. J'arrête d'ajouter du contenu quelques jours avant, pour ne faire que des corrections.",[],None,0),

("B1","Le début","On commence où ?","Aujourd'hui quatre Maisons commencent sur leur planète, puis partent vers Arrakis.",["Sur la planète de la Maison, comme maintenant","Directement sur Arrakis","On laisse le joueur choisir"],0,0),
("B2","Le début","La soif et la chaleur, au début ?","",["Dures : on doit avoir peur de mourir","Moyennes : gênantes, mais on apprend","Douces la première heure, puis dures"],2,0),
("B3","Le début","Combien de temps avant d'avoir une vraie ville ?","",["Le premier soir","Après 5 à 10 heures","Après 20 heures"],1,0),
("B4","Le début","On guide le joueur comment ?","",["Le livre de quêtes dit toujours quoi faire","Un but clair, le reste à découvrir","Presque rien, il explore"],1,0),

("C1","Colonie et machines","Une colonie pour le groupe, ou une chacun ?","Une seule va plus vite. Une chacun donne plus de choses à défendre.",["Une seule pour le groupe","Une par joueur","Une grande, puis des avant-postes"],2,0),
("C2","Colonie et machines","Create a quelle place ?","",["Obligatoire pour avancer","Utile, mais un autre chemin existe toujours","Seulement pour ceux qui aiment"],1,0),
("C3","Colonie et machines","Les habitants doivent faire quoi de plus ?","Tu peux en cocher plusieurs.",["Parler et avoir des besoins","Se battre avec nous","Faire des fêtes et des événements","Se plaindre, voler, trahir"],None,1),
("C4","Colonie et machines","Les cinq niveaux d'armure s'obtiennent comment ?","",["On les fabrique","On les gagne par le grade dans la Maison","Les deux : le grade ouvre, on fabrique"],2,0),

("D1","Guerre","Une grande armée, c'est combien d'hommes pour un joueur ?","Aujourd'hui : 9 hommes menés, 12 par camp sur un front. Plus il y en a, plus le serveur souffre.",["Une dizaine","Une vingtaine","Une cinquantaine","Plus de cent, pour les grandes batailles"],1,0),
("D2","Guerre","On est attaqué tous les combien ?","Un jour du jeu dure 20 minutes.",["Chaque nuit ou presque","Tous les 3 à 5 jours","Rarement, mais c'est un événement"],1,0),
("D3","Guerre","Si on perd un siège, on perd quoi ?","",["De l'argent et des ressources","Des bâtiments abîmés, à réparer","La ville peut être prise, et il faut la reprendre"],1,0),
("D4","Guerre","Prendre des villages, c'est quoi ?","",["Un des grands buts de la partie","Un bonus pour ceux qui veulent","Seulement par la parole, sans guerre"],0,0),
("D5","Guerre","Les amis peuvent-ils se battre entre eux ?","Aujourd'hui le jeu est fait pour jouer ensemble.",["Non, jamais","Seulement dans un duel accepté","Oui, avec des Maisons ennemies, plus tard"],1,0),
("D6","Guerre","Les défenses de la ville, on veut lesquelles ?","Tu peux en cocher plusieurs.",["Radar et alerte","Canons contre les vaisseaux","Bouclier de ville","Communications entre les villes"],None,1),

("E1","Désert et voyages","Le ver, on le voit souvent ?","",["À chaque sortie sur le sable","Une sortie sur trois environ","Rare, mais presque toujours mortel"],1,0),
("E2","Désert et voyages","Le premier ornithoptère arrive quand ?","",["Vers 5 heures de jeu","Vers 15 heures","Après 30 heures, comme une vraie récompense"],1,0),
("E3","Désert et voyages","Les autres planètes servent à quoi ?","Tu peux en cocher plusieurs.",["Chercher une ressource introuvable ailleurs","Faire la guerre chez l'ennemi","Faire du commerce","Avoir une deuxième base"],None,1),

("F1","Mort","Quand on meurt, les affaires restent dans une tombe. Et après ?","La tombe est codée, pas encore vue dans une vraie partie.",["Elle attend pour toujours","Elle disparaît après quelques jours du jeu","Des pillards peuvent la vider"],0,0),
("F2","Mort","Mourir coûte autre chose ?","",["Non, retrouver sa tombe suffit","Un peu d'eau ou d'argent","De la réputation ou un grade"],0,0),
("F3","Mort","Le marchand ou un ami peut rapporter la tombe ?","Ce n'est pas codé : aujourd'hui, toi ou un équipier devez y aller.",["Oui, contre de l'argent","Un ami seulement","Non, il faut y retourner"],0,0),

("G1","Durée et fin","Les 200 heures, c'est quoi ?","Par le calcul, tout faire seul prend 125 à 167 heures aujourd'hui. Aucun vrai joueur n'a été chronométré.",["Une seule longue partie","Deux parties avec deux Maisons","Peu importe, tant qu'on s'amuse"],1,0),
("G2","Durée et fin","On a gagné quand ?","",["Le dernier ennemi est battu","Notre Maison tient Arrakis","On finit les six âges","On décide nous-mêmes"],1,0),
("G3","Durée et fin","Les âges 2 à 6, on en fait quoi ?","C'est beaucoup de contenu, peu testé.",["On garde les six","On garde les trois premiers et on les soigne","On s'arrête à la victoire pour l'instant"],1,0),

("H1","La vision","Le pack, c'est d'abord quoi ?","C'est la question la plus importante : elle tranche toutes les autres.",["Survivre dans le désert","Construire une ville","Faire la guerre","Vivre l'histoire de Dune"],None,0),
("H2","La vision","Il y a beaucoup de systèmes. On fait quoi ?","Il y a 68 lots ouverts et plusieurs compteurs : argent, réputation, grade, influence, tribut.",["On garde tout, mais on l'ouvre plus lentement","On coupe ce qui sert peu","On ajoute encore"],0,0),
("H3","La vision","Qu'est-ce qu'on coupe en premier ?","Tu peux en cocher plusieurs, ou aucun.",["Poison et goûteur","Parts de la CHOAM et votes","Duels et arène","Pouvoirs et grandes écoles","Commandes de bâtiments à dessiner"],None,1),
("H4","La vision","Le pack est fait pour qui ?","",["Nous et nos amis","Les fans de Dune","Tous les joueurs de Minecraft"],1,0),
("H5","La vision","La prochaine grosse chose à faire ?","",["Finir et corriger ce qui existe","Les armures et la vie en ville","Les défenses et les batailles","Une nouvelle planète ou une nouvelle histoire"],0,0),
("H6","La vision","Ton meilleur moment rêvé dans ce jeu ?","Raconte une scène. C'est souvent la réponse la plus utile.",[],None,0),
]

CSS='''<style>
.path{list-style:none;margin:0;padding:0;position:relative}
.path::before{content:"";position:absolute;left:21px;top:20px;bottom:20px;width:6px;background:var(--bronze);border:solid #000;border-width:0 1px}
.path>li{position:relative;padding:0 0 28px 68px}
.num{position:absolute;left:0;top:18px;width:48px;height:48px;display:grid;place-items:center;background:var(--basalt);border:2px solid var(--c);color:var(--c);font:20px/1 var(--title)}
.step{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,7fr);gap:24px;align-items:start}
.step .z{display:block;border:2px solid var(--bronze)}
.step img{width:100%;aspect-ratio:16/9;object-fit:cover}
.when{color:var(--dim);margin:0 0 2px}
.marks{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.marks li{display:grid;grid-template-columns:18px 1fr;gap:10px;line-height:1.3}
.marks i,.key i{width:16px;height:16px;border:2px solid;margin-top:6px;display:inline-block}
.vu{color:var(--atreides)}.code{color:var(--corrino)}.faire{color:var(--harkonnen)}
i.vu{background:currentColor}i.code{background:linear-gradient(0deg,currentColor 50%,transparent 50%)}
.marks span{color:var(--bone)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.key{display:flex;flex-wrap:wrap;gap:8px 28px;justify-content:center;margin:0 0 32px;padding:0;list-style:none}
.key i{margin:0 10px 0 0;vertical-align:-2px}
.group{margin:44px 0 16px;color:var(--sand);font-size:24px}
.qs{display:grid;gap:20px}
fieldset{margin:0;min-width:0}
.q legend{float:left;width:100%;padding:0;font-size:26px;line-height:1.25;color:var(--sand)}
.q legend+*{clear:both}
.q .note{margin:4px 0 12px}
.opts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}
.opts label{display:grid;grid-template-columns:22px 1fr;gap:12px;align-items:start;background:var(--slab);border:2px solid #53443a;padding:9px 12px;cursor:pointer;line-height:1.3}
.opts label:hover{border-color:var(--sand)}
.opts label:has(input:checked){border-color:var(--sand);background:#3a302c}
.opts label:has(input:focus-visible){outline:2px solid var(--fremen);outline-offset:2px}
.opts input{appearance:none;width:18px;height:18px;margin:5px 0 0;border:2px solid var(--sand);background:var(--night);outline:0;cursor:pointer}
.opts input:checked{background:var(--sand);box-shadow:inset 0 0 0 3px var(--night)}
.opts small{display:block;font-size:19px;color:var(--dim)}
textarea,.q input[type=text],.who input{width:100%;font:inherit;color:var(--bone);background:var(--night);border:2px solid #53443a;padding:8px 12px}
textarea{resize:vertical}
::placeholder{color:var(--dim);opacity:1}
.friend{margin:12px 0 0;padding:8px 12px;border-left:6px solid var(--fremen);background:var(--basalt)}
.friend.same{border-color:var(--atreides)}.friend.diff{border-color:var(--harkonnen)}
.dock{position:sticky;bottom:0;z-index:5;background:var(--basalt);border-top:2px solid var(--bronze);padding:10px 0;margin-top:32px}
.dock .wrap{display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center;justify-content:space-between}
.dock .btn,.who .btn{font:inherit;cursor:pointer}
.dock p{margin:0}
.who{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.who .btn{margin-top:12px}
ul.done{margin:0;padding-left:22px;columns:2;column-gap:40px}
ul.done li{break-inside:avoid;margin-bottom:8px}
@media(max-width:760px){.step,.opts,.who{grid-template-columns:minmax(0,1fr)}ul.done{columns:1}
.path::before{left:15px}.path>li{padding-left:46px}.num{width:36px;height:36px;font-size:16px}.step{gap:14px}.dock .wrap{flex-wrap:nowrap;gap:12px}.dock p{line-height:1.15}.dock .btn{padding:9px 12px;white-space:nowrap}}
</style>
'''

JS='''<script>
(function(){
  var Q=__Q__, KEY='arrakis-parcours-1', box=document.getElementById('questions'), st={};
  try{st=JSON.parse(localStorage.getItem(KEY))||{}}catch(x){}
  var count=document.getElementById('count'), out=document.getElementById('out'), name=document.getElementById('name');
  function $(q){return document.getElementById('q-'+q.id)}
  function read(q){
    var f=$(q), a=[].map.call(f.querySelectorAll('.opts input:checked'),function(i){return +i.value});
    return {a:a,t:f.querySelector('.free').value.replace(/\\s+/g,' ').trim()};
  }
  function save(){
    var n=0, all={}; Q.forEach(function(q){var r=read(q); all[q.id]=r; if(r.a.length||r.t)n++});
    count.textContent=n+' réponse'+(n>1?'s':'')+' sur '+Q.length;
    try{localStorage.setItem(KEY,JSON.stringify({n:name.value,q:all}))}catch(x){}
    compare();
  }
  function words(q,r){return r.a.map(function(i){return q.o[i]}).filter(Boolean).concat(r.t?['« '+r.t+' »']:[]).join(' + ')}
  function text(){
    var L=['Arrakis Colonies, réponses de '+(name.value.trim()||'moi')];
    Q.forEach(function(q){var r=read(q); if(r.a.length||r.t)
      L.push(q.id+' ['+r.a.map(function(i){return i+1}).join(',')+'] '+q.q+' -> '+words(q,r))});
    return L.join('\\n');
  }
  function parse(s){
    var R={}; s.split(/\\r?\\n/).forEach(function(l){
      var m=l.match(/^\\s*([A-H]\\d)\\s*\\[([\\d,]*)\\].*?->\\s*(.*)$/); if(!m)return;
      var t=m[3].match(/« (.*) »/);
      R[m[1]]={a:m[2]?m[2].split(',').map(function(x){return x-1}):[],t:t?t[1]:''};
    }); return R;
  }
  function compare(){
    var s=document.getElementById('other').value, R=parse(s), same=0, diff=0, res=document.getElementById('result');
    Q.forEach(function(q){
      var p=$(q).querySelector('.friend'), o=R[q.id], me=read(q); p.hidden=!o; if(!o)return;
      var mine=me.a.length||me.t, eq=mine&&me.a.join()===o.a.join()&&(me.a.length>0||me.t===o.t);
      p.className='friend'+(mine?(eq?' same':' diff'):'');
      p.textContent=(mine?(eq?'Pareil. ':'Pas pareil. '):'')+'Ton ami : '+words(q,o);
      if(mine){if(eq)same++;else diff++}
    });
    res.textContent=!s.trim()?'':Object.keys(R).length?'Pareil : '+same+'. Pas pareil : '+diff+'. Regarde sous chaque question.':'Je ne reconnais pas ce texte. Colle tout le message copié par ton ami.';
  }
  if(st.n)name.value=st.n;
  Q.forEach(function(q){var r=(st.q||{})[q.id]; if(!r)return; var f=$(q);
    (r.a||[]).forEach(function(i){var x=f.querySelector('.opts input[value="'+i+'"]'); if(x)x.checked=true});
    f.querySelector('.free').value=r.t||'';
  });
  box.addEventListener('input',save); box.addEventListener('submit',function(x){x.preventDefault()});
  // a second click on a single choice takes it back
  box.addEventListener('click',function(x){var i=x.target; if(i.type!=='radio')return; if(i.dataset.on){i.checked=false;delete i.dataset.on;save();return}
    [].forEach.call(box.querySelectorAll('input[name="'+i.name+'"]'),function(o){delete o.dataset.on}); i.dataset.on=1});
  [].forEach.call(box.querySelectorAll('input[type=radio]:checked'),function(i){i.dataset.on=1});
  document.getElementById('copy').addEventListener('click',function(){
    var t=text(), b=this, old='Copier mes réponses'; out.value=t;
    function shown(){out.hidden=false;out.focus();out.select();b.textContent='Copie le texte affiché';setTimeout(function(){b.textContent=old},4000)}
    if(!navigator.clipboard)return shown();
    navigator.clipboard.writeText(t).then(function(){b.textContent='Copié';setTimeout(function(){b.textContent=old},2500)},shown);
  });
  save();
})();
</script>
'''

def page(head,nav,FOOT,pic):
    steps=""
    for n,(i,when,title,house,img,alt,what,marks) in enumerate(STEPS,1):
        full,im=pic(img,alt,True)
        li="".join(f'<li class="{s}"><i class="{s}" aria-hidden="true"></i><span><span class="sr">{STATE[s]} : </span>{e(t)}</span></li>' for s,t in marks)
        steps+=(f'<li id="{i}" class="{house}"><b class="num" aria-hidden="true">{n}</b><div class="panel"><div class="step"><a class="z" href="{full}">{im}</a>'
            f'<div><p class="when">{e(when)}</p><h3>{e(title)}</h3><p>{e(what)}</p><ul class="marks">{li}</ul></div></div></div></li>\n')
    qs="";last=None
    for i,g,q,why,opts,best,many in Q:
        if g!=last:
            qs+=("</div>\n" if last else "")+f'<h3 class="group">{e(g)}</h3><div class="qs">\n'; last=g
        o="".join(f'<label><input type="{"checkbox" if many else "radio"}" name="{i}" value="{k}"><span>{e(t)}{"<small>Mon avis</small>" if k==best else ""}</span></label>' for k,t in enumerate(opts))
        qs+=(f'<fieldset class="q panel" id="q-{i}"><legend>{i}. {e(q)}</legend>{f"""<p class="note">{e(why)}</p>""" if why else ""}'
            f'{f"""<div class="opts">{o}</div>""" if opts else ""}'
            f'<input class="free" type="text" maxlength="600" aria-label="{"Précision" if opts else "Réponse"} pour {i}" placeholder="{"Autre idée ou précision" if opts else "Ta réponse"}"><p class="friend" hidden></p></fieldset>\n')
    qs+="</div>"
    data=json.dumps([dict(id=x[0],q=x[2],o=x[4]) for x in Q],ensure_ascii=False).replace("<","\\u003c")
    key="".join(f'<li><i class="{s}" aria-hidden="true"></i>{t}</li>' for s,t in STATE.items())
    t=head("Le parcours d'une nouvelle partie - Arrakis Colonies","Les étapes d'une nouvelle partie dans l'ordre, ce qui est codé, et les questions ouvertes sur la vision du modpack.","parcours.html",
        '<meta name="robots" content="noindex">\n'+CSS)+nav(False,"")+f'''<main id="main">
<div class="wrap day"><div class="head"><h1>Une nouvelle partie</h1><span class="relief"></span>
<p>Les {len(STEPS)} étapes dans l'ordre où on les rencontre, avec ce qui est codé. Ensuite, {len(Q)} questions pour décider ensemble où va le modpack.</p></div>
<div class="btns" style="justify-content:center;margin-bottom:32px"><a class="btn main" href="#vision">Aller aux questions</a></div>
<ul class="key">{key}</ul>
<ol class="path">
{steps}</ol>
<p class="center note">« Vu en jeu » veut dire : essayé par notre testeur, souvent seul, parfois avec l'aide de commandes. Presque rien n'a encore été joué par un vrai groupe d'amis.</p>
</div>
<section class="wrap day" id="vision"><div class="head"><h2>Les questions</h2><span class="relief"></span>
<p>Répondez chacun de votre côté, puis comparez. Vos réponses restent sur votre appareil : rien n'est envoyé tant que vous ne copiez pas le texte.</p></div>
<div class="panel"><h3>Choix pris</h3><ul class="done">{"".join(f"<li>{e(x)}</li>" for x in DECIDED)}</ul></div>
<form id="questions" autocomplete="off">
<div class="who gap"><div class="panel"><h3>1. Toi</h3><label for="name">Un surnom, pour savoir qui répond</label><input id="name" type="text" maxlength="40"></div>
<div class="panel"><h3>2. Ton ami</h3><label for="other">Colle ici les réponses qu'il a copiées</label><textarea id="other" rows="2"></textarea><p id="result" class="note" role="status"></p></div></div>
{qs}
<textarea id="out" class="gap" rows="8" readonly hidden aria-label="Tes réponses à copier"></textarea>
</form></section>
<div class="dock"><div class="wrap"><p id="count" role="status"></p><button class="btn main" id="copy" type="button">Copier mes réponses</button></div></div>
</main>
'''+JS.replace("__Q__",data)+FOOT
    return t.replace('<html lang="en">','<html lang="fr">',1)
