# -*- coding: utf-8 -*-
"""Gera bosses-jogo.js: a ordem dos bosses no Bosstiary do jogo e as mensagens das invasões (raids).

  ordem: race id de cada boss, lido do arquivo staticdata-*.dat do cliente do Tibia (instalado neste computador).
         A página ordena por categoria (Bane, Archfoe, Nemesis) e, dentro dela, pelo race id.
  raids: as mensagens que o jogo mostra quando a invasão do boss começa, das páginas de raids da TibiaWiki em inglês
         (as que usam a predefinição {{Raid Message}}).

Rode de novo quando sair boss novo:  python coletar_bosses_jogo.py
"""
import glob, io, json, os, re, time, urllib.parse, urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
UA = {"User-Agent": "TibiaCollectionFanSite/1.0"}
# nomes do site que no cliente têm outro nome
APELIDOS = {"Tentugly's Head": "Tentugly", "Owin (Criatura)": "Owin", "Ferumbras Mortal Shell": "Ascending Ferumbras"}


def bosses_do_site():
    s = io.open(os.path.join(AQUI, "bosses.js"), encoding="utf-8").read()
    return json.loads(s[s.index("["):s.rindex("]") + 1])


# ---------- race id (protobuf do staticdata: campo 5 = bosses {1: race id, 2: nome}) ----------
def varint(b, i):
    r = s = 0
    while True:
        c = b[i]; i += 1; r |= (c & 0x7f) << s; s += 7
        if c < 0x80:
            return r, i


def campos(b):
    i, out = 0, []
    while i < len(b):
        k, i = varint(b, i)
        f, w = k >> 3, k & 7
        if w == 0:
            v, i = varint(b, i)
        elif w == 2:
            n, i = varint(b, i); v = b[i:i + n]; i += n
        elif w == 5:
            v = b[i:i + 4]; i += 4
        elif w == 1:
            v = b[i:i + 8]; i += 8
        else:
            raise ValueError("tipo de campo %d" % w)
        out.append((f, v))
    return out


def race_ids():
    arqs = glob.glob(os.path.expandvars(r"$LOCALAPPDATA/Tibia/packages/Tibia/assets/staticdata-*.dat"))
    if not arqs:
        raise SystemExit("Cliente do Tibia não encontrado (staticdata-*.dat).")
    ids = {}
    for f, v in campos(open(arqs[0], "rb").read()):
        if f == 5:
            d = dict(campos(v))
            ids[d[2].decode("utf-8").lower()] = d[1]
    return ids


# ---------- mensagens das raids ----------
def api(**p):
    p.update(format="json")
    u = "https://tibia.fandom.com/api.php?" + urllib.parse.urlencode(p)
    return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA)))


def wikitext(titulo):
    d = api(action="query", prop="revisions", rvprop="content", rvslots="main", titles=titulo)
    return list(d["query"]["pages"].values())[0]["revisions"][0]["slots"]["main"]["*"]


def limpa(s):
    s = re.sub(r"\{\{[^{}]*\}\}", "", s)
    s = re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]", r"\1", s)
    return re.sub(r"'''?|<br\s*/?>", "", s).strip()


def mensagens(corpo):
    """Textos de cada {{Raid Message|hora|texto|hora|texto|...}} (os parâmetros notesN= são comentários da wiki)."""
    out, i = [], 0
    while True:
        a = corpo.find("{{Raid Message", i)
        if a < 0:
            return out
        n, j = 0, a
        while j < len(corpo):
            if corpo.startswith("{{", j):
                n += 1; j += 2
            elif corpo.startswith("}}", j):
                n -= 1; j += 2
                if n == 0:
                    break
            else:
                j += 1
        partes = re.sub(r"\{\{[^{}]*\}\}", "", corpo[a + 2:j - 2]).split("|")[1:]
        pos = [p.strip() for p in partes if not re.match(r"^\s*\w+\s*=", p)]
        for k in range(0, len(pos) - 1, 2):
            m = limpa(pos[k + 1])
            if m and m not in out:
                out.append(m)
        i = j


def raids(nomes):
    paginas = [x["title"] for x in api(action="query", list="embeddedin", eititle="Template:Raid Message", eilimit=500)["query"]["embeddedin"]]
    paginas = [p for p in paginas if not p.startswith("TibiaWiki:")]
    # a wiki nem sempre escreve o nome igual ao jogo (Gaz'haragoth × Gaz'Haragoth): compara sem maiúsculas
    por_min = {n.lower(): n for n in nomes}
    res = {}
    for pg in paginas:
        t = wikitext(pg)
        time.sleep(0.5)
        if pg.lower() in por_min:
            # página do próprio boss: as mensagens são dele (os outros bosses citados ali não contam)
            n = por_min[pg.lower()]
            msgs = mensagens(t)
            if msgs and n not in res:
                res[n] = {"raid": "Invasão de " + n, "msgs": msgs}
            continue
        # páginas de cidade ("Edron Raids"...): uma seção por raid, com a lista de criaturas dela
        secs = re.split(r"\n={2,4}\s*(.+?)\s*={2,4}\s*\n", t)
        for i in range(1, len(secs), 2):
            titulo, corpo = limpa(secs[i]), secs[i + 1]
            if "{{Raid Message" not in corpo:
                continue
            msgs = mensagens(corpo)   # vazia: raid sem aviso no jogo ({{Raid Message|00:00}})
            for n in nomes:
                # já tem raid com aviso, ou esta também não tem aviso: fica a primeira
                if n in res and (res[n]["msgs"] or not msgs):
                    continue
                no_titulo = re.search(r"(?<![\w'])" + re.escape(n) + r"(?![\w'])", titulo, re.I)
                na_lista = re.search(r"(\|\s*|\[\[)" + re.escape(n) + r"\s*(\||\]\]|\n|\}\})", corpo, re.I)
                if no_titulo or na_lista:
                    res[n] = {"raid": titulo, "msgs": msgs}
    return res


def main():
    bosses = bosses_do_site()
    ids = race_ids()
    ordem, faltam = {}, []
    for b in bosses:
        k = APELIDOS.get(b["nome"], b.get("bosstiary") or b["nome"]).lower()
        r = ids.get(k) or ids.get(b["nome"].lower())
        if r:
            ordem[b["nome"]] = r
        else:
            faltam.append(b["nome"])
    rd = raids([b["nome"] for b in bosses])
    with io.open(os.path.join(AQUI, "bosses-jogo.js"), "w", encoding="utf-8", newline="\n") as f:
        f.write("// Gerado por coletar_bosses_jogo.py: race id do Bosstiary (cliente do Tibia) e mensagens das invasões (TibiaWiki).\n")
        f.write("window.BOSSES_JOGO = " + json.dumps({"ordem": ordem, "raids": rd}, ensure_ascii=False, indent=0) + ";\n")
    print("ordem: %d bosses (sem race id: %s)" % (len(ordem), ", ".join(faltam) or "nenhum"))
    print("raids: %d bosses (com ou sem aviso no jogo): %s" % (len(rd), ", ".join(sorted(rd))))


if __name__ == "__main__":
    main()
