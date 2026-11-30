#!/usr/bin/env python3
"""
Baixa as folhas de sprites do Outfiter da TibiaWiki em inglês (tibia.fandom.com, namespace "Outfiter:")
para img/outfitter/. Cada página guarda um PNG em base64 com as 4 direções, os quadros parado/andando,
os addons e as máscaras de cor.

    img/outfitter/male/<slug>.png     outfits masculinos
    img/outfitter/female/<slug>.png   outfits femininos
    img/outfitter/mount/<slug>.png    montarias
    outfitter-lista.js                nomes da wiki -> arquivo local (gerado aqui)

Uso:
    python coletar_outfitter.py           # baixa só o que ainda não existe
    python coletar_outfitter.py --forcar  # baixa tudo de novo
"""
import base64
import json
import os
import re
import sys
import urllib.parse

import coletar

BASE = os.path.dirname(os.path.abspath(__file__))
DESTINO = os.path.join(BASE, "img", "outfitter")
TIPOS = {"Male": "male", "Female": "female", "Mount": "mount"}
NS_OUTFITER = 114


def api(**p):
    p.update(format="json", formatversion="2")
    return json.loads(coletar._get(coletar.API_FANDOM + "?" + urllib.parse.urlencode(p)))


def paginas():
    todas, cont = [], {}
    while True:
        d = api(action="query", list="allpages", apnamespace=NS_OUTFITER, aplimit=500, **cont)
        todas += [x["title"] for x in d["query"]["allpages"]]
        if "continue" not in d:
            return todas
        cont = {"apcontinue": d["continue"]["apcontinue"]}


def main():
    forcar = "--forcar" in sys.argv
    lista = {v: {} for v in TIPOS.values()}
    alvo = []
    for t in paginas():
        m = re.match(r"Outfiter:(Male|Female|Mount)/(.+)$", t)
        if not m:
            continue
        tipo, nome = TIPOS[m.group(1)], m.group(2)
        arq = os.path.join(DESTINO, tipo, coletar.slug(nome) + ".png")
        lista[tipo][nome] = os.path.relpath(arq, BASE).replace("\\", "/")
        if forcar or not os.path.exists(arq):
            alvo.append((t, arq))
    for tipo in TIPOS.values():
        os.makedirs(os.path.join(DESTINO, tipo), exist_ok=True)
    print("para baixar:", len(alvo), flush=True)
    for i in range(0, len(alvo), 20):
        lote = dict(alvo[i:i + 20])
        d = api(action="query", prop="revisions", rvprop="content", rvslots="main", titles="|".join(lote))
        for pg in d["query"]["pages"]:
            arq = lote.get(pg["title"])
            if not arq or "revisions" not in pg:
                print("  sem conteúdo:", pg["title"], flush=True)
                continue
            texto = pg["revisions"][0]["slots"]["main"]["content"]
            m = re.search(r"data:image/png;base64,([\w+/=\s]+)", texto)
            if not m:
                print("  sem imagem:", pg["title"], flush=True)
                continue
            with open(arq, "wb") as f:
                f.write(base64.b64decode(re.sub(r"\s", "", m.group(1))))
        print("  %d/%d" % (min(i + 20, len(alvo)), len(alvo)), flush=True)
    # só o que tem arquivo (as páginas que são só redirecionamento ficam de fora) e, além do nome da wiki,
    # o nome usado no site: "Golden Outfit" -> "Golden", "Draptor (Mount)" -> "Draptor", "The Hellgrip" -> "Hellgrip"
    for tipo, mapa in lista.items():
        reais = {n: a for n, a in mapa.items() if os.path.exists(os.path.join(BASE, a))}
        for n, a in list(reais.items()):
            for alt in (re.sub(r" (Outfit|\(Mount\))$", "", n), re.sub(r"^The ", "", n)):
                if alt != n and alt not in reais:
                    reais[alt] = a
        lista[tipo] = dict(sorted(reais.items()))
    meta = metadados()
    with open(os.path.join(BASE, "outfitter-lista.js"), "w", encoding="utf-8") as f:
        f.write("// Gerado por coletar_outfitter.py: folhas do Outfiter da TibiaWiki em inglês (nome na wiki -> arquivo)\n")
        f.write("// e as regras de montagem do script de lá (paleta, outfits sem addons, que não montam etc.).\n")
        f.write("window.OUTFITTER_LISTA = " + json.dumps(lista, ensure_ascii=False, indent=1) + ";\n")
        f.write("window.OUTFITTER_META = " + json.dumps(meta, ensure_ascii=False) + ";\n")
    print("meta:", {k: len(v) for k, v in meta.items()})
    gerar_previas(lista, meta, forcar)


# ---------- prévias prontas (montadas como no Outfitter, com as cores padrão) ----------
# img/outfitter/previa/<genero>/<slug>-<v>.png   de frente, parado; v = 0 sem addons, 1 addon 1, 2 addon 2, 3 os dois
# img/outfitter/previa/<genero>/<slug>-<v>.webp  girando nas 4 direções (página de Outfits)
# img/outfitter/previa/mount/<slug>.png          montaria de frente, parada
CORES_PADRAO = (78, 69, 58, 76)
SUL, GIRO = 2, (2, 3, 0, 1)   # direções: 0 norte, 1 leste, 2 sul, 3 oeste; o giro segue a ordem das imagens da wiki


def _pedaco(folha, x, y, quebrada):
    if quebrada and y >= 64:
        x, y = (y // 64) * 8 + x, y % 64
    if (x + 1) * 64 > folha.width or (y + 1) * 64 > folha.height:
        return None
    return folha.crop((x * 64, y * 64, x * 64 + 64, y * 64 + 64))


def _colorir(img, mascara, cores, paleta):
    from PIL import Image
    p, m = img.load(), mascara.load() if mascara else None
    for yy in range(64):
        for xx in range(64):
            r, g, b, a = p[xx, yy]
            if r == 255 and g == 0 and b == 255:
                p[xx, yy] = (0, 0, 0, 0)
                continue
            if not m:
                continue
            mr, mg, mb = m[xx, yy][:3]
            c = None
            if (mr, mg, mb) == (255, 255, 0): c = paleta[cores[0]]
            elif (mr, mg, mb) == (255, 0, 0): c = paleta[cores[1]]
            elif (mr, mg, mb) == (0, 255, 0): c = paleta[cores[2]]
            elif (mr, mg, mb) == (0, 0, 255): c = paleta[cores[3]]
            if c:
                p[xx, yy] = (c[0] * r // 255, c[1] * g // 255, c[2] * b // 255, a)
    return img


def _meta(meta, tabela, nome):
    t = meta.get(tabela, {})
    return t.get(nome) or t.get(nome + " Outfit") or t.get(nome + " (Mount)") or t.get("The " + nome) or 0


def _outfit(folha, meta, nome, direcao, a1, a2):
    from PIL import Image
    sem_addons, quebrada = bool(_meta(meta, "semAddons", nome)), bool(_meta(meta, "altura4096", nome))
    res = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    for i, usar in enumerate((True, a1 and not sem_addons, a2 and not sem_addons)):
        if not usar:
            continue
        d = _pedaco(folha, direcao * 2, i, quebrada)
        if d is None:
            continue
        d = _colorir(d.convert("RGBA"), _pedaco(folha, direcao * 2 + 1, i, quebrada).convert("RGB"), CORES_PADRAO, meta["cores"])
        res.alpha_composite(d)
    return res


def _recortar(imgs):
    caixa = None
    for im in imgs:
        b = im.getchannel("A").getbbox()
        if b:
            caixa = b if not caixa else (min(caixa[0], b[0]), min(caixa[1], b[1]), max(caixa[2], b[2]), max(caixa[3], b[3]))
    return [im.crop(caixa) for im in imgs] if caixa else imgs


def gerar_previas(lista, meta, forcar):
    from PIL import Image
    feitos = 0
    for genero in ("male", "female"):
        pasta = os.path.join(DESTINO, "previa", genero)
        os.makedirs(pasta, exist_ok=True)
        vistos = set()
        for nome, arq in lista[genero].items():
            slug = os.path.splitext(os.path.basename(arq))[0]
            if slug in vistos:
                continue
            vistos.add(slug)
            if not forcar and os.path.exists(os.path.join(pasta, slug + "-3.webp")):
                continue
            folha = Image.open(os.path.join(BASE, arq)).convert("RGB")
            for v in range(4):
                a1, a2 = bool(v & 1), bool(v & 2)
                _recortar([_outfit(folha, meta, nome, SUL, a1, a2)])[0].save(os.path.join(pasta, "%s-%d.png" % (slug, v)), optimize=True)
                giro = _recortar([_outfit(folha, meta, nome, d, a1, a2) for d in GIRO])
                giro[0].save(os.path.join(pasta, "%s-%d.webp" % (slug, v)), save_all=True, append_images=giro[1:],
                             duration=500, loop=0, lossless=True)
            feitos += 1
    pasta = os.path.join(DESTINO, "previa", "mount")
    os.makedirs(pasta, exist_ok=True)
    for nome, arq in lista["mount"].items():
        slug = os.path.splitext(os.path.basename(arq))[0]
        destino = os.path.join(pasta, slug + ".png")
        if not forcar and os.path.exists(destino):
            continue
        folha = Image.open(os.path.join(BASE, arq)).convert("RGB")
        mult = 2 if _meta(meta, "montariaCor", nome) else 1
        d = _pedaco(folha, SUL * mult, 0, False)
        if d is None:
            continue
        m = _pedaco(folha, SUL * mult + 1, 0, False) if mult == 2 else None
        _recortar([_colorir(d.convert("RGBA"), m.convert("RGB") if m else None, (0, 0, 0, 0), meta["cores"])])[0].save(destino, optimize=True)
        feitos += 1
    print("prévias geradas:", feitos)


def metadados():
    """Regras do script do Outfiter da wiki em inglês. Chaves com espaço no lugar do "_" de lá."""
    d = api(action="query", prop="revisions", rvprop="content", rvslots="main", titles="MediaWiki:Outfiter.js")
    js = d["query"]["pages"][0]["revisions"][0]["slots"]["main"]["content"]

    def objeto(nome):
        m = re.search(nome + r"\s*=\s*\{(.*?)\}", js, re.S)
        res = {}
        for k, v in re.findall(r"""['"]?([^'":,{}\n]+?)['"]?\s*:\s*(true|\d+)""", m.group(1) if m else ""):
            res[k.strip().replace("_", " ")] = True if v == "true" else int(v)
        return res

    m = re.search(r"outfiter_color_t\s*=\s*\[(.*?)\];", js, re.S)
    cores = [[int(a), int(b), int(c)] for a, b, c in re.findall(r"\[(\d+),\s*(\d+),\s*(\d+)\]", m.group(1))]
    return {
        "cores": cores,
        "semAddons": objeto("outfiter_a_names"),          # folha só com o corpo (sem linhas de addon)
        "naoMonta": objeto("outfiter_no_ride_names"),     # folha sem as linhas montado
        "vaiVolta": objeto("outfiter_pingpong_animation"),
        "parado": objeto("outfiter_sprites_standing"),    # quadros parados (padrão 1); andando vêm depois
        "altura4096": objeto("outfiter_4096h"),           # folha quebrada em blocos de 64 linhas lado a lado
        "montariaParado": objeto("outfiter_sprites_mount_standing"),
        "montariaCor": objeto("outfiter_mount_colourisable"),
    }
    print("FIM", {k: len(v) for k, v in lista.items()})


if __name__ == "__main__":
    main()
