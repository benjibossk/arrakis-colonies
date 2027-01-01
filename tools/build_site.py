"""Builds the public site (docs/index.html, showcase.html, minecraft-dune-modpack.html, parcours.html, sitemap.xml) from
tools/site_showcase.json and tools/site_videos.json.

  python tools/build_site.py                                       rebuild the pages
  python tools/build_site.py add DATE SLUG "TITLE" "TEXT" PIC=ALT...  add a showcase entry (pictures resized to webp), then rebuild

Pictures must show no player name and no chat.
"""
import json,html,itertools,datetime,os,sys
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__))
D=HERE+"/../docs/"
META=HERE+"/site_showcase.json"
M=json.load(open(META,encoding="utf8"))
if len(sys.argv)>6 and sys.argv[1]=="add":
    date,slug,title,text=sys.argv[2:6]; img=[]
    for i,a in enumerate(sys.argv[6:],1):
        path,alt=a.split("=",1); n=f"{date}-{slug}-{i}"; im=Image.open(path).convert("RGB"); im.thumbnail((1600,1600))
        t=im.copy(); t.thumbnail((640,640)); im.save(f"{D}img/showcase/{n}.webp",quality=80); t.save(f"{D}img/showcase/{n}-s.webp",quality=78)
        img.append([n,*im.size,*t.size,alt])
    M=[p for p in M if (p["date"],p["slug"])!=(date,slug)]
    M.insert(next((i for i,p in enumerate(M) if p["date"]<=date),len(M)),dict(date=date,slug=slug,title=title,text=text,img=img))
    json.dump(M,open(META,"w",encoding="utf8",newline="\n"),ensure_ascii=False,indent=1)
elif len(sys.argv)>1: sys.exit(__doc__)
IM={i[0]:i for p in M for i in p["img"]}
for k in list(IM): IM[k[11:]]=IM[k]
e=lambda s:html.escape(s,quote=True)
R="https://github.com/benjibossk/arrakis-colonies"
DC="https://discord.gg/n4HpGjGFJe"
SITE="https://benjibossk.github.io/arrakis-colonies/"
YT="https://www.youtube.com/@arrakiscolonies"
IG="https://www.instagram.com/arrakiscolonies/"
CF="https://www.curseforge.com/minecraft/modpacks/arrakis-colonies"   # the CurseForge page of the pack: the links and the structured data follow
V=json.load(open(HERE+"/site_videos.json",encoding="utf8"))   # our YouTube videos
def longd(d):
    x=datetime.date.fromisoformat(d); return f"{x:%B} {x.day}, {x.year}"
def pic(n,alt,thumb=False,eager=False):
    """img tag for a showcase name or a ui file"""
    if n.startswith("ui/"):
        f="img/"+n; w,h=Image.open(D+f).size; full=f
    else:
        n,w,h,tw,th,_c=IM[n]; full=f"img/showcase/{n}.webp"; f=full
        if thumb: f=f"img/showcase/{n}-s.webp"; w,h=tw,th
    lz="" if eager else ' loading="lazy"'
    return full,f'<img src="{f}" width="{w}" height="{h}" alt="{e(alt)}"{lz}>'
def shot(n,alt,cap,cls="",thumb=False):
    full,i=pic(n,alt,thumb)
    return f'<figure class="shot {cls}"><a class="z" href="{full}">{i}</a><figcaption>{cap}</figcaption></figure>'
def ld(*things):
    """structured data for the search engines; nothing in it that the page does not say"""
    t=json.dumps({"@context":"https://schema.org","@graph":list(things)},ensure_ascii=False).replace("<","\\u003c")
    return f'<script type="application/ld+json">{t}</script>\n'
def ldgame():
    return {"@type":"VideoGame","name":"Arrakis Colonies","url":SITE,"description":"Unofficial Dune fan modpack for Minecraft 1.21.1 (NeoForge), in early beta.",
        "image":SITE+"curseforge/img/header.jpg","gamePlatform":"Minecraft Java Edition","playMode":["SinglePlayer","CoOp"],"isAccessibleForFree":True,
        "sameAs":[x for x in (CF,YT,IG,R) if x]}
def ldvideo(v):
    return {"@type":"VideoObject","name":v["title"],"description":v["text"],"thumbnailUrl":f"{SITE}img/videos/{v['id']}.webp","uploadDate":v["date"],
        "duration":f"PT{v['sec']}S","url":f"https://www.youtube.com/shorts/{v['id']}","embedUrl":f"https://www.youtube.com/embed/{v['id']}"}
def video(v):
    w,h=v["size"]; u=f"https://www.youtube.com/shorts/{v['id']}"
    return f'''<figure class="shot video"><a href="{u}"><img src="img/videos/{v["id"]}.webp" width="{w}" height="{h}" loading="lazy" alt="Video: {e(v["title"])}"></a><figcaption><strong><a href="{u}">{e(v["title"])}</a></strong><br>{e(v["text"])}</figcaption></figure>'''
def head(title,desc,page,data=""):
    u=SITE
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="theme-color" content="#181414">
<meta property="og:type" content="website">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{u}{page}">
<meta property="og:image" content="{u}curseforge/img/header.jpg">
<link rel="canonical" href="{u}{page}">
{data}<link rel="icon" href="curseforge/logo.png">
<link rel="preload" href="fonts/arrakis-title.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="site.css">
<script src="site.js" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to the content</a>
'''
def nav(home,here="Showcase"):
    b="" if home else "./"
    cur='' if home else ' aria-current="page"'
    L=[("Houses",b+"#houses"),("Worlds",b+"#worlds"),("War",b+"#war"),("Colonies",b+"#colonies"),("Showcase","showcase.html"),("Videos","minecraft-dune-modpack.html"),("Progress",b+"#progress"),("Take part",b+"#join")]
    li="".join(f'<li><a href="{h}"{cur if t==here else ""}>{t}</a></li>' for t,h in L)
    return f'''<nav class="top" aria-label="Main"><div class="wrap">
<a class="brand" href="./">ARRAKIS <b>COLONIES</b></a>
<button class="menu btn" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
<ul id="nav">{li}</ul>
</div></nav>
'''
BOX='''<dialog id="box" aria-label="Enlarged picture">
<div class="bar"><span><button class="btn prev" type="button">Previous</button> <button class="btn next" type="button">Next</button></span><button class="btn close" type="button">Close</button></div>
<div class="pic"><img src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" alt=""></div>
<p></p>
</dialog>
'''
FOOT=f'''<footer><div class="wrap">
<p><strong>Unofficial fan project.</strong> Not affiliated with, endorsed by or sponsored by Herbert Properties, Legendary Entertainment or any other rights holder of Dune.</p>
<p>NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.</p>
<p>The pack is built on the work of many mod authors, including DuneCraft, MineColonies and Create. See the <a href="{R}/blob/main/pack/licenses/THIRD-PARTY.txt">full credits and licences</a>. Body font: Jersey 20, under the <a href="fonts/OFL-Jersey20.txt">SIL Open Font License</a>.</p>
</div></footer>
{BOX}</body>
</html>
'''
def H(t,p,id_=None,tag="h2"):
    return f'<div class="head"><{tag}>{t}</{tag}><span class="relief"></span><p>{p}</p></div>'
houses=[
("atreides","Atreides","Caladan","Easy",1,"Unite the desert behind the Duke.","The heat weighs a little less on you."),
("harkonnen","Harkonnen","Giedi Prime","Normal",2,"Buy the throne with spice.","Two more hearts, but heat and thirst come faster."),
("corrino","Corrino","Kaitain","Normal",2,"No House outgrows the throne.","Half the tribute, and a fine instead of soldiers if you miss it."),
("smugglers","Smugglers","Arrakis","Hard",3,"Own the trade the Guild does not see.","Cheaper caravans and a lighter step on the sand."),
("bene","Bene Gesserit","Wallach IX","Hard",3,"A sister beside every ruler.","Heat is easier to bear, with two hearts fewer."),
("fremen","Fremen","Arrakis","Very hard",4,"Make Arrakis green.","The desert spares you most. The tribute is higher and metal costs more."),
]
hs="".join(f'''<article class="house panel {c}"><img src="img/ui/cloth-{c}.png" width="77" height="158" alt="" loading="lazy"><div>
<h3>{n}</h3><div class="pips">{"".join('<i class="on"></i>' if k<p else "<i></i>" for k in range(5))}<span>{d}</span></div>
<p>{aim}</p><p>Starts on {w}.</p><p class="perk">{pk}</p></div></article>
''' for c,n,w,d,p,aim,pk in houses)
worlds="".join(shot(n,a,f"<strong>{t}</strong><br>{c}","crop",True) for n,a,t,c in [
("four-landscapes-2","The green coast of Caladan","Caladan","Sea, rain and the old home of the Atreides"),
("four-landscapes-4","The dark industrial ground of Giedi Prime","Giedi Prime","Harkonnen industry and the arena"),
("four-landscapes-5","The gardens of Kaitain","Kaitain","The Emperor's court and its banquets"),
("wallach-domes-1","The domes of the Bene Gesserit on Wallach IX","Wallach IX","The school of the Bene Gesserit"),
("ui/salusa.webp","The landscape of Salusa Secundus","Salusa Secundus","The prison world of the Sardaukar"),
("battle-of-enfeil-1","The battlefield of Enfeil","Enfeil","A late battle, won so far by one player only")])
styles="".join(shot(n,"Colony buildings in the style: "+c,c,"crop",True) for n,c in [
("style-atreides-1","Atreides of Arrakis"),("style-caladan-3","Atreides of Caladan"),("style-harkonnen-3","Harkonnen"),("style-corrino-3","Corrino"),
("style-fremen-3","Fremen sietch"),("style-smugglers-3","Smugglers' canyon"),("style-bene-gesserit-3","Bene Gesserit"),("style-emperor-paul-1","Arrakeen of Emperor Paul")])
latest="".join(f'''<article class="panel card"><a href="showcase.html#{p["slug"]}">{pic(p["img"][0][0],p["img"][0][5],True)[1]}<h3>{e(p["title"])}</h3><time datetime="{p["date"]}">{longd(p["date"])}</time></a></article>
''' for p in M[:6])
steps=["Survive the heat and the thirst","Found a colony","Gather spice","Pay the tribute and trade","Unlock new crafts","Defend what you built","Build your craft","Reach a new world","Play the story of your House","Come back to a larger colony"]
np,ni=len(M),sum(len(p["img"]) for p in M)
index=head("Arrakis Colonies: a Dune modpack for Minecraft 1.21.1","Found a colony on Arrakis, swear to one of six Houses, build ships and travel seven worlds. An unofficial Dune fan modpack for Minecraft 1.21.1, in early beta.","",ld(ldgame()))+nav(True)+f'''<main id="main">
<header class="hero"><div class="wrap"><div class="panel">
<h1><span>ARRAKIS</span><span>COLONIES</span></h1><span class="relief"></span>
<p class="lead">Found a colony, build, travel the worlds.</p>
<div class="cloths" aria-hidden="true">{"".join(f'<img src="img/ui/cloth-{h[0]}.png" width="77" height="158" alt="">' for h in houses)}</div>
<p class="note">An unofficial Dune fan modpack for Minecraft. Early beta: there is no public download yet.</p>
<div class="btns"><a class="btn main" href="showcase.html">See the showcase</a><a class="btn" href="{DC}">Discord</a><a class="btn" href="{R}">GitHub</a></div>
</div></div></header>

<section class="band"><div class="wrap intro">
<div class="panel"><h3>A survival game that becomes a colony</h3>
<p>You arrive on Arrakis with a guide book, little water and a desert that listens to your steps. You find shade, then people, then spice.</p>
<p>From there you choose: raise a town with MineColonies, serve one of six Houses, trade behind the Emperor's back, or build a ship and leave.</p>
<p>The quest book has 22 chapters and 186 quests, with a story for each House, in 11 languages.</p>
<p><a href="{R}/blob/main/docs/PLAYER_GUIDE.md">Read the player guide</a></p></div>
<div class="panel"><h3>How a game goes</h3><ol class="steps">{"".join(f"<li>{s}</li>" for s in steps)}</ol></div>
</div></section>

<section class="band bg-giedi" id="houses"><div class="wrap">
{H("Choose a House","Each one starts elsewhere, wants something else from the war and changes how you survive.")}
<div class="houses">{hs}</div>
<div class="wide">{shot("ui/outfits.webp","Seven player outfits side by side, in full volume","What the soldiers of a House wear, you can wear too.")}</div>
</div></section>

<section class="band bg-arrakis" id="worlds"><div class="wrap">
{H("Seven worlds","Only the Spacing Guild crosses space, for solari or spice. Your own craft stay on the planet where they fly.")}
<div class="grid c3">{shot("four-landscapes-1","The open desert of Arrakis","<strong>Arrakis</strong><br>Where the spice is, and where everyone comes to take it","full crop")}{worlds}</div>
</div></section>

<section class="band" id="worm"><div class="wrap">
{H("Shai-Hulud","Walk without rhythm. Vibrations draw the worms.")}
<div class="split flip">{shot("shai-hulud-1",IM["shai-hulud-1"][5],"The worm, rebuilt from scratch")}
<div class="panel"><h3>Four sizes, one appetite</h3><p>Worms come to steps, machines and harvesters. They attack what stands on the sand, not what flies above it.</p>
<p>With maker hooks you can climb one and ride it standing.</p><p class="note">Still to be tested: shields on open sand, and several giant worms at once.</p></div></div>
</div></section>

<section class="band" id="ships"><div class="wrap">
{H("Ships and machines","A kit unfolds into a craft that flies or drives, then folds back into your bag.")}
<div class="split flip">{shot("first-flight-2",IM["first-flight-2"][5],"A walkable ship in flight")}{shot("ornithopter-tails-1",IM["ornithopter-tails-1"][5],"Scout, assault and transport ornithopters")}</div>
<div class="gap">{shot("eighteen-ships-1",IM["eighteen-ships-1"][5],"Eighteen models, from the ornithopter to the House frigates")}</div>
<p class="center note">Carryall, harvester and crawler are in the pack too. Walking on the deck of a moving ship has only been checked with one player.</p>
</div></section>

<section class="band bg-arrakeen" id="war"><div class="wrap">
{H("War, trade and intrigue","Each in-game day your House gives an order. Obey it, or sell it to a rival.")}
<div class="split"><div class="panel"><h3>More than battles</h3>
<p>The Emperor wants his tribute. CHOAM shares and Landsraad votes can be bought. Spice prices follow the war, and a board shows who holds the six worlds. Kanly has rules, and so do ritual duels.</p>
<p>Watch for poison with a snooper, take smuggling contracts, and mind the Truthsayer when you lie. Officers can be taken alive, and Giedi Prime has an arena.</p></div>
{shot("war-of-the-houses-1",IM["war-of-the-houses-1"][5],"The war of the Houses")}</div>
<div class="grid c3 gap">{shot("sardaukar-ranks-2",IM["sardaukar-ranks-2"][5],"The Sardaukar of the Emperor","crop",True)}{shot("carthag-1",IM["carthag-1"][5],"Carthag, the Harkonnen city","crop",True)}{shot("war-of-the-houses-2",IM["war-of-the-houses-2"][5],"A Harkonnen patrol","crop",True)}</div>
<div class="panel gap"><h3>Late in the game</h3><p>Make Arrakis green, use the family atomics, live through the night Arrakeen falls, drink the water of life, face the Jihad and the Tleilaxu, and fight for Enfeil.</p></div>
</div></section>

<section class="band bg-wallach" id="colonies"><div class="wrap">
{H("Colonies in eight styles","Your builders raise the plans of your House. The Arrakeen of Emperor Paul is for the end of the game.")}
<div class="grid c4">{styles}</div>
</div></section>

<section class="band" id="latest"><div class="wrap">
{H("Latest from the showcase",f"What we posted most recently. The full showcase has {np} entries and {ni} pictures.")}
<div class="grid c3">{latest}</div>
<p class="center"><a class="btn main" href="showcase.html">See the showcase</a></p>
</div></section>

<section class="band" id="progress"><div class="wrap">
{H("Where the project stands","Early beta for Minecraft 1.21.1 with NeoForge. Plan for about 8 GB of memory.")}
<div class="status">
<div class="panel atreides"><h3>In the pack</h3><ul><li>Six Houses, seven worlds, eight colony styles</li><li>Worms, ships and machines from our own mods</li><li>Tribute, House war, trade and duels</li><li>22 quest chapters and the late game</li><li>The war story: House leaders, fronts, six kinds of front, shared missions, a great battle, raids, digs, contracts, commissions and six ages</li><li>A carryall that lifts a harvester, four great schools, spice prices that follow the war</li></ul></div>
<div class="panel corrino"><h3>In the pack, lightly tested</h3><ul><li>Checked by hand by one person, and with four simulated players</li><li>No session with two real players yet</li><li>Gamepad support never tried with a real gamepad</li><li>Enfeil and walking on moving ships: one player only</li><li>Carryall delivery to a far port: not tested</li><li>War story: played by one test client</li></ul></div>
<div class="panel fremen"><h3>Not played yet</h3><ul><li>The colony war with a real colony</li><li>A raid from start to end on a fort</li><li>A harvest front</li></ul></div>
<div class="panel harkonnen"><h3>Not done</h3><ul><li>A CurseForge release as recent as the project: the published one is older than what is shown here</li><li>Balanced quest costs and pace</li><li>Translations other than French read by native speakers</li><li>Art by real artists</li></ul></div>
</div></div></section>

<section class="band" id="join"><div class="wrap">
{H("Take part","Say what you like to make and we will find you a task. No GitHub experience needed.")}
<div class="grid c2">
<div class="panel"><h3>Help build it</h3><p>We are looking above all for real artists, designers and mappers. Much of the art is made with AI tools for now, and we want to replace it.</p><p>Modellers, builders, testers, writers, translators and developers are welcome too.</p>
<div class="btns"><a class="btn main" href="{DC}">Join the Discord</a><a class="btn" href="{R}/blob/main/CONTRIBUTING.md">How to contribute</a><a class="btn" href="{R}/issues">Open tasks</a></div></div>
<div class="panel"><h3>Follow and talk</h3><p>News and pictures come out on Discord first. Ideas and questions can also go in the GitHub discussions, and all the source is on GitHub.</p><p>Our code is under GPL-3.0 and our own assets under CC BY-SA 4.0.</p>
<div class="btns"><a class="btn" href="{R}/discussions">Discussions</a><a class="btn" href="{R}">GitHub</a></div></div>
</div></div></section>
</main>
'''+FOOT
days=[(d,list(g)) for d,g in itertools.groupby(M,key=lambda p:p["date"])]
body=""
first=True
for d,g in days:
    body+=f'<section class="day" id="d{d}"><h2>{longd(d)}</h2><span class="relief"></span>\n'
    for p in g:
        a=p["img"][0]
        full,i=pic(a[0],a[5],eager=first); first=False
        th="".join('<a class="z" href="%s">%s</a>'%pic(x[0],x[5],True) for x in p["img"][1:])
        body+=f'<article class="post panel" id="{p["slug"]}"><div class="in"><a class="z main" href="{full}">{i}</a><div><h3>{e(p["title"])}</h3><p>{e(p["text"])}</p>{f"""<div class="thumbs">{th}</div>""" if th else ""}</div></div></article>\n'
    body+="</section>\n"
show=head("Showcase - Arrakis Colonies",f"Everything shown so far of Arrakis Colonies, newest first: {np} entries and {ni} pictures.","showcase.html")+nav(False)+f'''<main id="main" class="wrap end">
<div class="day">{H("Showcase","Everything we have shown so far, newest first. Each entry describes the game on the day it was posted, and some things have changed since. Select a picture to enlarge it.",tag="h1")}
<div class="days">{"".join(f'<a class="btn" href="#d{d}">{longd(d).split(",")[0]} ({len(g)})</a>' for d,g in days)}</div></div>
{body}</main>
'''+FOOT
get=(f'<p>The pack is free on <a href="{CF}">CurseForge</a>: install it from the CurseForge app, then press Play.</p>' if CF else
    f'<p>The pack is free. Its CurseForge page is waiting for approval; until then it can only be built from source, as the <a href="{R}/blob/main/docs/INSTALL.md">install guide</a> explains.</p>')
seek=head("Minecraft Dune modpack: sandworms, spice and six Houses - Arrakis Colonies","A free Dune modpack for Minecraft 1.21.1: giant sandworms to ride, spice, ornithopters, six Houses and MineColonies towns. Watch the videos and see how to play.",
"minecraft-dune-modpack.html",ld(ldgame(),*map(ldvideo,V)))+nav(False,"Videos")+f'''<main id="main" class="wrap end">
<div class="day">{H("A Dune modpack for Minecraft","Arrakis Colonies puts the desert planet into Minecraft 1.21.1: heat, thirst, spice and the worm, alone or with friends.",tag="h1")}
<div class="grid c3">{"".join(map(video,V))}</div>
<p class="center note gap">Scenes staged for the camera and filmed in the modpack. More on <a href="{YT}">our YouTube channel</a> and <a href="{IG}">Instagram</a>.</p></div>
<div class="day"><div class="grid c3">
<div class="panel"><h3>What is in it</h3><p>Giant sandworms that hear your steps and can be ridden, spice harvesters, ornithopters and walkable ships, water discipline and stillsuits.</p><p>Seven worlds, from Arrakis to Caladan and Giedi Prime.</p></div>
<div class="panel"><h3>What you do</h3><p>Swear to one of six Houses, raise a town with MineColonies, build machines with Create, gather an army and fight for the planet.</p><p><a href="./#houses">Compare the Houses</a></p></div>
<div class="panel"><h3>How to play</h3>{get}<p>It is an early beta for Minecraft Java Edition with NeoForge. News and help are on <a href="{DC}">Discord</a>.</p></div>
</div></div></main>
'''+FOOT
last=max(p["date"] for p in M)
smap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+"".join(f"<url><loc>{SITE}{n}</loc><lastmod>{d}</lastmod></url>\n" for n,d in(
    ("",max(last,max(v["date"] for v in V)[:10])),("minecraft-dune-modpack.html",max(v["date"] for v in V)[:10]),("showcase.html",last)))+"</urlset>\n"
import site_path
for n,t in(("parcours.html",site_path.page(head,nav,FOOT,pic)),("index.html",index),("showcase.html",show),("minecraft-dune-modpack.html",seek),("sitemap.xml",smap)):
    open(D+n,"w",encoding="utf8",newline="\n").write(t); print(n,len(t))
