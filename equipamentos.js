/* Página Equipamentos (My Character): todos os itens de equipamento por vocação, na ordem dos slots
   Helmet, Armor, Legs, Boots, Weapon, Shield, Amulet, Ring e Backpack, com sprite, atributos e preços de referência:
   Market do mundo do personagem e mediana dos mundos (tibiamarket.top, equipamentos-mercado.js e dados-mercado/)
   e a faixa da TibiaWiki. Os itens que servem a qualquer vocação ficam só na aba "Todas" (backpacks aparecem em todas).
   Abas: Inventário (marca o que o personagem tem; sobe para o quadro do boneco), Mercado (preços do seu mundo
   e seleção de itens) e Lista de compras (itens selecionados com o total em gold e em Tibia Coins).
   A página abre na vocação do personagem ativo (personagens.js); dá para ver as outras.
   Dados salvos neste navegador (do personagem, ver DO_PERSONAGEM em personagens.js):
     equipTenho    [nome]                      itens que o personagem tem
     equipVestido  {slot: nome}                item que aparece no boneco quando há mais de um no slot
     equipSelecao  [nome]                      itens marcados no Mercado
     equipPrecos   {nome: {m: gps, o: gps}}     preço no seu mundo (m) e em outros mundos (o)
     equipTC       gps por Tibia Coin no mundo do personagem
   E, para todos os personagens: equipFiltro {slot, busca, aba}. */
(function () {
  "use strict";

  var ITENS = window.EQUIPAMENTOS || [];
  var el = document.getElementById("conteudo-equipamentos");
  if (!el) return;

  var SLOTS = [["helmet", "Helmet"], ["armor", "Armor"], ["legs", "Legs"], ["boots", "Boots"],
    ["weapon", "Weapon"], ["shield", "Shield"], ["amulet", "Amulet"], ["ring", "Ring"], ["backpack", "Backpacks"]];
  var NOME_SLOT = {};
  SLOTS.forEach(function (s) { NOME_SLOT[s[0]] = s[1]; });
  var VOCS = [["k", "Knight"], ["p", "Paladin"], ["s", "Sorcerer"], ["d", "Druid"], ["m", "Monk"]];
  var NOME_VOC = {};
  VOCS.forEach(function (v) { NOME_VOC[v[0]] = v[1]; });
  NOME_VOC.todas = "todas as vocações";
  var ABAS = [["inventario", "Inventário"], ["mercado", "Mercado"], ["compras", "Lista de compras"]];
  var WIKI = "https://tibia.fandom.com/wiki/";
  var POR_NOME = {};
  ITENS.forEach(function (it) { POR_NOME[it.n] = it; });
  var MERC = window.EQUIP_MERCADO || null;   // preços do Market (tibiamarket.top)
  var mercMundo = null;                      // Market do mundo do personagem, carregado de dados-mercado/

  // ---------- utilidades ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function ler(k, padrao) { try { var v = localStorage.getItem(k); return v == null ? padrao : JSON.parse(v); } catch (e) { return padrao; } }
  function guardar(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } }
  function milhar(n) { return Math.round(n).toLocaleString("pt-BR"); }
  // "30k", "1,5kk", "30.000", "2kk" -> número de gps (null se não der para ler)
  function lerGps(t) {
    t = String(t == null ? "" : t).trim().toLowerCase().replace(/\s|gps?|gold/g, "");
    if (!t) return null;
    var m = t.match(/^(\d+(?:[.,]\d+)*)(kk|k)?$/);
    if (!m) return null;
    var n = m[1], mult = m[2] === "kk" ? 1e6 : m[2] === "k" ? 1e3 : 1;
    // com sufixo, vírgula/ponto é decimal ("1,5kk"); sem sufixo, separador de milhar ("30.000")
    n = mult > 1 ? parseFloat(n.replace(",", ".")) : parseFloat(n.replace(/[.,]/g, ""));
    return isNaN(n) ? null : Math.round(n * mult);
  }
  function curto(n) {
    if (n >= 1e6) return (Math.round(n / 1e5) / 10).toLocaleString("pt-BR") + "kk";
    if (n >= 1e4) return (Math.round(n / 100) / 10).toLocaleString("pt-BR") + "k";
    return milhar(n);
  }
  function caixa(id, titulo, conteudo) {
    return '<div class="Box" id="' + id + '"><div class="Corner-tl"></div><div class="Corner-tr"></div>' +
      '<div class="Border_1"></div><div class="BorderTitleText"><div class="Title">' + titulo + "</div></div>" +
      '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' + conteudo + "</div></div></div>" +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
  }
  function tabela(cab, corpo, classe) {
    return '<div class="TableContainer"><div class="Table1"><div class="InnerTableContainer"><div class="TableContentContainer">' +
      '<table class="TableContent tabela-lista ' + (classe || "") + '">' + (cab ? "<thead><tr>" + cab + "</tr></thead>" : "") +
      "<tbody>" + corpo + "</tbody></table></div></div></div></div>";
  }
  function sprite(it, tam) {
    tam = tam || 32;
    if (!it || !it.img) return '<span class="eq-sem-img" style="width:' + tam + "px;height:" + tam + 'px">?</span>';
    return '<img class="eq-spr" src="' + esc(it.img) + '" alt="" width="' + tam + '" height="' + tam + '" loading="lazy">';
  }
  // itens só da TibiaWiki BR (br) levam para lá; os demais, para a wiki em inglês
  function linkWiki(it) { return (it.br ? "https://www.tibiawiki.com.br/wiki/" : WIKI) + encodeURIComponent((it.w || it.n).replace(/ /g, "_")); }

  // ---------- estado ----------
  function lista(k) { var l = ler(k, []); return Array.isArray(l) ? l : []; }
  var tenho = lista("equipTenho"), selecao = lista("equipSelecao");
  var vestido = ler("equipVestido", {}) || {};
  var precos = ler("equipPrecos", {}) || {};
  var tc = ler("equipTC", null);
  var filtro = ler("equipFiltro", {}) || {};
  if (!filtro.slot) filtro.slot = "todos";
  if (!filtro.aba || !ABAS.some(function (a) { return a[0] === filtro.aba; })) filtro.aba = "inventario";
  if (location.hash) {
    var h = location.hash.slice(1);
    if (ABAS.some(function (a) { return a[0] === h; })) filtro.aba = h;
  }

  function personagem() {
    var P = window.TCPersonagens;
    if (!P) return null;
    var e = P.estado();
    return e.lista.filter(function (x) { return x.id === e.ativo; })[0] || null;
  }
  function vocDoPersonagem() {
    var p = personagem(), v = p && p.info && String(p.info.vocacao || "").toLowerCase();
    if (!v) return null;
    var achou = VOCS.filter(function (x) { return v.indexOf(x[1].toLowerCase()) !== -1; })[0];
    return achou ? achou[0] : null;
  }
  var vocPersonagem = vocDoPersonagem();
  var voc = vocPersonagem || "k";

  function tem(nome) { return tenho.indexOf(nome) !== -1; }
  function selecionado(nome) { return selecao.indexOf(nome) !== -1; }
  function alternar(l, nome, on) {
    var i = l.indexOf(nome);
    if (on && i === -1) l.push(nome);
    if (!on && i !== -1) l.splice(i, 1);
  }
  function salvarTudo() {
    guardar("equipTenho", tenho);
    guardar("equipSelecao", selecao);
    guardar("equipVestido", vestido);
    guardar("equipPrecos", precos);
    guardar("equipTC", tc);
  }
  function salvarFiltro() { guardar("equipFiltro", filtro); }

  // ---------- preços de referência ----------
  function mundoDoPersonagem() { var p = personagem(); return p && p.info && p.info.mundo ? String(p.info.mundo) : null; }
  function precoMundo(it) { return mercMundo && it.id && mercMundo.p[it.id] ? mercMundo.p[it.id] : null; }
  function precoMediana(it) { var m = MERC && it.id && MERC.mediana[it.id]; return m ? m[0] : null; }
  function mundosMediana(it) { var m = MERC && it.id && MERC.mediana[it.id]; return m ? m[1] : 0; }
  // carrega o Market do mundo do personagem (um arquivo por mundo) e redesenha
  (function carregarMundo() {
    var m = mundoDoPersonagem(), arq = MERC && m && MERC.arquivo[m];
    if (!arq) return;
    var sc = document.createElement("script");
    sc.src = "dados-mercado/" + arq + "?v=" + Date.now();
    sc.onload = function () { if (window.EQUIP_MERCADO_MUNDO) { mercMundo = window.EQUIP_MERCADO_MUNDO; render(); } };
    document.head.appendChild(sc);
  })();
  // preço usado nos totais: o que você digitou (seu mundo, depois outros mundos), senão o Market do seu mundo,
  // senão a mediana do Market entre os mundos, senão a faixa da TibiaWiki
  function precoDe(it) {
    var p = precos[it.n] || {};
    if (p.m != null) return { v: p.m, f: "m" };
    if (p.o != null) return { v: p.o, f: "o" };
    if (precoMundo(it) != null) return { v: precoMundo(it), f: "mw" };
    if (precoMediana(it) != null) return { v: precoMediana(it), f: "md" };
    if (it.p != null) return { v: it.p, f: "w" };
    return { v: null, f: "" };
  }
  function fonte(f, it) {
    if (f === "m") return "seu mundo (você)";
    if (f === "o") return "outros mundos (você)";
    if (f === "mw") return "Market de " + esc(mercMundo.mundo) + " (tibiamarket.top)";
    if (f === "md") return "mediana do Market em " + mundosMediana(it) + (mundosMediana(it) === 1 ? " mundo" : " mundos") + " (tibiamarket.top)";
    if (f === "w") return "faixa da TibiaWiki";
    return "";
  }

  // ---------- itens da vocação ----------
  // "todas": itens sem exigência de vocação; nas vocações, só os itens daquela vocação. Backpacks aparecem sempre.
  function serve(it, v) {
    if (it.s === "backpack") return true;
    return v === "todas" ? !it.v.length : it.v.indexOf(v) !== -1;
  }
  function visiveis() {
    var b = (filtro.busca || "").trim().toLowerCase();
    return ITENS.filter(function (it) {
      if (!serve(it, voc)) return false;
      if (filtro.slot !== "todos" && it.s !== filtro.slot) return false;
      if (b && it.n.toLowerCase().indexOf(b) === -1) return false;
      return true;
    });
  }

  // ---------- atributos ----------
  var ELEM = { physical: "físico", fire: "fogo", earth: "terra", energy: "energia", ice: "gelo", holy: "sagrado", death: "morte" };
  function stats(it) {
    var l = [];
    function add(rot, val, cls) { if (val != null && val !== "") l.push('<span class="eq-st' + (cls ? " " + cls : "") + '"><b>' + rot + "</b> " + esc(val) + "</span>"); }
    if (it.attack || it.elementattack || Object.keys(ELEM).some(function (e) { return it[e + "_attack"]; })) {
      var a = it.attack || "";
      Object.keys(ELEM).forEach(function (e) { if (it[e + "_attack"]) a += (a ? " + " : "") + it[e + "_attack"] + " " + ELEM[e]; });
      if (it.elementattack) a += (a ? " + " : "") + it.elementattack;
      add("Atk", a);
    }
    if (it.damagerange) add("Dano", it.damagerange + (it.damagetype ? " " + (ELEM[it.damagetype.toLowerCase()] || it.damagetype) : ""));
    if (it.manacost) add("Mana", it.manacost + "/tiro");
    add("Arm", it.armor);
    if (it.defense) add("Def", it.defense + (it.defensemod ? " " + it.defensemod : ""));
    add("Alcance", it.range);
    add("Mod. atk", it.atk_mod);
    add("Mod. acerto", it.hit_mod);
    if (it.crithit_ch) add("Crítico", it.crithit_ch + (it.critextra_dmg ? " / +" + it.critextra_dmg.replace(/^\+/, "") + " dano" : ""));
    if (it.manaleech_ch || it.manaleech_am) add("Mana leech", [it.manaleech_ch, it.manaleech_am].filter(Boolean).join(" / "));
    if (it.hpleech_ch || it.hpleech_am) add("Life leech", [it.hpleech_ch, it.hpleech_am].filter(Boolean).join(" / "));
    add("Skills", it.attrib, "eq-st-skill");
    add("Proteção", it.resist, "eq-st-prot");
    if (it.imbueslots) add("Imbuement", it.imbueslots + (it.imbueslots === "1" ? " slot" : " slots"), "eq-st-imb");
    add("Augments", it.augments, "eq-st-skill");
    if (it.upgradeclass) add("Classe", it.upgradeclass);
    if (it.hands) add("Mãos", it.hands === "Two" ? "duas" : it.hands === "One" ? "uma" : it.hands);
    add("Mantra", it.mantra);
    add("Elemental bond", it.elementalbond);
    add("Cargas", it.charges);
    add("Duração", it.duration);
    add("Volume", it.volume);
    if (it.weight) add("Peso", it.weight + " oz");
    return l.join(" ");
  }
  var TIPOS = { "Sword Weapons": "Sword", "Axe Weapons": "Axe", "Club Weapons": "Club", "Distance Weapons": "Distance", "Wands": "Wand", "Rods": "Rod",
    "Fist Fighting Weapons": "Fist", "Spellbooks": "Spellbook", "Quivers": "Quiver" };
  function tipo(it) { return TIPOS[it.primarytype] || ""; }
  function vocTxt(it) {
    if (!it.v.length) return '<span class="eq-todas">Todas</span>';
    return it.v.map(function (v) { return NOME_VOC[v]; }).join(", ") + (it.vi ? ' <small title="A wiki não exige vocação; deduzida pelo tipo da arma">(tipo)</small>' : "");
  }
  // coluna Referência: Market do seu mundo, mediana dos mundos e TibiaWiki, cada um com a fonte
  function precoRef(it) {
    var l = [], pm = precoMundo(it), md = precoMediana(it);
    if (pm != null) l.push('<span class="eq-ref" title="Market de ' + esc(mercMundo.mundo) + ' (tibiamarket.top), leitura de ' + esc(mercMundo.data) + '"><b>' + curto(pm) + "</b> <small>" + esc(mercMundo.mundo) + "</small></span>");
    if (md != null) l.push('<span class="eq-ref" title="Mediana do Market em ' + mundosMediana(it) + ' mundos (tibiamarket.top)">' + curto(md) + " <small>mediana</small></span>");
    if (it.p != null) l.push('<span class="eq-ref" title="TibiaWiki: ' + esc(it.pt || "") + '">' + curto(it.p) + " <small>wiki</small></span>");
    else if (it.pt && !l.length) l.push('<small class="eq-neg" title="TibiaWiki">' + esc(/negotiable/i.test(it.pt) ? "negociável" : it.pt) + "</small>");
    return l.length ? l.join("") : '<small class="eq-neg">—</small>';
  }

  // ---------- quadro do inventário (boneco) ----------
  // janela de equipamento original do cliente (TibiaWiki: StandAloneInventory.png com os sprites No*.gif nos slots vazios);
  // posição (x, y) de cada slot de 32 px na imagem
  var POS_SLOT = { amulet: [5, 19], helmet: [42, 5], backpack: [79, 19], weapon: [5, 56], armor: [42, 42], shield: [79, 56],
    ring: [5, 93], legs: [42, 79], boots: [42, 116] };
  function itemNoSlot(s) {
    var meus = tenho.filter(function (n) { return POR_NOME[n] && POR_NOME[n].s === s; });
    if (!meus.length) return null;
    return POR_NOME[meus.indexOf(vestido[s]) !== -1 ? vestido[s] : meus[0]];
  }
  // capacidade base pelo level e vocação do personagem (sem bônus de itens)
  function capBase() {
    var p = personagem(), lv = p && p.info && Number(p.info.level), v = vocDoPersonagem();
    if (!lv || !v) return null;
    var por = { k: 25, p: 20, s: 10, d: 10 }[v];
    return por ? por * (lv - 8) + 470 : null;
  }
  function quadroInventario() {
    var p = personagem();
    var cap = capBase();
    var boneco = '<div class="eq-boneco">' + Object.keys(POS_SLOT).map(function (s) {
      var it = itemNoSlot(s), xy = POS_SLOT[s];
      return '<div class="eq-slot' + (it ? " cheio" : "") + '" style="left:' + xy[0] + "px;top:" + xy[1] + 'px" title="' + esc(it ? it.n : NOME_SLOT[s]) + '">' +
        (it ? sprite(it) : "") + "</div>";
    }).join("") + '<b class="eq-num eq-soul"></b><b class="eq-num eq-cap">' + (cap != null ? cap : "") + "</b></div>";
    var meus = SLOTS.map(function (s) {
      var l = tenho.filter(function (n) { return POR_NOME[n] && POR_NOME[n].s === s[0]; });
      if (!l.length) return "";
      var noBoneco = itemNoSlot(s[0]);
      return '<div class="eq-inv-grupo"><div class="eq-inv-slot">' + s[1] + "</div>" + l.map(function (n) {
        var it = POR_NOME[n], ativo = noBoneco && noBoneco.n === n;
        return '<span class="eq-inv-item' + (ativo ? " ativo" : "") + '">' +
          '<button type="button" class="eq-vestir" data-vestir="' + esc(n) + '" data-slot="' + s[0] + '" title="' + (ativo ? "No boneco" : "Mostrar no boneco") + '">' + sprite(it) + "</button>" +
          '<span class="eq-inv-nome">' + esc(n) + (it.lv ? " <small>lv " + it.lv + "</small>" : "") + "</span>" +
          '<button type="button" class="fechar-x eq-tirar" data-tirar="' + esc(n) + '" title="Tirar do inventário" aria-label="Tirar ' + esc(n) + ' do inventário">×</button></span>';
      }).join("") + "</div>";
    }).join("");
    var total = 0, semPreco = 0;
    tenho.forEach(function (n) { var it = POR_NOME[n]; if (!it) return; var pr = precoDe(it).v; if (pr == null) semPreco++; else total += pr; });
    var resumo = tenho.length ?
      '<div class="eq-inv-total">' + tenho.length + (tenho.length === 1 ? " item" : " itens") + " · valor estimado <b>" + milhar(total) + " gps</b>" +
        (tc ? " (" + tcTxt(total) + ")" : "") + (semPreco ? ' <small>(' + semPreco + " sem preço)</small>" : "") + "</div>" : "";
    return caixa("eq-inventario", "Inventário" + (p ? " de " + esc(p.nome) : ""),
      '<div class="eq-inv">' + boneco + '<div class="eq-inv-lista">' +
        (meus || '<p class="eq-vazio">Nenhum equipamento marcado. Marque na tabela abaixo (coluna <b>Tenho</b>) os itens que o personagem já tem; eles aparecem aqui e no boneco.</p>') +
        resumo + "</div></div>");
  }

  // ---------- totais (gps e Tibia Coins) ----------
  function tcTxt(gps) {
    if (!tc) return "";
    var n = gps / tc;
    return (Math.ceil(n * 10) / 10).toLocaleString("pt-BR") + " TC";
  }
  function totais() {
    var total = 0, sem = [];
    selecao.forEach(function (n) { var it = POR_NOME[n]; if (!it) return; var pr = precoDe(it).v; if (pr == null) sem.push(n); else total += pr; });
    return { total: total, sem: sem, n: selecao.filter(function (n) { return POR_NOME[n]; }).length };
  }
  function blocoTotal() {
    var t = totais();
    return '<div class="eq-total" id="eq-total">' +
      '<span class="eq-total-it"><b>' + t.n + "</b> " + (t.n === 1 ? "item selecionado" : "itens selecionados") + "</span>" +
      '<span class="eq-total-gps">Total: <b>' + milhar(t.total) + " gps</b>" + (t.total >= 1e4 ? " <small>(" + curto(t.total) + ")</small>" : "") + "</span>" +
      '<label class="eq-tc-campo">1 Tibia Coin = <input type="text" inputmode="numeric" id="eq-tc" value="' + (tc ? esc(milhar(tc)) : "") + '" placeholder="ex.: 40k"> gps</label>' +
      '<span class="eq-total-tc">' + (tc ? "= <b>" + tcTxt(t.total) + "</b>" : "<small>informe o valor do TC no seu mundo</small>") + "</span>" +
      (t.sem.length ? '<span class="eq-total-sem" title="' + esc(t.sem.join(", ")) + '">' + t.sem.length + (t.sem.length === 1 ? " item sem preço (não entra no total)" : " itens sem preço (não entram no total)") + "</span>" : "") +
      "</div>";
  }

  // ---------- tabela ----------
  function cabecalho() {
    var c = '<td class="eq-c-chk">' + (filtro.aba === "inventario" ? "Tenho" : "Comprar") + "</td><td class=\"eq-c-spr\"></td><td class=\"eq-c-nome\">Item</td><td class=\"eq-c-lv\">Lv</td><td class=\"eq-c-voc\">Vocação</td><td class=\"eq-c-st\">Atributos</td><td class=\"eq-c-pw\">Referência</td>";
    if (filtro.aba === "mercado") c += '<td class="eq-c-preco">Seu mundo</td><td class="eq-c-preco">Outros mundos</td>';
    return c;
  }
  function linha(it, i) {
    var aba = filtro.aba, marcado = aba === "inventario" ? tem(it.n) : selecionado(it.n), pr = precos[it.n] || {};
    var c = '<tr class="' + (i % 2 ? "Even" : "Odd") + (marcado ? " eq-marcado" : "") + '" data-nome="' + esc(it.n) + '">' +
      '<td class="eq-c-chk"><input type="checkbox" class="eq-chk" ' + (marcado ? "checked " : "") + 'aria-label="' + esc((aba === "inventario" ? "Tenho " : "Selecionar ") + it.n) + '"></td>' +
      '<td class="eq-c-spr">' + sprite(it) + "</td>" +
      '<td class="eq-c-nome"><a href="' + esc(linkWiki(it)) + '" target="_blank" rel="noopener">' + esc(it.n) + "</a>" +
        (aba !== "inventario" && tem(it.n) ? ' <small class="eq-tag">tenho</small>' : "") + (it.nm ? ' <small class="eq-tag" title="Não pode ser vendido no Market">sem market</small>' : "") +
        (it.ind ? ' <small class="eq-tag eq-tag-ind" title="A TibiaWiki marca este item como indisponível: não se obtém mais no jogo">indisponível</small>' : "") +
        (tipo(it) ? '<br><small class="eq-tipo">' + esc(tipo(it)) + "</small>" : "") + "</td>" +
      '<td class="eq-c-lv">' + (it.lv || "—") + "</td>" +
      '<td class="eq-c-voc">' + vocTxt(it) + "</td>" +
      '<td class="eq-c-st">' + (stats(it) || "<small>—</small>") + "</td>" +
      '<td class="eq-c-pw">' + precoRef(it) + "</td>";
    if (aba === "mercado")
      c += '<td class="eq-c-preco"><input type="text" inputmode="numeric" class="eq-preco" data-campo="m" value="' + (pr.m != null ? esc(milhar(pr.m)) : "") + '" placeholder="' + (precoMundo(it) != null ? esc(curto(precoMundo(it))) : "gps") + '"></td>' +
        '<td class="eq-c-preco"><input type="text" inputmode="numeric" class="eq-preco" data-campo="o" value="' + (pr.o != null ? esc(milhar(pr.o)) : "") + '" placeholder="gps"></td>';
    return c + "</tr>";
  }
  function tabelaItens() {
    var l = visiveis();
    if (!ITENS.length) return '<p class="eq-vazio">Os dados dos itens não foram carregados (equipamentos-dados.js). Rode <code>python coletar_equipamentos.py</code>.</p>';
    if (!l.length) return '<p class="eq-vazio">Nenhum item com esses filtros.</p>';
    var col = filtro.aba === "mercado" ? 9 : 7;
    return tabela(cabecalho(), SLOTS.map(function (s) {
      var d = l.filter(function (it) { return it.s === s[0]; });
      if (!d.length) return "";
      return '<tr class="eq-grupo"><td colspan="' + col + '">' + s[1] + " <small>(" + d.length + ")</small></td></tr>" + d.map(linha).join("");
    }).join(""), "eq-tabela eq-aba-" + filtro.aba);
  }
  function filtros() {
    return '<div class="eq-filtros">' +
      '<div class="eq-vocs">' + VOCS.map(function (v) {
        return '<button type="button" class="seg' + (v[0] === voc ? " ativo" : "") + '" data-voc="' + v[0] + '">' + v[1] +
          (v[0] === vocPersonagem ? ' <span class="eq-meu" title="Vocação do personagem">★</span>' : "") + "</button>";
      }).join("") + '<button type="button" class="seg' + (voc === "todas" ? " ativo" : "") + '" data-voc="todas" title="Itens que qualquer vocação usa">Todas</button></div>' +
      '<div class="eq-slots"><button type="button" class="seg' + (filtro.slot === "todos" ? " ativo" : "") + '" data-slot-f="todos">Todos</button>' +
        SLOTS.map(function (s) { return '<button type="button" class="seg' + (filtro.slot === s[0] ? " ativo" : "") + '" data-slot-f="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>" +
      '<div class="eq-filtros-l2"><input type="search" id="eq-busca" placeholder="Buscar item..." value="' + esc(filtro.busca || "") + '">' +
        '<span class="eq-cont" id="eq-cont"></span></div></div>';
  }

  // ---------- abas ----------
  function conteudoAba() {
    if (filtro.aba === "compras") return listaCompras();
    var intro = filtro.aba === "inventario" ?
      "Marque na coluna <b>Tenho</b> os equipamentos que o personagem já tem: eles sobem para o quadro <b>Inventário</b>." :
      "Marque na coluna <b>Comprar</b> os itens que quer e preencha o preço que você conhece no seu mundo ou em outros mundos (aceita 30k, 1,5kk ou 30.000). " +
      "O total usa o preço que você digitou (seu mundo, depois outros mundos); sem ele, o Market do mundo do personagem; sem ele, a mediana do Market entre os mundos (tibiamarket.top); sem ela, a faixa da TibiaWiki." +
      (MERC ? ' <small>Market lido pelo tibiamarket.top' + (mercMundo ? " (" + esc(mercMundo.mundo) + ": " + esc(mercMundo.data) + ")" : "") + "; coleta de " + esc(MERC.coletado) + ".</small>" : "");
    return (filtro.aba === "inventario" ? quadroInventario() : "") +
      caixa("eq-itens", voc === "todas" ? "Itens de todas as vocações" : "Itens de " + NOME_VOC[voc],
        '<p class="eq-intro">' + intro + "</p>" + filtros() + (filtro.aba === "mercado" ? blocoTotal() : "") +
        '<div id="eq-tabela-wrap">' + tabelaItens() + "</div>" + (filtro.aba === "mercado" ? blocoTotal().replace('id="eq-total"', 'id="eq-total2"').replace('id="eq-tc"', 'id="eq-tc2"') : ""));
  }
  function listaCompras() {
    var l = selecao.map(function (n) { return POR_NOME[n]; }).filter(Boolean);
    l.sort(function (a, b) {
      var ia = SLOTS.map(function (s) { return s[0]; }).indexOf(a.s), ib = SLOTS.map(function (s) { return s[0]; }).indexOf(b.s);
      return ia - ib || b.lv - a.lv || (a.n < b.n ? -1 : 1);
    });
    var corpo = l.map(function (it, i) {
      var pr = precoDe(it);
      return '<tr class="' + (i % 2 ? "Even" : "Odd") + '" data-nome="' + esc(it.n) + '">' +
        '<td class="eq-c-spr">' + sprite(it) + "</td>" +
        '<td class="eq-c-nome"><a href="' + esc(linkWiki(it)) + '" target="_blank" rel="noopener">' + esc(it.n) + "</a>" + (tem(it.n) ? ' <small class="eq-tag">tenho</small>' : "") + "</td>" +
        "<td>" + NOME_SLOT[it.s] + "</td>" +
        '<td class="eq-c-lv">' + (it.lv || "—") + "</td>" +
        '<td class="eq-c-pw">' + (pr.v != null ? "<b>" + milhar(pr.v) + "</b> gps<br><small>" + fonte(pr.f, it) + "</small>" : '<small class="eq-neg">sem preço</small>') + "</td>" +
        '<td class="eq-c-pw">' + (pr.v != null && tc ? tcTxt(pr.v) : "—") + "</td>" +
        '<td><button type="button" class="fechar-x eq-desmarcar" title="Tirar da lista" aria-label="Tirar ' + esc(it.n) + ' da lista">×</button></td></tr>';
    }).join("");
    return caixa("eq-compras", "Lista de compras",
      (l.length ?
        '<p class="eq-intro">Itens marcados na aba <b>Mercado</b>. Para mudar um preço, use a aba Mercado.</p>' +
        tabela('<td class="eq-c-spr"></td><td class="eq-c-nome">Item</td><td class="eq-c-voc">Slot</td><td class="eq-c-lv">Lv</td><td>Preço</td><td class="eq-c-preco">Em TC</td><td class="eq-c-x"></td>', corpo, "eq-tabela eq-lista") + blocoTotal() +
        '<div class="eq-acoes"><button type="button" class="botao-sec" id="eq-limpar">Limpar lista</button></div>' :
        '<p class="eq-vazio">Nenhum item na lista. Marque itens na coluna <b>Comprar</b> da aba <a href="#mercado" data-aba="mercado">Mercado</a>.</p>' + blocoTotal()));
  }

  function render() {
    var p = personagem();
    el.innerHTML = caixa("eq-topo", "Equipamentos",
      '<p class="eq-intro">Equipamentos de cada vocação na ordem dos slots (Helmet, Armor, Legs, Boots, Weapon, Shield, Amulet, Ring e Backpacks), com atributos e preços de referência do Market (tibiamarket.top) e da TibiaWiki. ' +
        (p ? "Abrindo em <b>" + esc(NOME_VOC[vocPersonagem] || "Knight") + "</b>, a vocação de " + esc(p.nome) + "." :
          'Cadastre um personagem (coluna da esquerda) para a página abrir na vocação dele.') + "</p>" +
      '<div class="calc-nav eq-abas">' + ABAS.map(function (a) {
        var n = a[0] === "inventario" ? tenho.length : a[0] === "compras" ? selecao.length : 0;
        return '<a class="seg' + (a[0] === filtro.aba ? " ativo" : "") + '" href="#' + a[0] + '" data-aba="' + a[0] + '">' + a[1] + (n ? ' <small class="eq-n">' + n + "</small>" : "") + "</a>";
      }).join("") + "</div>") + conteudoAba();
    contar();
  }
  function contar() {
    var c = document.getElementById("eq-cont");
    if (c) c.textContent = visiveis().length + " itens";
  }
  function redesenharTabela() {
    var w = document.getElementById("eq-tabela-wrap");
    if (w) w.innerHTML = tabelaItens();
    contar();
  }
  function atualizarTotais() {
    ["eq-total", "eq-total2"].forEach(function (id, k) {
      var t = document.getElementById(id);
      if (!t) return;
      var foco = document.activeElement && document.activeElement.id === (k ? "eq-tc2" : "eq-tc");
      if (foco) {
        // não troca o campo que a pessoa está digitando: só os textos ao lado
        var tmp = document.createElement("div");
        tmp.innerHTML = blocoTotal();
        var novo = tmp.firstChild;
        [".eq-total-it", ".eq-total-gps", ".eq-total-tc", ".eq-total-sem"].forEach(function (sel) {
          var a = t.querySelector(sel), b = novo.querySelector(sel);
          if (a && b) a.outerHTML = b.outerHTML; else if (a) a.remove(); else if (b) t.appendChild(b);
        });
      } else {
        t.outerHTML = blocoTotal().replace('id="eq-total"', 'id="' + id + '"').replace('id="eq-tc"', 'id="' + (k ? "eq-tc2" : "eq-tc") + '"');
      }
    });
  }
  function atualizarAbas() {
    document.querySelectorAll(".eq-abas a").forEach(function (a) {
      var id = a.getAttribute("data-aba"), n = id === "inventario" ? tenho.length : id === "compras" ? selecao.length : 0;
      a.innerHTML = ABAS.filter(function (x) { return x[0] === id; })[0][1] + (n ? ' <small class="eq-n">' + n + "</small>" : "");
    });
  }
  function atualizarInventario() {
    var q = document.getElementById("eq-inventario");
    if (q) q.outerHTML = quadroInventario();
  }
  function mudou() {
    salvarTudo();
    if (window.TCStats) window.TCStats.atualizar();
  }

  // ---------- eventos ----------
  el.addEventListener("click", function (e) {
    var a = e.target.closest("[data-aba]");
    if (a) {
      e.preventDefault();
      filtro.aba = a.getAttribute("data-aba");
      salvarFiltro();
      history.replaceState(null, "", "#" + filtro.aba);
      render();
      return;
    }
    var v = e.target.closest("[data-voc]");
    if (v) { voc = v.getAttribute("data-voc"); render(); return; }
    var s = e.target.closest("[data-slot-f]");
    if (s) { filtro.slot = s.getAttribute("data-slot-f"); salvarFiltro(); render(); return; }
    var ve = e.target.closest("[data-vestir]");
    if (ve) { vestido[ve.getAttribute("data-slot")] = ve.getAttribute("data-vestir"); mudou(); atualizarInventario(); return; }
    var ti = e.target.closest("[data-tirar]");
    if (ti) {
      alternar(tenho, ti.getAttribute("data-tirar"), false);
      mudou(); atualizarInventario(); atualizarAbas();
      var tr = el.querySelector('tr[data-nome="' + CSS.escape(ti.getAttribute("data-tirar")) + '"]');
      if (tr) { tr.classList.remove("eq-marcado"); tr.querySelector(".eq-chk").checked = false; }
      return;
    }
    var de = e.target.closest(".eq-desmarcar");
    if (de) { alternar(selecao, de.closest("tr").getAttribute("data-nome"), false); mudou(); render(); return; }
    if (e.target.id === "eq-limpar") {
      if (window.confirm("Tirar todos os " + selecao.length + " itens da lista de compras?")) { selecao = []; mudou(); render(); }
      return;
    }
    // clicar na linha (fora de links e campos) marca a caixa
    var tr2 = e.target.closest(".eq-tabela tr[data-nome]");
    if (tr2 && filtro.aba !== "compras" && !e.target.closest("a, input, button")) {
      var cb = tr2.querySelector(".eq-chk");
      cb.checked = !cb.checked;
      cb.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  el.addEventListener("change", function (e) {
    var t = e.target;
    if (t.classList.contains("eq-chk")) {
      var tr = t.closest("tr"), nome = tr.getAttribute("data-nome");
      if (filtro.aba === "inventario") { alternar(tenho, nome, t.checked); atualizarInventario(); }
      else { alternar(selecao, nome, t.checked); atualizarTotais(); }
      tr.classList.toggle("eq-marcado", t.checked);
      atualizarAbas();
      mudou();
      return;
    }
    if (t.classList.contains("eq-preco")) {
      var n = t.closest("tr").getAttribute("data-nome"), campo = t.getAttribute("data-campo"), val = lerGps(t.value);
      var p = precos[n] || {};
      if (val == null) delete p[campo]; else p[campo] = val;
      if (p.m == null && p.o == null) delete precos[n]; else precos[n] = p;
      t.value = val == null ? "" : milhar(val);
      t.classList.toggle("eq-invalido", false);
      mudou(); atualizarTotais();
      return;
    }
    if (t.id === "eq-tc" || t.id === "eq-tc2") {
      tc = lerGps(t.value) || null;
      mudou(); atualizarTotais();
      if (filtro.aba === "compras") render();
    }
  });
  el.addEventListener("input", function (e) {
    var t = e.target;
    if (t.id === "eq-busca") { filtro.busca = t.value; salvarFiltro(); redesenharTabela(); return; }
    if (t.classList.contains("eq-preco") || t.id === "eq-tc" || t.id === "eq-tc2") t.classList.toggle("eq-invalido", !!t.value.trim() && lerGps(t.value) == null);
  });
  el.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.matches(".eq-preco, #eq-tc, #eq-tc2")) e.target.blur();
  });
  window.addEventListener("hashchange", function () {
    var h = location.hash.slice(1);
    if (h !== filtro.aba && ABAS.some(function (a) { return a[0] === h; })) { filtro.aba = h; salvarFiltro(); render(); }
  });

  render();
})();
