#!/usr/bin/env python3
"""
Sprites dos trajes de hireling (página Expansões), masculino e feminino, de frente e animados como no jogo
quando o hireling está parado (os quadros "parados" da folha: mexe nas coisas, conta moedas etc.).
Fonte: folhas do Outfiter da TibiaWiki ("Outfiter:Other/Hireling <Traje>" e "... Female"), montadas
como no Outfitter do site (coletar_outfitter.py) com as cores padrão. O Citizen sai das prévias já geradas.

    img/store/hireling-<traje>-<m|f>.webp   animado (WebP sem perdas)
    img/store/hireling-citizen-<m|f>.png    o Citizen não tem animação parado

Uso:  python gerar_hirelings.py
"""
import base64
import os
import re
import shutil

from PIL import Image

import coletar_outfitter as co

TRAJES = ["Servant", "Banker", "Cook", "Steward", "Trader"]
DEST = os.path.join(co.BASE, "img", "store")


def folha(titulo):
    d = co.api(action="query", prop="revisions", rvprop="content", rvslots="main", titles=titulo)
    texto = d["query"]["pages"][0]["revisions"][0]["slots"]["main"]["content"]
    m = re.search(r"data:image/png;base64,([\w+/=\s]+)", texto)
    import io
    return Image.open(io.BytesIO(base64.b64decode(re.sub(r"\s", "", m.group(1))))).convert("RGB")


# ms de cada quadro, do Outfiter da TibiaWiki (MediaWiki:Outfiter.js, outfiter_special_delays_standing):
# quase tudo 100 ms, com uma pausa longa no começo do ciclo. O Servant vai e volta (0 1 2 3 4 3 2 1).
TEMPOS = {
    "Banker": [2000, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
    "Trader": [1000, 100, 300, 100, 100, 100, 100, 100, 1000, 100, 100],
    "Cook": [2000, 100, 300, 100, 100, 100, 100, 100, 100, 200, 100],
    "Steward": [1000, 100, 100, 100, 200, 100, 100, 100, 1000, 100, 300, 100],
    "Servant": [2000, 100, 100, 100, 2000, 100, 100, 100],
}
VAI_VOLTA = {"Servant"}


def animacao(folha, meta, nome):
    base = re.sub(r" Female$", "", nome)          # a versão feminina segue as regras da masculina
    parado = co._meta(meta, "parado", base) or 1  # folhas destes trajes: 1 linha por quadro (sem addons, não montam)
    quadros = []
    for q in range(parado):
        d = co._pedaco(folha, co.SUL * 2, q, False)
        m = co._pedaco(folha, co.SUL * 2 + 1, q, False)
        quadros.append(co._colorir(d.convert("RGBA"), m.convert("RGB"), co.CORES_PADRAO, meta["cores"]))
    return co._recortar(quadros)


def main():
    meta = co.metadados()
    for t in TRAJES:
        for sufixo, g in (("", "m"), (" Female", "f")):
            nome = "Hireling " + t + sufixo
            qs = animacao(folha("Outfiter:Other/" + nome), meta, nome)
            if t in VAI_VOLTA:
                qs = qs + qs[-2:0:-1]
            tempos = TEMPOS[t]
            assert len(tempos) == len(qs), (nome, len(tempos), len(qs))
            destino = os.path.join(DEST, "hireling-%s-%s.webp" % (t.lower(), g))
            qs[0].save(destino, save_all=True, append_images=qs[1:], duration=tempos, loop=0, lossless=True)
            velho = destino[:-5] + ".png"
            if os.path.exists(velho):
                os.remove(velho)
            print(nome, qs[0].size, len(qs), "quadros")
    for g, pasta in (("m", "male"), ("f", "female")):
        shutil.copyfile(os.path.join(co.DESTINO, "previa", pasta, "citizen-0.png"), os.path.join(DEST, "hireling-citizen-%s.png" % g))


if __name__ == "__main__":
    main()
