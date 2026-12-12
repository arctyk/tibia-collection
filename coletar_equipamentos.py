#!/usr/bin/env python3
"""
Coleta os equipamentos (Helmet, Armor, Legs, Boots, Weapon, Shield, Amulet, Ring e Backpack) da TibiaWiki em inglês
(tibia.fandom.com) e gera equipamentos-dados.js para a página equipamentos.html.

Uso:  python coletar_equipamentos.py            (baixa só as imagens que faltam)
      python coletar_equipamentos.py --forcar-img

Fonte: o {{Infobox Object}} de cada página das categorias de equipamento (Helmets, Armors, Legs, Boots,
Shields, Spellbooks, Quivers, Amulets and Necklaces, Rings, Backpacks e as de armas). Rings e amulets
com cargas ou duração, ou que não dão nenhum atributo, ficam de fora. O preço estimado é o campo
"value" da wiki (faixa de preço de mercado informada pelos editores); quando falta, vale o que um NPC paga
("npcvalue") ou cobra ("npcprice").
"""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

API = "https://tibia.fandom.com/api.php"
API_BR = "https://www.tibiawiki.com.br/api.php"
# Backpacks: os recipientes da página https://www.tibiawiki.com.br/wiki/Recipientes (categoria Recipientes, sem os
# líquidos e os objetos fixos) com volume de 20 ou mais, mais estes, que entram mesmo com volume menor
VOLUME_MIN = 20
RECIPIENTES_EXTRA = {"Anniversary Backpack", "Bursa Obscura"}
# corte por level: saem os itens DE VOCAÇÃO que exigem level 1..LEVEL_MIN-1. Itens de vocação sem level exigido na wiki:
#   "manter" (ficam), "tirar" (saem) ou "imbuement" (ficam só os que têm slot de imbuement).
#   Itens para todas as vocações (aba "Todas") e backpacks não entram no corte (limpeza própria, a definir).
LEVEL_MIN = 100
SEM_LEVEL = "tirar"
# itens que a wiki marca como indisponíveis (status = unavailable: não se obtêm mais) saem de todas as listas
TIRAR_INDISPONIVEIS = True
# itens tirados a pedido do usuário (2026-12-11)
TIRAR_NOMES = {"Gourd", "Painted Gourd Rattle", "Rattling Gourd", "Silver Chimes", "Old Cape", "Prismatic Ring",
               "Ring of Blue Plasma", "Ring of Green Plasma", "Ring of Orange Plasma", "Ring of Red Plasma",
               "Collar of Blue Plasma", "Collar of Green Plasma", "Collar of Orange Plasma", "Collar of Red Plasma",
               "Tiara of Power", "Depth Scutum", "Snake God's Wristguard",
               "Burial Shroud", "Silver Mask", "Sedge Hat", "Gryphon Mask", "Blue Spectacles", "Spellbook of Vigilance",
               "Enchanted Werewolf Helmet (Axe)", "Enchanted Werewolf Helmet (Club)", "Enchanted Werewolf Helmet (Distance)",
               "Enchanted Werewolf Helmet (Magic)", "Enchanted Werewolf Helmet (Sword)",
               "Royal Star", "Broken Iks Cuirass", "Bridal Wreath"}
# itens que ficam mesmo que o corte de level ou o filtro da aba Todas os tirasse (pedido do usuário, 2026-12-11)
MANTER_NOMES = {"Dwarven Legs"}
# aba "Todas" (itens sem exigência de vocação, fora as backpacks): ficam só os de quest e os raros.
#   quest: as notas da wiki citam uma quest/recompensa, o item não é vendido por NPC e vale pelo menos QUEST_MIN no
#          Market (ou não tem preço de Market); raro: não é vendido por NPC e vale pelo menos RARO_MIN no Market.
#   O preço do Market vem de equipamentos-mercado.js (coletar_precos_mercado.py), quando o arquivo existe.
QUEST_MIN = 100000
RARO_MIN = 1000000
USER_AGENT = "Mozilla/5.0 (compatible; PainelBossesPessoal/1.0; painel offline de uso pessoal)"
PAUSA = 0.5

BASE = os.path.dirname(os.path.abspath(__file__))
ARQ_SAIDA = os.path.join(BASE, "equipamentos-dados.js")
DIR_IMG = os.path.join(BASE, "img", "equipamentos")

CATEGORIAS = ["Helmets", "Armors", "Legs", "Boots", "Shields", "Spellbooks", "Quivers", "Amulets and Necklaces", "Rings",
              "Body Equipment", "Body Equipment with Level Restriction",
              "Weapons", "Melee Weapons", "Distance Weapons", "Wands", "Rods", "Fist Fighting Weapons",
              "One-Handed Weapons", "Two-Handed Weapons"]

# slot da wiki -> slot da página (ordem: Helmet, Armor, Legs, Boots, Weapon, Shield, Amulet, Ring)
SLOT = {"head": "helmet", "body": "armor", "torso": "armor", "shield": "shield", "legs": "legs", "feet": "boots", "neck": "amulet", "finger": "ring",
        "shield hand": "shield"}
# campos do infobox que vão para a página (o resto, como droppedby e notes, fica de fora)
CAMPOS = ["levelrequired", "vocrequired", "armor", "attack", "physical_attack", "fire_attack", "earth_attack", "energy_attack",
          "ice_attack", "holy_attack", "death_attack", "elementattack", "defense", "defensemod", "hands", "weapontype",
          "range", "atk_mod", "hit_mod", "crithit_ch", "critextra_dmg", "manaleech_ch", "manaleech_am", "hpleech_ch",
          "hpleech_am", "damagetype", "damagerange", "manacost", "attrib", "resist", "imbueslots", "augments",
          "upgradeclass", "mantra", "elementalbond", "charges", "duration", "weight", "volume", "secondarytype", "primarytype"]

_ultima = [0.0]


def _get(url):
    espera = PAUSA - (time.time() - _ultima[0])
    if espera > 0:
        time.sleep(espera)
    h = {"User-Agent": USER_AGENT}
    if "nocookie.net" in url:
        h["Referer"] = "https://tibia.fandom.com/"
    elif "tibiawiki.com.br" in url:
        h["Referer"] = "https://www.tibiawiki.com.br/"
    for tentativa in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=40) as r:
                return r.read()
        except Exception:
            if tentativa == 2:
                raise
            time.sleep(3)
        finally:
            _ultima[0] = time.time()


def api(_base=API, **p):
    p["format"] = "json"
    return json.loads(_get(_base + "?" + urllib.parse.urlencode(p)))


def membros_br(cat):
    res, cont = [], {}
    while True:
        d = api(API_BR, action="query", list="categorymembers", cmtitle="Categoria:" + cat, cmtype="page", cmlimit=500, **cont)
        res += [m["title"] for m in d["query"]["categorymembers"]]
        if "continue" not in d:
            return res
        cont = {"cmcontinue": d["continue"]["cmcontinue"]}


def infobox_br(w):
    """Campos do {{Infobox_Item}} da TibiaWiki BR (uma linha por campo)."""
    f = {}
    for linha in (w or "").splitlines():
        m = re.match(r"^\|\s*(\w+)\s*=(.*)$", linha)
        if m:
            f[m.group(1)] = m.group(2).strip()
        if linha.startswith("}}"):
            break
    return f


def recipientes():
    """{titulo: campos da wiki BR} dos recipientes que entram na aba Backpacks."""
    nomes = set(membros_br("Recipientes")) - set(membros_br("Recipientes Líquidos")) - set(membros_br("Objetos"))
    nomes = sorted(nomes)
    res = {}
    for i in range(0, len(nomes), 50):
        d = api(API_BR, action="query", prop="revisions", rvprop="content", rvslots="main", titles="|".join(nomes[i:i + 50]))
        for p in d.get("query", {}).get("pages", {}).values():
            if "revisions" in p:
                f = infobox_br(p["revisions"][0]["slots"]["main"]["*"])
                vol = numero(limpa(f.get("volume", ""))) or 0
                if vol >= VOLUME_MIN or p["title"] in RECIPIENTES_EXTRA:
                    res[p["title"]] = f
    print("recipientes (wiki BR):", len(res))
    return res


def membros(cat):
    res, cont = [], {}
    while True:
        d = api(action="query", list="categorymembers", cmtitle="Category:" + cat, cmtype="page", cmlimit=500, **cont)
        res += [m["title"] for m in d["query"]["categorymembers"] if m["ns"] == 0]
        if "continue" not in d:
            return res
        cont = {"cmcontinue": d["continue"]["cmcontinue"]}


def conteudo(titulos):
    res = {}
    for i in range(0, len(titulos), 50):
        d = api(action="query", prop="revisions", rvprop="content", rvslots="main", titles="|".join(titulos[i:i + 50]))
        for p in d.get("query", {}).get("pages", {}).values():
            if "revisions" in p:
                res[p["title"]] = p["revisions"][0]["slots"]["main"]["*"]
        print("  páginas:", min(i + 50, len(titulos)), "/", len(titulos))
    return res


def infobox(w):
    """Campos do {{Infobox Object}}: separa por '|' só fora de [[...]] e {{...}} (há páginas com vários campos na mesma linha)."""
    if "{{Infobox Object" not in (w or ""):
        return None
    t = w.split("{{Infobox Object", 1)[1]
    partes, atual, prof, i = [], "", 0, 0
    while i < len(t):
        dois = t[i:i + 2]
        if dois in ("{{", "[["):
            prof += 1
            atual += dois
            i += 2
            continue
        if dois in ("}}", "]]"):
            if prof == 0 and dois == "}}":
                break
            prof -= 1
            atual += dois
            i += 2
            continue
        if t[i] == "|" and prof == 0:
            partes.append(atual)
            atual = ""
        else:
            atual += t[i]
        i += 1
    partes.append(atual)
    f = {}
    for parte in partes:
        if "=" in parte:
            k, v = parte.split("=", 1)
            if re.match(r"^\s*[\w ]+\s*$", k):
                f[k.strip()] = v.strip()
    return f


def limpa(t):
    t = re.sub(r"<!--.*?-->", "", t or "")
    t = re.sub(r"\{\{[^{}]*\}\}", "", t)
    t = re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]", r"\1", t)
    t = re.sub(r"'''?|<[^>]+>", " ", t)
    return re.sub(r"\s+", " ", t).strip(" ,;")


def slug(t):
    return re.sub(r"[^a-z0-9]+", "-", t.lower().replace("'", "")).strip("-")


def numero(t):
    """'30,000' / '30k' / '1.5kk' -> int"""
    t = (t or "").strip().lower().replace(",", "").replace(" ", "").rstrip("+.")
    m = re.match(r"^(\d+(?:\.\d+)?)(kk|k)?$", t)
    if not m:
        return None
    v = float(m.group(1)) * (1000000 if m.group(2) == "kk" else 1000 if m.group(2) == "k" else 1)
    return int(round(v))


def preco(f):
    """-> (estimado ou None, texto da wiki ou None)"""
    v = re.sub(r"\s*gps?\.?$", "", limpa(f.get("value", ""))).rstrip(".")
    if v and v not in ("?", "-", "--", "0"):
        partes = [numero(x) for x in re.split(r"\s*(?:-|–|to)\s*", v)]
        partes = [x for x in partes if x]
        if partes:
            return int(sum(partes) / len(partes)), v
        return None, v
    npc = numero(f.get("npcprice", "")) or 0
    moeda = limpa(f.get("pricecurrency", ""))
    if npc and moeda and "gold" not in moeda.lower():
        return None, "NPC vende por " + format(npc, ",") + " " + moeda
    if npc:
        return npc, "NPC vende por " + format(npc, ",")
    npc = numero(f.get("npcvalue", "")) or 0
    if npc:
        return npc, "NPC compra por " + format(npc, ",")
    return None, None


VOC = [("knight", "k"), ("paladin", "p"), ("sorcerer", "s"), ("druid", "d"), ("monk", "m")]
TIPO_VOC = {"sword": "k", "axe": "k", "club": "k", "distance": "p", "throwing": "p", "fist": "m", "wand": "s", "rod": "d"}


def vocacoes(f):
    v = f.get("vocrequired", "").lower()
    l = [c for n, c in VOC if n in v]
    if l:
        return l, False
    if f.get("objectclass") == "Weapons":
        t = (f.get("weapontype", "") + " " + f.get("primarytype", "")).lower()
        for n, c in TIPO_VOC.items():
            if n in t:
                return [c], True
    return [], False


# tipos de arma que não são equipamento de verdade (treino, ferramentas, itens de quest)
NAO_ARMA = ("ammunition", "exercise", "training", "tools", "quest", "creature")


def slot_de(f):
    s = f.get("slot", "").strip().lower()
    classe = f.get("objectclass", "")
    if classe == "Weapons":
        pt = f.get("primarytype", "").lower()
        if not pt or any(x in pt for x in NAO_ARMA):
            return None
        return "weapon"
    if classe != "Body Equipment":
        return None
    return SLOT.get(s)


# Rings e Amulets: só os que dão algum atributo e não têm cargas (os de duração, como os enchanted, ficam)
ATRIBUTOS = ("attrib", "resist", "armor", "defense", "mantra", "elementalbond", "imbueslots", "augments",
             "manaleech_ch", "manaleech_am", "hpleech_ch", "hpleech_am")


def joia_util(f):
    if limpa(f.get("charges", "")) not in ("", "0", "-", "--", "?"):
        return False
    return any(limpa(f.get(c, "")) not in ("", "0", "-", "--", "?") for c in ATRIBUTOS)


def baixar_imagens(pedidos, forcar, base=API):
    """pedidos: {chave: (arquivo na wiki, nome local)} -> {chave: caminho relativo}"""
    os.makedirs(DIR_IMG, exist_ok=True)
    res, faltam = {}, []
    for chave, (arq, local) in pedidos.items():
        destino = os.path.join(DIR_IMG, local)
        # sprite salvo à mão em PNG (a wiki BR recusa o download direto de alguns, como o da Greed Backpack)
        png = os.path.splitext(local)[0] + ".png"
        if os.path.exists(destino) and not forcar:
            res[chave] = "img/equipamentos/" + local
        elif os.path.exists(os.path.join(DIR_IMG, png)):
            res[chave] = "img/equipamentos/" + png
        else:
            faltam.append((chave, arq, local))
    print("imagens a baixar:", len(faltam))
    for i in range(0, len(faltam), 50):
        lote = faltam[i:i + 50]
        d = api(base, action="query", prop="imageinfo", iiprop="url", titles="|".join("File:" + a for _, a, _ in lote))
        q = d.get("query", {})
        norm = {n["to"]: n["from"] for n in q.get("normalized", [])}
        urls = {}
        for p in q.get("pages", {}).values():
            if p.get("imageinfo"):
                urls[norm.get(p["title"], p["title"]).split(":", 1)[1]] = p["imageinfo"][0]["url"]
        for chave, arq, local in lote:
            if arq in urls:
                try:
                    dados = _get(urls[arq])
                except Exception as e:
                    print("  falhou", arq, e)
                    continue
                with open(os.path.join(DIR_IMG, local), "wb") as fh:
                    fh.write(dados)
                res[chave] = "img/equipamentos/" + local
        print("  imagens:", min(i + 50, len(faltam)), "/", len(faltam))
    return res


def montar(titulo, f, rec, pedidos, pedidos_br):
    """Monta o item da página a partir do infobox (None se ele não entra na lista)."""
    if titulo in rec:
        # recipiente: dados da wiki em inglês quando a página existe lá; senão, da wiki BR
        fb = rec[titulo]
        if not f:
            f = {"name": titulo, "volume": fb.get("volume", ""), "weight": fb.get("weight", ""),
                 "imbueslots": fb.get("imbuement", ""), "value": fb.get("value", ""),
                 "marketable": "no" if fb.get("mercado", "").lower() in ("não", "nao") else "yes"}
            pedidos_br[titulo] = (titulo + ".gif", slug(titulo) + ".gif")
        f["__slot"] = "backpack"
    elif not f:
        return None
    if f.get("status", "").lower() == "deprecated" or f.get("deprecated", "").lower() in ("yes", "true") or f.get("pickupable", "yes").lower() == "no":
        return None
    s = f.pop("__slot", None) or slot_de(f)
    if s == "backpack" and titulo not in rec:
        return None
    if not s or s in ("ring", "amulet") and not joia_util(f):
        return None
    voc, inferida = vocacoes(f)
    est, txt = preco(f)
    it = {"n": f.get("name") or titulo, "s": s, "v": voc}
    if inferida:
        it["vi"] = 1
    for c in CAMPOS:
        val = limpa(f.get(c, ""))
        if val and val not in ("?", "-", "--", "0"):
            it[c] = val
    it["lv"] = numero(it.pop("levelrequired", "")) or 0
    it.pop("vocrequired", None)
    if est is not None:
        it["p"] = est
    if txt:
        it["pt"] = txt
    notas = f.get("notes", "")
    it["_quest"] = bool(re.search(r"\[\[[^\]|]*Quest", notas)) or "reward" in notas.lower()
    it["_npc"] = limpa(f.get("buyfrom", "")) not in ("", "-", "--", "?")
    if f.get("status", "").lower() == "unavailable":
        if TIRAR_INDISPONIVEIS:
            return None
        it["ind"] = 1
    if f.get("marketable", "").lower() == "no":
        it["nm"] = 1
    if f.get("itemid"):
        it["id"] = f["itemid"].split(",")[0].strip()
    img = limpa(f.get("image", "")) or titulo
    arq = img if re.search(r"\.(gif|png)$", img, re.I) else img + ".gif"
    if titulo not in pedidos_br:
        pedidos[titulo] = (arq.replace("_", " "), slug(titulo) + os.path.splitext(arq)[1].lower())
    else:
        it["br"] = 1
    it["w"] = titulo
    return it


def main():
    forcar = "--forcar-img" in sys.argv
    titulos = []
    for c in CATEGORIAS:
        m = membros(c)
        print(c, len(m))
        titulos += m
    rec = recipientes()
    titulos = sorted(set(titulos) | set(rec))
    titulos = [t for t in titulos if "(Replica)" not in t]
    print("páginas únicas:", len(titulos))
    textos = conteudo(titulos)

    itens, pedidos, pedidos_br = [], {}, {}
    mediana = {}
    try:
        m = open(os.path.join(BASE, "equipamentos-mercado.js"), encoding="utf-8").read()
        mediana = json.loads(m[m.index("{\"coletado"):m.rindex("}") + 1])["mediana"]
    except (OSError, ValueError):
        print("sem equipamentos-mercado.js: a aba Todas usa só o critério de quest")
    for titulo in titulos:
        it = montar(titulo, infobox(textos.get(titulo)), rec, pedidos, pedidos_br)
        if it:
            itens.append(it)

    # itens com versão enchanted/charged: fica só essa versão
    nomes = {it["n"] for it in itens}
    tirar = {n for n in nomes if "Enchanted " + n in nomes or "Charged " + n in nomes}
    if tirar:
        print("versão comum trocada pela enchanted/charged:", sorted(tirar))
    tirar |= TIRAR_NOMES
    itens = [it for it in itens if it["n"] not in tirar]

    # corte por level: só nos itens de vocação (backpacks e itens de todas as vocações ficam)
    def fica(it):
        if it["s"] == "backpack" or not it["v"] or it["n"] in MANTER_NOMES:
            return True
        if it["lv"]:
            return it["lv"] >= LEVEL_MIN
        return SEM_LEVEL == "manter" or SEM_LEVEL == "imbuement" and bool(it.get("imbueslots"))
    antes = len(itens)
    itens = [it for it in itens if fica(it)]
    print("corte de level (<%d, sem level: %s): saíram %d" % (LEVEL_MIN, SEM_LEVEL, antes - len(itens)))

    # aba Todas: só quest e raros
    def fica_todas(it):
        if it["v"] or it["s"] == "backpack" or it["n"] in MANTER_NOMES:
            return True
        if it["_npc"]:
            return False
        pm = (mediana.get(it.get("id")) or [None])[0]
        if it["_quest"] and (pm is None or pm >= QUEST_MIN):
            return True
        return pm is not None and pm >= RARO_MIN
    antes = len(itens)
    itens = [it for it in itens if fica_todas(it)]
    print("aba Todas (quest + raros): saíram %d" % (antes - len(itens)))
    for it in itens:
        it.pop("_quest", None)
        it.pop("_npc", None)

    imgs = baixar_imagens(pedidos, forcar)
    imgs.update(baixar_imagens(pedidos_br, forcar, API_BR))
    for it in itens:
        if it["w"] in imgs:
            it["img"] = imgs[it["w"]]
        if it["w"] == it["n"]:
            del it["w"]

    ordem = ["helmet", "armor", "legs", "boots", "weapon", "shield", "amulet", "ring", "backpack"]
    # backpacks: do maior volume para o menor
    itens.sort(key=lambda x: (ordem.index(x["s"]), -(numero(x.get("volume", "")) or 0) if x["s"] == "backpack" else 0,
                              -x["lv"], x["n"]))
    contagem = {s: sum(1 for x in itens if x["s"] == s) for s in ordem}
    print("itens:", len(itens), contagem, "sem imagem:", sum(1 for x in itens if "img" not in x))

    with open(ARQ_SAIDA, "w", encoding="utf-8") as fh:
        fh.write("/* Gerado por coletar_equipamentos.py em " + time.strftime("%Y-%m-%d") +
                 ". Fonte: TibiaWiki (tibia.fandom.com), {{Infobox Object}} de cada item.\n"
                 "   n nome, s slot, v vocações (k p s d m; vazio = qualquer), vi vocação deduzida pelo tipo da arma,\n"
                 "   lv level, p preço estimado (gps), pt texto do preço na wiki, nm não vai ao Market, ind não se obtém mais, w página na wiki,\n"
                 "   br dados da TibiaWiki BR (item sem página na wiki em inglês),\n"
                 "   demais campos com o nome do infobox. */\n")
        fh.write("window.EQUIPAMENTOS = ")
        json.dump(itens, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")
    print("gravado", ARQ_SAIDA)


if __name__ == "__main__":
    main()
