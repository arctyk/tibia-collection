(function () {
  "use strict";

  // Ordem das seções. Grupos que não estiverem aqui aparecem no final.
  var ORDEM_GRUPOS = ["Grave Danger", "Heart of Destruction", "Dream Courts", "Forgotten Knowledge", "Feaster of Souls",
    "The Secret Library", "20 Years a Cook", "The First Dragon", "Warzones", "Mad Mage e Raging Mage", "Bosses Team", "Bosses Solo", "Cooldown Longo", "Evento",
    "Outros bosses do Bosstiary"];


  // Ícones baixados por coletar.py para img/icones/.
  var ICONES = {
    fisico: "fisico.png", terra: "terra.gif", fogo: "fogo.gif", morte: "morte.gif",
    energia: "energia.gif", sagrado: "sagrado.gif", gelo: "gelo.gif", cura: "cura.png",
    paralisia: "paralisia.gif", invisibilidade: "invisibilidade.gif",
    sim: "sim.png", nao: "nao.png", hp: "hp.png", xp: "xp.png",
    bane: "bane.png", archfoe: "archfoe.png", nemesis: "nemesis.png"
  };
  var ELEMENTOS = [
    ["fisico", "Físico"], ["terra", "Terra"], ["fogo", "Fogo"], ["morte", "Morte"],
    ["energia", "Energia"], ["sagrado", "Sagrado"], ["gelo", "Gelo"], ["cura", "Cura"]
  ];
  var IMUNIDADES = { Paralysis: ["paralisia", "Paralisia"], Invisibility: ["invisibilidade", "Invisibilidade"] };
  var CAMPOS = { Fire: ["fogo", "Fogo"], Energy: ["energia", "Energia"], Poison: ["terra", "Veneno"] };
  var TIPOS = { bane: "Bane", archfoe: "Archfoe", nemesis: "Nemesis" };

  var bosses = (window.BOSSES || []).slice();
  var EXTRA = window.BOSSES_EXTRA || {};   // resumo da mecânica e cooldown (bosses-extra.js)
  var secoesEl = document.getElementById("secoes");
  var buscaEl = document.getElementById("busca");
  var vazioEl = document.getElementById("vazio");

  // ---------- utilidades ----------
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function milhar(n) {
    return String(n).replace(/\d+/g, function (x) { return Number(x).toLocaleString("pt-BR"); });
  }
  function slug(s) {
    return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }
  // sprite do boss na tabela: só a área com desenho, no tamanho original e centrada numa caixa de 64px
  // (os de 32px não são ampliados; os maiores que 64px são reduzidos para caber)
  function spriteBoss(b) {
    var r = b.recorte;
    // o recorte só centraliza figuras pequenas; nas grandes ele cortava pedaços de quadros
    // da animação (Gaz'Haragoth, Owin), então elas aparecem inteiras (64 px)
    if (!b.sprite || !r || Math.max(r[2], r[3]) > 44) return sprite(b.sprite, b.nome);
    var k = Math.min(1, 64 / Math.max(r[2], r[3]));
    function px(n) { return Math.round(n * k) + "px"; }
    return '<div class="spr-corte" style="width:' + px(r[2]) + ";height:" + px(r[3]) + '" title="' + esc(b.nome) + '">' +
      '<img class="sprite" src="' + esc(b.sprite) + '" alt="' + esc(b.nome) + '" style="width:' + px(r[4]) + ";height:" + px(r[5]) +
      ";margin-left:-" + px(r[0]) + ";margin-top:-" + px(r[1]) + '"></div>';
  }
  function sprite(src, alt) {
    if (!src) return '<span class="sem-img" title="sprite não encontrado">?</span>';
    return '<img class="sprite" src="' + esc(src) + '" alt="' + esc(alt) + '" title="' + esc(alt) + '">';
  }
  function icone(chave, titulo) {
    return '<img class="icone" src="img/icones/' + ICONES[chave] + '" alt="' + esc(titulo) + '" title="' + esc(titulo) + '">';
  }
  function guardar(chave, valor) { try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* sem armazenamento */ } }
  function ler(chave, padrao) {
    try { var v = localStorage.getItem(chave); return v == null ? padrao : JSON.parse(v); } catch (e) { return padrao; }
  }

  // ---------- peças do layout do tibia.com ----------
  function caixa(titulo, conteudo, opcoes) {
    opcoes = opcoes || {};
    return '<div class="Box"' + (opcoes.id ? ' id="' + opcoes.id + '"' : "") + ">" +
      '<div class="Corner-tl"></div><div class="Corner-tr"></div>' +
      '<div class="Border_1"></div>' +
      '<div class="BorderTitleText"><div class="Title">' + titulo + "</div>" + (opcoes.extraTitulo || "") + "</div>" +
      '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' + conteudo + "</div></div></div>" +
      '<div class="Border_1"></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div>' +
      "</div>";
  }

  function legenda(texto) {
    return '<div class="CaptionContainer"><div class="CaptionInnerContainer">' +
      '<span class="CaptionEdgeLeftTop"></span><span class="CaptionEdgeRightTop"></span>' +
      '<span class="CaptionBorderTop"></span><span class="CaptionVerticalLeft"></span>' +
      '<div class="Text">' + texto + "</div>" +
      '<span class="CaptionVerticalRight"></span><span class="CaptionBorderBottom"></span>' +
      '<span class="CaptionEdgeLeftBottom"></span><span class="CaptionEdgeRightBottom"></span>' +
      "</div></div>";
  }

  function tabela(titulo, corpo) {
    return '<div class="TableContainer">' + legenda(esc(titulo)) +
      '<div class="Table1"><div class="InnerTableContainer"><div class="TableContentContainer">' +
      corpo + "</div></div></div></div>";
  }

  function textoLevel(lv) {
    if (!lv || !lv.recomendado) return "";
    return "Lv rec. <b>" + esc(lv.recomendado) + "</b>";
  }

  // ---------- grupos ----------
  function grupos() {
    var nomes = ORDEM_GRUPOS.slice();
    bosses.forEach(function (b) { if (nomes.indexOf(b.grupo) === -1) nomes.push(b.grupo); });
    return nomes.filter(function (g) { return bosses.some(function (b) { return b.grupo === g; }); });
  }

  // Level recomendado: da quest (wiki BR); senão "levelManual" (TibiaPal / wiki EN, ou estimado pelo HP)
  function levelRec(b) {
    return (b.level && b.level.recomendado) || b.levelManual || "";
  }
  function levelNum(b) {
    var n = parseInt(levelRec(b), 10);
    return isNaN(n) ? 99999 : n;
  }

  // ---------- tabela ----------
  function textoCooldown(h) {
    if (h == null) return '<span class="sem-dano" title="A TibiaWiki não informa o cooldown deste boss">—</span>';
    if (h < 1) return "<b>" + Math.round(h * 60) + "m</b>";
    if (h < 24) return "<b>" + h + "h</b>";
    var d = Math.floor(h / 24), r = h % 24;
    return "<b>" + d + "d" + (r ? " " + r + "h" : "") + "</b>";
  }

  // só o ícone do elemento (o nome aparece ao passar o mouse)
  function icoElemento(el, comSD) {
    var rotulo = NOME_ELEMENTO[el] || el;
    if (el === "morte" && comSD) rotulo = "SD (Sudden Death)";
    return '<span class="el-ic el-' + el + '" title="' + esc(rotulo) + '">' + icone(el, rotulo) + "</span>";
  }

  // Knight: sempre físico + o(s) elemento(s) de arma que o boss mais toma (todos os empatados no maior valor)
  var ARMA_KNIGHT = ["fogo", "gelo", "terra", "energia", "morte"];
  function knightElementos(el) {
    var v = {};
    ARMA_KNIGHT.forEach(function (e) { var n = parseInt(String((el || {})[e] == null ? "100" : el[e]), 10); v[e] = isNaN(n) ? 100 : n; });
    var max = Math.max.apply(null, ARMA_KNIGHT.map(function (e) { return v[e]; }));
    return max > 0 ? ARMA_KNIGHT.filter(function (e) { return v[e] === max; }) : [];
  }
  function resistencias(b) { return Object.assign({}, b.elementos || {}, (b.rotacaoAjustes || {}).elementos || {}); }
  function linhaKnight(el) {
    var els = knightElementos(el);
    return '<div class="dv"><span class="dv-voc" title="Knight">EK</span><span class="dv-els">' + icoElemento("fisico") +
      (els.length ? '<span class="el-mais">+</span>' + els.map(function (e) { return icoElemento(e); }).join('<span class="el-lado"></span>') : "") +
      "</span></div>";
  }

  // Sorcerer e druid: death (SD) + os elementos da vocação; mostra todos os empatados no maior valor,
  // sempre com a death primeiro. Se um elemento toma mais que death, só ele aparece.
  var MAGO = { sorcerer: ["energia", "fogo"], druid: ["gelo", "terra"] };
  function magoElementos(el, voc, aj) {
    aj = aj || {};
    if (aj.ataque && aj.ataque[voc]) return aj.ataque[voc];          // escolha manual
    var cands = (aj.semMorte ? [] : ["morte"]).concat(MAGO[voc].filter(function (e) {
      return !((e === "terra" && aj.semTerra) || (e === "energia" && aj.semEnergia));
    }));
    var v = {};
    cands.forEach(function (e) { var n = parseInt(String((el || {})[e] == null ? "100" : el[e]), 10); v[e] = isNaN(n) ? 100 : n; });
    var max = Math.max.apply(null, cands.map(function (e) { return v[e]; }));
    return max > 0 ? cands.filter(function (e) { return v[e] === max; }) : [];
  }
  function icosMago(els, voc) {
    // SD separada; entre as magias do druid vai "+" (alterna as duas ondas), no sorcerer ficam lado a lado
    var html = "";
    els.forEach(function (e, i) {
      if (i > 0) html += (voc === "druid" && els[i - 1] !== "morte") ? '<span class="el-mais">+</span>' : "";
      html += icoElemento(e, true);
    });
    return html;
  }

  var SIGLA = { knight: "EK", sorcerer: "MS", druid: "ED", paladin: "RP", monk: "EM" };
  function rotuloVoc(v) { return '<span class="dv-voc" title="' + v[1] + '">' + (SIGLA[v[0]] || v[1]) + "</span>"; }
  function celulaDano(b) {
    var a = b.ataque || {};
    var sd = { sorcerer: 1, druid: 1, paladin: 1 };       // death de quem usa runa = SD
    // knight e paladin só aparecem quando fogem do padrão (knight físico; paladin físico + holy);
    // o monk não aparece. A regra de cada vocação está em rotacoes.prioridade_relativa.
    var PADRAO = { knight: "fisico|", paladin: "sagrado,fisico|" };
    function padrao(v) {
      var d = a[v] || {};
      return PADRAO[v] === (d.elementos || []).join(",") + "|" + (d.alternativas || []).join(",");
    }
    return '<div class="dano-voc">' + linhaKnight(resistencias(b)) +
      VOCACOES.filter(function (v) { return v[0] !== "monk" && v[0] !== "knight" && (!(v[0] in PADRAO) || !padrao(v[0])); }).map(function (v) {
      var d = a[v[0]] || {};
      var els = d.elementos || [];
      if (MAGO[v[0]]) {
        var m = magoElementos(resistencias(b), v[0], b.rotacaoAjustes);
        return '<div class="dv">' + rotuloVoc(v) + '<span class="dv-els">' +
          (m.length ? icosMago(m, v[0]) : '<span class="sem-dano">sem dano</span>') + "</span></div>";
      }
      var alt = (d.alternativas || []).length
        ? '<span class="el-ou">ou</span>' + d.alternativas.map(function (e) { return icoElemento(e); }).join("") : "";
      return '<div class="dv">' + rotuloVoc(v) + '<span class="dv-els">' +
        // druid alterna as duas ondas (gelo + terra); o sorcerer usa uma postura elemental por vez,
        // então os dois elementos ficam só lado a lado, sem "+"
        (els.length ? els.map(function (e) { return icoElemento(e, sd[v[0]]); })
          .join(v[0] === "sorcerer" ? '<span class="el-lado"></span>' : '<span class="el-mais">+</span>')
          : '<span class="sem-dano">sem dano</span>') + alt + "</span></div>";
    }).join("") + "</div>";
  }

  // coluna Mecânica: level recomendado em cima (como as linhas do dano por vocação) e o resumo embaixo
  function celulaMecanica(b, ex) {
    var lv = levelRec(b), min = b.level && b.level.minimo;
    var txt = lv ? "<b>" + esc(lv) + "</b>" + (min && min !== lv ? ' <small>(mín. ' + esc(min) + ")</small>" : "") : '<span class="sem-dano">?</span>';
    if (b.levelEstimado) txt = '<span title="A wiki não informa: estimado pela vida do boss">' + "~" + txt + " <small>(estimado)</small></span>";
    var rd = RAIDS[b.nome];
    return '<div class="mec-cel"><div class="dv"><span class="dv-voc">Level</span><span class="mec-lv">' + txt + "</span>" +
        '<span class="mec-cd" title="Cooldown (tempo de espera para matar de novo)"><span class="dv-voc">CD</span>' + textoCooldown(ex.cooldown) + "</span></div>" +
      (ex.resumo ? '<div class="dv mec-txt">' + esc(ex.resumo) + "</div>" : "") +
      (rd && !rd.msgs.length ? '<div class="mec-raid" title="' + esc(rd.raid) + '"><b>Invasão:</b> nasce sem aviso no jogo (raid silenciosa).</div>' : "") +
      (rd && rd.msgs.length ? '<div class="mec-raid" title="' + esc(rd.raid + ": " + rd.msgs.join(" / ")) + '"><b>Invasão:</b> <q>' + esc(rd.msgs[0]) + "</q>" +
        (rd.msgs.length > 1 ? ' <small>(+' + (rd.msgs.length - 1) + " em Detalhes)</small>" : "") + "</div>" : "") +
      (ex.wc ? '<div class="mec-raid mec-wc"><b>World change:</b> <a href="https://tibia.fandom.com/wiki/' + esc(encodeURIComponent(paginaWc(ex.wc))) +
        '" target="_blank" rel="noopener">' + esc(ex.wc) + "</a></div>" : "") +
      (ex.evento ? '<div class="mec-raid mec-ev"><b>Evento:</b> <a href="https://tibia.fandom.com/wiki/' + esc(encodeURIComponent(ex.evento.replace(/ /g, "_"))) +
        '" target="_blank" rel="noopener">' + esc(ex.evento) + "</a>" +
        (DATA_EVENTO[ex.evento] ? ' <span class="mec-data">· ' + esc(DATA_EVENTO[ex.evento]) + "</span>" : "") + "</div>" : "") + "</div>";
  }
  // quando cada evento acontece (TibiaWiki, campo "time" da página do evento)
  var DATA_EVENTO = {
    "Halloween": "31/out a 3/nov",
    "Winterlight Solstice": "22/dez a 10/jan",
    "Orcsoberfest": "out. e mar. (da 2ª à 3ª sexta)",
    "Rise of Devovorga": "1 a 7/set",
    "Bewitched": "21 a 25/jun"
  };
  // título da página da world change na TibiaWiki
  var WC_MINI = ["Bank Robbery", "Grimvale", "Fury Gates", "Hive Outpost", "Jungle Camp", "Warpath", "Devovorga's Essence"];
  function paginaWc(w) {
    return (w + (WC_MINI.indexOf(w) !== -1 ? " Mini World Change" : " World Change")).replace(/ /g, "_");
  }

  function celulaDefesa(b) {
    var d = b.defesa || {};
    var lista = d.elementos || [];
    return (lista.length ? '<div class="def-lista">' + lista.map(function (e) { return icoElemento(e); }).join("") + "</div>"
      : '<span class="sem-dano">—</span>') +
      (d.melee ? '<div class="def-melee" title="Knight e monk lutam colados no boss: também precisam de proteção física">' +
        icoElemento("fisico") + " EK/EM</div>" : "");
  }

  // ---------- Bosstiary (marcação de Prowess / Expertise / Mastery; regras em bosstiary.js) ----------
  var BT = window.TCBosstiary;
  function chaveBt(b) { return b.bosstiary || b.nome; }
  function caixasBosstiary(b) {
    if (!BT || !b.tipo || !BT.PONTOS[b.tipo]) return "";
    var k = chaveBt(b), n = BT.nivel(k), kills = BT.KILLS[b.tipo], pts = BT.PONTOS[b.tipo];
    return '<div class="tenho bt-niveis">' + [1, 2, 3].map(function (i) {
      var dica = BT.NIVEIS[i] + ": " + kills[i - 1] + " kill" + (kills[i - 1] > 1 ? "s" : "") + " (+" + pts[i - 1] + " pontos)" +
        (b.bosstiary ? " · conta como " + b.bosstiary : "");
      return '<label class="tenho-op" title="' + esc(dica) + '"><input type="checkbox" class="marca-bt" data-k="' + esc(k) +
        '" data-n="' + i + '"' + (n >= i ? " checked" : "") + "><span>" + BT.NIVEIS[i].charAt(0) + "</span></label>";
    }).join("") + "</div>";
  }
  function listaBosstiary() {
    if (window.BOSSTIARY_LISTA) return window.BOSSTIARY_LISTA;
    var vistos = {}, l = [];
    bosses.forEach(function (b) {
      var k = chaveBt(b);
      if (!vistos[k] && BT && BT.PONTOS[b.tipo]) { vistos[k] = 1; l.push({ k: k, t: b.tipo }); }
    });
    return l;
  }
  function infoBosstiary() {
    if (!BT) return "";
    var r = BT.resumo(listaBosstiary());
    return "<span>Bosstiary: <b>" + r.mastery + "</b>/" + r.total + " Mastery</span>" +
      "<span>Pontos: <b>" + milhar(r.pontos) + "</b>/" + milhar(r.max) + "</span>" +
      '<span title="Bônus de loot de equipamento do boss no slot (+25% se ele tiver Mastery). Próximo +1% em ' + r.falta + ' pontos">Bônus de loot: <b>' + r.bonus + "%</b></span>" +
      '<span title="1º slot no primeiro Prowess; 2º com 1.500 pontos">Slots: <b>' + r.slots + "</b>/2</span>";
  }

  // kills do boss: caixa para digitar, total do Mastery e botão +1 (ao chegar nas kills, o nível é marcado sozinho)
  function celulaKills(b) {
    if (!BT || !b.tipo || !BT.KILLS[b.tipo]) return '<span class="sem-dano">—</span>';
    var k = chaveBt(b), n = BT.kills(k);
    return '<div class="bk-ed"><input type="number" class="bk-in" min="0" step="1" inputmode="numeric" value="' + (n || "") +
        '" placeholder="0" data-k="' + esc(k) + '" data-t="' + b.tipo + '" title="Kills que você já tem" aria-label="Kills de ' + esc(b.nome) + '">' +
        '<span class="bk-tot">/ ' + BT.killsMastery(b.tipo) + "</span></div>" +
      '<button type="button" class="botao-sec bk-mais" data-k="' + esc(k) + '" data-t="' + b.tipo + '" title="Mais uma kill">+1</button>';
  }
  // "Add à Rotação" na célula do boss: a setinha abre o menu com as rotações do usuário
  // (clicar adiciona; se o boss já está nela, tira) e, por último, "+ Nova rotação…"
  function seletorRotacao(b) {
    if (!BT || !BT.rotacoes) return "";
    var em = BT.rotacoesDoBoss(b.nome);
    var dica = em.length ? "Está em: " + em.map(function (r) { return r.nome; }).join(", ") : "Adicionar este boss a uma das suas rotações";
    return '<span class="rot-marca" data-nome="' + esc(b.nome) + '" title="' + esc(dica) + '">' +
      '<span class="rot-add-txt">Add à Rotação' + (em.length ? ' <span class="rot-ja">✓' + (em.length > 1 ? em.length : "") + "</span>" : "") + "</span>" +
      '<button type="button" class="rot-menu-bt" aria-haspopup="true" aria-expanded="false" aria-label="Escolher rotação para ' + esc(b.nome) + '"></button></span>';
  }
  function atualizarSeletores() {
    secoesEl.querySelectorAll(".rot-marca").forEach(function (l) {
      var nome = l.getAttribute("data-nome");
      l.outerHTML = seletorRotacao(bosses.filter(function (x) { return x.nome === nome; })[0]);
    });
  }
  var menuRot = null;
  function fecharMenuRot() {
    if (!menuRot) return;
    menuRot.remove();
    menuRot = null;
    secoesEl.querySelectorAll('.rot-menu-bt[aria-expanded="true"]').forEach(function (x) { x.setAttribute("aria-expanded", "false"); });
  }
  function abrirMenuRot(bt) {
    var nome = bt.closest(".rot-marca").getAttribute("data-nome"), rots = BT.rotacoes();
    fecharMenuRot();
    menuRot = document.createElement("div");
    menuRot.className = "rot-menu";
    menuRot.setAttribute("role", "menu");
    menuRot.setAttribute("data-nome", nome);
    menuRot.innerHTML = rots.map(function (r) {
      var dentro = r.bosses.indexOf(nome) !== -1;
      return '<button type="button" role="menuitem" class="rot-menu-it' + (dentro ? " dentro" : "") + '" data-id="' + esc(r.id) + '"' +
        ' title="' + (dentro ? "Já está nesta rotação: clique para tirar" : "Adicionar a esta rotação") + '">' +
        '<span class="rot-menu-ck">' + (dentro ? "✓" : "") + "</span>" + esc(r.nome) + "</button>";
    }).join("") + (rots.length ? '<div class="rot-menu-sep"></div>' : "") +
      '<button type="button" role="menuitem" class="rot-menu-it rot-menu-nova" data-id="+"><span class="rot-menu-ck">+</span>Nova rotação…</button>';
    document.body.appendChild(menuRot);
    var r = bt.getBoundingClientRect();
    menuRot.style.left = Math.max(4, Math.min(r.left + window.scrollX,
      window.scrollX + document.documentElement.clientWidth - menuRot.offsetWidth - 4)) + "px";
    menuRot.style.top = (r.bottom + window.scrollY + 2) + "px";
    bt.setAttribute("aria-expanded", "true");
    menuRot.querySelector(".rot-menu-it").focus();
  }
  if (secoesEl) {
    document.addEventListener("click", function (e) {
      var it = e.target.closest(".rot-menu-it");
      if (it && menuRot) {
        var nome = menuRot.getAttribute("data-nome"), id = it.getAttribute("data-id");
        fecharMenuRot();
        if (id === "+") {
          var n = window.prompt("Nome da nova rotação (com " + nome + "):", "Rotação " + (BT.rotacoes().length + 1));
          if (n != null) BT.criarRotacao(n, [nome]);
        } else {
          var r = BT.rotacaoPorId(id);
          if (r) BT.alternarNaRotacao(id, nome, r.bosses.indexOf(nome) === -1);
        }
        atualizarSeletores();
        return;
      }
      var alvo = e.target.closest(".rot-menu-bt, .rot-add-txt");
      if (alvo && secoesEl.contains(alvo)) {
        var botao = alvo.closest(".rot-marca").querySelector(".rot-menu-bt");
        if (menuRot && botao.getAttribute("aria-expanded") === "true") fecharMenuRot(); else abrirMenuRot(botao);
        return;
      }
      if (menuRot && !e.target.closest(".rot-menu")) fecharMenuRot();
    });
    document.addEventListener("keydown", function (e) {
      if (!menuRot) return;
      if (e.key === "Escape") { fecharMenuRot(); return; }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        var its = [].slice.call(menuRot.querySelectorAll(".rot-menu-it")), i = its.indexOf(document.activeElement);
        its[(i + (e.key === "ArrowDown" ? 1 : its.length - 1)) % its.length].focus();
        e.preventDefault();
      }
    });
    window.addEventListener("resize", fecharMenuRot);
  }

  function linhaBoss(b, i, n) {
    var ex = EXTRA[b.nome] || {};
    var nivelBt = BT ? BT.nivel(chaveBt(b)) : 0;
    var gr = textoGrupo(b), loc = textoLocal(b, gr);
    var tipo = b.tipo && TIPOS[b.tipo] ? '<div class="boss-tipo">' + icone(b.tipo, TIPOS[b.tipo]) + " " + TIPOS[b.tipo] + "</div>" : "";
    return '<tr class="boss-linha ' + (n % 2 ? "Even" : "Odd") + (nivelBt >= 3 ? " bt-mastery" : "") + '" data-i="' + i +
        '" data-k="' + esc(chaveBt(b)) + '" data-busca="' +
        esc((b.nome + " " + (b.local || "")).toLowerCase()) + '">' +
      '<td class="col-pos">' + (NUM_JOGO[i] || "") + "</td>" +
      '<td class="col-bt">' + caixasBosstiary(b) + "</td>" +
      '<td class="col-kills">' + celulaKills(b) + "</td>" +
      '<td class="col-boss"><div class="boss-cel"><div class="boss-spr">' + spriteBoss(b) + "</div>" +
        '<div><b class="boss-nome">' + esc(b.nome) + "</b>" + tipo +
        (loc ? '<div class="boss-local">' + esc(loc) + "</div>" : "") + (gr ? '<div class="boss-grupo">' + esc(gr) + "</div>" : "") + seletorRotacao(b) + "</div></div></td>" +
      '<td class="col-dano">' + celulaDano(b) + "</td>" +
      '<td class="col-resumo">' + celulaMecanica(b, ex) + "</td>" +
      '<td class="col-det"><button type="button" class="botao-sec bt-detalhes" aria-expanded="false" ' +
        'title="Ver detalhes" aria-label="Detalhes de ' + esc(b.nome) + '"><span class="seta-bt aberta"></span></button></td>' +
      "</tr>" +
      '<tr class="det-linha" hidden><td colspan="7"><div class="det-corpo"></div></td></tr>';
  }

  function seta(col) { return '<span class="seta">' + (ord.col === col ? (ord.dir > 0 ? " ▲" : " ▼") : "") + "</span>"; }
  function cab(col, rotulo, titulo, classe) {
    return '<th class="ordenavel' + (ord.col === col ? " ativa" : "") + (classe ? " " + classe : "") + '" data-col="' + col + '"' +
      (titulo ? ' title="' + esc(titulo) + '"' : "") + ">" + rotulo + seta(col) + "</th>";
  }
  // "Mecânica" não ordena; "Level" e "CD" dentro dele, sim
  function cabMecanica() {
    var ativa = ord.col === "level" || ord.col === "cd";
    function sub(col, rotulo, titulo) {
      return '<span class="th-sub' + (ord.col === col ? " ativo" : "") + '" data-col="' + col + '" title="' + titulo + '">' + rotulo +
        (ord.col === col ? (ord.dir > 0 ? " ▲" : " ▼") : "") + "</span>";
    }
    return '<th class="th-mec' + (ativa ? " ativa" : "") + '">Mecânica <span class="th-subs">' +
      sub("level", "Level", "Ordenar pelo level recomendado") + sub("cd", "CD", "Ordenar pelo cooldown") + "</span></th>";
  }
  function tabelaBosses(lista) {
    return '<div class="TableContainer"><div class="Table1"><div class="InnerTableContainer"><div class="TableContentContainer">' +
      '<table class="TableContent tabela-bosses tabela-bosses-un"><thead><tr>' +
        cab("jogo", "#", "Número no Bosstiary do jogo: Bane, Archfoe e Nemesis, cada um na ordem do jogo (clique para ordenar)", "col-pos") +
        '<th class="col-bt" title="Marque o nível do Bosstiary: P = Prowess, E = Expertise, M = Mastery (fica salvo neste navegador). Marcar um nível já conta as kills dele">Nível</th>' +
        cab("kills", "Kills", "Kills de cada boss (o nível do Bosstiary é marcado sozinho ao chegar nas kills). Ordena pelo progresso até o Mastery", "col-kills") +
        cab("nome", "Boss") + "<th>Dano por vocação</th>" + cabMecanica() + "<th></th>" +
      "</tr></thead><tbody>" +
      lista.map(function (x, n) { return linhaBoss(x.b, x.i, n); }).join("") +
      "</tbody></table></div></div></div></div>";
  }

  // conteúdo do "Detalhes" (o que antes ficava no popup)
  function detalhes(b) {
    return blocoInfo(b) + blocoRaid(b) + blocoResistencias(b) + blocoFases(b) + blocoDefesa(b) + blocoLoot(b) + blocoMecanica(b) + blocoTabela(b) +
      (b.link ? '<div class="botoes"><a class="BigButton" href="' + esc(b.link) + '" target="_blank" rel="noopener">' +
        '<span class="BigButtonText">Ver na TibiaWiki</span></a></div>' : "");
  }

  function alternarDetalhes(tr, abrir) {
    var det = tr.nextElementSibling, bt = tr.querySelector(".bt-detalhes");
    if (abrir === undefined) abrir = det.hidden;
    if (abrir && !det.querySelector(".det-corpo").innerHTML) det.querySelector(".det-corpo").innerHTML = detalhes(bosses[Number(tr.getAttribute("data-i"))]);
    det.hidden = !abrir;
    tr.classList.toggle("aberta", abrir);
    bt.setAttribute("aria-expanded", abrir);
    bt.querySelector(".seta-bt").classList.toggle("cima", abrir);   // ▾ fechado, ▴ aberto
    bt.title = abrir ? "Recolher detalhes" : "Ver detalhes";
  }

  // ---------- conteúdo: uma tabela só, com filtros e ordem pelo cabeçalho ----------
  var JOGO = window.BOSSES_JOGO || { ordem: {}, raids: {} };
  var RAIDS = JOGO.raids || {};
  var CATEGORIAS = ["bane", "archfoe", "nemesis"];
  // número no Bosstiary do jogo: Bane, Archfoe e Nemesis, cada um pelo race id (coletar_bosses_jogo.py)
  var NUM_JOGO = {};
  bosses.map(function (b, i) { return i; }).sort(function (x, y) {
    var a = bosses[x], b = bosses[y], ca = CATEGORIAS.indexOf(a.tipo), cb = CATEGORIAS.indexOf(b.tipo);
    return (ca < 0 ? 9 : ca) - (cb < 0 ? 9 : cb) || (JOGO.ordem[a.nome] || 1e9) - (JOGO.ordem[b.nome] || 1e9) || a.nome.localeCompare(b.nome);
  }).forEach(function (i, n) { NUM_JOGO[i] = n + 1; });

  var CHAVE_F = "filtroBosses", POR_PAGINA = 40;
  var PADRAO_F = { tipos: [], grupo: "", situacao: "", busca: "" };
  var fb = Object.assign({}, PADRAO_F, ler(CHAVE_F, {}));
  if (!/^[tqw]:/.test(fb.grupo || "")) fb.grupo = "";   // filtro salvo do antigo "Quest / grupo"
  var ord = { col: "jogo", dir: 1 };   // a página sempre abre na ordem do jogo
  var DIR_INICIAL = { jogo: 1, nome: 1, level: 1, cd: 1, kills: -1 };
  var mostrar = POR_PAGINA;
  function salvarF() { guardar(CHAVE_F, fb); }

  // grupo/quest que aparece embaixo do nome do boss
  // só o que o local e a coluna CD ainda não dizem: o nome da quest (sem "Quest"),
  // a missão de Grimvale, se é o boss final e se é solo
  // quest do boss (sem "Quest" no fim): do bosses.js ou, quando ele não tem, do bosses-extra.js
  function questDe(b) {
    return ((EXTRA[b.nome] || {}).quest || (b.level && b.level.quest) || b.quest || "").replace(/ Quest$/, "");
  }
  // tipos do filtro "Quest" (além das quests): raid, world change, evento, solo, boss final, sem quest
  var TIPOS_Q = [["raid", "Raids"], ["wc", "World changes"], ["evento", "Eventos"], ["solo", "Bosses solo"],
    ["final", "Boss final de quest"], ["spawn", "Sem quest (spawn no mapa)"]];
  function temTipoQ(b, t) {
    var ex = EXTRA[b.nome] || {};
    if (t === "raid") return !!(RAIDS[b.nome] || ex.raid);
    if (t === "wc") return !!ex.wc || b.subgrupo === "Mini World Changes";
    if (t === "evento") return !!ex.evento || (b.grupo === "Evento" && !ex.wc);   // Feroxa: world change, não evento
    if (t === "solo") return !!ex.solo;   // só os que a TibiaWiki confirma (bosses-extra.js)
    if (t === "final") return /^Last |^Boss final$/.test(b.subgrupo || "") || /^Boss final/.test(ex.resumo || "");
    if (t === "spawn") return !questDe(b) && !temTipoQ(b, "raid") && !temTipoQ(b, "wc") && !temTipoQ(b, "evento");
    return false;
  }
  function textoGrupo(b) {
    var q = questDe(b);   // a world change aparece na coluna Mecânica
    var sub = b.subgrupo || "", partes = [];
    if (!q && b.grupo === "Evento") q = sub === "Eventos sazonais" ? "Evento sazonal" : "Evento";
    if (!q && b.grupo !== "Outros bosses do Bosstiary" && !/^Bosses (Solo|Team)$|^Cooldown Longo$/.test(b.grupo)) q = b.grupo;
    // world change e evento aparecem na coluna Mecânica: não repete aqui
    var ex = EXTRA[b.nome] || {};
    var repete = q === ex.wc || (ex.evento && (q === ex.evento || q === "World Quests" || !questDe(b)));
    if (q && !repete) partes.push(q);
    var missao = /^Grimvale · (.+)$/.exec(sub);
    if (missao) partes.push(missao[1]);
    if (/^Last |^Boss final$/.test(sub)) partes.push("boss final");
    if ((EXTRA[b.nome] || {}).solo) partes.push("solo");
    return partes.join(" · ");
  }
  function simples(s) { return (s || "").toLowerCase().replace(/\bquest\b|\bthe\b|[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim(); }
  // local sem o que já aparece na linha da quest: "Netherworld (Feaster of Souls)" → "Netherworld"
  function textoLocal(b, g) {
    var l = b.local || "", gs = simples(g);
    if (!l || !gs) return l;
    l = l.replace(/\s*\(([^)]*)\)/g, function (m, dentro) { var d = simples(dentro); return d && gs.indexOf(d) !== -1 ? "" : m; })
      .replace(/, an? [^,]*? Quest( area)?(…)?$/, "");   // ", a Ferumbras' Ascension Quest area": a quest já aparece embaixo
    var base = simples(l.replace(/\s*\([^)]*\)/g, ""));
    if (!base || gs.indexOf(base) === -1) return l;
    // "Kilmaresh (Ruins of Nuur)" com a quest Kilmaresh: fica só "Ruins of Nuur"
    var resto = (l.match(/\(([^)]*)\)/g) || []).map(function (p) { return p.slice(1, -1); }).join(", ");
    if (/^[a-zà-ú]/.test(resto)) return l;   // "Asura Palace (topo)": "topo" sozinho não diz nada
    return resto;
  }
  // tudo o que a busca procura: nome, local, quest, grupo, raid
  var TEXTO_BUSCA = bosses.map(function (b) {
    var rd = RAIDS[b.nome];
    var ex = EXTRA[b.nome] || {};
    return [b.nome, b.bosstiary, b.local, b.grupo, b.subgrupo, b.quest, b.level && b.level.quest, ex.quest, ex.wc, ex.evento, rd && rd.raid]
      .filter(Boolean).join(" ").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  });
  function passa(b, i) {
    if (fb.tipos.length && fb.tipos.indexOf(b.tipo) === -1) return false;
    if (fb.grupo) {
      if (fb.grupo.indexOf("t:") === 0) { if (!temTipoQ(b, fb.grupo.slice(2))) return false; }
      else if (fb.grupo.indexOf("w:") === 0) { if ((EXTRA[b.nome] || {}).wc !== fb.grupo.slice(2)) return false; }
      else if (questDe(b) !== fb.grupo.slice(2)) return false;
    }
    if (fb.situacao) {
      var n = BT && b.tipo && BT.PONTOS[b.tipo] ? BT.nivel(chaveBt(b)) : -1;
      if (n < 0) return false;
      if (fb.situacao === "sem" && n !== 0) return false;
      if (fb.situacao === "andamento" && (n === 0 || n >= 3)) return false;
      if (fb.situacao === "faltando" && n >= 3) return false;
      if (fb.situacao === "mastery" && n < 3) return false;
    }
    if (fb.busca) {
      var t = TEXTO_BUSCA[i];
      // todas as palavras precisam aparecer ("grave danger" acha os bosses da Grave Danger Quest)
      if (!fb.busca.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/).every(function (p) { return !p || t.indexOf(p) !== -1; })) return false;
    }
    return true;
  }
  function chaveOrdem(b, i) {
    var ex = EXTRA[b.nome] || {};
    if (ord.col === "nome") return [0, b.nome];
    if (ord.col === "level") { var l = levelNum(b); return l === 99999 ? [2, 0] : [0, l]; }
    if (ord.col === "cd") return ex.cooldown == null ? [2, 0] : [0, ex.cooldown];
    if (ord.col === "kills") {
      if (!BT || !b.tipo || !BT.KILLS[b.tipo]) return [2, 0];
      var k = BT.kills(chaveBt(b)), m = BT.killsMastery(b.tipo);
      return k >= m ? [1, 0] : [0, k / m];   // Mastery feito vai para o fim
    }
    return [0, NUM_JOGO[i]];
  }
  function listaFiltrada() {
    return bosses.map(function (b, i) { return { b: b, i: i, k: null }; })
      .filter(function (x) { return passa(x.b, x.i); })
      .map(function (x) { x.k = chaveOrdem(x.b, x.i); return x; })
      .sort(function (x, y) {
        if (x.k[0] !== y.k[0]) return x.k[0] - y.k[0];
        var r = x.k[0] ? 0 : (typeof x.k[1] === "string" ? x.k[1].localeCompare(y.k[1]) : x.k[1] - y.k[1]) * ord.dir;
        return r || NUM_JOGO[x.i] - NUM_JOGO[y.i];
      });
  }

  // valores: "t:raid" (tipo), "q:Grave Danger" (quest), "w:Bank Robbery" (world change)
  function selQuest() {
    function conta(f) { return bosses.filter(f).length; }
    function op(v, rotulo, n) {
      return '<option value="' + esc(v) + '"' + (v === fb.grupo ? " selected" : "") + ">" + esc(rotulo) + (n != null ? " (" + n + ")" : "") + "</option>";
    }
    function nomes(f) {
      var m = {};
      bosses.forEach(function (b) { var v = f(b); if (v) m[v] = (m[v] || 0) + 1; });
      return Object.keys(m).sort(function (a, b) { return a.replace(/^The /, "").localeCompare(b.replace(/^The /, "")); })
        .map(function (k) { return [k, m[k]]; });
    }
    return '<select data-campo="grupo">' + op("", "Todas") +
      '<optgroup label="Tipo">' + TIPOS_Q.map(function (t) { return op("t:" + t[0], t[1], conta(function (b) { return temTipoQ(b, t[0]); })); }).join("") + "</optgroup>" +
      '<optgroup label="Quests">' + nomes(function (b) { var q = questDe(b); return q !== (EXTRA[b.nome] || {}).wc && q; }).map(function (q) { return op("q:" + q[0], q[0], q[1]); }).join("") + "</optgroup>" +
      '<optgroup label="World changes">' + nomes(function (b) { return (EXTRA[b.nome] || {}).wc; }).map(function (w) { return op("w:" + w[0], w[0], w[1]); }).join("") + "</optgroup>" +
      "</select>";
  }
  function controles() {
    function chip(t) {
      return '<button type="button" class="seg chip-f chip-b' + (fb.tipos.indexOf(t) !== -1 ? " ativo" : "") + '" data-tipo="' + t + '">' +
        icone(t, TIPOS[t]) + " " + TIPOS[t] + "</button>";
    }
    function sel(campo, opcoes) {
      return '<select data-campo="' + campo + '">' + opcoes.map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (o[0] === fb[campo] ? " selected" : "") + ">" + esc(o[1]) + "</option>";
      }).join("") + "</select>";
    }
    return '<div class="filtro-grade">' +
      '<div class="filtro-linha"><span class="ctrl-rotulo">Categoria:</span>' + CATEGORIAS.map(chip).join("") + "</div>" +
      '<div class="filtro-linha controles">' +
        '<label class="ctrl"><span class="ctrl-rotulo">Quest:</span>' + selQuest() + "</label>" +
        '<label class="ctrl"><span class="ctrl-rotulo">Situação:</span>' + sel("situacao", [["", "Todas"], ["sem", "Sem Prowess"], ["andamento", "Em andamento"],
          ["faltando", "Sem Mastery"], ["mastery", "Com Mastery"]]) + "</label>" +
        '<label class="ctrl"><span class="ctrl-rotulo">Nome, local ou quest:</span><input type="search" class="txt-f" data-campo="busca" value="' + esc(fb.busca) +
          '" placeholder="ex.: Grave Danger"></label>' +
        '<button type="button" class="botao-sec bt-limpar-b">Limpar filtro</button>' +
      "</div>" +
      '<p class="ctrl-dica">Clique no cabeçalho para ordenar (de novo para inverter); em Mecânica, por Level ou CD. ' +
        "Marque P, E e M ou anote as kills para acompanhar o Bosstiary (fica salvo neste navegador). " +
        "Nos bosses de invasão aparece a mensagem que o jogo mostra quando a raid começa (TibiaWiki).</p></div>";
  }
  function resultados() {
    var lista = listaFiltrada();
    var ativos = fb.tipos.length + (fb.grupo ? 1 : 0) + (fb.situacao ? 1 : 0) + (fb.busca ? 1 : 0);
    var resumo = '<div class="resumo-f"><b>' + lista.length + "</b> " + (lista.length === 1 ? "boss" : "bosses") +
      (ativos ? " com " + ativos + (ativos > 1 ? " filtros" : " filtro") : " (sem filtro)") + "</div>";
    if (!lista.length) return resumo + '<p class="vazio-cel">Nenhum boss passa nesse filtro.</p>';
    return resumo + tabelaBosses(lista.slice(0, mostrar)) +
      (lista.length > mostrar ? '<p class="mais-f"><button type="button" class="botao-sec bt-mais-b">Mostrar mais ' +
        Math.min(POR_PAGINA, lista.length - mostrar) + " (de " + (lista.length - mostrar) + " restantes)</button></p>" : "");
  }
  function renderResultados() {
    fecharMenuRot();
    var r = document.getElementById("res-bosses");
    if (r) r.innerHTML = resultados();
  }
  function renderConteudo() {
    // Barra vermelha de informações, como a do topo do tibia.com
    var html = '<div class="Box"><div class="Corner-tl"></div><div class="Corner-tr"></div><div class="Border_1"></div>' +
      '<div class="BorderTitleText InfoTitle"><div class="InfoBar"><span><b>' + bosses.length + "</b> bosses</span>" +
      '<span id="info-bosstiary">' + infoBosstiary() + "</span></div></div>" +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
    secoesEl.innerHTML = html + caixa("Bosses", controles() + '<div id="res-bosses">' + resultados() + "</div>", { id: "bosses" });
  }
  function filtrar() {   // a busca do menu lateral ("Buscar boss") escreve no mesmo filtro
    fb.busca = buscaEl.value.trim(); mostrar = POR_PAGINA; salvarF();
    var inp = secoesEl.querySelector('[data-campo="busca"]');
    if (inp && inp !== document.activeElement) inp.value = fb.busca;
    renderResultados();
  }

  // ---------- popup ----------
  function classeElemento(v) {
    var n = parseInt(v, 10);
    if (isNaN(n)) return ["", "Sem informação"];
    if (n < 0) return ["cura-se", "Cura-se"];
    if (n === 0) return ["imune", "Imune"];
    if (n < 100) return ["forte", "Forte a"];
    if (n > 100) return ["fraco", "Fraco a"];
    return ["neutro", "Neutro a"];
  }

  // quest com link para a TibiaWiki; sem quest, a world change ou "—"
  function celulaQuest(b) {
    var lv = b.level || {}, ex = EXTRA[b.nome] || {}, q = questDe(b);
    var pag = ex.questPagina || ex.quest || lv.quest || b.quest;   // questPagina: título da página na wiki
    var link = (!ex.quest && lv.link) || (pag ?"https://tibia.fandom.com/wiki/" + encodeURIComponent(pag.replace(/ /g, "_")) : "");
    if (q) return '<a href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(q) + "</a>";
    return ex.wc ? "World change " + esc(ex.wc) : ex.evento ? "Evento " + esc(ex.evento) : "—";
  }
  function blocoInfo(b) {
    var xp = b.xp && /^\d+$/.test(b.xp) ? Number(b.xp) : null;
    var lv = b.level || {};
    var linhas = [
      ["Local", esc(b.local || "?")],
      ["Level recomendado", levelRec(b) ? (b.levelEstimado ? "~" : "") + "<b>" + esc(levelRec(b)) + "</b>" + (lv.minimo ? " (mínimo " + esc(lv.minimo) + ")" : "") +
        (b.levelEstimado ? " <small>(estimado pela vida do boss)</small>" : "") : "?"],
      ["Quest", celulaQuest(b)],
      ["HP", icone("hp", "HP") + " " + (b.hp ? esc(milhar(b.hp)) : "?")],
      ["XP", icone("xp", "XP") + " " + (b.xp ? esc(milhar(b.xp)) : "?") +
        (xp ? ' <small>(<span class="bonus">' + milhar(Math.round(xp * 1.5)) + "</span> com bônus)</small>" : "")],
      ["Nível de boss", b.tipo && TIPOS[b.tipo] ? '<span class="tipo-boss">' + icone(b.tipo, TIPOS[b.tipo]) + " " + TIPOS[b.tipo] + "</span>" : "?"]
    ];
    return tabela("Informações",
      '<div class="info-boss"><table class="TableContent">' + linhas.map(function (l) {
        return '<tr><td class="LabelV">' + l[0] + ":</td><td>" + l[1] + "</td></tr>";
      }).join("") + "</table></div>");   // o sprite já aparece na linha da tabela
  }

  function blocoRaid(b) {
    var rd = RAIDS[b.nome];
    if (!rd || !rd.msgs.length) return "";
    return tabela("Invasão: " + rd.raid, '<div class="Odd" style="padding:6px 8px"><p class="rot-nota">Mensagens que aparecem no jogo, em ordem:</p>' +
      '<ol class="raid-msgs">' + rd.msgs.map(function (m) { return "<li><q>" + esc(m) + "</q></li>"; }).join("") + "</ol></div>");
  }

  function blocoResistencias(b) {
    // resistências da wiki BR, corrigidas pelos valores confirmados da wiki EN (rotacaoAjustes.elementos)
    var el = b.elementos && Object.assign({}, b.elementos, (b.rotacaoAjustes || {}).elementos || {});
    if (!el) return "";
    var cels = ELEMENTOS.map(function (e) {
      var v = el[e[0]], c = classeElemento(v);
      var dica = c[1] === "Cura-se" ? "Cura-se quando atacado com " + e[1] : c[1] === "Imune" ? "Imune a " + e[1] : c[1] + " " + e[1];
      return '<div class="elem" title="' + esc(dica) + '"><span class="elem-ic">' + icone(e[0], e[1]) +
        '</span><span class="elem-v ' + c[0] + '">' + esc(v || "?") + "</span></div>";
    }).join("");
    function icones(lista, mapa) {
      if (!lista || !lista.length) return "Nada.";
      return lista.map(function (x) { return mapa[x] ? icone(mapa[x][0], mapa[x][1]) : esc(x); }).join(" ");
    }
    function simNao(v) { return v === true ? icone("sim", "Sim") : v === false ? icone("nao", "Não") : "?"; }
    return tabela("Resistências",
      '<div class="Odd" style="padding:6px"><div class="elementos">' + cels + "</div>" +
      '<div class="caract">' +
        "<div><b>Imunidades:</b><div>" + icones(b.imunidades, IMUNIDADES) + "</div></div>" +
        "<div><b>Pode ser puxado:</b><div>" + simNao(b.podeSerPuxado) + "</div></div>" +
        "<div><b>Passa por:</b><div>" + icones(b.passaPor, CAMPOS) + "</div></div>" +
        "<div><b>Empurra objetos:</b><div>" + simNao(b.empurraObjetos) + "</div></div>" +
      "</div></div>");
  }

  function gradeItens(lista) {
    return '<div class="loot">' + lista.map(function (it) {
      return '<a class="item" href="' + esc(it.link) + '" target="_blank" rel="noopener" title="' + esc(it.nome) + '">' +
        '<span class="slot-item">' + sprite(it.sprite, it.nome) + "</span><span>" +
        (it.qtd ? '<span class="qtd-item">' + esc(it.qtd) + "</span> " : "") + esc(it.nome) + "</span></a>";
    }).join("") + "</div>";
  }

  // Loot: tokens primeiro (só se o boss dropar) e depois de comum a muito raro.
  var ROTULO_RARIDADE = { "comum": "Comum", "incomum": "Incomum", "semi-raro": "Semi-raro", "raro": "Raro",
    "muito raro": "Muito raro", "sem raridade": "Sem raridade" };

  function blocoLoot(b) {
    var linhas = "";
    var t = b.tokens || [];
    if (t.length) {
      linhas += '<tr><td class="LabelV">Tokens:</td><td><div class="tokens">' + t.map(function (tk) {
        var classe = /gold/i.test(tk.nome) ? "gold" : "silver";
        return '<div class="token ' + classe + '">' + sprite(tk.sprite, tk.nome) +
          '<div><div class="qtd">' + esc(tk.qtd) + '</div><div class="info">' + esc(tk.nome) + " · " + esc(tk.raridade) + "</div></div></div>";
      }).join("") + "</div></td></tr>";
    }
    (b.lootTiers || []).forEach(function (tier) {
      linhas += '<tr><td class="LabelV">' + esc(ROTULO_RARIDADE[tier.raridade] || tier.raridade) + ":</td><td>" + gradeItens(tier.itens) + "</td></tr>";
    });
    if (b.lootStatus === "pendente") {
      linhas += '<tr><td class="LabelV">Aviso:</td><td><p class="aviso pendente">A wiki não informa a raridade do loot deste boss; acima está a lista geral.</p></td></tr>';
    }
    if (!linhas) return "";
    return tabela("Loot", '<table class="TableContent">' + linhas + "</table>");
  }

  // Rotação de ataque por vocação (gerada por rotacoes.py)
  var VOCACOES = [["knight", "Knight"], ["paladin", "Paladin"], ["sorcerer", "Sorcerer"], ["druid", "Druid"], ["monk", "Monk"]];

  // Elemento de cada vocação (calculado por rotacoes.py considerando a luta inteira)
  var NOME_ELEMENTO = { fisico: "Físico", terra: "Terra", fogo: "Fogo", morte: "Death", energia: "Energia",
    sagrado: "Holy", gelo: "Gelo" };

  function chipElemento(el, extra) {
    var rotulo = NOME_ELEMENTO[el] || el;
    if (el === "morte" && extra) rotulo = "SD";
    return '<span class="el-chip el-' + el + '">' + icone(el, rotulo) + " " + rotulo + "</span>";
  }

  function listaElementos(lista, comSD) {
    if (!lista || !lista.length) return '<span class="sem-dano">sem dano</span>';
    return lista.map(function (e) { return chipElemento(e, comSD); }).join('<span class="el-mais">+</span>');
  }

  function blocoDefesa(b) {
    var d = b.defesa;
    if (!d) return "";
    var cols = VOCACOES.map(function (v) {
      var lista = (d.elementos || []).slice();
      if (d.melee && (v[0] === "knight" || v[0] === "monk") && lista.indexOf("fisico") === -1) lista.unshift("fisico");
      return '<div class="voc-el"><div class="voc-titulo">' + v[1] + '</div><div class="el-linha">' +
        (lista.length ? lista.map(function (e) { return chipElemento(e); }).join(" ") : '<span class="sem-dano">sem dado</span>') +
        "</div></div>";
    }).join("");
    return tabela("Defesa", '<div class="elementos-voc">' + cols + "</div>" +
      (d.nota ? '<p class="rot-nota Even">' + esc(d.nota) + "</p>" : "") +
      '<p class="rot-rodape Odd">Elemento de proteção do set. Knight e monk lutam colados no boss, então também precisam de proteção física.</p>');
  }

  // [[Nome]] ou [[Nome|texto]] vira "texto" + sprite.
  function textoMecanica(linha, sprites) {
    var partes = [], ultimo = 0, re = /\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, m;
    while ((m = re.exec(linha))) {
      partes.push(esc(linha.slice(ultimo, m.index)));
      var alvo = m[1].trim(), rotulo = m[2] != null ? m[2] : alvo;
      var src = sprites && sprites[alvo];
      partes.push('<span class="ref">' + esc(rotulo) +
        (src ? ' <img class="sprite ref-img" src="' + esc(src) + '" alt="' + esc(alvo) + '" title="' + esc(alvo) + '">' : "") + "</span>");
      ultimo = re.lastIndex;
    }
    partes.push(esc(linha.slice(ultimo)));
    return partes.join("");
  }

  function blocoMecanica(b) {
    var m = b.mecanica;
    if (!m || !m.length) return tabela("Mecânica", '<p class="aviso pendente Odd" style="padding:6px">Mecânica ainda não escrita.</p>');
    if (typeof m === "string") m = [m];
    // Linhas que começam com "- " viram subtópicos da linha anterior.
    var html = "", aberto = false, sub = false;
    m.forEach(function (l) {
      var eSub = /^- /.test(l);
      var txt = textoMecanica(eSub ? l.slice(2) : l, b.spritesMecanica);
      if (eSub) {
        if (!sub) { html += "<ul>"; sub = true; }
        html += "<li>" + txt + "</li>";
      } else {
        if (sub) { html += "</ul>"; sub = false; }
        if (aberto) html += "</li>";
        html += "<li>" + txt;
        aberto = true;
      }
    });
    if (sub) html += "</ul>";
    if (aberto) html += "</li>";
    return tabela("Mecânica", '<div class="Odd" style="padding:6px 8px"><ul class="mecanica">' + html + "</ul></div>");
  }

  function blocoTabela(b) {
    var t = b.tabela;
    if (!t || !t.linhas) return "";
    return tabela(t.titulo || "", '<table class="TableContent tabela-extra">' +
      "<tr>" + (t.colunas || []).map(function (c) { return '<td class="LabelV">' + esc(c) + "</td>"; }).join("") + "</tr>" +
      t.linhas.map(function (l) { return "<tr>" + l.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") +
      "</table>");
  }

  // Fases, minibosses e criaturas importantes da luta
  var NOMES_EL = { fisico: "físico", terra: "terra", fogo: "fogo", morte: "death", energia: "energia", sagrado: "holy", gelo: "gelo" };

  function resumoElementos(el) {
    var lista = Object.keys(NOMES_EL).map(function (k) { return [k, parseInt(el && el[k], 10)]; })
      .filter(function (x) { return !isNaN(x[1]); });
    var fortes = lista.filter(function (x) { return x[1] > 100; }).sort(function (a, b) { return b[1] - a[1]; });
    var cura = lista.filter(function (x) { return x[1] < 0; });
    var imune = lista.filter(function (x) { return x[1] === 0; });
    var resiste = lista.filter(function (x) { return x[1] > 0 && x[1] < 100; }).sort(function (a, b) { return a[1] - b[1]; });
    function chips(l, classe) {
      return l.map(function (x) {
        return '<span class="chip ' + classe + '">' + icone(x[0], NOMES_EL[x[0]]) + " " + NOMES_EL[x[0]] + " " + x[1] + "%</span>";
      }).join(" ");
    }
    var html = "";
    if (fortes.length) html += '<div><b>Toma mais:</b> ' + chips(fortes, "fraco") + "</div>";
    if (imune.length === lista.length && lista.length) html += '<div><b>Imune a todo dano.</b></div>';
    else {
      if (imune.length) html += '<div><b>Imune:</b> ' + chips(imune, "imune") + "</div>";
      if (cura.length) html += '<div><b>Cura com:</b> ' + chips(cura, "cura-se") + "</div>";
      if (resiste.length) html += '<div><b>Resiste:</b> ' + chips(resiste, "forte") + "</div>";
      if (!fortes.length && !imune.length && !cura.length && !resiste.length) html += '<div>Sem fraquezas nem imunidades conhecidas (todos 100%).</div>';
    }
    return html;
  }

  function blocoFases(b) {
    var fases = b.fases || [];
    if (!fases.length) return "";
    var linhas = fases.map(function (f) {
      var ataques = VOCACOES.map(function (v) {
        var els = v[0] === "knight" ? ["fisico"].concat(knightElementos(f.elementos))
          : MAGO[v[0]] ? magoElementos(f.elementos, v[0], f.rotacaoAjustes) : (f.elemento && f.elemento[v[0]]) || [];
        return '<div class="fase-voc"><span class="fase-voc-nome">' + v[1] + "</span>" +
          '<div class="el-linha">' + (els.length ? els.map(function (e) { return chipElemento(e, v[0] !== "knight" && v[0] !== "monk"); }).join(" ") : '<span class="sem-dano">sem dano</span>') + "</div></div>";
      }).join("");
      return '<div class="fase">' +
        '<div class="fase-topo">' +
          '<div class="fase-sprite">' + sprite(f.sprite, f.nome) + "</div>" +
          '<div class="fase-info"><b class="fase-nome">' + esc(f.nome) + "</b>" +
            (f.hp ? ' <span class="fase-hp">' + icone("hp", "HP") + " " + esc(milhar(f.hp)) + "</span>" : "") +
            '<div class="fase-dica">' + esc(f.dica || "") + "</div>" +
            '<div class="fase-el">' + resumoElementos(f.elementos) + "</div>" +
          "</div>" +
        "</div>" +
        '<div class="fase-ataques">' + ataques + "</div>" +
      "</div>";
    }).join("");
    return tabela("Fases e alvos", '<div class="fases">' + linhas + "</div>" +
      '<p class="rot-rodape Odd">Melhor elemento de cada vocação contra cada fase. ' +
      "Resistências da TibiaWiki BR, corrigidas pela wiki em inglês quando a BR só tinha o valor padrão.</p>");
  }

  // a página Rotações usa a mesma célula de dano por vocação
  window.TCCelulas = { dano: celulaDano };
  if (!secoesEl) return;

  // ---------- eventos ----------
  // marcar um nível marca os anteriores e conta as kills desse nível; desmarcar volta para o nível anterior
  secoesEl.addEventListener("change", function (e) {
    var c = e.target.closest(".marca-bt");
    if (!c || !BT) return;
    var k = c.getAttribute("data-k"), i = Number(c.getAttribute("data-n"));
    var b = bosses[Number(c.closest(".boss-linha").getAttribute("data-i"))];
    BT.definirNivel(k, b.tipo, c.checked ? i : i - 1);
    aplicarKills(k);
  });
  // kills: atualiza as linhas do mesmo boss (Dragon Pack conta junto), os níveis e as estatísticas
  function aplicarKills(k) {
    var n = BT.kills(k), nv = BT.nivel(k);
    secoesEl.querySelectorAll(".boss-linha").forEach(function (tr) {
      if (tr.getAttribute("data-k") !== k) return;
      tr.classList.toggle("bt-mastery", nv >= 3);
      tr.querySelectorAll(".marca-bt").forEach(function (x) { x.checked = nv >= Number(x.getAttribute("data-n")); });
      var inp = tr.querySelector(".bk-in");
      if (inp && inp !== document.activeElement) inp.value = n || "";
    });
    var info = document.getElementById("info-bosstiary");
    if (info) info.innerHTML = infoBosstiary();
    if (window.TCStats) window.TCStats.atualizar();
  }
  secoesEl.addEventListener("input", function (e) {
    var c = e.target.closest(".bk-in");
    if (c && BT) { BT.definirKills(c.getAttribute("data-k"), c.getAttribute("data-t"), c.value); aplicarKills(c.getAttribute("data-k")); return; }
    if (e.target.matches('[data-campo="busca"]')) {   // digitar não redesenha os controles (não perde o foco)
      fb.busca = e.target.value.trim(); mostrar = POR_PAGINA; salvarF();
      if (buscaEl.value !== e.target.value) buscaEl.value = e.target.value;
      renderResultados();
    }
  });
  // filtros de lista (Quest / grupo, Situação)
  secoesEl.addEventListener("change", function (e) {
    var campo = e.target.getAttribute("data-campo");
    if (!campo || campo === "busca") return;
    fb[campo] = e.target.value; mostrar = POR_PAGINA; salvarF();
    renderResultados();
  });
  window.addEventListener("storage", function (e) { if (/^rotacao/.test(e.key || "")) atualizarSeletores(); });
  secoesEl.addEventListener("click", function (e) {
    var th = e.target.closest("thead [data-col]");
    if (th) {
      var col = th.getAttribute("data-col");
      if (ord.col === col) ord.dir = -ord.dir; else { ord.col = col; ord.dir = DIR_INICIAL[col] || 1; }
      renderResultados();
      return;
    }
    var chip = e.target.closest(".chip-b");
    if (chip) {
      var t = chip.getAttribute("data-tipo"), j = fb.tipos.indexOf(t);
      if (j === -1) fb.tipos.push(t); else fb.tipos.splice(j, 1);
      chip.classList.toggle("ativo", j === -1);
      mostrar = POR_PAGINA; salvarF(); renderResultados();
      return;
    }
    if (e.target.closest(".bt-limpar-b")) {
      fb = Object.assign({}, PADRAO_F); buscaEl.value = ""; mostrar = POR_PAGINA; salvarF(); renderConteudo();
      return;
    }
    if (e.target.closest(".bt-mais-b")) { mostrar += POR_PAGINA; renderResultados(); return; }
    var mais = e.target.closest(".bk-mais");
    if (mais && BT) {
      var k = mais.getAttribute("data-k");
      BT.maisUmaKill(k, mais.getAttribute("data-t"));
      aplicarKills(k);
      return;
    }
    var bt = e.target.closest(".bt-detalhes");
    if (bt) alternarDetalhes(bt.closest("tr"));
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && buscaEl.value) { buscaEl.value = ""; filtrar(); }
  });
  buscaEl.addEventListener("input", filtrar);
  buscaEl.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      var primeira = secoesEl.querySelector(".boss-linha");
      if (primeira) { alternarDetalhes(primeira, true); primeira.scrollIntoView({ block: "start" }); }
    }
  });

  // links antigos das seções por grupo (bosstiary.html#g-grave-danger): filtram a tabela por esse grupo
  function abrirPeloLink() {
    var m = /^#g-(.+)$/.exec(location.hash);
    if (!m) return false;
    // o grupo antigo vira a quest dos bosses dele (quando é uma só)
    var doGrupo = bosses.filter(function (b) { return slug(b.grupo) === m[1]; });
    if (!doGrupo.length) return false;
    var qs = doGrupo.map(questDe).filter(function (q, i, a) { return q && a.indexOf(q) === i; });
    var g = qs.length === 1 ? "q:" + qs[0] : "";
    fb = Object.assign({}, PADRAO_F, { grupo: g }); buscaEl.value = ""; mostrar = POR_PAGINA; salvarF();
    history.replaceState(null, "", "#bosses");
    return true;
  }
  window.addEventListener("hashchange", function () {
    if (abrirPeloLink()) renderConteudo();
    var alvo = document.getElementById(location.hash.slice(1));
    if (alvo) alvo.scrollIntoView();
  });
  abrirPeloLink();
  if (fb.busca) buscaEl.value = fb.busca;
  renderConteudo();
})();
