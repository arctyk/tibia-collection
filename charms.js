/* Páginas Charms (charms.html) e Expansões (expansoes.html), em My Character no menu:
   charms.html     os 14 Major Charms (Charm Points) e os 11 Minor Charms (Minor Charm Echoes): marque o nível de cada um (0 = bloqueado, I, II, III)
   expansoes.html  as expansões da Store que o personagem tem: Charm Expansion, Permanent Prey Slot e Permanent Weekly Task Expansion
   Dados: TibiaWiki (tibia.fandom.com, categoria Charms; custos por nível = desbloquear / nível II / nível III). Ícones em img/charms/.
   Fica salvo por personagem: "charms" ({ nome: nível }) e "expansoes" ({ charm, prey, weekly, goldpouch, casa: { id: qtd }, hirelings: [{ nome, sexo, traje }], servicos, trajes: { id: qtd } }; a de weekly também na página do talismã).
   window.TCCharms dá os dados e as contas para o quadro de estatísticas (stats.js). */
(function () {
  "use strict";

  // efeito: os três números (nível I / II / III) entram no lugar de {v}
  var CHARMS = [
    { id: "Wound", tipo: "major", cat: "Ofensivo", custo: [240, 360, 1200], v: ["5%", "10%", "11%"], ef: "Cada ataque tem {v} de chance de causar 5% da vida máxima da criatura como dano físico (até 2× o seu level)." },
    { id: "Poison", tipo: "major", cat: "Ofensivo", custo: [240, 360, 1200], v: ["5%", "10%", "11%"], ef: "Cada ataque tem {v} de chance de causar 5% da vida máxima da criatura como dano de terra (até 2× o seu level)." },
    { id: "Freeze", tipo: "major", cat: "Ofensivo", custo: [320, 480, 1600], v: ["5%", "10%", "11%"], ef: "Cada ataque tem {v} de chance de causar 5% da vida máxima da criatura como dano de gelo (até 2× o seu level)." },
    { id: "Zap", tipo: "major", cat: "Ofensivo", custo: [320, 480, 1600], v: ["5%", "10%", "11%"], ef: "Cada ataque tem {v} de chance de causar 5% da vida máxima da criatura como dano de energia (até 2× o seu level)." },
    { id: "Curse", tipo: "major", cat: "Ofensivo", custo: [360, 540, 1800], v: ["5%", "10%", "11%"], ef: "Cada ataque tem {v} de chance de causar 5% da vida máxima da criatura como dano de morte (até 2× o seu level)." },
    { id: "Enflame", tipo: "major", cat: "Ofensivo", custo: [400, 600, 2000], v: ["5%", "10%", "11%"], ef: "Cada ataque tem {v} de chance de causar 5% da vida máxima da criatura como dano de fogo (até 2× o seu level)." },
    { id: "Divine Wrath", tipo: "major", cat: "Ofensivo", custo: [600, 900, 3000], v: ["5%", "10%", "11%"], ef: "Cada ataque tem {v} de chance de causar 5% da vida máxima da criatura como dano sagrado (até 2× o seu level)." },
    { id: "Overpower", tipo: "major", cat: "Ofensivo", custo: [600, 900, 3000], v: ["5%", "10%", "11%"], ef: "Cada ataque tem {v} de chance de causar dano físico igual a 5% da sua vida máxima (até 8% da vida da criatura)." },
    { id: "Overflux", tipo: "major", cat: "Ofensivo", custo: [600, 900, 3000], v: ["5%", "10%", "11%"], ef: "Cada ataque tem {v} de chance de causar dano físico igual a 2,5% da sua mana máxima (até 8% da vida da criatura)." },
    { id: "Carnage", tipo: "major", cat: "Ofensivo", custo: [600, 900, 3000], v: ["10%", "20%", "22%"], ef: "Ao matar a criatura, {v} de chance de causar dano físico de 15% da vida máxima dela em todos os monstros em volta." },
    { id: "Low Blow", tipo: "major", cat: "Ofensivo", custo: [800, 1200, 4000], v: ["+4%", "+8%", "+9%"], ef: "{v} de chance de crítico nos ataques com armas que têm crítico." },
    { id: "Savage Blow", tipo: "major", cat: "Ofensivo", custo: [800, 1200, 4000], v: ["+20%", "+40%", "+44%"], ef: "{v} de dano crítico extra nos ataques com armas que têm crítico." },
    { id: "Dodge", tipo: "major", cat: "Defensivo", custo: [240, 360, 1200], v: ["5%", "10%", "11%"], ef: "{v} de chance de desviar de um ataque da criatura sem levar dano." },
    { id: "Parry", tipo: "major", cat: "Defensivo", custo: [400, 600, 2000], v: ["5%", "10%", "11%"], ef: "{v} de chance de refletir o dano recebido para a criatura como dano físico." },

    { id: "Adrenaline Burst", tipo: "minor", cat: "Defensivo", custo: [100, 150, 225], v: ["6%", "9%", "12%"], ef: "Ao levar dano, {v} de chance de andar mais rápido por 10 segundos." },
    { id: "Cleanse", tipo: "minor", cat: "Defensivo", custo: [100, 150, 225], v: ["6%", "9%", "12%"], ef: "Ao levar dano, {v} de chance de tirar um efeito negativo e ficar imune a ele por um tempo." },
    { id: "Numb", tipo: "minor", cat: "Defensivo", custo: [100, 150, 225], v: ["6%", "9%", "12%"], ef: "Depois do ataque da criatura, {v} de chance de paralisá-la por 10 segundos." },
    { id: "Void Inversion", tipo: "minor", cat: "Defensivo", custo: [100, 150, 225], v: ["20%", "30%", "40%"], ef: "{v} de chance de ganhar mana em vez de perder quando a criatura causa Mana Drain." },
    { id: "Bless", tipo: "minor", cat: "Passivo", custo: [100, 150, 225], v: ["6%", "9%", "12%"], ef: "Perde {v} menos skill e XP quando morre para a criatura." },
    { id: "Cripple", tipo: "minor", cat: "Ofensivo", custo: [100, 150, 225], v: ["6%", "9%", "12%"], ef: "{v} de chance de paralisar a criatura por 10 segundos." },
    { id: "Fatal Hold", tipo: "minor", cat: "Ofensivo", custo: [100, 150, 225], v: ["30%", "45%", "60%"], ef: "Seus ataques têm {v} de chance de impedir a criatura de fugir com pouca vida por 30 segundos." },
    { id: "Vampiric Embrace", tipo: "minor", cat: "Passivo", custo: [100, 150, 225], v: ["+1,6%", "+2,4%", "+3,2%"], ef: "{v} de Life Leech nos ataques, se o equipamento já der Life Leech." },
    { id: "Void's Call", tipo: "minor", cat: "Passivo", custo: [100, 150, 225], v: ["+0,8%", "+1,2%", "+1,6%"], ef: "{v} de Mana Leech nos ataques, se o equipamento já der Mana Leech.", img: "Voids_Call" },
    { id: "Gut", tipo: "minor", cat: "Passivo", custo: [100, 150, 225], v: ["+6%", "+9%", "+12%"], ef: "{v} de produtos da criatura (partes que ela dropa) ao matá-la." },
    { id: "Scavenge", tipo: "minor", cat: "Passivo", custo: [100, 150, 225], v: ["+60%", "+90%", "+120%"], ef: "{v} de chance de sucesso ao esfolar ou tirar pó da criatura (faca de esfolar, faca de obsidiana)." }
  ];
  CHARMS.forEach(function (c) { c.img = "img/charms/" + (c.img || c.id.replace(/ /g, "_")) + ".png"; });

  var EXPANSOES = [
    { id: "charm", nome: "Charm Expansion", img: "img/charms/Charm_Expansion.png", preco: 450,
      txt: "Todos os charms desbloqueados ativos ao mesmo tempo (sem ela: 2 na free account e 6 na premium) e 25% de desconto para tirar um charm de uma criatura." },
    { id: "prey", nome: "Permanent Prey Slot", img: "img/charms/Permanent_Prey_Slot.png", preco: 900,
      txt: "Um slot de Prey a mais, para ter mais uma criatura com bônus (dano, defesa, XP ou loot) ao mesmo tempo. Cada personagem compra um." },
    { id: "weekly", nome: "Permanent Weekly Task Expansion", img: "img/store/weekly-task-expansion.png", preco: null,
      txt: "No Task Board, 9 Kill Tasks e 9 Delivery Tasks por semana, em vez de 6 de cada." },
    { id: "goldpouch", nome: "Gold Pouch", img: "img/store/gold-pouch.png", preco: 900,
      txt: "Bolsa na Store Inbox só para gold, platinum e crystal coins, com espaço infinito: o loot de moedas não ocupa mais backpacks (o peso continua contando)." }
  ];
  // Store > Houses > Upgrades: o que se compra para a casa
  var CASA = [
    { id: "dummy-demon", nome: "Demon Exercise Dummy", img: "img/store/demon-exercise-dummy.gif", preco: 900, txt: "Treina skills com exercise weapons, 10% mais eficiente que os bonecos públicos." },
    { id: "dummy-ferumbras", nome: "Ferumbras Exercise Dummy", img: "img/store/ferumbras-exercise-dummy.gif", preco: 900, txt: "Treina skills com exercise weapons, 10% mais eficiente que os bonecos públicos." },
    { id: "dummy-monk", nome: "Monk Exercise Dummy", img: "img/store/monk-exercise-dummy.gif", preco: 900, txt: "Treina skills com exercise weapons, 10% mais eficiente que os bonecos públicos." },
    { id: "shrine-imbuing", nome: "Imbuing Shrine", img: "img/store/imbuing-shrine.gif", preco: 150, txt: "Faz imbuements em casa." },
    { id: "shrine-imbuing-gilded", nome: "Gilded Imbuing Shrine", img: "img/store/gilded-imbuing-shrine.gif", preco: 200, txt: "Faz imbuements em casa (versão dourada)." },
    { id: "shrine-reward", nome: "Daily Reward Shrine", img: "img/store/daily-reward-shrine.gif", preco: 150, txt: "Pega a recompensa diária em casa, sem ir ao templo." },
    { id: "shrine-reward-shiny", nome: "Shiny Daily Reward Shrine", img: "img/store/shiny-daily-reward-shrine.gif", preco: 200, txt: "Pega a recompensa diária em casa (versão brilhante)." },
    { id: "mailbox", nome: "Mailbox", img: "img/store/mailbox.gif", preco: 150, txt: "Manda cartas e parcels de casa." },
    { id: "mailbox-ornate", nome: "Ornate Mailbox", img: "img/store/ornate-mailbox.gif", preco: 200, txt: "Manda cartas e parcels de casa (versão ornamentada)." }
  ];
  // Hirelings: o NPC da casa. Os serviços valem para todos os hirelings do personagem; cada um pode usar um traje.
  var HIRELING = { nome: "Hireling Apprentice", img: "img/store/hireling-apprentice.gif", preco: 150,
    txt: "NPC próprio dentro da casa ou guildhall. Vende móveis e exercise weapons; com os serviços abaixo faz mais." };
  var MAX_HIRE = 10;   // até 10 hirelings por personagem
  var SERVICOS = [
    { id: "banker", nome: "Banker", preco: 250, txt: "Depositar, sacar e transferir gold, como os NPCs de banco." },
    { id: "trader", nome: "Trader", preco: 250, txt: "Compra e vende runas, poções e ferramentas pelo preço dos NPCs; também faz o correio." },
    { id: "steward", nome: "Steward", preco: 250, txt: "Acesso à Supply Stash em casa." },
    { id: "cook", nome: "Cook", preco: 900, txt: "Prepara pratos com bônus (speed, skills, vida, mana) por gold." }
  ];
  var TRAJES = [
    { id: "servant", nome: "Servant", img: "img/store/hireling-servant-m.webp", imgF: "img/store/hireling-servant-f.webp", preco: 300 },
    { id: "banker", nome: "Banker", img: "img/store/hireling-banker-m.webp", imgF: "img/store/hireling-banker-f.webp", preco: 500 },
    { id: "cook", nome: "Cook", img: "img/store/hireling-cook-m.webp", imgF: "img/store/hireling-cook-f.webp", preco: 500 },
    { id: "steward", nome: "Steward", img: "img/store/hireling-steward-m.webp", imgF: "img/store/hireling-steward-f.webp", preco: 500 },
    { id: "trader", nome: "Trader", img: "img/store/hireling-trader-m.webp", imgF: "img/store/hireling-trader-f.webp", preco: 500 },
    { id: "bonelord", nome: "Bonelord", img: "img/store/hireling-bonelord.gif", preco: 900 },
    { id: "dragon", nome: "Dragon", img: "img/store/hireling-dragon.gif", preco: 900 },
    { id: "ferumbras", nome: "Ferumbras", img: "img/store/hireling-ferumbras.gif", preco: 900 },
    { id: "hydra", nome: "Hydra", img: "img/store/hireling-hydra.gif", preco: 900 }
  ];

  function ler(k, p) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? p : v; } catch (e) { return p; } }
  function niveis() { return ler("charms", {}) || {}; }
  function expansoes() {
    var e = Object.assign({ charm: false, prey: false, weekly: false, goldpouch: false }, ler("expansoes", {}));
    e.casa = e.casa || {}; e.servicos = e.servicos || {}; e.trajes = e.trajes || {};
    // casa: { id: quantidade } (antes era true/false); hirelings: [{ nome, sexo, traje }] (antes era só o número)
    // casa e trajes: { id: quantidade } (antes era true/false). Cada traje comprado veste um hireling por vez.
    [e.casa, e.trajes].forEach(function (o) { Object.keys(o).forEach(function (k) { o[k] = o[k] === true ? 1 : Math.max(0, +o[k] || 0); if (!o[k]) delete o[k]; }); });
    if (!Array.isArray(e.hirelings)) { var n = +e.hirelings || 0; e.hirelings = []; for (var i = 0; i < n; i++) e.hirelings.push({ nome: "", sexo: "m", traje: "" }); }
    if (e.hirelings.length > MAX_HIRE) e.hirelings.length = MAX_HIRE;
    return e;
  }
  function usando(ex, id) { return ex.hirelings.filter(function (x) { return x.traje === id; }).length; }
  // tirou unidades de um traje: os últimos hirelings que o vestiam voltam ao Citizen
  function ajustarTraje(ex, id) {
    var sobra = ex.trajes[id] || 0;
    ex.hirelings.forEach(function (x) { if (x.traje === id) { if (sobra) sobra--; else x.traje = ""; } });
  }
  function gasto(c, n) { var s = 0; for (var i = 0; i < n; i++) s += c.custo[i]; return s; }
  // Charm Points ganhos com o que está marcado no Bestiary (bestiários completos + Echo Wardens)
  function pontosGanhos() {
    var B = window.BESTIARIO || [], comp = ler("bestiarioCompletos", {}) || {}, w = ler("bestiarioWardens", {}) || {}, s = 0;
    B.forEach(function (c) { if (comp[c.nome]) s += c.pontos || 0; if (w[c.nome]) s += c.pontosWarden || 0; });
    return s;
  }
  function resumo() {
    var nv = niveis(), r = { major: 0, minor: 0, majorTot: 0, minorTot: 0, majorIII: 0, minorIII: 0, pontos: 0, ecos: 0 };
    CHARMS.forEach(function (c) {
      var n = +nv[c.id] || 0;
      r[c.tipo + "Tot"]++;
      if (n) r[c.tipo]++;
      if (n === 3) r[c.tipo + "III"]++;
      if (c.tipo === "major") r.pontos += gasto(c, n); else r.ecos += gasto(c, n);
    });
    r.ganhos = pontosGanhos();
    return r;
  }
  window.TCCharms = { CHARMS: CHARMS, EXPANSOES: EXPANSOES, CASA: CASA, SERVICOS: SERVICOS, TRAJES: TRAJES,
    niveis: niveis, expansoes: expansoes, resumo: resumo };

  // a mesma lógica serve às duas páginas: cada uma tem o seu contêiner
  var raiz = document.getElementById("conteudo-charms") || document.getElementById("conteudo-expansoes");
  var T = window.TCCriaturas;
  if (!raiz || !T) return;
  var paginaExp = raiz.id === "conteudo-expansoes";
  var esc = T.esc, milhar = T.milhar;

  function caixa(id, titulo, conteudo) {
    return '<div class="Box calc-box" id="' + id + '"><div class="Corner-tl"></div><div class="Corner-tr"></div><div class="Border_1"></div>' +
      '<div class="BorderTitleText"><div class="Title">' + titulo + "</div></div>" +
      '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' + conteudo + "</div></div></div>" +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div><div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
  }
  function moeda(tipo) {
    return tipo === "major" ? '<img class="pixel px ch-moeda" src="img/charms/Major_Charm_Points_Icon.png" alt="" title="Charm Points">' :
      '<img class="pixel px ch-moeda" src="img/charms/Minor_Charm_Points_Icon.png" alt="" title="Minor Charm Echoes">';
  }
  var buscaEl = document.getElementById("busca"), busca = "";
  var ROMANO = ["—", "I", "II", "III"];

  function cartao(c, n) {
    var efeito = esc(c.ef).replace("{v}", '<span class="ch-vals">' + c.v.map(function (x, i) {
      return '<span class="' + (i + 1 === n ? "on" : "") + '">' + esc(x) + "</span>"; }).join(" / ") + "</span>");
    var prox = n < 3 ? "Nível " + ROMANO[n + 1] + ": " + moeda(c.tipo) + "<b>" + milhar(c.custo[n]) + "</b>" : "Nível máximo";
    return '<div class="ch-card' + (n ? " tem" : "") + (n === 3 ? " max" : "") + '" data-charm="' + esc(c.id) + '">' +
      '<div class="ch-topo"><img class="pixel px ch-ic" src="' + esc(c.img) + '" alt=""><div class="ch-nome"><b>' + esc(c.id) + "</b>" +
        '<small class="ch-cat ch-' + c.cat.toLowerCase() + '">' + c.cat + "</small></div></div>" +
      '<div class="ch-niveis" role="group" aria-label="Nível de ' + esc(c.id) + '">' + [0, 1, 2, 3].map(function (i) {
        return '<button type="button" class="seg chip-m' + (i === n ? " ativo" : "") + '" data-nivel="' + i + '" title="' +
          (i ? "Nível " + ROMANO[i] + " (custo " + milhar(c.custo[i - 1]) + ")" : "Bloqueado") + '">' + (i ? ROMANO[i] : "Bloqueado") + "</button>";
      }).join("") + "</div>" +
      '<p class="ch-ef">' + efeito + "</p>" +
      '<div class="ch-custo"><span>' + prox + "</span>" + (n ? '<span title="Total gasto neste charm">gasto ' + moeda(c.tipo) + milhar(gasto(c, n)) + "</span>" : "") + "</div></div>";
  }

  function htmlCharms() {
    var nv = niveis(), r = resumo(), ex = expansoes();
    function grupo(tipo, titulo) {
      var l = CHARMS.filter(function (c) {
        var n = +nv[c.id] || 0;
        if (busca && (c.id + " " + c.ef + " " + c.cat).toLowerCase().indexOf(busca) === -1) return false;
        return c.tipo === tipo;
      });
      return '<div class="mc-sec ch-sec">' + moeda(tipo) + titulo + "</div>" +
        (l.length ? '<div class="ch-grade">' + l.map(function (c) { return cartao(c, +nv[c.id] || 0); }).join("") + "</div>" : '<p class="vazio-cel">Nenhum charm com essa busca.</p>');
    }
    var sobra = r.ganhos - r.pontos;
    var slots = ex.charm ? "todos os desbloqueados" : "2 (free account) ou 6 (premium)";
    return '<p class="calc-intro tl-intro"><b>Charms</b><img class="pixel px tl-ic tl-ic-talisma" src="img/charms/Charms_Icon.gif" alt="">' +
        "dão um bônus contra a criatura em que você os coloca (só criaturas com o Bestiary completo, um charm por criatura). " +
        "<b>Major Charms</b> custam Charm Points, que vêm dos bestiários completos e dos Echo Wardens; <b>Minor Charms</b> custam Minor Charm Echoes. " +
        "Cada um tem três níveis: marque até onde você já subiu. Fica salvo para o personagem ativo.</p>" +
      '<div class="ch-resumo">' +
        '<div><span>' + moeda("major") + "Charm Points do Bestiary</span><b>" + milhar(r.ganhos) + "</b><small>pelo que está marcado no Bestiary</small></div>" +
        '<div><span>' + moeda("major") + "Gastos em Major Charms</span><b>" + milhar(r.pontos) + "</b><small>" + r.major + " de " + r.majorTot + " desbloqueados</small></div>" +
        '<div class="' + (sobra < 0 ? "neg" : "") + '"><span>' + moeda("major") + "Sobram</span><b>" + milhar(sobra) + "</b><small>" +
          (sobra < 0 ? "marque mais bestiários no Bestiary" : "para desbloquear ou subir") + "</small></div>" +
        '<div><span>' + moeda("minor") + "Echoes gastos em Minor</span><b>" + milhar(r.ecos) + "</b><small>" + r.minor + " de " + r.minorTot + " desbloqueados</small></div>" +
        '<div><span><img class="ch-moeda ch-moeda-exp" src="img/charms/Charm_Expansion.png" alt="">Charms ativos</span><b class="ch-slots">' + slots + "</b><small>" +
          (ex.charm ? "com a Charm Expansion" : '<a href="expansoes.html">Charm Expansion</a> libera todos') + "</small></div>" +
      "</div>" +
      grupo("major", "Major Charms") +
      grupo("minor", "Minor Charms") +
      '<p class="ctrl-dica">Custos e efeitos: TibiaWiki. Tirar um charm de uma criatura custa 100 gp por level (25% a menos com a Charm Expansion). ' +
        "Para saber qual charm rende mais numa hunt, use o <a href=\"calculadoras.html#charm-finder\">Charm Finder</a>.</p>";
  }

  // sprites no tamanho original (sem ampliar): a pixel art fica igual à da wiki/jogo
  function sprite(src, classe) { return '<img class="pixel px ' + (classe || "ex-ic") + '" src="' + esc(src) + '" alt="">'; }
  function preco(p) { return p ? '<small class="ex-preco"><img class="pixel px ex-coin" src="img/icones/tibia-coin-icone.png" alt="">' + milhar(p) + " Tibia Coins</small>" : ""; }
  function cartaoEx(e, tem, attr) {
    return '<label class="ex-card' + (tem ? " tem" : "") + '"><span class="ex-ic-caixa">' + sprite(e.img) + "</span>" +
      '<span class="ex-txt"><b>' + esc(e.nome) + "</b>" + preco(e.preco) + "<small>" + esc(e.txt) + "</small></span>" +
      '<span class="ex-chk"><input type="checkbox" class="ex-marca" ' + attr + (tem ? " checked" : "") + "> Tenho</span></label>";
  }
  function subtitulo(txt, extra) { return '<h3 class="ex-h3"><span>' + txt + "</span>" + (extra ? "<small>" + extra + "</small>" : "") + "</h3>"; }
  function qtd(n, attr, rotulo, texto) {
    return '<span class="ex-qtd" role="group" aria-label="' + rotulo + '"><span>' + (texto == null ? "Quantos tenho" : texto) + "</span>" +
      '<button type="button" class="botao-sec ex-qtd-bt" ' + attr + ' data-d="-1"' + (n ? "" : " disabled") + ' aria-label="Um a menos">−</button>' +
      "<b>" + n + "</b>" +
      '<button type="button" class="botao-sec ex-qtd-bt" ' + attr + ' data-d="1" aria-label="Um a mais">+</button></span>';
  }
  function cartaoQtd(e, n) {
    return '<div class="ex-card' + (n ? " tem" : "") + '"><span class="ex-ic-caixa">' + sprite(e.img) + "</span>" +
      '<span class="ex-txt"><b>' + esc(e.nome) + "</b>" + preco(e.preco) + "<small>" + esc(e.txt) + "</small></span>" +
      qtd(n, 'data-casa="' + e.id + '"', "Quantos " + esc(e.nome), "Tenho") + "</div>";
  }
  // sprite do hireling: o traje que veste (os humanos têm versão feminina) ou o Citizen
  function imgHireling(hh) {
    var t = trajeDe(hh.traje), f = hh.sexo === "f";
    return t ? (f && t.imgF) || t.img : "img/store/hireling-citizen-" + (f ? "f" : "m") + ".png";
  }
  function trajeDe(id) { for (var i = 0; i < TRAJES.length; i++) if (TRAJES[i].id === id) return TRAJES[i]; return null; }
  function fichaHireling(hh, i, ex) {
    return '<div class="ex-ficha" data-h="' + i + '"><span class="ex-traje-ic">' + sprite(imgHireling(hh), "ex-traje-img") + "</span>" +
      '<span class="ex-ficha-campos"><label><span>Nome</span><input type="text" class="ex-h-nome" maxlength="29" value="' + esc(hh.nome || "") +
        '" placeholder="Hireling ' + (i + 1) + '"></label>' +
      '<label><span>Sexo</span><select class="ex-h-sexo"><option value="m">Masculino</option><option value="f"' + (hh.sexo === "f" ? " selected" : "") + ">Feminino</option></select></label>" +
      '<label><span>Traje</span><select class="ex-h-traje"><option value="">Citizen (padrão)</option>' +
        // só os trajes comprados; um traje com todas as unidades vestidas fica indisponível para os outros
        TRAJES.filter(function (x) { return ex.trajes[x.id] || hh.traje === x.id; }).map(function (x) {
          var n = ex.trajes[x.id] || 0, u = usando(ex, x.id), meu = hh.traje === x.id;
          return '<option value="' + x.id + '"' + (meu ? " selected" : !meu && u >= n ? " disabled" : "") + ">" + esc(x.nome) + " (" + u + " de " + n + " em uso)</option>";
        }).join("") +
      "</select></label></span>" +
      '<button type="button" class="botao-sec ex-h-tirar" data-tirar="' + i + '" title="Tirar este hireling" aria-label="Tirar este hireling">×</button></div>';
  }
  function htmlExpansoes() {
    var ex = expansoes();
    var nTipos = CASA.filter(function (c) { return ex.casa[c.id]; }).length;
    var nItens = CASA.reduce(function (s, c) { return s + (ex.casa[c.id] || 0); }, 0);
    var nServ = SERVICOS.filter(function (c) { return ex.servicos[c.id]; }).length;
    var nTraj = TRAJES.reduce(function (s, c) { return s + (ex.trajes[c.id] || 0); }, 0);
    var h = ex.hirelings.length;
    return '<p class="calc-intro">Compras da Store que mudam o jogo do personagem. Marque o que ele tem: aparece no quadro de estatísticas. ' +
        "A Charm Expansion muda quantos <a href=\"charms.html\">charms</a> ficam ativos, e a Weekly Task Expansion também aparece no " +
        "<a href=\"talisma.html#progresso\">Bounty Talisman</a>.</p>" +
      subtitulo("Personagem", "expansões permanentes e Gold Pouch") +
      '<div class="ex-grade">' + EXPANSOES.map(function (e) { return cartaoEx(e, ex[e.id], 'data-ex="' + e.id + '"'); }).join("") + "</div>" +
      subtitulo("Casa", (nItens ? nItens + " ite" + (nItens > 1 ? "ns" : "m") + " · " + nTipos + " de " + CASA.length + " tipos" : "nenhum upgrade") + " · Store › Houses › Upgrades; dá para ter mais de um de cada") +
      '<div class="ex-grade">' + CASA.map(function (e) { return cartaoQtd(e, ex.casa[e.id] || 0); }).join("") + "</div>" +
      subtitulo("Hirelings", h ? h + " hireling" + (h > 1 ? "s" : "") + " · " + nServ + " de " + SERVICOS.length + " serviços · " + nTraj + " traje" + (nTraj === 1 ? "" : "s") : "nenhum hireling") +
      '<div class="ex-hireling' + (h ? " tem" : "") + '"><span class="ex-ic-caixa">' + sprite(HIRELING.img) + "</span>" +
        '<span class="ex-txt"><b>' + esc(HIRELING.nome) + "</b>" + preco(HIRELING.preco) + "<small>" + esc(HIRELING.txt) + " Cada lâmpada é um hireling (até " + MAX_HIRE + " por personagem); o preço é o mesmo para o segundo, terceiro...</small></span>" +
        qtd(h, "data-hire", "Quantos hirelings") + "</div>" +
      (h ? '<h4 class="ex-h4">Seus hirelings <small>nome, sexo e o traje que cada um está usando</small></h4>' +
        '<div class="ex-fichas">' + ex.hirelings.map(function (hh, i) { return fichaHireling(hh, i, ex); }).join("") + "</div>" : "") +
      '<h4 class="ex-h4">Serviços <small>comprou uma vez, todos os hirelings do personagem passam a ter</small></h4>' +
      '<div class="ex-grade ex-grade-serv">' + SERVICOS.map(function (e) {
        var tem = ex.servicos[e.id];
        return '<label class="ex-card ex-serv' + (tem ? " tem" : "") + '"><span class="ex-txt"><b>' + esc(e.nome) + "</b>" + preco(e.preco) +
          "<small>" + esc(e.txt) + '</small></span><span class="ex-chk"><input type="checkbox" class="ex-marca" data-serv="' + e.id + '"' + (tem ? " checked" : "") + "> Tenho</span></label>";
      }).join("") + "</div>" +
      '<h4 class="ex-h4">Trajes comprados <small>Store › Houses › Hireling Dresses; cada unidade veste um hireling por vez, então dois com o mesmo traje precisam de duas</small></h4>' +
      '<div class="ex-trajes">' + TRAJES.map(function (e) {
        var n = ex.trajes[e.id] || 0, usam = usando(ex, e.id);
        return '<div class="ex-traje' + (n ? " tem" : "") + '" title="' + esc(e.nome) + " Dress: " + milhar(e.preco) + ' Tibia Coins cada"><span class="ex-traje-ic">' + sprite(e.img, "ex-traje-img") + "</span>" +
          "<b>" + esc(e.nome) + "</b>" + preco(e.preco) + qtd(n, 'data-traje="' + e.id + '"', "Quantos " + esc(e.nome) + " Dress", "") +
          (n ? '<small class="ex-usam">' + usam + " de " + n + " em uso</small>" : "") + "</div>";
      }).join("") + "</div>";
  }

  function desenhar() {
    raiz.innerHTML = paginaExp ? caixa("expansoes", "Expansões", htmlExpansoes()) : caixa("charms", "Charms", htmlCharms());
  }
  function atualizarStats() { if (window.TCStats) window.TCStats.atualizar(); }

  raiz.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-hire") || b.hasAttribute("data-casa") || b.hasAttribute("data-traje") || b.hasAttribute("data-tirar")) {
      var ex = expansoes(), d = +b.getAttribute("data-d");
      if (b.hasAttribute("data-tirar")) ex.hirelings.splice(+b.getAttribute("data-tirar"), 1);
      else if (b.hasAttribute("data-hire")) { if (d > 0 && ex.hirelings.length < MAX_HIRE) ex.hirelings.push({ nome: "", sexo: "m", traje: "" }); else if (d < 0) ex.hirelings.pop(); }
      else if (b.hasAttribute("data-traje")) { var tj = b.getAttribute("data-traje"); ex.trajes[tj] = Math.max(0, Math.min(MAX_HIRE, (ex.trajes[tj] || 0) + d)); if (!ex.trajes[tj]) delete ex.trajes[tj]; ajustarTraje(ex, tj); }
      else { var c = b.getAttribute("data-casa"); ex.casa[c] = Math.max(0, Math.min(99, (ex.casa[c] || 0) + d)); if (!ex.casa[c]) delete ex.casa[c]; }
      T.guardar("expansoes", ex); atualizarStats();
      var r0 = window.scrollY; desenhar(); window.scrollTo(0, r0);
      return;
    }
    if (b.hasAttribute("data-nivel")) {
      var id = b.closest(".ch-card").getAttribute("data-charm"), nv = niveis();
      nv[id] = +b.getAttribute("data-nivel");
      if (!nv[id]) delete nv[id];
      T.guardar("charms", nv); atualizarStats();
      var rolagem = window.scrollY; desenhar(); window.scrollTo(0, rolagem);
    }
  });
  raiz.addEventListener("change", function (e) {
    var ex, t = e.target, ficha = t.closest(".ex-ficha");
    if (ficha && t.classList.contains("ex-h-sexo")) {
      ex = expansoes(); var k = +ficha.getAttribute("data-h");
      if (ex.hirelings[k]) ex.hirelings[k].sexo = t.value === "f" ? "f" : "m";
      T.guardar("expansoes", ex);
      var r2 = window.scrollY; desenhar(); window.scrollTo(0, r2);
      return;
    }
    if (ficha && t.classList.contains("ex-h-traje")) {
      // só veste se ainda houver uma unidade livre daquele traje
      ex = expansoes(); var i = +ficha.getAttribute("data-h");
      if (ex.hirelings[i] && (!t.value || usando(ex, t.value) < (ex.trajes[t.value] || 0))) ex.hirelings[i].traje = t.value;
      T.guardar("expansoes", ex); atualizarStats();
      var r1 = window.scrollY; desenhar(); window.scrollTo(0, r1);
      return;
    }
    if (!t.classList.contains("ex-marca")) return;
    ex = expansoes();
    if (t.hasAttribute("data-ex")) ex[t.getAttribute("data-ex")] = t.checked;
    else if (t.hasAttribute("data-serv")) ex.servicos[t.getAttribute("data-serv")] = t.checked;
    // marcou um serviço ou traje sem ter hireling: conta pelo menos um
    if (t.hasAttribute("data-serv") && t.checked && !ex.hirelings.length) ex.hirelings.push({ nome: "", sexo: "m", traje: "" });
    T.guardar("expansoes", ex); atualizarStats();
    var r = window.scrollY; desenhar(); window.scrollTo(0, r);
  });
  raiz.addEventListener("input", function (e) {
    var t = e.target, ficha = t.closest(".ex-ficha");
    if (!ficha || !t.classList.contains("ex-h-nome")) return;
    var ex = expansoes(), i = +ficha.getAttribute("data-h");
    if (ex.hirelings[i]) { ex.hirelings[i].nome = t.value.trim(); T.guardar("expansoes", ex); atualizarStats(); }
  });
  if (buscaEl) buscaEl.addEventListener("input", function () { busca = buscaEl.value.trim().toLowerCase(); var r = window.scrollY; desenhar(); window.scrollTo(0, r); });
  // trocar de personagem recarrega as marcações
  window.addEventListener("storage", desenhar);

  desenhar();
})();
