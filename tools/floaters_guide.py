#!/usr/bin/env python3
"""The page of the suspensor van, spotter and shuttle, last of the sands entry, in the eleven languages: python tools/floaters_guide.py
Run it after tools/scarab_guide.py and tools/kits_guide.py. tools/test_floaters.js compares its numbers with the game."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'floaters'
# per language: title, opening, van, spotter, shuttle, end. A row: name, seats, slots (None: no trunk), standing, price
ROWS = [(4, 9, 25, 64), (1, None, 28, 80), (8, 27, 40, 128)]
TEXT = {
    'en_us': ("The suspensor craft", "The caravan of the smugglers sells their plans to those it trusts.", ("Van", "Spotter", "Shuttle"),
              "seats {0}, slots {1}, standing {2}, {3} solari.", "seat {0}, no trunk, standing {2}, {3} solari.",
              "They cross fords, stop before deep water, and the worm hears them on the sand. The shuttle needs room to turn: its nose and its tail stop at walls."),
    'fr_fr': ("Les engins à suspenseurs", "La caravane des contrebandiers vend leurs schémas à ceux qu'elle estime.", ("Fourgon", "Éclaireur", "Navette"),
              "{0} places, {1} cases, réputation {2}, {3} solaris.", "{0} place, sans coffre, réputation {2}, {3} solaris.",
              "Ils passent les gués, s'arrêtent devant l'eau profonde, et le ver les entend. La navette tourne au large : son nez et sa queue butent aux murs."),
    'de_de': ("Die Suspensorfahrzeuge", "Die Karawane der Schmuggler verkauft die Baupläne bei gutem Ansehen.", ("Transporter", "Späher", "Fähre"),
              "{0} Sitze, {1} Fächer, Ansehen {2}, {3} Solari.", "{0} Sitz, kein Stauraum, Ansehen {2}, {3} Solari.",
              "Sie queren Furten, halten vor tiefem Wasser, und der Wurm hört sie. Die Fähre braucht Platz zum Wenden: Bug und Heck stoßen an Wände."),
    'es_es': ("Los vehículos de suspensores", "La caravana de los contrabandistas vende sus esquemas a quien aprecia.", ("Furgoneta", "Explorador", "Lanzadera"),
              "{0} plazas, {1} huecos, reputación {2}, {3} solaris.", "{0} plaza, sin maletero, reputación {2}, {3} solaris.",
              "Cruzan vados, se detienen ante el agua profunda y el gusano los oye. La lanzadera gira con espacio: morro y cola chocan con los muros."),
    'it_it': ("I mezzi a sospensori", "La carovana dei contrabbandieri vende gli schemi a chi stima.", ("Furgone", "Ricognitore", "Navetta"),
              "{0} posti, {1} caselle, reputazione {2}, {3} solari.", "{0} posto, senza bagagliaio, reputazione {2}, {3} solari.",
              "Passano i guadi, si fermano davanti all'acqua profonda e il verme li sente. La navetta ha bisogno di spazio per girare: muso e coda urtano i muri."),
    'pt_br': ("Os veículos de suspensores", "A caravana dos contrabandistas vende os esquemas a quem ela estima.", ("Furgão", "Batedor", "Transporte"),
              "{0} lugares, {1} espaços, reputação {2}, {3} solaris.", "{0} lugar, sem porta-malas, reputação {2}, {3} solaris.",
              "Passam por vaus, param diante de água funda, e o verme os ouve. O transporte precisa de espaço para virar: nariz e cauda batem nas paredes."),
    'pl_pl': ("Pojazdy na dryfach", "Karawana przemytników sprzedaje schematy tym, których ceni.", ("Furgon", "Zwiadowca", "Prom"),
              "miejsca: {0}, pola: {1}, reputacja {2}, {3} solari.", "miejsce: {0}, bez bagażnika, reputacja {2}, {3} solari.",
              "Przechodzą brody, stają przed głęboką wodą, a czerw je słyszy. Prom potrzebuje miejsca na zakręt: dziób i ogon zatrzymują się na ścianach."),
    'ru_ru': ("Суспензорные машины", "Караван контрабандистов продаёт чертежи тем, кого уважает.", ("Фургон", "Разведчик", "Челнок"),
              "мест {0}, ячеек {1}, репутация {2}, {3} соляри.", "мест {0}, без багажника, репутация {2}, {3} соляри.",
              "Они проходят броды, встают перед глубокой водой, и червь их слышит. Челноку нужно место для разворота: нос и хвост упираются в стены."),
    'ja_jp': ("サスペンサーの乗り物", "密輸業者の隊商が、信用した相手に設計図を売る。", ("バン", "偵察機", "シャトル"),
              "定員{0}、荷室{1}枠、評判{2}、{3}ソラリ。", "定員{0}、荷室なし、評判{2}、{3}ソラリ。",
              "浅瀬は渡れるが、深い水の前で止まる。砂の上では砂虫に聞かれる。シャトルは曲がるのに広さが要る。機首と尾部は壁に当たる。"),
    'ko_kr': ("서스펜서 탈것", "밀수업자의 대상은 믿는 이에게 설계도를 판다.", ("밴", "정찰기", "셔틀"),
              "좌석 {0}, 짐칸 {1}칸, 평판 {2}, {3} 솔라리.", "좌석 {0}, 짐칸 없음, 평판 {2}, {3} 솔라리.",
              "얕은 물은 건너지만 깊은 물 앞에서 멈추고, 모래 위에서는 벌레가 듣는다. 셔틀은 돌 공간이 필요하다. 기수와 꼬리가 벽에 막힌다."),
    'zh_cn': ("悬浮器载具", "走私者的商队把设计图卖给信得过的人。", ("厢车", "侦察机", "穿梭机"),
              "座位{0}，货箱{1}格，声望{2}，{3}索拉里。", "座位{0}，无货箱，声望{2}，{3}索拉里。",
              "它们能过浅滩，遇深水会停下，在沙上会被沙虫听见。穿梭机转弯需要空间：机头和机尾会被墙挡住。"),
}


def main():
    bold = lambda v: '$(l)%s$()' % v
    for lang, (title, opening, names, row, bare, end) in TEXT.items():
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'sables.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        lines = ['%s: %s' % (name, (bare if r[1] is None else row).format(*map(bold, r))) for name, r in zip(names, ROWS)]
        body = bold(title) + '$(br2)' + opening + '$(br)' + '$(br)'.join(lines) + '$(br2)' + end
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') != ANCHOR]
        entry['pages'].append({'type': 'patchouli:text', 'anchor': ANCHOR, 'text': body})
        size = len(body.replace('$(l)', '').replace('$()', '').replace('$(br2)', '').replace('$(br)', ''))
        if size > 410:
            print('long:', lang, size)
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('suspensor craft guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
