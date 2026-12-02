"""
Gera imagens-wiki.js: endereços das imagens na TibiaWiki (static.wikia.nocookie.net) para o que não temos em img/.

A wiki recusa o download das imagens por script, mas o navegador carrega o endereço direto da CDN quando a página
não manda o Referer (as <img> usam referrerpolicy="no-referrer"). Aqui só perguntamos à API da wiki qual é o endereço.

Cobre: itens das Delivery Tasks sem imagem local (mapa), materiais dos imbuements e ícones das blessings.
Uso: python gerar_imagens_wiki.py
"""
import json
import os
import re

import coletar_bestiario as cb

BASE = os.path.dirname(os.path.abspath(__file__))

IMBUE_ITENS = ["Vampire Teeth", "Bloody Pincers", "Piece of Dead Brain", "Rope Belt", "Silencer Claws",
               "Some Grimeleech Wings", "Protective Charm", "Sabretooth", "Vexclaw Talon", "Gold Token"]
BLESSINGS = ["Wisdom of Solitude.png", "Spark of the Phoenix.png", "Fire of the Suns.png", "Spiritual Shielding.png",
             "Embrace of Tibia.png", "Heart of the Mountain.png", "Blood of the Mountain.png", "Twist of Fate.png"]


def itens_task_sem_imagem():
    s = open(os.path.join(BASE, "criaturas-extra.js"), encoding="utf-8").read()
    i = s.index("window.TASK_ITENS")
    lista = json.loads(s[s.index("[", i):s.rindex("]") + 1])
    return [x["nome"] for x in lista if not x.get("img")]


def urls(arquivos):
    """{arquivo: url} pela API (imageinfo), 50 por vez."""
    res = {}
    for i in range(0, len(arquivos), 50):
        lote = arquivos[i:i + 50]
        r = cb.api(action="query", titles="|".join("File:" + a for a in lote), prop="imageinfo", iiprop="url", format="json")
        normal = {n["to"]: n["from"] for n in r["query"].get("normalized", [])}
        for p in r["query"]["pages"].values():
            info = p.get("imageinfo")
            if not info:
                continue
            titulo = normal.get(p["title"], p["title"])[5:]
            res[titulo] = info[0]["url"].split("?")[0] + "?path-prefix=en" if "?" in info[0]["url"] else info[0]["url"]
    return res


def main():
    nomes = itens_task_sem_imagem() + IMBUE_ITENS
    arquivos = [n + ".gif" for n in nomes]
    achou = urls(arquivos)
    # o que não existe como .gif tenta como .png
    faltam = [n for n in nomes if n + ".gif" not in achou]
    achou.update(urls([n + ".png" for n in faltam]))
    achou.update(urls(BLESSINGS))
    mapa = {}
    for n in nomes:
        u = achou.get(n + ".gif") or achou.get(n + ".png")
        if u:
            mapa[n] = u
    for b in BLESSINGS:
        if b in achou:
            mapa[re.sub(r"\.png$", "", b)] = achou[b]
    with open(os.path.join(BASE, "imagens-wiki.js"), "w", encoding="utf-8") as f:
        f.write("/* Gerado por gerar_imagens_wiki.py: endereço das imagens na CDN da TibiaWiki (use com referrerpolicy=no-referrer). */\n")
        f.write("window.IMG_WIKI = " + json.dumps(mapa, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(len(mapa), "imagens;", "sem imagem:", [n for n in nomes if n not in mapa][:30])


if __name__ == "__main__":
    main()
