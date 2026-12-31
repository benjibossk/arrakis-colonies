#!/usr/bin/env python3
"""The page of the works, last of the goods entry, in the eleven languages: python tools/works_guide.py
The numbers come from dune_createlife_engine.js; tools/test_createlife.js compares them."""
import json, os

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server', 'kubejs', 'assets', 'dune')
ANCHOR = 'works'
TITLE = {
    'en_us': "The works",
    'fr_fr': "Les ateliers",
    'de_de': "Die Werke",
    'es_es': "Los talleres",
    'it_it': "Le officine",
    'pt_br': "As oficinas",
    'pl_pl': "Warsztaty",
    'ru_ru': "Мастерские",
    'ja_jp': "工房",
    'ko_kr': "작업장",
    'zh_cn': "工坊",
}
TEXT = {
    'en_us': "$(l)12$() orders wait for your Create machines: farms, exploration, combat. The list opens at the terminal of a spaceport.$(br2)Pack the goods with a $(l)packager$(), its sign bearing the name of the world, then hand the parcel over at that world's terminal.$(br2)One order is a flight past $(l)4$() marks. The last one asks you to hold a workshop against $(l)2$() waves of raiders, away from any colony.",
    'fr_fr': "$(l)12$() commandes attendent vos machines Create : fermes, exploration, combat. La liste s'ouvre au terminal d'un port spatial.$(br2)Emballez avec un $(l)emballeur$(), sa pancarte au nom du monde, puis remettez le colis au terminal de ce monde.$(br2)Une commande est un vol entre $(l)4$() repères. La dernière : tenir un atelier contre $(l)2$() vagues de pillards, loin de toute colonie.",
    'de_de': "$(l)12$() Aufträge warten auf deine Create-Maschinen: Farmen, Erkundung, Kampf. Die Liste öffnet sich am Terminal eines Raumhafens.$(br2)Verpacke die Waren mit einem $(l)Verpacker$(), auf dem Schild der Name der Welt, und gib das Paket an deren Terminal ab.$(br2)Ein Auftrag ist ein Flug an $(l)4$() Marken vorbei. Der letzte: eine Werkstatt fern jeder Kolonie gegen $(l)2$() Wellen halten.",
    'es_es': "$(l)12$() encargos esperan a tus máquinas de Create: granjas, exploración, combate. La lista se abre en la terminal de un puerto espacial.$(br2)Embala con un $(l)empaquetador$(), con el nombre del mundo en su cartel, y entrega el paquete en la terminal de ese mundo.$(br2)Un encargo es un vuelo por $(l)4$() marcas. El último: defender un taller de $(l)2$() oleadas, lejos de toda colonia.",
    'it_it': "$(l)12$() ordini attendono le tue macchine Create: fattorie, esplorazione, combattimento. La lista si apre al terminale di uno spazioporto.$(br2)Imballa con un $(l)imballatore$(), sul cartello il nome del mondo, poi consegna il pacco al terminale di quel mondo.$(br2)Un ordine è un volo tra $(l)4$() segnali. L'ultimo: difendere un'officina da $(l)2$() ondate, lontano da ogni colonia.",
    'pt_br': "$(l)12$() encomendas esperam suas máquinas do Create: fazendas, exploração, combate. A lista abre no terminal de um espaçoporto.$(br2)Embale com uma $(l)empacotadora$(), com o nome do mundo na placa, e entregue o pacote no terminal desse mundo.$(br2)Uma encomenda é um voo por $(l)4$() marcas. A última: defender uma oficina de $(l)2$() ondas, longe de qualquer colônia.",
    'pl_pl': "$(l)12$() zleceń czeka na twoje maszyny Create: farmy, odkrywanie, walka. Lista otwiera się przy terminalu portu kosmicznego.$(br2)Spakuj towar $(l)pakowaczem$(), z nazwą świata na tabliczce, i oddaj paczkę przy terminalu tego świata.$(br2)Jedno zlecenie to lot obok $(l)4$() znaków. Ostatnie: obronić warsztat przed $(l)2$() falami, z dala od kolonii.",
    'ru_ru': "$(l)12$() заказов ждут ваших машин Create: фермы, разведка, бой. Список открывается у терминала космопорта.$(br2)Упакуйте товар $(l)упаковщиком$() с названием мира на табличке и сдайте посылку у терминала этого мира.$(br2)Один заказ - полёт мимо $(l)4$() меток. Последний: удержать мастерскую против $(l)2$() волн налётчиков вдали от колоний.",
    'ja_jp': "Createの機械に$(l)12$()件の注文が待っている。農場、探検、戦闘の三系統。一覧は宇宙港の端末で開く。$(br2)$(l)梱包機$()の看板に惑星の名前を書いて荷造りし、その惑星の端末で荷物を渡す。$(br2)一件は$(l)4$()つの目印を巡る飛行。最後は、コロニーから離れた工房を$(l)2$()波の襲撃から守る。",
    'ko_kr': "Create 기계를 기다리는 주문이 $(l)12$()건 있다. 농장, 탐험, 전투. 목록은 우주항 단말기에서 열린다.$(br2)$(l)포장기$() 표지판에 행성 이름을 적어 포장하고, 그 행성의 단말기에서 소포를 넘긴다.$(br2)한 주문은 표식 $(l)4$()곳을 지나는 비행이다. 마지막은 콜로니에서 먼 작업장을 습격 $(l)2$()차례로부터 지키는 일이다.",
    'zh_cn': "$(l)12$()份订单等着你的Create机器：农场、探索、战斗。清单在太空港的终端打开。$(br2)用$(l)打包机$()装货，告示牌写上星球名称，再到该星球的终端交付包裹。$(br2)其中一单是飞越$(l)4$()个标记。最后一单：在远离殖民地的工坊抵御$(l)2$()波拾荒者。",
}


def main():
    for lang, text in TEXT.items():
        path = os.path.join(ASSETS, 'patchouli_books', 'guide', lang, 'entries', 'ressources.json')
        with open(path, encoding='utf-8') as f:
            entry = json.load(f)
        body = '$(l)' + TITLE[lang] + '$()$(br2)' + text
        entry['pages'] = [p for p in entry['pages'] if p.get('anchor') != ANCHOR]
        entry['pages'].append({'type': 'patchouli:text', 'anchor': ANCHOR, 'text': body})
        size = len(body.replace('$(l)', '').replace('$()', '').replace('$(br2)', ''))
        if size > 410:
            print('long:', lang, size)
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(json.dumps(entry, ensure_ascii=False, indent=1) + '\n')
    print('works guide: %d languages' % len(TEXT))


if __name__ == '__main__':
    main()
