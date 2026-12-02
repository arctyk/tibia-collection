"""
Gera img/montarias-frente/*.gif: a animação da montaria só de frente (andando), sem girar.

Os GIFs da TibiaWiki (img/montarias/) mostram as 4 direções em sequência (sul, leste, norte, oeste), cada uma com
o mesmo número de quadros. Aqui fica só o primeiro bloco (sul = de frente) e, se o ciclo de passos se repete dentro
dele, só uma volta do ciclo. Rode depois de coletar_montarias.py.
"""
import hashlib
import json
import os

from PIL import Image, ImageSequence

BASE = os.path.dirname(os.path.abspath(__file__))
ORIGEM = os.path.join(BASE, "img", "montarias")
DESTINO = os.path.join(BASE, "img", "montarias-frente")


def assinatura(im):
    return hashlib.md5(im.tobytes()).hexdigest()


def frente(caminho, saida):
    gif = Image.open(caminho)
    quadros, tempos = [], []
    for q in ImageSequence.Iterator(gif):
        quadros.append(q.convert("RGBA"))
        tempos.append(q.info.get("duration", 100) or 100)
    n = len(quadros)
    if n < 4 or n % 4:
        return False                      # imagem parada ou num formato diferente: fica a original
    bloco = n // 4
    quadros, tempos = quadros[:bloco], tempos[:bloco]
    # o bloco costuma repetir o mesmo ciclo (ex.: 8 quadros × 3): fica uma volta só
    sig = [assinatura(q) for q in quadros]
    for ciclo in range(1, bloco):
        if bloco % ciclo == 0 and all(sig[i] == sig[i % ciclo] for i in range(bloco)):
            quadros, tempos = quadros[:ciclo], tempos[:ciclo]
            break
    quadros[0].save(saida, save_all=True, append_images=quadros[1:], duration=tempos, loop=0, disposal=2, optimize=False)
    # recorte da área com desenho (todos os quadros juntos), para centralizar como nas outras figuras
    caixa = None
    for q in quadros:
        b = q.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
        if b:
            caixa = b if not caixa else (min(caixa[0], b[0]), min(caixa[1], b[1]), max(caixa[2], b[2]), max(caixa[3], b[3]))
    if not caixa:
        return [0, 0, gif.width, gif.height, gif.width, gif.height]
    return [caixa[0], caixa[1], caixa[2] - caixa[0], caixa[3] - caixa[1], gif.width, gif.height]


def main():
    os.makedirs(DESTINO, exist_ok=True)
    mapa = {}
    for nome in sorted(os.listdir(ORIGEM)):
        if not nome.lower().endswith(".gif"):
            continue
        r = frente(os.path.join(ORIGEM, nome), os.path.join(DESTINO, nome))
        if r:
            mapa["img/montarias/" + nome] = ["img/montarias-frente/" + nome, r]
    with open(os.path.join(BASE, "montarias-frente.js"), "w", encoding="utf-8") as f:
        f.write("// Gerado por gerar_montarias_frente.py: sprite de frente (animado, sem girar) e o recorte dele.\n")
        f.write("window.MONTARIAS_FRENTE = " + json.dumps(mapa, separators=(",", ":")) + ";\n")
    print(len(mapa), "montarias de frente em", DESTINO)


if __name__ == "__main__":
    main()
