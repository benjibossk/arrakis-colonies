# Texts of the small repairs seen in game (finish30): written in the 11 language files, the rest untouched.
# New keys are under dune.f30.; a few existing lines are rewritten in place. Run: python -X utf8 tools/finish30_text.py
import json
from pathlib import Path

LANGDIR = Path(__file__).resolve().parent.parent / 'server' / 'kubejs' / 'assets' / 'dune' / 'lang'
LANGS = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
T = {}


# one line: the 11 languages separated by |, in the order of LANGS
def t(key, line):
    values = line.split('|')
    assert len(values) == len(LANGS), (key, len(values))
    assert key not in T, key
    T[key] = values


# ---------- the sign of a legend: why it cannot be used ----------
t('dune.mpr.no.sign', "There is no sign of a legend here. Stand within 4 blocks of one.|Il n'y a ici aucun signe de légende. Tiens-toi à moins de 4 blocs d'un signe.|Hier ist kein Zeichen einer Legende. Stell dich höchstens 4 Blöcke davon entfernt hin.|Aquí no hay ningún signo de leyenda. Ponte a 4 bloques o menos de uno.|Qui non c'è alcun segno di leggenda. Mettiti entro 4 blocchi da uno.|Aqui não há nenhum sinal de lenda. Fique a até 4 blocos de um.|Nie ma tu żadnego znaku legendy. Stań nie dalej niż 4 bloki od niego.|Здесь нет знака легенды. Встань не дальше 4 блоков от него.|ここに伝説の印はない。印から4ブロック以内に立て。|여기에는 전설의 표식이 없습니다. 표식에서 4블록 안에 서세요.|这里没有传说的记号。请站在记号4格以内。")
t('dune.f30.sign_untold', "A sign is drawn here, but its tale has not been told yet.|Un signe est tracé ici, mais son récit n'a pas encore été raconté.|Hier ist ein Zeichen, doch seine Geschichte wurde noch nicht erzählt.|Aquí hay un signo, pero su relato aún no se ha contado.|Qui c'è un segno, ma il suo racconto non è ancora stato narrato.|Há um sinal aqui, mas a história dele ainda não foi contada.|Jest tu znak, ale jego opowieści jeszcze nie opowiedziano.|Здесь начертан знак, но его сказание ещё не рассказано.|ここに印はあるが、その物語はまだ語られていない。|여기에 표식이 있지만 그 이야기는 아직 전해지지 않았습니다.|这里画着记号，但它的故事还没有讲出来。")
t('dune.f30.sign_unripe', "This is another sister's sign. Her tale is not ripe: only her team may call on it yet.|Ce signe est celui d'une autre sœur. Son récit n'est pas mûr : seule son équipe peut l'invoquer pour l'instant.|Das Zeichen gehört einer anderen Schwester. Ihre Geschichte ist nicht reif: Bisher darf nur ihr Team sie anrufen.|Este signo es de otra hermana. Su relato no ha madurado: por ahora solo su equipo puede invocarlo.|Questo segno è di un'altra sorella. Il racconto non è maturo: per ora solo la sua squadra può invocarlo.|Este sinal é de outra irmã. A história não amadureceu: por enquanto só a equipe dela pode invocá-la.|To znak innej siostry. Jej opowieść nie dojrzała: na razie może ją przywołać tylko jej drużyna.|Это знак другой сестры. Её сказание не созрело: пока призвать его может только её отряд.|これは別の姉妹の印だ。物語はまだ熟していない。今は彼女のチームだけが呼びかけられる。|다른 자매의 표식입니다. 이야기가 아직 무르익지 않아 지금은 그 팀만 부를 수 있습니다.|这是另一位姐妹的记号。故事尚未成熟，目前只有她的队伍能唤起它。")
t('dune.f30.sign_whisper', "This is another sister's sign. Her tale was whispered: only her team may call on it.|Ce signe est celui d'une autre sœur. Son récit a été chuchoté : seule son équipe peut l'invoquer.|Das Zeichen gehört einer anderen Schwester. Ihre Geschichte wurde geflüstert: Nur ihr Team darf sie anrufen.|Este signo es de otra hermana. Su relato se susurró: solo su equipo puede invocarlo.|Questo segno è di un'altra sorella. Il racconto fu sussurrato: solo la sua squadra può invocarlo.|Este sinal é de outra irmã. A história foi sussurrada: só a equipe dela pode invocá-la.|To znak innej siostry. Jej opowieść wyszeptano: może ją przywołać tylko jej drużyna.|Это знак другой сестры. Её сказание передано шёпотом: призвать его может только её отряд.|これは別の姉妹の印だ。物語はささやかれた。呼びかけられるのは彼女のチームだけだ。|다른 자매의 표식입니다. 이야기는 속삭임으로 전해져 그 팀만 부를 수 있습니다.|这是另一位姐妹的记号。故事是低声传出的，只有她的队伍能唤起它。")

# ---------- hauled up out of breath ----------
t('dune.f30.hauled_empty', "Out of breath: the crew pulled you up on the line. The bell had no air left.|À bout de souffle : l'équipage vous a remonté au filin. La cloche n'avait plus d'air.|Außer Atem: Die Mannschaft hat dich an der Leine hochgezogen. Die Glocke hatte keine Luft mehr.|Sin aliento: la tripulación te subió con el cabo. A la campana ya no le quedaba aire.|Senza fiato: l'equipaggio ti ha tirato su con la cima. La campana non aveva più aria.|Sem fôlego: a tripulação puxou você pelo cabo. O sino já não tinha ar.|Brak tchu: załoga wyciągnęła cię na linie. W dzwonie nie było już powietrza.|Дыхание кончилось: команда вытянула вас на тросе. В колоколе не осталось воздуха.|息が切れた。船員が綱で引き上げた。潜水鐘の空気はもう残っていなかった。|숨이 다해 선원들이 밧줄로 끌어올렸습니다. 잠수종에는 공기가 남아 있지 않았습니다.|气息耗尽：船员用绳索把你拉了上来。潜水钟里已经没有空气了。")
t('dune.f30.hauled', "Out of breath: the crew pulled you up on the line.|À bout de souffle : l'équipage vous a remonté au filin.|Außer Atem: Die Mannschaft hat dich an der Leine hochgezogen.|Sin aliento: la tripulación te subió con el cabo.|Senza fiato: l'equipaggio ti ha tirato su con la cima.|Sem fôlego: a tripulação puxou você pelo cabo.|Brak tchu: załoga wyciągnęła cię na linie.|Дыхание кончилось: команда вытянула вас на тросе.|息が切れた。船員が綱で引き上げた。|숨이 다해 선원들이 밧줄로 끌어올렸습니다.|气息耗尽：船员用绳索把你拉了上来。")


t('dune.f30.lsi.eaten', "The worm took every smuggler before you beat one. The hall is empty; the way out opens.|"
  "Le ver a pris tous les contrebandiers avant que vous en battiez un. La salle est vide ; la sortie s'ouvre.|"
  "Der Wurm hat alle Schmuggler geholt, bevor ihr einen besiegt habt. Die Halle ist leer; der Ausgang geht auf.|"
  "El gusano se ha llevado a todos los contrabandistas antes de que vencierais a ninguno. La sala está vacía; la salida se abre.|"
  "Il verme ha preso tutti i contrabbandieri prima che ne batteste uno. La sala è vuota; l'uscita si apre.|"
  "O verme levou todos os contrabandistas antes que vocês vencessem um. O salão está vazio; a saída se abre.|"
  "Czerw zabrał wszystkich przemytników, zanim pokonaliście choć jednego. Sala jest pusta; wyjście się otwiera.|"
  "Червь забрал всех контрабандистов раньше, чем вы победили хоть одного. Зал пуст; выход открывается.|"
  "一人も倒さないうちに、虫が密輸人をすべてのみ込んだ。広間は空だ。出口が開く。|"
  "한 명도 쓰러뜨리기 전에 모래벌레가 밀수꾼을 모두 삼켰다. 방은 비었고 출구가 열린다.|"
  "你们还没打倒一人，沙虫就吞掉了所有走私者。大厅空了，出口打开了。")

def write_langs():
    for i, code in enumerate(LANGS):
        path = LANGDIR / (code + '.json')
        raw = path.read_bytes().decode('utf-8')
        nl = '\r\n' if '\r\n' in raw else '\n'
        todo = dict((k, v[i]) for k, v in T.items())
        lines = raw.rstrip().split(nl)
        for n, line in enumerate(lines):
            key = line.strip().split('"')[1] if line.strip().startswith('"') else None
            if key in todo:
                lines[n] = '  %s: %s%s' % (json.dumps(key), json.dumps(todo.pop(key), ensure_ascii=False), ',' if line.rstrip().endswith(',') else '')
        if todo:
            assert lines[-1] == '}', path
            lines.pop()
            lines[-1] = lines[-1].rstrip().rstrip(',') + ','
            add = ['  %s: %s' % (json.dumps(k), json.dumps(v, ensure_ascii=False)) for k, v in todo.items()]
            lines += [(',' + nl).join(add), '}']
        out = nl.join(lines) + (nl if raw.endswith('\n') else '')
        json.loads(out)
        path.write_bytes(out.encode('utf-8'))
    print(len(T), 'texts in', len(LANGS), 'languages')


write_langs()
