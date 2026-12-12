/* Página Equipamentos (My Character): todos os itens de equipamento por vocação, na ordem dos slots
   Helmet, Armor, Legs, Boots, Weapon, Shield, Amulet, Ring e Backpack, com sprite, atributos e preços de referência:
   Market do mundo do personagem e mediana dos mundos (tibiamarket.top, equipamentos-mercado.js e dados-mercado/)
   e a faixa da TibiaWiki. Os itens que servem a qualquer vocação ficam só na aba "Todas" (backpacks aparecem em todas).
   Abas: Inventário (marca o que o personagem tem, quantas cópias e o tier de cada uma; sobe para o quadro do boneco,
   e a caixa Exaltation Forge mostra os bônus de tier do boneco, as fusões possíveis e o custo até um tier), Mercado (preços do seu mundo
   e seleção de itens) e Lista de compras (itens selecionados com o total em gold e em Tibia Coins).
   A página abre na vocação do personagem ativo (personagens.js); dá para ver as outras.
   Dados salvos neste navegador (do personagem, ver DO_PERSONAGEM em personagens.js):
     equipTenho    [nome]                      itens que o personagem tem
     equipCopias   {nome: [tier, ...]}         cópias de cada item e o tier de cada uma (Exaltation Forge); sem a chave, 1 cópia tier 0
     equipStash    {nome: casa}                posição de cada item na stash do quadro Inventário (casa 0 = canto de cima à esquerda)
     equipVestido  {slot: nome}                item que aparece no boneco quando há mais de um no slot (com o maior tier dele)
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

  // ---------- Exaltation Forge (TibiaWiki BR "Exaltation_Forge") ----------
  // só armas, armaduras, capacetes, calças e botas com classe (upgradeclass) recebem tier; o tier máximo depende da classe
  var FORJA_SLOT = {
    weapon: { hab: "Onslaught", ico: "Onslaught", efeito: "+60% de dano no ataque" },
    armor: { hab: "Ruse", ico: "Ruse", efeito: "esquiva um ataque inteiro" },
    helmet: { hab: "Momentum", ico: "Momentum", efeito: "−2s no cooldown das magias secundárias (com logout block)" },
    legs: { hab: "Transcendence", ico: "Transcendence", efeito: "ativa o Avatar da vocação por pouco tempo" },
    boots: { hab: "Amplification", ico: "Amplification", efeito: "aumenta a chance dos outros itens com tier" }
  };
  var FORJA_ORDEM = ["weapon", "armor", "helmet", "legs", "boots"];
  var MAX_TIER = { 1: 1, 2: 2, 3: 3, 4: 10 };
  // chance de ativação (%) por tier (1 a 10)
  var ATIVACAO = {
    weapon: [0.5, 1.05, 1.7, 2.45, 3.3, 4.25, 5.3, 6.45, 7.7, 9.05],
    armor: [0.5, 1.03, 1.62, 2.28, 3, 3.78, 4.62, 5.52, 6.48, 7.51],
    helmet: [2, 4.05, 6.2, 8.45, 10.8, 13.25, 15.8, 18.45, 21.2, 24.05],
    legs: [0.13, 0.27, 0.44, 0.64, 0.86, 1.11, 1.38, 1.68, 2, 2.35],
    boots: [2.5, 5.4, 9.1, 13.6, 18.9, 25, 31.9, 39.6, 48.1, 57.4]
  };
  // gold de uma fusão para chegar ao tier t (índice t − 1), por classe
  var CUSTO_FUSAO = {
    1: [25e3], 2: [750e3, 5e6], 3: [4e6, 10e6, 20e6],
    4: [8e6, 20e6, 40e6, 65e6, 100e6, 250e6, 750e6, 2.5e9, 8e9, 15e9]
  };
  // Exalted Cores de uma transferência que termina no tier t (t + 1 > t), índice t − 1 (a wiki não tem os de 6 em diante)
  var CORES_TRANSF = [1, 2, 5, 10, 15];
  function classe(it) { return it && FORJA_SLOT[it.s] && MAX_TIER[it.upgradeclass] ? Number(it.upgradeclass) : 0; }
  function maxTier(it) { return MAX_TIER[classe(it)] || 0; }
  function pct(v) { return (Math.round(v * 100) / 100).toLocaleString("pt-BR") + "%"; }
  function icoForja(s, tam) {
    return '<img class="eq-hab-ic" src="img/calendario/Anniversary_Calendar_' + FORJA_SLOT[s].ico + '.png" alt="" width="' + (tam || 32) + '" height="' + (tam || 32) + '" title="' + FORJA_SLOT[s].hab + '">';
  }
  // indicador de tier do cliente (TibiaWiki EN "Equipment Tier Icons.png", 9x8 por tier), no canto de cima à esquerda do item
  function badgeTier(t) { return t > 0 ? '<img class="eq-tier-b" src="img/tier/tier-' + t + '.png" alt="" width="9" height="8" title="Tier ' + t + '">' : ""; }

  // ---------- estado ----------
  function lista(k) { var l = ler(k, []); return Array.isArray(l) ? l : []; }
  var tenho = lista("equipTenho"), selecao = lista("equipSelecao");
  // itens que saíram dos dados (ex.: tirados da página) deixam de contar
  if (ITENS.length) tenho = tenho.filter(function (n) { return POR_NOME[n]; });
  var copias = ler("equipCopias", {}) || {};
  // limpa cópias de itens que saíram do inventário e tiers fora do limite da classe
  Object.keys(copias).forEach(function (n) {
    if (tenho.indexOf(n) === -1 || !Array.isArray(copias[n]) || !copias[n].length) { delete copias[n]; return; }
    var mx = maxTier(POR_NOME[n]);
    copias[n] = copias[n].map(function (t) { return Math.max(0, Math.min(mx, parseInt(t, 10) || 0)); });
  });
  var vestido = ler("equipVestido", {}) || {};
  var posStash = ler("equipStash", {}) || {};   // {nome: casa} posição de cada item na stash
  var aberto = null;                             // item com a janela aberta na stash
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
  // cópias do item no inventário, cada uma com o seu tier (maior primeiro). Quem tem o item sem cópias salvas tem uma, tier 0.
  function copiasDe(nome) { var c = copias[nome]; return tem(nome) ? (Array.isArray(c) && c.length ? c : [0]) : []; }
  function definirCopias(nome, l) {
    l = l.slice().sort(function (a, b) { return b - a; });
    if (!l.length) { delete copias[nome]; alternar(tenho, nome, false); return; }
    alternar(tenho, nome, true);
    if (l.length === 1 && l[0] === 0) delete copias[nome]; else copias[nome] = l;
  }
  function tierMax(nome) { var l = copiasDe(nome); return l.length ? l[0] : 0; }
  function qtdTotal() { return tenho.reduce(function (s, n) { return s + (POR_NOME[n] ? copiasDe(n).length : 0); }, 0); }
  function selecionado(nome) { return selecao.indexOf(nome) !== -1; }
  function alternar(l, nome, on) {
    var i = l.indexOf(nome);
    if (on && i === -1) l.push(nome);
    if (!on && i !== -1) l.splice(i, 1);
  }
  function salvarTudo() {
    guardar("equipTenho", tenho);
    guardar("equipCopias", Object.keys(copias).length ? copias : null);
    guardar("equipSelecao", selecao);
    guardar("equipVestido", vestido);
    arrumarStash();
    guardar("equipStash", Object.keys(posStash).length ? posStash : null);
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
      if (filtro.soTenho && !tem(it.n)) return false;
      if (filtro.soForja && !maxTier(it)) return false;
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
  // armas de distância: Bow, Crossbow ou Throwing (secondarytype da wiki)
  var TIPOS_DIST = { "Bows": "Bow", "Crossbows": "Crossbow", "Throwing Weapons": "Throwing" };
  function tipo(it) {
    if (it.primarytype === "Distance Weapons") return TIPOS_DIST[it.secondarytype] || "Distance";
    if (it.primarytype === "Rods" && it.secondarytype === "Wands") return "Wand / Rod";   // servem a sorcerer e druid
    return TIPOS[it.primarytype] || "";
  }
  // ordem dos grupos de armas na tabela: Knight (Club, Axe, Sword), Paladin (Bow, Crossbow), mages e Monk
  var ORDEM_ARMAS = ["Club", "Axe", "Sword", "Bow", "Crossbow", "Throwing", "Distance", "Wand", "Rod", "Wand / Rod", "Fist"];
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
      var it = itemNoSlot(s), xy = POS_SLOT[s], t = it ? tierMax(it.n) : 0;
      return '<div class="eq-slot' + (it ? " cheio" : "") + '" style="left:' + xy[0] + "px;top:" + xy[1] + 'px" title="' + esc(it ? it.n + (t ? " (tier " + t + ")" : "") : NOME_SLOT[s]) + '"' +
        (it ? ' data-abrir="' + esc(it.n) + '"' : "") + ">" + (it ? sprite(it) + badgeTier(t) : "") + "</div>";
    }).join("") + '<b class="eq-num eq-soul"></b><b class="eq-num eq-cap">' + (cap != null ? cap : "") + "</b></div>";
    var total = 0, semPreco = 0, qtd = qtdTotal();
    tenho.forEach(function (n) { var it = POR_NOME[n]; if (!it) return; var pr = precoDe(it).v, c = copiasDe(n).length; if (pr == null) semPreco += c; else total += pr * c; });
    var resumo = tenho.length ?
      '<div class="eq-inv-total">' + qtd + (qtd === 1 ? " item" : " itens") + " · valor estimado <b>" + milhar(total) + " gps</b>" +
        (tc ? " (" + tcTxt(total) + ")" : "") + (semPreco ? ' <small>(' + semPreco + " sem preço)</small>" : "") +
        ' <small class="eq-fraco">· preço de tier 0; itens com tier valem mais no Market</small></div>' : "";
    return caixa("eq-inventario", "Equipamento" + (p ? " de " + esc(p.nome) : ""),
      '<div class="eq-inv">' + boneco + '<div class="eq-inv-lista">' + janelaStash() +
        (tenho.length ? "" : '<p class="eq-vazio">Nenhum equipamento marcado. Marque na tabela abaixo (coluna <b>Tenho</b>) os itens que o personagem já tem; eles aparecem aqui e no boneco.</p>') +
        resumo + "</div></div>");
  }

  // ---------- stash (como a do cliente): barra de título, busca, tipo, ordenação e a grade ----------
  // Em "Minha ordem", sem busca e sem tipo, cada item fica na casa que a pessoa escolheu (equipStash) e dá para arrastar;
  // com busca, tipo ou outra ordenação, os itens aparecem em sequência, na ordem escolhida.
  var COLS = 20, LINHAS_VISIVEIS = 5;
  var TIPOS_STASH = [["todos", "Mostrar todos"], ["helmet", "Helmets"], ["armor", "Armors"], ["legs", "Legs"], ["boots", "Boots"],
    ["weapon", "Weapons"], ["shield", "Shields"], ["amulet", "Amulets"], ["ring", "Rings"], ["backpack", "Backpacks"]];
  var ORDENS_STASH = [["livre", "Minha ordem"], ["az", "Nome (A-Z)"], ["za", "Nome (Z-A)"], ["tier", "Tier (maior primeiro)"], ["valor", "Valor (maior primeiro)"]];
  function opcStash() {
    var o = filtro.stash || {};
    return { busca: o.busca || "", tipo: TIPOS_STASH.some(function (t) { return t[0] === o.tipo; }) ? o.tipo : "todos",
      ordem: ORDENS_STASH.some(function (t) { return t[0] === o.ordem; }) ? o.ordem : "livre" };
  }
  function modoLivre() { var o = opcStash(); return o.ordem === "livre" && !o.busca.trim() && o.tipo === "todos"; }
  function janelaStash() {
    var o = opcStash();
    function sel(id, l, v) { return '<select id="' + id + '" class="eq-sw-sel">' + l.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === v ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + "</select>"; }
    return '<div class="eq-sw">' +
      '<div class="eq-sw-titulo"><img src="img/inventario/stash-16.png" srcset="img/inventario/stash-16.png 1x, img/inventario/stash-24.png 1.5x, img/inventario/stash-32.png 2x" width="16" height="16" alt=""><span>Inventário</span></div>' +
      '<div class="eq-sw-corpo"><div class="eq-sw-filtros">' +
        '<span class="eq-sw-busca"><input type="text" id="eq-sw-busca" placeholder="Digite para buscar" value="' + esc(o.busca) + '" autocomplete="off">' +
          '<button type="button" id="eq-sw-limpar" title="Limpar a busca" aria-label="Limpar a busca">×</button></span>' +
        sel("eq-sw-ordem", ORDENS_STASH, o.ordem) + sel("eq-sw-tipo", TIPOS_STASH, o.tipo) + "</div>" +
        '<div class="eq-st-wrap" id="eq-st-wrap">' + stash() + janelaItem() + "</div>" +
        '<div class="eq-sw-rodape" id="eq-sw-rodape">' + rodapeStash() + "</div>" +
      "</div></div>";
  }
  function itensStashFiltrados() {
    var o = opcStash(), b = o.busca.trim().toLowerCase();
    var l = tenho.filter(function (n) {
      var it = POR_NOME[n];
      return it && (o.tipo === "todos" || it.s === o.tipo) && (!b || n.toLowerCase().indexOf(b) !== -1);
    });
    function nome(a, c) { return a < c ? -1 : a > c ? 1 : 0; }
    if (o.ordem === "za") l.sort(function (a, c) { return nome(c, a); });
    else if (o.ordem === "tier") l.sort(function (a, c) { return tierMax(c) - tierMax(a) || nome(a, c); });
    else if (o.ordem === "valor") l.sort(function (a, c) {
      var va = precoDe(POR_NOME[a]).v, vc = precoDe(POR_NOME[c]).v;
      return (vc == null ? -1 : vc) - (va == null ? -1 : va) || nome(a, c);
    });
    else if (o.ordem === "az") l.sort(nome);
    else l.sort(function (a, c) { return posStash[a] - posStash[c]; });
    return l;
  }
  function rodapeStash() {
    if (!tenho.length) return "";
    if (modoLivre()) return "Clique num item para ver o tier e a quantidade; arraste para organizar a stash do seu jeito.";
    var n = itensStashFiltrados().length;
    return n + (n === 1 ? " item" : " itens") + " com esse filtro. Para arrastar, volte para <b>Minha ordem</b> sem busca e com <b>Mostrar todos</b>.";
  }
  function arrumarStash() {
    var usadas = {}, mudouPos = false;
    Object.keys(posStash).forEach(function (n) {
      var p = posStash[n];
      if (!tem(n) || !POR_NOME[n] || typeof p !== "number" || p < 0 || usadas[p]) { delete posStash[n]; mudouPos = true; } else usadas[p] = true;
    });
    var livre = 0;
    tenho.forEach(function (n) {
      if (!POR_NOME[n] || posStash[n] != null) return;
      while (usadas[livre]) livre++;
      posStash[n] = livre; usadas[livre] = true; mudouPos = true;
    });
    return mudouPos;
  }
  function stash() {
    arrumarStash();
    var porPos = {}, maior = -1, livre = modoLivre();
    if (livre) Object.keys(posStash).forEach(function (n) { porPos[posStash[n]] = n; if (posStash[n] > maior) maior = posStash[n]; });
    else itensStashFiltrados().forEach(function (n, i) { porPos[i] = n; maior = i; });
    // em Minha ordem sobra sempre uma fileira vazia no fim, para ter onde soltar; no mínimo as 5 fileiras visíveis
    var linhas = Math.max(LINHAS_VISIVEIS, Math.floor(maior / COLS) + (livre ? 2 : 1)), casas = "";
    for (var i = 0; i < linhas * COLS; i++) {
      var n = porPos[i], it = n && POR_NOME[n];
      casas += '<div class="eq-st-casa' + (n && n === aberto ? " aberta" : "") + '" data-pos="' + i + '">' + (it ? itemStash(it, livre) : "") + "</div>";
    }
    return '<div class="eq-stash' + (livre ? " livre" : "") + '" id="eq-stash" style="--cols:' + COLS + ";--linhas:" + LINHAS_VISIVEIS + '">' + casas + "</div>";
  }
  function itemStash(it, livre) {
    var cs = copiasDe(it.n);
    return '<div class="eq-st-item" draggable="' + (livre ? "true" : "false") + '" data-abrir="' + esc(it.n) + '" title="' + esc(it.n) + (cs[0] ? " (tier " + cs[0] + ")" : "") + (cs.length > 1 ? " ×" + cs.length : "") + '">' +
      sprite(it) + badgeTier(cs[0]) + (cs.length > 1 ? '<b class="eq-st-qtd">' + cs.length + "</b>" : "") + "</div>";
  }
  // redesenha só a grade e o rodapé (a busca continua com o foco)
  function atualizarStash() {
    var w = document.getElementById("eq-st-wrap"), r = document.getElementById("eq-sw-rodape");
    if (w) w.innerHTML = stash() + janelaItem();
    if (r) r.innerHTML = rodapeStash();
    posicionarJanela();
  }
  // janela do item aberto: tier de cada cópia, quantidade, boneco e tirar
  function janelaItem() {
    if (!aberto || !tem(aberto) || !POR_NOME[aberto]) return "";
    var n = aberto, it = POR_NOME[n], cs = copiasDe(n), mx = maxTier(it), noBoneco = itemNoSlot(it.s), pr = precoDe(it);
    var copiasHtml = cs.map(function (t, i) {
      var corpo;
      if (mx) {
        var op = "";
        for (var k = 0; k <= mx; k++) op += '<option value="' + k + '"' + (k === t ? " selected" : "") + ">Tier " + k + "</option>";
        corpo = '<select class="eq-tier eq-sw-sel" data-n="' + esc(n) + '" data-i="' + i + '" aria-label="Tier da cópia ' + (i + 1) + '">' + op + "</select>";
      } else corpo = '<span class="eq-jn-cop">Cópia ' + (i + 1) + "</span>";
      return '<li><span class="eq-jn-spr">' + sprite(it) + badgeTier(t) + "</span>" + corpo +
        (cs.length > 1 ? '<button type="button" class="eq-jn-x" data-tirar-copia="' + esc(n) + '" data-i="' + i + '" title="Tirar esta cópia" aria-label="Tirar a cópia ' + (i + 1) + '">×</button>' : "") + "</li>";
    }).join("");
    return '<div class="eq-janela" id="eq-janela" role="dialog" aria-label="' + esc(n) + '">' +
      '<div class="eq-jn-topo"><a href="' + esc(linkWiki(it)) + '" target="_blank" rel="noopener" title="Abrir na TibiaWiki">' + esc(n) + "</a>" +
        '<button type="button" class="eq-jn-x eq-jn-fechar" data-fechar-janela title="Fechar (Esc)" aria-label="Fechar">×</button></div>' +
      '<div class="eq-jn-corpo">' +
        '<div class="eq-jn-info">' + NOME_SLOT[it.s] + (it.lv ? " · level " + it.lv : "") +
          (mx ? "<br>Classe " + classe(it) + " · tier até " + mx + " · " + FORJA_SLOT[it.s].hab : "<br>Não recebe tier") +
          (pr.v != null ? '<br>Valor: <b>' + curto(pr.v) + " gps</b>" + (cs.length > 1 ? " cada" : "") + ' <small title="' + esc(fonte(pr.f, it).replace(/<[^>]+>/g, "")) + '">(' + ({ m: "seu", o: "outros mundos", mw: "Market", md: "mediana", w: "wiki" }[pr.f]) + ")</small>" : "") + "</div>" +
        '<div class="eq-jn-qtd"><span>Quantidade</span>' +
          '<button type="button" class="eq-jn-bt" data-menos="' + esc(n) + '"' + (cs.length > 1 ? ' title="Uma cópia a menos (a de menor tier)"' : ' disabled title="Para tirar o item, use Tirar do inventário"') + ' aria-label="Uma cópia a menos">−</button>' +
          "<b>" + cs.length + "</b>" +
          '<button type="button" class="eq-jn-bt" data-mais="' + esc(n) + '" title="Mais uma cópia" aria-label="Mais uma cópia">+</button></div>' +
        '<ul class="eq-jn-copias">' + copiasHtml + "</ul>" +
        '<div class="eq-jn-acoes">' + (noBoneco && noBoneco.n === n ? '<span class="eq-jn-noboneco">✓ No boneco</span>' :
          '<button type="button" class="eq-jn-bt eq-jn-larg" data-vestir="' + esc(n) + '" data-slot="' + it.s + '">Pôr no boneco</button>') +
          '<button type="button" class="eq-jn-bt eq-jn-larg" data-tirar="' + esc(n) + '">Tirar do inventário</button></div>' +
      "</div></div>";
  }
  // coloca a janela embaixo (ou em cima) da casa do item, sem sair da área da stash
  function posicionarJanela() {
    var j = document.getElementById("eq-janela"), w = j && j.parentNode;
    if (!j) return;
    var it = w.querySelector('.eq-st-item[data-abrir="' + CSS.escape(aberto) + '"]'), casa = it && it.closest(".eq-st-casa");
    if (!casa) { j.style.left = "0px"; j.style.top = "0px"; return; }
    var rw = w.getBoundingClientRect(), rc = casa.getBoundingClientRect();
    var x = Math.max(0, Math.min(rc.left - rw.left, rw.width - j.offsetWidth));
    j.style.left = x + "px";
    j.style.top = (rc.bottom - rw.top + 4) + "px";
  }

  // ---------- caixa Exaltation Forge ----------
  // bônus de tier do boneco: chance de cada habilidade pelo tier do item no slot; Amplification (botas) multiplica as outras
  function bonusBoneco() {
    var r = {};
    FORJA_ORDEM.forEach(function (s) {
      var it = itemNoSlot(s), t = it && maxTier(it) ? tierMax(it.n) : 0;
      r[s] = { it: it, t: t, ch: t ? ATIVACAO[s][t - 1] : 0 };
    });
    return r;
  }
  // custo para levar um item ao tier alvo por fusão, usando as cópias que já tem (melhor caso: toda fusão dá certo).
  // Um item de tier k vale 2^k cópias tier 0; as que tem entram da maior para a menor enquanto couberem.
  function planoFusao(it, alvo) {
    var c = classe(it), precisa = Math.pow(2, alvo), usa = 0, cnt = [], usadas = [];
    for (var k = 0; k <= alvo; k++) cnt[k] = 0;
    var jaTem = copiasDe(it.n).some(function (t) { return t >= alvo; });
    if (!jaTem) copiasDe(it.n).forEach(function (t) {
      if (t < alvo && usa + Math.pow(2, t) <= precisa) { usa += Math.pow(2, t); cnt[t]++; usadas.push(t); }
    });
    var falta = jaTem ? 0 : precisa - usa, fusoes = 0, gold = 0;
    cnt[0] += falta;
    if (!jaTem) for (k = 0; k < alvo; k++) {
      var f = Math.floor(cnt[k] / 2);
      cnt[k + 1] += f; fusoes += f; gold += f * CUSTO_FUSAO[c][k];
    }
    return { jaTem: jaTem, falta: falta, fusoes: fusoes, gold: gold, usadas: usadas, precisa: precisa };
  }
  function quadroForja() {
    var b = bonusBoneco(), amp = b.boots.ch / 100;
    var linhas = FORJA_ORDEM.map(function (s) {
      var x = b[s], f = FORJA_SLOT[s], comAmp = s !== "boots" && x.ch && amp ? x.ch * (1 + amp) : null;
      var item = x.it ? (maxTier(x.it) ? esc(x.it.n) + " <b>T" + x.t + "</b>" : esc(x.it.n) + ' <small class="eq-fraco">(não recebe tier)</small>') : '<small class="eq-fraco">slot vazio</small>';
      return '<div class="eq-hab' + (x.ch ? " ativa" : "") + '">' + icoForja(s) +
        '<div class="eq-hab-txt"><b>' + f.hab + '</b> <small class="eq-fraco">' + NOME_SLOT[s] + "</small><br><small>" + f.efeito + "</small><br>" + item + "</div>" +
        '<div class="eq-hab-ch">' + (x.ch ? "<b>" + pct(comAmp || x.ch) + "</b>" + (comAmp ? '<br><small title="Sem Amplification">' + pct(x.ch) + " sem botas</small>" : "") : "—") + "</div></div>";
    }).join("");
    // fusões possíveis: duas cópias do mesmo item com o mesmo tier (abaixo do máximo)
    var fus = [];
    tenho.forEach(function (n) {
      var it = POR_NOME[n], mx = maxTier(it);
      if (!mx) return;
      var por = {};
      copiasDe(n).forEach(function (t) { por[t] = (por[t] || 0) + 1; });
      Object.keys(por).forEach(function (t) {
        t = Number(t);
        if (por[t] >= 2 && t < mx) fus.push({ it: it, t: t, n: Math.floor(por[t] / 2) });
      });
    });
    fus.sort(function (a, b2) { return b2.t - a.t || (a.it.n < b2.it.n ? -1 : 1); });
    var listaFus = fus.length ? '<ul class="eq-fusoes">' + fus.map(function (f) {
      return "<li>" + sprite(f.it, 24) + " <b>2× " + esc(f.it.n) + " T" + f.t + "</b> → T" + (f.t + 1) + (f.n > 1 ? " <small>(" + f.n + " pares)</small>" : "") +
        ' <span class="eq-fraco">· ' + curto(CUSTO_FUSAO[classe(f.it)][f.t]) + " gps + 100 dust</span>" +
        ' <button type="button" class="botao-sec eq-fundir" data-fundir="' + esc(f.it.n) + '" data-t="' + f.t + '" title="Marca a fusão como feita: as duas cópias T' + f.t + " viram uma T" + (f.t + 1) + '">Fundi</button></li>';
    }).join("") + "</ul>" : '<p class="eq-fraco">Nenhuma: precisa de duas cópias do mesmo item com o mesmo tier. Use o <b>+</b> no inventário para registrar cópias.</p>';
    return caixa("eq-forja", "Exaltation Forge",
      '<div class="eq-forja">' +
        '<div class="eq-forja-col"><div class="eq-sub">Bônus de tier do boneco</div>' + linhas +
          '<p class="eq-fraco eq-nota">Chance de ativação pelo tier do item que está no boneco (o de maior tier de cada um). Amplification aumenta a chance dos outros itens com tier na mesma proporção.</p></div>' +
        '<div class="eq-forja-col"><div class="eq-sub">Fusões possíveis</div>' + listaFus +
          '<div class="eq-sub">Quanto custa chegar a um tier</div>' + calcForja() + "</div>" +
      "</div>");
  }
  function calcForja() {
    var fj = filtro.forja || {};
    var forjaveis = ITENS.filter(function (it) { return maxTier(it) && (tem(it.n) || serve(it, voc)); });
    if (!forjaveis.length) return '<p class="eq-fraco">Nenhum item com classe nesta vocação.</p>';
    var it = POR_NOME[fj.n];
    if (!it || !maxTier(it)) it = forjaveis.filter(function (x) { return tem(x.n); })[0] || forjaveis[0];
    var mx = maxTier(it), alvo = Math.max(1, Math.min(mx, parseInt(fj.t, 10) || Math.min(mx, tierMax(it.n) + 1)));
    var meus = forjaveis.filter(function (x) { return tem(x.n); }), outros = forjaveis.filter(function (x) { return !tem(x.n); });
    function opts(l) { return l.map(function (x) { return '<option' + (x.n === it.n ? " selected" : "") + ">" + esc(x.n) + "</option>"; }).join(""); }
    var sel = '<select id="eq-fj-item">' + (meus.length ? '<optgroup label="No inventário">' + opts(meus) + "</optgroup>" : "") +
      '<optgroup label="' + (voc === "todas" ? "Outros" : "Outros de " + NOME_VOC[voc]) + '">' + opts(outros) + "</optgroup></select>";
    var tiers = "";
    for (var k = 1; k <= mx; k++) tiers += '<option value="' + k + '"' + (k === alvo ? " selected" : "") + ">Tier " + k + "</option>";
    var pl = planoFusao(it, alvo), pr = precoDe(it).v;
    var res;
    if (pl.jaTem) res = '<p class="eq-fj-ok">Você já tem uma cópia de tier ' + alvo + " ou mais.</p>";
    else {
      var compra = pr != null ? pl.falta * pr : null;
      res = '<table class="eq-fj-tab"><tbody>' +
        "<tr><th>Cópias tier 0 no total</th><td>" + milhar(pl.precisa) + "</td></tr>" +
        (pl.usadas.length ? "<tr><th>Usando as suas</th><td>" + pl.usadas.map(function (t) { return "T" + t; }).join(", ") + "</td></tr>" : "") +
        "<tr><th>Faltam comprar</th><td><b>" + milhar(pl.falta) + "</b>" + (compra != null && pl.falta ? " × " + curto(pr) + " = <b>" + curto(compra) + " gps</b>" : "") + "</td></tr>" +
        "<tr><th>Fusões</th><td>" + milhar(pl.fusoes) + " · " + milhar(pl.fusoes * 100) + " dust</td></tr>" +
        "<tr><th>Gold das fusões</th><td><b>" + curto(pl.gold) + " gps</b></td></tr>" +
        (compra != null ? '<tr class="eq-fj-total"><th>Total estimado</th><td><b>' + curto(pl.gold + compra) + " gps</b>" + (tc ? " (" + tcTxt(pl.gold + compra) + ")" : "") + "</td></tr>" : "") +
        "</tbody></table>" +
        '<p class="eq-fraco eq-nota">Melhor caso: cada fusão tem 50% de chance (65% com um Exalted Core), então na prática custa mais. ' +
        (classe(it) > 1 && alvo < mx && CORES_TRANSF[alvo - 1] ? "Alternativa: transferir de um item da mesma classe com tier " + (alvo + 1) + " custa " + CORES_TRANSF[alvo - 1] + " Exalted Core" + (CORES_TRANSF[alvo - 1] > 1 ? "s" : "") + " + " + curto(CUSTO_FUSAO[classe(it)][alvo]) + " gps e sempre dá certo." : "") + "</p>";
    }
    return '<div class="eq-fj-campos">' + sel + '<select id="eq-fj-tier">' + tiers + "</select></div>" +
      '<p class="eq-fraco">Classe ' + classe(it) + " · tier máximo " + mx + " · " + FORJA_SLOT[it.s].hab + " no tier " + alvo + ": " + pct(ATIVACAO[it.s][alvo - 1]) + "</p>" + res;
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
        (tem(it.n) && (aba !== "inventario" || copiasDe(it.n).length > 1 || tierMax(it.n)) ? ' <small class="eq-tag eq-tag-tenho">' + tenhoTxt(it) + "</small>" : "") +
        (maxTier(it) ? ' <small class="eq-tag eq-tag-cl" title="Exaltation Forge: classe ' + classe(it) + ", tier até " + maxTier(it) + " (" + FORJA_SLOT[it.s].hab + ')">C' + classe(it) + " · T" + maxTier(it) + "</small>" : "") + (it.nm ? ' <small class="eq-tag" title="Não pode ser vendido no Market">sem market</small>' : "") +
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
  // "tenho 2× · T3, T0"
  function tenhoTxt(it) {
    var cs = copiasDe(it.n);
    return "tenho" + (cs.length > 1 ? " " + cs.length + "×" : "") + (maxTier(it) && cs.some(function (t) { return t; }) ? " · " + cs.map(function (t) { return "T" + t; }).join(", ") : "");
  }
  function tabelaItens() {
    var l = visiveis();
    if (!ITENS.length) return '<p class="eq-vazio">Os dados dos itens não foram carregados (equipamentos-dados.js). Rode <code>python coletar_equipamentos.py</code>.</p>';
    if (!l.length) return '<p class="eq-vazio">Nenhum item com esses filtros.</p>';
    var col = filtro.aba === "mercado" ? 9 : 7;
    return tabela(cabecalho(), SLOTS.map(function (s) {
      var d = l.filter(function (it) { return it.s === s[0]; });
      if (!d.length) return "";
      var cab = '<tr class="eq-grupo"><td colspan="' + col + '">' + s[1] + " <small>(" + d.length + ")</small></td></tr>";
      if (s[0] !== "weapon") return cab + d.map(linha).join("");
      // armas: um subgrupo por tipo (Club, Axe, Sword, Bow, Crossbow...)
      var grupos = {};
      d.forEach(function (it) { var t = tipo(it) || "Outras"; (grupos[t] = grupos[t] || []).push(it); });
      return cab + Object.keys(grupos).sort(function (a, b) {
        var ia = ORDEM_ARMAS.indexOf(a), ib = ORDEM_ARMAS.indexOf(b);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || (a < b ? -1 : 1);
      }).map(function (t) {
        return '<tr class="eq-subgrupo"><td colspan="' + col + '">' + esc(t) + " <small>(" + grupos[t].length + ")</small></td></tr>" + grupos[t].map(linha).join("");
      }).join("");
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
        '<label class="eq-chk-f"><input type="checkbox" id="eq-so-tenho"' + (filtro.soTenho ? " checked" : "") + "> Só os que tenho</label>" +
        '<label class="eq-chk-f" title="Itens que recebem tier na Exaltation Forge"><input type="checkbox" id="eq-so-forja"' + (filtro.soForja ? " checked" : "") + "> Só os que recebem tier</label>" +
        '<span class="eq-cont" id="eq-cont"></span></div></div>';
  }

  // ---------- abas ----------
  function conteudoAba() {
    if (filtro.aba === "compras") return listaCompras();
    var intro = filtro.aba === "inventario" ?
      "Marque na coluna <b>Tenho</b> os equipamentos que o personagem já tem: eles sobem para o quadro <b>Inventário</b>, onde dá para registrar mais de uma cópia (<b>+</b>) e o tier de cada uma. <b>C4 · T10</b> é a classe do item na Exaltation Forge e o tier máximo dele." :
      "Marque na coluna <b>Comprar</b> os itens que quer e preencha o preço que você conhece no seu mundo ou em outros mundos (aceita 30k, 1,5kk ou 30.000). " +
      "O total usa o preço que você digitou (seu mundo, depois outros mundos); sem ele, o Market do mundo do personagem; sem ele, a mediana do Market entre os mundos (tibiamarket.top); sem ela, a faixa da TibiaWiki." +
      (MERC ? ' <small>Market lido pelo tibiamarket.top' + (mercMundo ? " (" + esc(mercMundo.mundo) + ": " + esc(mercMundo.data) + ")" : "") + "; coleta de " + esc(MERC.coletado) + ".</small>" : "");
    return (filtro.aba === "inventario" ? quadroInventario() + quadroForja() : "") +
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
        '<td class="eq-c-nome"><a href="' + esc(linkWiki(it)) + '" target="_blank" rel="noopener">' + esc(it.n) + "</a>" + (tem(it.n) ? ' <small class="eq-tag eq-tag-tenho">' + tenhoTxt(it) + "</small>" : "") + "</td>" +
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
        var n = a[0] === "inventario" ? qtdTotal() : a[0] === "compras" ? selecao.length : 0;
        return '<a class="seg' + (a[0] === filtro.aba ? " ativo" : "") + '" href="#' + a[0] + '" data-aba="' + a[0] + '">' + a[1] + (n ? ' <small class="eq-n">' + n + "</small>" : "") + "</a>";
      }).join("") + "</div>") + conteudoAba();
    posicionarJanela();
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
      var id = a.getAttribute("data-aba"), n = id === "inventario" ? qtdTotal() : id === "compras" ? selecao.length : 0;
      a.innerHTML = ABAS.filter(function (x) { return x[0] === id; })[0][1] + (n ? ' <small class="eq-n">' + n + "</small>" : "");
    });
  }
  function atualizarInventario() {
    var q = document.getElementById("eq-inventario");
    if (q) q.outerHTML = quadroInventario();
    posicionarJanela();
    atualizarForja();
  }
  function atualizarForja() {
    var f = document.getElementById("eq-forja");
    if (f) f.outerHTML = quadroForja();
  }
  // depois de mudar cópias/tiers: inventário, Forge, abas e a linha do item na tabela
  function mudouCopias(nome) {
    mudou(); atualizarInventario(); atualizarAbas();
    var tr = el.querySelector('tr[data-nome="' + CSS.escape(nome) + '"]');
    if (tr) {
      var tmp = document.createElement("tbody");
      tmp.innerHTML = linha(POR_NOME[nome], tr.classList.contains("Even") ? 1 : 0);
      tr.replaceWith(tmp.firstChild);
    }
  }
  function mudou() {
    salvarTudo();
    if (window.TCStats) window.TCStats.atualizar();
  }

  // ---------- eventos ----------
  el.addEventListener("click", function (e) {
    // stash: abrir/fechar a janela do item
    var ab = e.target.closest("[data-abrir]");
    if (ab) { aberto = aberto === ab.getAttribute("data-abrir") ? null : ab.getAttribute("data-abrir"); atualizarStash(); return; }
    if (e.target.closest("[data-fechar-janela]") || (aberto && !e.target.closest("#eq-janela"))) {
      aberto = null; atualizarStash();
      if (e.target.closest("[data-fechar-janela]") || e.target.closest(".eq-st-casa")) return;
    }
    if (e.target.closest("#eq-sw-limpar")) {
      filtro.stash = opcStash(); filtro.stash.busca = ""; salvarFiltro();
      var bi = document.getElementById("eq-sw-busca"); if (bi) { bi.value = ""; bi.focus(); }
      atualizarStash();
      return;
    }
    var tc2 = e.target.closest("[data-tirar-copia]");
    if (tc2) {
      var nc = tc2.getAttribute("data-tirar-copia"), lc = copiasDe(nc).slice();
      lc.splice(Number(tc2.getAttribute("data-i")), 1);
      definirCopias(nc, lc); mudouCopias(nc);
      return;
    }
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
    if (ti) { definirCopias(ti.getAttribute("data-tirar"), []); mudouCopias(ti.getAttribute("data-tirar")); return; }
    var ma = e.target.closest("[data-mais]");
    if (ma) { var nm = ma.getAttribute("data-mais"); definirCopias(nm, copiasDe(nm).concat([0])); mudouCopias(nm); return; }
    var me = e.target.closest("[data-menos]");
    if (me) { var nm2 = me.getAttribute("data-menos"); definirCopias(nm2, copiasDe(nm2).slice(0, -1)); mudouCopias(nm2); return; }
    var fu = e.target.closest("[data-fundir]");
    if (fu) {
      // as duas cópias de tier t viram uma de tier t + 1
      var nf = fu.getAttribute("data-fundir"), tf = Number(fu.getAttribute("data-t")), cf = copiasDe(nf).slice();
      cf.splice(cf.indexOf(tf), 1); cf.splice(cf.indexOf(tf), 1); cf.push(tf + 1);
      definirCopias(nf, cf); mudouCopias(nf);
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
      if (filtro.aba === "inventario") { definirCopias(nome, t.checked ? copiasDe(nome).concat(tem(nome) ? [] : [0]) : []); atualizarInventario(); }
      else { alternar(selecao, nome, t.checked); atualizarTotais(); }
      tr.classList.toggle("eq-marcado", t.checked);
      atualizarAbas();
      mudou();
      return;
    }
    if (t.classList.contains("eq-tier")) {
      var nt = t.getAttribute("data-n"), ct = copiasDe(nt).slice();
      ct[Number(t.getAttribute("data-i"))] = Number(t.value);
      definirCopias(nt, ct); mudouCopias(nt);
      return;
    }
    if (t.id === "eq-fj-item" || t.id === "eq-fj-tier") {
      filtro.forja = { n: document.getElementById("eq-fj-item").value, t: t.id === "eq-fj-tier" ? Number(t.value) : 0 };
      salvarFiltro(); atualizarForja();
      return;
    }
    if (t.id === "eq-sw-ordem" || t.id === "eq-sw-tipo") {
      filtro.stash = opcStash(); filtro.stash[t.id === "eq-sw-ordem" ? "ordem" : "tipo"] = t.value;
      salvarFiltro(); atualizarStash();
      return;
    }
    if (t.id === "eq-so-tenho" || t.id === "eq-so-forja") {
      filtro[t.id === "eq-so-tenho" ? "soTenho" : "soForja"] = t.checked;
      salvarFiltro(); redesenharTabela();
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
    if (t.id === "eq-sw-busca") { filtro.stash = opcStash(); filtro.stash.busca = t.value; salvarFiltro(); atualizarStash(); return; }
    if (t.classList.contains("eq-preco") || t.id === "eq-tc" || t.id === "eq-tc2") t.classList.toggle("eq-invalido", !!t.value.trim() && lerGps(t.value) == null);
  });
  // stash: arrastar um item para qualquer casa (se ela estiver ocupada, os dois trocam de lugar)
  var arrastando = null;
  el.addEventListener("dragstart", function (e) {
    var it = e.target.closest && e.target.closest(".eq-st-item");
    if (!it || !modoLivre()) { if (it) e.preventDefault(); return; }
    arrastando = it.getAttribute("data-abrir");
    e.dataTransfer.effectAllowed = "move";
    try { e.dataTransfer.setData("text/plain", arrastando); } catch (x) { /* IE */ }
    var img = it.querySelector(".eq-spr");
    if (img && e.dataTransfer.setDragImage) e.dataTransfer.setDragImage(img, 16, 16);
    setTimeout(function () { it.classList.add("arrastando"); }, 0);
  });
  el.addEventListener("dragover", function (e) {
    var c = arrastando && e.target.closest(".eq-st-casa");
    if (!c) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    el.querySelectorAll(".eq-st-casa.alvo").forEach(function (x) { if (x !== c) x.classList.remove("alvo"); });
    c.classList.add("alvo");
  });
  el.addEventListener("drop", function (e) {
    var c = arrastando && e.target.closest(".eq-st-casa");
    if (!c) return;
    e.preventDefault();
    var pos = Number(c.getAttribute("data-pos")), de = posStash[arrastando];
    Object.keys(posStash).forEach(function (n) { if (posStash[n] === pos && n !== arrastando) posStash[n] = de; });
    posStash[arrastando] = pos;
    arrastando = null;
    mudou(); atualizarInventario();
  });
  el.addEventListener("dragend", function () {
    arrastando = null;
    el.querySelectorAll(".eq-st-casa.alvo, .eq-st-item.arrastando").forEach(function (x) { x.classList.remove("alvo", "arrastando"); });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && aberto) { aberto = null; atualizarStash(); }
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
