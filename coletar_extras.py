#!/usr/bin/env python3
"""
Dados extras das criaturas e das Delivery Tasks, usados pelo filtro do Bestiary, pelo mapa e pelas calculadoras.

Uso:  python coletar_extras.py            (depois de coletar_bestiario.py)
      python coletar_extras.py --forcar-img

Gera criaturas-extra.js com:
  window.CRIATURAS_EXTRA = {"Dragon": {"el": [fís, terra, fogo, gelo, energia, morte, sagrado], "armor": 25, "mit": 1.56, "vel": 86}, ...}
  window.TASK_ITENS = [{"nome": "Compound Eye", "cat": "Creature Products", "min": 50, "max": 100, "npc": 150,
                        "img": "img/task-itens/compound-eye.gif", "drop": ["Spitter", ...]}, ...]

Fontes: infobox das criaturas na TibiaWiki em inglês (campos *DmgMod, armor, mitigation, speed) e a página
"Delivery Task" (lista de itens, quantidades) + infobox de cada item (campo droppedby).
"""
import json
import os
import re
import sys

import coletar_bestiario as cb

BASE = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(BASE, "criaturas-extra.js")
DIR_ITENS = os.path.join(BASE, "img", "task-itens")
ELEMENTOS = ["physical", "earth", "fire", "ice", "energy", "death", "holy"]


def numero(t):
    t = cb.limpa(t or "").replace(",", "")
    m = re.search(r"-?\d+(?:\.\d+)?", t)
    return float(m.group()) if m else None


def bestiario():
    with open(os.path.join(BASE, "bestiario-dados.js"), encoding="utf-8") as f:
        txt = f.read()
    return json.loads(txt[txt.index("["):txt.rindex("]") + 1])


def criaturas_extra(nomes, boxes):
    res = {}
    for n in nomes:
        b = boxes.get(n)
        if not b:
            continue
        el = []
        for e in ELEMENTOS:
            v = numero(b.get(e + "DmgMod"))
            el.append(int(v) if v is not None else 100)
        d = {"el": el}
        for campo, chave in (("armor", "armor"), ("mitigation", "mit"), ("speed", "vel")):
            v = numero(b.get(campo))
            if v is not None:
                d[chave] = int(v) if v == int(v) else v
        res[n] = d
    return res


def itens_delivery():
    w = cb.api(action="parse", page="Delivery Task", prop="wikitext")["parse"]["wikitext"]["*"]
    itens, cat = [], None
    for linha in w.splitlines():
        m = re.match(r"^==\s*([^=].*?)\s*==\s*$", linha)
        if m:
            cat = m.group(1)
            continue
        m = re.match(r"^\|\s*\{\{ilink\|[^}]*\}\}\s*\|\|\s*\[\[([^\]|]+)(?:\|[^\]]*)?\]\]\s*\|\|\s*([\d,]+)\s*\|\|\s*([\d,]+)\s*\|\|\s*(.*)$", linha)
        if m and cat:
            npc = numero(m.group(4))
            itens.append({"nome": m.group(1).strip(), "cat": cat, "min": int(m.group(2).replace(",", "")),
                          "max": int(m.group(3).replace(",", "")), "npc": int(npc) if npc else None})
    return itens


def dropado_por(itens, criaturas):
    boxes = cb.infoboxes([i["nome"] for i in itens])
    # reserva: a tabela de loot de cada criatura (itens novos costumam ficar sem o campo droppedby por um tempo)
    no_loot = {}
    for n, b in criaturas.items():
        for item in re.findall(r"\{\{Loot Item\|(?:[\d-]+\|)?([^|}]+)", b.get("loot", "")):
            no_loot.setdefault(item.strip().lower(), []).append(n)
    for i in itens:
        b = boxes.get(i["nome"], {})
        m = re.search(r"\{\{Dropped By\|([^}]*)\}\}", b.get("droppedby", ""))
        i["drop"] = [x.strip() for x in m.group(1).split("|") if x.strip() and "=" not in x] if m else []
        if not i["drop"]:
            i["drop"] = sorted(no_loot.get(i["nome"].lower(), []))


def imagens_itens(itens, forcar):
    os.makedirs(DIR_ITENS, exist_ok=True)
    # muitos itens já foram baixados pela coleta dos outfits/bosses (img/itens/): reaproveita
    dir_outros = os.path.join(BASE, "img", "itens")
    for i in itens:
        de, para = os.path.join(dir_outros, cb.slug(i["nome"]) + ".gif"), os.path.join(DIR_ITENS, cb.slug(i["nome"]) + ".gif")
        if os.path.exists(de) and not os.path.exists(para):
            with open(de, "rb") as f, open(para, "wb") as g:
                g.write(f.read())
    faltam = [i for i in itens if forcar or not os.path.exists(os.path.join(DIR_ITENS, cb.slug(i["nome"]) + ".gif"))]
    for k in range(0, len(faltam), 50):
        lote = faltam[k:k + 50]
        d = cb.api(action="query", prop="imageinfo", iiprop="url", titles="|".join("File:" + i["nome"] + ".gif" for i in lote))
        norm = {x["to"]: x["from"] for x in d["query"].get("normalized", [])}
        urls = {}
        for pg in d["query"]["pages"].values():
            if pg.get("imageinfo"):
                urls[norm.get(pg["title"], pg["title"])[5:-4]] = pg["imageinfo"][0]["url"]
        for i in lote:
            if i["nome"] in urls:
                try:
                    dados = cb._get(urls[i["nome"]])
                except Exception as e:   # a wiki às vezes recusa uma imagem; fica sem ela
                    print("  sem imagem:", i["nome"], e)
                    continue
                with open(os.path.join(DIR_ITENS, cb.slug(i["nome"]) + ".gif"), "wb") as f:
                    f.write(dados)
        print("  imagens %d/%d" % (min(k + 50, len(faltam)), len(faltam)))
    for i in itens:
        arq = os.path.join(DIR_ITENS, cb.slug(i["nome"]) + ".gif")
        i["img"] = "img/task-itens/" + cb.slug(i["nome"]) + ".gif" if os.path.exists(arq) and os.path.getsize(arq) > 0 else None


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except AttributeError:
        pass
    forcar = "--forcar-img" in sys.argv
    nomes = [c["nome"] for c in bestiario()]
    print("Resistências de", len(nomes), "criaturas...")
    boxes = cb.infoboxes(nomes)
    extra = criaturas_extra(nomes, boxes)
    print("Itens das Delivery Tasks...")
    itens = itens_delivery()
    print(" ", len(itens), "itens")
    dropado_por(itens, boxes)
    imagens_itens(itens, forcar)
    with open(SAIDA, "w", encoding="utf-8") as f:
        f.write("// Gerado por coletar_extras.py (TibiaWiki). Não edite à mão: rode o script.\n")
        f.write("// el = dano recebido em % por elemento: físico, terra, fogo, gelo, energia, morte, sagrado\n")
        f.write("window.CRIATURAS_EXTRA = " + json.dumps(extra, ensure_ascii=False, separators=(",", ":")) + ";\n")
        f.write("window.TASK_ITENS = " + json.dumps(itens, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print("\nPronto:", len(extra), "criaturas,", len(itens), "itens.")
    print("Sem resistências:", [n for n in nomes if n not in extra])
    print("Itens sem quem dropa:", [i["nome"] for i in itens if not i["drop"]])
    print("Itens sem imagem:", [i["nome"] for i in itens if not i["img"]])


if __name__ == "__main__":
    main()
