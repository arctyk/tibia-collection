#!/usr/bin/env python3
"""
Preços de Market dos equipamentos (página equipamentos.html), mundo a mundo, pela API pública do
tibiamarket.top (api.tibiamarket.top), que lê o Market do jogo em cada mundo.

Uso:  python coletar_precos_mercado.py        (rode depois de coletar_equipamentos.py)

Gera:
  equipamentos-mercado.js          lista dos mundos (com a data da última leitura de cada um) e o preço
                                   mediano de cada item entre os mundos
  dados-mercado/<Mundo>.js         preço de cada item naquele mundo (a página carrega só o do personagem)

Preço de um item num mundo: média de venda do mês (quando houve venda no mês), senão média de venda do dia,
senão a menor oferta de venda aberta. Itens com tier (classificação) contam como tier 0.
A API aceita 1 pedido a cada 5 segundos; com ~100 mundos a coleta leva uns 10 minutos.
"""
import json
import os
import re
import statistics
import time
import urllib.parse
import urllib.request

API = "https://api.tibiamarket.top/"
USER_AGENT = "Mozilla/5.0 (compatible; PainelBossesPessoal/1.0; painel offline de uso pessoal)"
PAUSA = 5.5
DIAS_MAX = 240   # ignora mundos sem leitura há mais tempo que isso (mundos fechados ou fundidos)

BASE = os.path.dirname(os.path.abspath(__file__))
ARQ_ITENS = os.path.join(BASE, "equipamentos-dados.js")
ARQ_SAIDA = os.path.join(BASE, "equipamentos-mercado.js")
DIR_MUNDOS = os.path.join(BASE, "dados-mercado")

_ultima = [0.0]


def get(caminho, **p):
    espera = PAUSA - (time.time() - _ultima[0])
    if espera > 0:
        time.sleep(espera)
    url = API + caminho + ("?" + urllib.parse.urlencode(p) if p else "")
    for tentativa in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": USER_AGENT}), timeout=90) as r:
                d = json.loads(r.read())
            if isinstance(d, dict) and "error" in d:
                raise RuntimeError(d["error"])
            return d
        except Exception as e:
            if tentativa == 3:
                raise
            print("  nova tentativa:", e)
            time.sleep(PAUSA * 2)
        finally:
            _ultima[0] = time.time()


def ids_dos_itens():
    txt = open(ARQ_ITENS, encoding="utf-8").read()
    itens = json.loads(txt[txt.index("["):txt.rindex("]") + 1])
    return {int(it["id"]) for it in itens if str(it.get("id", "")).isdigit()}


def preco(x):
    if x.get("month_sold", 0) > 0 and x.get("month_average_sell", 0) > 0:
        return x["month_average_sell"]
    if x.get("day_sold", 0) > 0 and x.get("day_average_sell", 0) > 0:
        return x["day_average_sell"]
    if x.get("sell_offer", 0) > 0:
        return x["sell_offer"]
    return None


def main():
    ids = ids_dos_itens()
    agora = time.time()
    mundos = []
    for w in get("world_data"):
        t = time.mktime(time.strptime(w["last_update"][:10], "%Y-%m-%d"))
        if agora - t <= DIAS_MAX * 86400:
            mundos.append((w["name"], w["last_update"][:10]))
    mundos.sort()
    print("mundos:", len(mundos))
    os.makedirs(DIR_MUNDOS, exist_ok=True)

    por_item, datas = {}, {}
    for i, (mundo, data) in enumerate(mundos, 1):
        try:
            d = get("market_values", server=mundo, limit=50000)
        except Exception as e:
            print("  falhou", mundo, e)
            continue
        p = {}
        for x in d:
            if x.get("id") in ids:
                v = preco(x)
                if v:
                    p[x["id"]] = v
                    por_item.setdefault(x["id"], []).append(v)
        datas[mundo] = data
        nome = re.sub(r"[^A-Za-z0-9]+", "", mundo)
        with open(os.path.join(DIR_MUNDOS, nome + ".js"), "w", encoding="utf-8") as fh:
            fh.write("/* Gerado por coletar_precos_mercado.py. Market de " + mundo + " (tibiamarket.top), leitura de " + data +
                     ". {itemid: gps} */\n")
            fh.write("window.EQUIP_MERCADO_MUNDO = ")
            json.dump({"mundo": mundo, "data": data, "p": p}, fh, separators=(",", ":"))
            fh.write(";\n")
        print("  %d/%d %s (%s): %d itens com preço" % (i, len(mundos), mundo, data, len(p)))

    mediana = {i: [int(statistics.median(l)), len(l)] for i, l in por_item.items()}
    with open(ARQ_SAIDA, "w", encoding="utf-8") as fh:
        fh.write("/* Gerado por coletar_precos_mercado.py em " + time.strftime("%Y-%m-%d") +
                 ". Fonte: tibiamarket.top (Market do jogo, mundo a mundo).\n"
                 "   mundos {nome: data da leitura}, arquivo {nome: arquivo em dados-mercado/}, mediana {itemid: [gps, nº de mundos]} */\n")
        fh.write("window.EQUIP_MERCADO = ")
        json.dump({"coletado": time.strftime("%Y-%m-%d"), "mundos": datas,
                   "arquivo": {m: re.sub(r"[^A-Za-z0-9]+", "", m) + ".js" for m in datas},
                   "mediana": mediana}, fh, separators=(",", ":"))
        fh.write(";\n")
    print("gravado", ARQ_SAIDA, "itens com preço:", len(mediana))


if __name__ == "__main__":
    main()
