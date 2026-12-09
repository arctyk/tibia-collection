#!/usr/bin/env python3
"""
Gera os pedestais (pixel art) do Tibia Collection em tema/collection/:

  pedestal-personagem.png  pedestal do personagem (coluna da esquerda): bloco de pedra com moldura dourada,
                           esmeraldas nos cantos, ornamentos dourados e base com volutas
  pedestal-boostados.png   os dois pedestais da criatura e do boss boostados do dia (coluna da direita): o pedestal
                           oficial do tibia.com (tema/pedestal.gif) com os adornos do Tibia Collection

Uso:  python gerar_pedestais.py

O desenho é feito em pixels "de verdade" (1 px = 1 px do CSS) e salvo em dobro (2x), como as outras peças do tema:
o CSS mostra na metade do tamanho, e a imagem fica nítida em qualquer escala de tela.
As medidas (em px do CSS) estão em PERSONAGEM e BOOSTADOS; o style.css usa as mesmas.
"""
import os
import random

from PIL import Image

from gerar_tema import OURO, PALETA, SAIDA, limpa_alfa

BASE = os.path.dirname(os.path.abspath(__file__))

# ---------- cores ----------
PEDRA = {
    "k": (26, 24, 22, 255),      # contorno
    "a": (52, 50, 46, 255),      # argamassa / sombra funda
    "s": (78, 76, 70, 255),      # sombra
    "m": (104, 102, 95, 255),    # pedra
    "n": (120, 118, 110, 255),   # pedra clara
    "c": (140, 138, 129, 255),   # luz
    "h": (166, 164, 154, 255),   # brilho
}
FERRO = {
    "o": (20, 18, 16, 255),
    "d": (50, 46, 44, 255),
    "b": (80, 74, 70, 255),
    "g": (118, 110, 102, 255),
    "l": (160, 152, 140, 255),
    "h": (204, 196, 182, 255),
}


def ponto(im, x, y, c):
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), c)


# ---------- pedra ----------
def pedra(w, h, colunas, linhas, seed):
    """Face de pedra em blocos (como os pedestais do tibia.com): cada bloco com luz em cima/esquerda,
    sombra embaixo/direita, manchas e algumas rachaduras."""
    rnd = random.Random(seed)
    im = Image.new("RGBA", (w, h), PEDRA["a"])
    xs = [round(i * w / colunas) for i in range(colunas + 1)]
    ys = [round(j * h / linhas) for j in range(linhas + 1)]
    for j in range(linhas):
        for i in range(colunas):
            x0, x1, y0, y1 = xs[i] + 1, xs[i + 1] - 1, ys[j] + 1, ys[j + 1] - 1
            for y in range(y0, y1):
                for x in range(x0, x1):
                    r = rnd.random()
                    c = "m" if r < .62 else "n" if r < .86 else "s" if r < .95 else "c"
                    im.putpixel((x, y), PEDRA[c])
            # manchas maiores (2x2) para a textura não parecer ruído
            for _ in range((x1 - x0) * (y1 - y0) // 40):
                mx, my = rnd.randrange(x0, x1 - 1), rnd.randrange(y0, y1 - 1)
                c = PEDRA[rnd.choice("snnc")]
                for dx in (0, 1):
                    for dy in (0, 1):
                        ponto(im, mx + dx, my + dy, c)
            # bisel
            for x in range(x0, x1):
                im.putpixel((x, y0), PEDRA["h" if x < x1 - 2 else "c"])
                im.putpixel((x, y0 + 1), PEDRA["c"])
                im.putpixel((x, y1 - 1), PEDRA["s"])
            for y in range(y0, y1):
                im.putpixel((x0, y), PEDRA["h" if y < y1 - 2 else "c"])
                im.putpixel((x1 - 1, y), PEDRA["s"])
            im.putpixel((x1 - 1, y0), PEDRA["n"])
            # rachadura ocasional
            if rnd.random() < .35:
                cx, cy = rnd.randrange(x0 + 3, x1 - 3), rnd.randrange(y0 + 3, y1 - 3)
                for _ in range(rnd.randrange(4, 9)):
                    ponto(im, cx, cy, PEDRA["a"])
                    ponto(im, cx + 1, cy, PEDRA["c"])
                    cx += rnd.choice((-1, 0, 1))
                    cy += 1
                    if not (y0 + 2 < cy < y1 - 2 and x0 + 2 < cx < x1 - 3):
                        break
    return im


def gravar(im, grade, cx, cy):
    """Grava um desenho na pedra (fundo escuro com a borda de luz embaixo/direita, como entalhe)."""
    h, w = len(grade), len(grade[0])
    x0, y0 = cx - w // 2, cy - h // 2
    cheio = {(x, y) for y, l in enumerate(grade) for x, c in enumerate(l) if c != "."}
    for (x, y) in cheio:
        # fundo do entalhe: sombra; a parede de cima/esquerda do entalhe fica mais escura
        borda = (x - 1, y) not in cheio or (x, y - 1) not in cheio
        ponto(im, x0 + x, y0 + y, PEDRA["a"] if borda else PEDRA["s"])
    for (x, y) in cheio:
        # a luz bate na parede de baixo/direita do entalhe
        for dx, dy in ((1, 0), (0, 1)):
            if (x + dx, y + dy) not in cheio:
                ponto(im, x0 + x + dx, y0 + y + dy, PEDRA["c"])


CAVEIRA = [
    "......o.o.o......",
    "....oxxxxxxxo....",
    "...xxxxxxxxxxx...",
    "..xxxxxxxxxxxxx..",
    ".oxxxxxxxxxxxxxo.",
    ".xxxxxxxxxxxxxxx.",
    "oxx....xxx....xxo",
    ".xx....xxx....xx.",
    ".xx....xxx....xx.",
    ".xxx..xxxxx..xxx.",
    "..xxxxxx.xxxxxx..",
    "..oxxxx...xxxxo..",
    "...xxxxxxxxxxx...",
    "....x.x.x.x.x....",
    "....xxxxxxxxx....",
    ".....oooooooo....",
]
PATA = [
    ".....xx...xx.....",
    "....xxxx.xxxx....",
    "....xxxx.xxxx....",
    "....xxxx.xxxx....",
    ".xx..xx...xx..xx.",
    "xxxx.........xxxx",
    "xxxx...xxx...xxxx",
    "xxxx..xxxxx..xxxx",
    ".xx..xxxxxxx..xx.",
    ".....xxxxxxxx....",
    "....xxxxxxxxxx...",
    "....xxxxxxxxxx...",
    "....xxxxxxxxxx...",
    ".....xxxx.xxx....",
]


# ---------- molduras ----------
def moldura(im, x0, y0, w, h, cores, larg=3):
    """Moldura chanfrada: contorno, luz em cima/esquerda, sombra embaixo/direita."""
    o = cores["o"]
    for x in range(x0, x0 + w):
        for y in range(y0, y0 + h):
            dx, dy = min(x - x0, x0 + w - 1 - x), min(y - y0, y0 + h - 1 - y)
            d = min(dx, dy)
            if d >= larg + 1:
                continue
            if d == 0:
                c = o
            elif d == larg:
                c = cores["d"]
            else:
                cima_esq = (dy == d and y - y0 == d) or (dx == d and x - x0 == d)
                if d == 1:
                    c = cores["l"] if cima_esq else cores["b"]
                else:
                    c = cores["g"] if cima_esq else cores["d"] if d == larg - 1 and not cima_esq else cores["b"]
            im.putpixel((x, y), c)
    # reflexos no topo
    for x in range(x0 + 4, x0 + w - 4, 13):
        for k in range(3):
            ponto(im, x + k, y0 + 1, cores["h"])


def joia(im, cx, cy, raio, aro=True):
    """Esmeralda em losango sobre uma placa dourada."""
    for y in range(cy - raio - 3, cy + raio + 4):
        for x in range(cx - raio - 3, cx + raio + 4):
            dx, dy = x - cx, y - cy
            d = abs(dx) + abs(dy)
            if aro and d == raio + 3:
                c = OURO["o"]
            elif aro and d >= raio + 1 and d <= raio + 2:
                c = OURO["l"] if dx + dy < 0 else OURO["g"] if dx + dy == 0 else OURO["d"]
            elif d == raio + (1 if not aro else 0) and not aro:
                c = OURO["G"]
            elif d == raio:
                c = OURO["G"]
            elif d < raio:
                c = OURO["f"] if dx + dy < -1 else OURO["e"] if dx + dy <= 1 else OURO["E"]
            else:
                continue
            ponto(im, x, y, c)
    ponto(im, cx - 1, cy - 1, OURO["w"])
    if raio > 2:
        ponto(im, cx - 2, cy - 1, OURO["w"])


def bloco(w, h, estilo, seed, gravura=None):
    """Bloco do pedestal: pedra com moldura (ouro ou ferro) e, opcional, um desenho gravado no meio."""
    im = Image.new("RGBA", (w, h))
    larg = 4 if estilo == "ouro" else 3
    p = pedra(w - 2 * larg, h - 2 * larg, 3, 3, seed)
    if gravura:
        gravar(p, gravura, p.width // 2, p.height // 2)
    im.paste(p, (larg, larg))
    moldura(im, 0, 0, w, h, OURO if estilo == "ouro" else FERRO, larg)
    return im


def laje(w, h, seed):
    """Laje de pedra mais larga embaixo do bloco (dá o efeito de pedestal)."""
    rnd = random.Random(seed)
    im = Image.new("RGBA", (w, h))
    for y in range(h):
        for x in range(w):
            if x == 0 or x == w - 1 or y == h - 1:
                c = PEDRA["k"]
            elif y == 0:
                c = PEDRA["h"]
            elif y == 1:
                c = PEDRA["c"]
            elif y == h - 2:
                c = PEDRA["s"]
            else:
                c = PEDRA["n" if rnd.random() < .5 else "m"]
            im.putpixel((x, y), c)
    return im


# ---------- base dourada com volutas (feita com as barras ornamentais do menu) ----------
def barra_ornamental(largura, medalhoes):
    """Barra no estilo das barras do menu (menu-barra-base.png, 2x): pontas com esmeralda, haste dourada e
    medalhões com esmeralda nas posições pedidas (em px do CSS). Devolve a imagem em 2x."""
    src = Image.open(os.path.join(SAIDA, "menu-barra-base.png"))          # 360x36 (2x)
    W = largura * 2
    im = Image.new("RGBA", (W, src.height))
    haste = src.crop((100, 0, 110, src.height))
    for x in range(60, W - 60, haste.width):
        im.alpha_composite(haste, (x, 0))
    im.alpha_composite(src.crop((0, 0, 72, src.height)), (0, 0))
    im.alpha_composite(src.crop((288, 0, 360, src.height)), (W - 72, 0))
    med = src.crop((150, 0, 210, src.height))
    for m in medalhoes:
        im.alpha_composite(med, (m * 2 - med.width // 2, 0))
    return im


def dobro(im):
    return im.resize((im.width * 2, im.height * 2), Image.NEAREST)


def canto(tam):
    """O canto ornamental dos quadros (tema/collection/canto.png) no tamanho pedido, em 2x."""
    c = Image.open(os.path.join(SAIDA, "canto.png")).convert("RGBA")
    return c.resize((tam * 2, tam * 2), Image.LANCZOS)


# ---------- peças finais ----------
# O pedestal oficial do tibia.com (tema/pedestal.gif, 161x85: bloco da criatura, bloco do boss com moldura laranja e
# caveira, e a base ornamentada embaixo) é a referência: os boostados usam ele inteiro, com os adornos do Tibia
# Collection por cima; o do personagem é feito no mesmo estilo (bloco com lado em 3D e a mesma base), com uma pedra só.
OFICIAL = os.path.join(BASE, "tema", "pedestal.gif")
MARGEM = 8           # espaço em volta do pedestal oficial para os cantos ornamentais
# medidas em px do CSS (o style.css usa as mesmas)
PERSONAGEM = {"w": 128, "h": 124}
BOOSTADOS = {"w": 161 + 2 * MARGEM, "h": 85 + MARGEM}


def oficial():
    return Image.open(OFICIAL).convert("RGBA")


def laje_unica(w, h, seed):
    """Face de pedra numa peça só: textura com manchas, poucas rachaduras e bisel (luz em cima/esquerda)."""
    rnd = random.Random(seed)
    im = Image.new("RGBA", (w, h))
    for y in range(h):
        for x in range(w):
            r = rnd.random()
            c = "m" if r < .55 else "n" if r < .82 else "s" if r < .94 else "c"
            im.putpixel((x, y), PEDRA[c])
    for _ in range(w * h // 18):                  # manchas
        mx, my, t = rnd.randrange(w), rnd.randrange(h), rnd.choice((2, 2, 3))
        c = PEDRA[rnd.choice("ssnnmc")]
        for dx in range(t):
            for dy in range(t - 1):
                ponto(im, mx + dx, my + dy, c)
    for _ in range(2):                            # rachaduras finas
        cx, cy = rnd.randrange(6, w - 6), rnd.randrange(6, h - 12)
        for _ in range(rnd.randrange(6, 14)):
            ponto(im, cx, cy, PEDRA["a"]); ponto(im, cx + 1, cy, PEDRA["c"])
            cx += rnd.choice((-1, 0, 1)); cy += 1
    for x in range(w):                            # bisel
        im.putpixel((x, 0), PEDRA["h"]); im.putpixel((x, 1), PEDRA["c"])
        im.putpixel((x, h - 1), PEDRA["a"]); im.putpixel((x, h - 2), PEDRA["s"])
    for y in range(h):
        im.putpixel((0, y), PEDRA["h"]); im.putpixel((1, y), PEDRA["c"])
        im.putpixel((w - 1, y), PEDRA["a"]); im.putpixel((w - 2, y), PEDRA["s"])
    return im


def lado_3d(altura):
    """Lado direito do bloco em 3D, tirado do bloco do boss do pedestal oficial (com o ornamento de esmeralda),
    esticado na altura pedida (repete a parte lisa do meio)."""
    src = oficial().crop((129, 0, 142, 62))
    topo, meio, resto = src.crop((0, 0, 13, 12)), src.crop((0, 20, 13, 21)), src.crop((0, 12, 13, 62))
    im = Image.new("RGBA", (13, altura))
    im.alpha_composite(topo, (0, 0))
    extra = altura - 62
    for y in range(12, 12 + max(0, extra)):
        im.alpha_composite(meio, (0, y))
    im.alpha_composite(resto, (0, 12 + max(0, extra)))
    return im


def base_oficial():
    """Base ornamentada do pedestal oficial, simétrica em volta da esmeralda com asas douradas do boss."""
    src = oficial()
    meia = src.crop((106, 50, 161, 85))
    im = Image.new("RGBA", (meia.width * 2 + 1, meia.height))
    im.alpha_composite(meia.transpose(Image.FLIP_LEFT_RIGHT), (0, 0))
    im.alpha_composite(src.crop((105, 50, 106, 85)), (meia.width, 0))
    im.alpha_composite(meia, (meia.width + 1, 0))
    return im


def pedestal_personagem():
    W, H = PERSONAGEM["w"], PERSONAGEM["h"]
    bw, bh = 84, 72                               # frente do bloco
    px = Image.new("RGBA", (W, H))
    base = base_oficial()
    by = 12                                       # topo do bloco
    bx = (W - bw) // 2                            # frente do bloco no centro (alinha com a logo e o menu); o lado 3D sobra à direita
    # a base fica embaixo, com o centro (esmeralda) no meio da frente do bloco
    px.alpha_composite(base, (bx + bw // 2 - base.width // 2, by + bh - 10))
    # frente: contorno preto, moldura dourada (como a laranja do bloco do boss) e uma pedra só
    frente = Image.new("RGBA", (bw, bh), FERRO["o"])
    for i, c in enumerate(("b", "d", "l", "g", "d")):
        cor = OURO[c]
        for x in range(1 + i, bw - 1 - i):
            frente.putpixel((x, 1 + i), cor); frente.putpixel((x, bh - 2 - i), cor)
        for y in range(1 + i, bh - 1 - i):
            frente.putpixel((1 + i, y), cor); frente.putpixel((bw - 2 - i, y), cor)
    for x in range(8, bw - 8, 17):                # reflexos na moldura
        for k in range(3):
            frente.putpixel((x + k, 3), OURO["h"])
    frente.alpha_composite(laje_unica(bw - 12, bh - 12, 21), (6, 6))
    px.alpha_composite(lado_3d(bh + 4), (bx + bw - 1, by - 1))
    px.alpha_composite(frente, (bx, by))
    # esmeraldas nos cantos de baixo e no meio da moldura de baixo
    for cx in (bx + 3, bx + bw - 4):
        joia(px, cx, by + bh - 4, 2)
    joia(px, bx + bw // 2, by + bh - 3, 3)
    im = dobro(px)
    # cantos ornamentais dourados nos cantos de cima do bloco
    c = canto(30)
    im.alpha_composite(c, ((bx - 8) * 2, (by - 8) * 2))
    im.alpha_composite(c.transpose(Image.FLIP_LEFT_RIGHT), ((bx + bw + 8 - 30) * 2, (by - 8) * 2))
    return im


def pedestal_boostados():
    """O pedestal oficial, igual, com as esmeraldas do Tibia Collection nos cantos de cima da moldura do boss."""
    W, H = BOOSTADOS["w"], BOOSTADOS["h"]
    px = Image.new("RGBA", (W, H))
    px.alpha_composite(oficial(), (MARGEM, MARGEM))
    for cx in (MARGEM + 75, MARGEM + 126):
        joia(px, cx, MARGEM + 2, 2)
    return dobro(px)


def main():
    pedestal_personagem().save(os.path.join(SAIDA, "pedestal-personagem.png"), optimize=True)
    pedestal_boostados().save(os.path.join(SAIDA, "pedestal-boostados.png"), optimize=True)
    print("Pedestais gerados em", SAIDA)


if __name__ == "__main__":
    main()
