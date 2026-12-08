#!/usr/bin/env python3
"""
Dados da página Map (mapa.html).

Uso:  python gerar_mapa.py              (baixa o que falta)
      python gerar_mapa.py --forcar     (baixa tudo de novo)

1. Mapa: as 16 imagens de andar do projeto tibiamaps (https://github.com/tibiamaps/tibia-map-data),
   1 pixel = 1 sqm, salvas em img/mapa/floor-00.png ... floor-15.png.
2. Spawns: a lista do Task Delivery Map do TibiaRoute (https://tibiaroute.com/api/delivery-task-spots), que
   traz cada local com o nome da área, se é free ou premium e os spawns por andar. As criaturas do bestiário que
   não estão lá vêm do mapa do servidor aberto Canary (https://github.com/opentibiabr/canary,
   data-otservbr-global/world/otservbr-monster.xml), agrupadas em locais pela distância. Só entram as criaturas
   do bestiário (bestiario-dados.js). Gera mapa-spawns.js:

   window.MAPA = {"x0": 31744, "y0": 30976, "largura": 2560, "altura": 2048}
   window.MAPA_LOCAIS = ["Yalahar", "Port Hope", ...]                   # nomes das áreas
   window.SPAWNS = {"Dragon": {"p": [x, y, z, x, y, z, ...],          # cada spawn (x, y relativos a x0/y0)
                               "s": [[x, y, z, n, zmin, zmax, premium, local, [z, n, z, n, ...]], ...]}}
   Em cada local (s): centro, andar com mais spawns, total, andares mínimo/máximo, premium (1 = premium, 0 = free,
   -1 = não se sabe), índice do nome em MAPA_LOCAIS (-1 = sem nome) e quantos spawns há em cada andar.
   window.SEM_SPAWN = {"Radiant Acolyte": [x, y, z, ...], ...}     # bestiário sem spawn nas fontes: local
   aproximado pela TibiaWiki ({{Mapper Coords}} da criatura ou da área citada; lista vazia = não se sabe).
"""
import json
import os
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET

BASE = os.path.dirname(os.path.abspath(__file__))
DIR_MAPA = os.path.join(BASE, "img", "mapa")
SAIDA = os.path.join(BASE, "mapa-spawns.js")
URL_ANDAR = "https://tibiamaps.github.io/tibia-map-data/floor-%02d-map.png"
URL_LIMITES = "https://tibiamaps.github.io/tibia-map-data/bounds.json"
URL_SPAWNS = "https://raw.githubusercontent.com/opentibiabr/canary/main/data-otservbr-global/world/otservbr-monster.xml"
CACHE_SPAWNS = os.path.join(DIR_MAPA, "otservbr-monster.xml")
URL_TIBIAROUTE = "https://tibiaroute.com/api/delivery-task-spots"
CACHE_TIBIAROUTE = os.path.join(DIR_MAPA, "tibiaroute-spots.json")
USER_AGENT = "Mozilla/5.0 (compatible; TibiaCollection/1.0; painel de uso pessoal)"
DIST_SPOT = 14   # spawns a até 14 sqm um do outro (em x e y) ficam no mesmo spot

# nomes do Canary que são diferentes no bestiário
APELIDOS = {"monk": "Monk (Creature)", "nomad": "Nomad (Basic)", "fish": "Fish (Creature)",
            "blue butterfly": "Butterfly (Blue)", "purple butterfly": "Butterfly (Purple)", "red butterfly": "Butterfly (Red)",
            "northern pike": "Northern Pike (Creature)", "sabretooth": "Sabretooth (Creature)"}
CACHE_WIKI = os.path.join(DIR_MAPA, "wiki-locais.json")


def baixar(url, destino=None):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": USER_AGENT}), timeout=120) as r:
        dados = r.read()
    if destino:
        with open(destino, "wb") as f:
            f.write(dados)
    return dados


def bestiario():
    with open(os.path.join(BASE, "bestiario-dados.js"), encoding="utf-8") as f:
        txt = f.read()
    return json.loads(txt[txt.index("["):txt.rindex("]") + 1])


def spots(pontos):
    """Agrupa spawns próximos (ligação simples em x/y, qualquer andar) em spots."""
    n = len(pontos)
    pai = list(range(n))

    def raiz(i):
        while pai[i] != i:
            pai[i] = pai[pai[i]]
            i = pai[i]
        return i

    # grade para achar vizinhos rápido
    grade = {}
    for i, (x, y, z) in enumerate(pontos):
        grade.setdefault((x // DIST_SPOT, y // DIST_SPOT), []).append(i)
    for i, (x, y, z) in enumerate(pontos):
        gx, gy = x // DIST_SPOT, y // DIST_SPOT
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for j in grade.get((gx + dx, gy + dy), ()):
                    if j > i and abs(pontos[j][0] - x) <= DIST_SPOT and abs(pontos[j][1] - y) <= DIST_SPOT:
                        pai[raiz(j)] = raiz(i)
    grupos = {}
    for i in range(n):
        grupos.setdefault(raiz(i), []).append(pontos[i])
    res = []
    for g in grupos.values():
        zs = [p[2] for p in g]
        z = max(set(zs), key=zs.count)                      # andar com mais spawns
        no_andar = [p for p in g if p[2] == z]
        cx = round(sum(p[0] for p in no_andar) / len(no_andar))
        cy = round(sum(p[1] for p in no_andar) / len(no_andar))
        andares = sorted(set(zs))
        res.append([cx, cy, z, len(g), min(zs), max(zs), -1, -1, [v for a in andares for v in (a, zs.count(a))]])
    res.sort(key=lambda s: -s[3])
    return res


def mapper(t):
    """Coordenadas {{Mapper Coords|129.143|123.160|13}} de um texto da wiki -> [(x, y, z)] absolutos."""
    res = []
    for xa, ya, z in re.findall(r"Mapper Coords\|(\d+\.\d+)\|(\d+\.\d+)\|(\d+)", t):
        x1, x2 = map(int, xa.split(".")); y1, y2 = map(int, ya.split("."))
        res.append((x1 * 256 + x2, y1 * 256 + y2, int(z)))
    return res


def locais_wiki(nomes, forcar):
    """Criaturas sem spawn conhecido: local aproximado pela TibiaWiki (coordenadas da própria criatura ou da área)."""
    cache = {}
    if os.path.exists(CACHE_WIKI) and not forcar:
        with open(CACHE_WIKI, encoding="utf-8") as f:
            cache = json.load(f)
    faltam = [n for n in nomes if n not in cache]
    if faltam:
        import coletar_bestiario as cb
        boxes = cb.infoboxes(faltam)
        links = {}
        for n in faltam:
            loc = boxes.get(n, {}).get("location", "")
            cache[n] = {"proprias": mapper(loc), "links": [l.strip() for l in re.findall(r"\[\[([^\]|#]+)", loc)]}
            for l in cache[n]["links"]:
                links[l] = None
        ks = list(links)
        areas = cache.get("__areas__", {})
        ks = [k for k in ks if k not in areas]
        for i in range(0, len(ks), 40):
            d = cb.api(action="query", prop="revisions", rvprop="content", rvslots="main", titles="|".join(ks[i:i + 40]), redirects=1)
            volta = {x["to"]: x["from"] for x in d["query"].get("redirects", []) + d["query"].get("normalized", [])}
            for pg in d["query"]["pages"].values():
                txt = pg.get("revisions", [{}])[0].get("slots", {}).get("main", {}).get("*", "")
                t = pg["title"]
                while t in volta and t not in ks:
                    t = volta[t]
                areas[t] = mapper(txt)[:1]
        cache["__areas__"] = areas
        with open(CACHE_WIKI, "w", encoding="utf-8") as f:
            json.dump(cache, f, ensure_ascii=False)
    areas = cache.get("__areas__", {})
    res = {}
    for n in nomes:
        c = cache.get(n, {})
        pts = [tuple(p) for p in c.get("proprias", [])]
        if not pts:
            # pela área: só quando o texto cita no máximo 2 lugares com coordenadas (eventos em todas as cidades ficam sem)
            ar = [tuple(areas[l][0]) for l in c.get("links", []) if areas.get(l)]
            pts = ar if len(ar) <= 2 else []
        res[n] = sorted(set(pts))
    return res


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except AttributeError:
        pass
    forcar = "--forcar" in sys.argv
    os.makedirs(DIR_MAPA, exist_ok=True)

    limites = json.loads(baixar(URL_LIMITES))
    x0, y0 = limites["xMin"], limites["yMin"]
    print("Mapa:", limites)
    for z in range(16):
        arq = os.path.join(DIR_MAPA, "floor-%02d.png" % z)
        if forcar or not os.path.exists(arq):
            baixar(URL_ANDAR % z, arq)
            print("  andar %d baixado" % z)

    if forcar or not os.path.exists(CACHE_SPAWNS):
        print("Baixando spawns do Canary...")
        baixar(URL_SPAWNS, CACHE_SPAWNS)

    nomes = {c["nome"].lower(): c["nome"] for c in bestiario()}
    for k, v in APELIDOS.items():
        nomes[k] = v
    por_criatura, fora = {}, {}
    for _, el in ET.iterparse(CACHE_SPAWNS):
        if el.tag != "monster" or el.get("centerx") is None:
            continue
        cx, cy, cz = int(el.get("centerx")), int(el.get("centery")), int(el.get("centerz"))
        for m in el.findall("monster"):
            nome = m.get("name", "").strip()
            alvo = nomes.get(nome.lower()) or nomes.get(re.sub(r"\s+", " ", nome.lower()))
            x, y = cx + int(m.get("x", 0)) - x0, cy + int(m.get("y", 0)) - y0
            if not alvo:
                fora[nome] = fora.get(nome, 0) + 1
                continue
            if 0 <= x < limites["width"] and 0 <= y < limites["height"]:
                # x e y da criatura são deslocamentos a partir do centro; z já é o andar (igual ao centerz)
                por_criatura.setdefault(alvo, []).append((x, y, int(m.get("z", cz))))
        el.clear()

    if forcar or not os.path.exists(CACHE_TIBIAROUTE):
        print("Baixando spots do TibiaRoute...")
        baixar(URL_TIBIAROUTE, CACHE_TIBIAROUTE)
    with open(CACHE_TIBIAROUTE, encoding="utf-8") as f:
        rota = json.load(f)

    dados, locais, idx_local, fonte = {}, [], {}, {}
    def local(nome):
        nome = re.sub(r"\s*-\s*Route$", "", (nome or "").strip())   # "Mistrock Cyclops EK - Route": rota do site deles
        if not nome:
            return -1
        if nome not in idx_local:
            idx_local[nome] = len(locais)
            locais.append(nome)
        return idx_local[nome]

    for e in rota:
        alvo = nomes.get(e["monster"]["name"].lower())
        if not alvo or not e.get("spots"):
            continue
        pts, sps = set(), []
        for sp in e["spots"]:
            meus = [(w["x"] - x0, w["y"] - y0, w["z"]) for w in sp["spawns"]
                    if 0 <= w["x"] - x0 < limites["width"] and 0 <= w["y"] - y0 < limites["height"]]
            if not meus:
                continue
            pts.update(meus)
            zs = [p[2] for p in meus]
            andares = sorted(set(zs))
            z = max(andares, key=lambda a: (zs.count(a), -abs(a - 7)))   # andar com mais spawns
            no_andar = [p for p in meus if p[2] == z]
            cx = round(sum(p[0] for p in no_andar) / len(no_andar))
            cy = round(sum(p[1] for p in no_andar) / len(no_andar))
            prem = sp.get("premiumAccount")
            sps.append([cx, cy, z, len(meus), min(zs), max(zs), -1 if prem is None else int(bool(prem)),
                        local(sp.get("locationName")), [v for a in andares for v in (a, zs.count(a))]])
        if sps:
            sps.sort(key=lambda s: -s[3])
            dados[alvo] = {"p": [v for p in sorted(pts) for v in p], "s": sps}
            fonte[alvo] = "TibiaRoute"

    # o que o TibiaRoute não tem vem do Canary
    for nome, pts in sorted(por_criatura.items()):
        if nome in dados:
            continue
        pts = sorted(set(pts))
        dados[nome] = {"p": [v for p in pts for v in p], "s": spots(pts)}
        fonte[nome] = "Canary"
    dados = dict(sorted(dados.items()))
    print("Do Canary (fora do TibiaRoute):", sorted(n for n, f_ in fonte.items() if f_ == "Canary"))
    # criaturas do bestiário sem spawn em nenhuma das fontes: local aproximado pela TibiaWiki (pode ficar vazio)
    sem_spawn = {}
    for n, pts in locais_wiki(sorted(c["nome"] for c in bestiario() if c["nome"] not in dados), forcar).items():
        sem_spawn[n] = [v for p in pts if 0 <= p[0] - x0 < limites["width"] and 0 <= p[1] - y0 < limites["height"]
                        for v in (p[0] - x0, p[1] - y0, p[2])]
    with open(SAIDA, "w", encoding="utf-8") as f:
        f.write("// Gerado por gerar_mapa.py (spawns do TibiaRoute e, para o que falta, do Canary). Não edite à mão.\n")
        f.write("window.MAPA = " + json.dumps({"x0": x0, "y0": y0, "largura": limites["width"], "altura": limites["height"]}) + ";\n")
        f.write("window.MAPA_LOCAIS = " + json.dumps(locais, ensure_ascii=False, separators=(",", ":")) + ";\n")
        f.write("window.SPAWNS = " + json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + ";\n")
        f.write("window.SEM_SPAWN = " + json.dumps(sem_spawn, ensure_ascii=False, separators=(",", ":")) + ";\n")
    total = sum(len(v["p"]) // 3 for v in dados.values())
    print("\nPronto:", len(dados), "criaturas,", total, "spawns,", sum(len(v["s"]) for v in dados.values()), "spots.")
    print("Arquivo:", round(os.path.getsize(SAIDA) / 1e6, 2), "MB")
    sem = sorted(set(nomes.values()) - set(dados))
    print("Criaturas do bestiário sem spawn no mapa (%d):" % len(sem), sem[:60], "..." if len(sem) > 60 else "")
    print("Nomes do Canary fora do bestiário (mais comuns):", sorted(fora.items(), key=lambda x: -x[1])[:15])


if __name__ == "__main__":
    main()
