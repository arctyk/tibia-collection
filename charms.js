/* Páginas Charms (charms.html) e Expansões (expansoes.html), em My Character no menu:
   charms.html     os 14 Major Charms (Charm Points) e os 11 Minor Charms (Minor Charm Echoes): marque o nível de cada um (0 = bloqueado, I, II, III)
   expansoes.html  as expansões da Store que o personagem tem: Charm Expansion, Permanent Prey Slot e Permanent Weekly Task Expansion
   Dados: TibiaWiki (tibia.fandom.com, categoria Charms; custos por nível = desbloquear / nível II / nível III). Ícones em img/charms/.
   Fica salvo por personagem: "charms" ({ nome: nível }) e "expansoes" ({ charm, prey, weekly }, a de weekly também na página do talismã).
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
    { id: "weekly", nome: "Permanent Weekly Task Expansion", img: "img/charms/Weekly_Tasks_(Icon).png", preco: null,
      txt: "No Task Board, 9 Kill Tasks e 9 Delivery Tasks por semana, em vez de 6 de cada." }
  ];

  function ler(k, p) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? p : v; } catch (e) { return p; } }
  function niveis() { return ler("charms", {}) || {}; }
  function expansoes() { return Object.assign({ charm: false, prey: false, weekly: false }, ler("expansoes", {})); }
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
  window.TCCharms = { CHARMS: CHARMS, EXPANSOES: EXPANSOES, niveis: niveis, expansoes: expansoes, resumo: resumo };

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

  function htmlExpansoes() {
    var ex = expansoes();
    return '<p class="calc-intro">Expansões permanentes da Store que valem para o personagem. Marque as que ele tem: aparecem no quadro de estatísticas. ' +
        "A Charm Expansion muda quantos <a href=\"charms.html\">charms</a> ficam ativos, e a Weekly Task Expansion também aparece no " +
        "<a href=\"talisma.html#progresso\">Bounty Talisman</a>.</p>" +
      '<div class="ex-grade">' + EXPANSOES.map(function (e) {
        return '<label class="ex-card' + (ex[e.id] ? " tem" : "") + '"><img class="pixel px ex-ic' + (e.id === "weekly" ? " ex-ic-32" : "") + '" src="' + esc(e.img) + '" alt="">' +
          '<span class="ex-txt"><b>' + esc(e.nome) + "</b>" + (e.preco ? '<small class="ex-preco">' + e.preco + " Tibia Coins</small>" : "") +
          "<small>" + esc(e.txt) + "</small></span>" +
          '<span class="ex-chk"><input type="checkbox" class="ex-marca" data-ex="' + e.id + '"' + (ex[e.id] ? " checked" : "") + "> Tenho</span></label>";
      }).join("") + "</div>";
  }

  function desenhar() {
    raiz.innerHTML = paginaExp ? caixa("expansoes", "Expansões", htmlExpansoes()) : caixa("charms", "Charms", htmlCharms());
  }
  function atualizarStats() { if (window.TCStats) window.TCStats.atualizar(); }

  raiz.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-nivel")) {
      var id = b.closest(".ch-card").getAttribute("data-charm"), nv = niveis();
      nv[id] = +b.getAttribute("data-nivel");
      if (!nv[id]) delete nv[id];
      T.guardar("charms", nv); atualizarStats();
      var rolagem = window.scrollY; desenhar(); window.scrollTo(0, rolagem);
    }
  });
  raiz.addEventListener("change", function (e) {
    if (!e.target.classList.contains("ex-marca")) return;
    var ex = expansoes();
    ex[e.target.getAttribute("data-ex")] = e.target.checked;
    T.guardar("expansoes", ex); atualizarStats();
    var r = window.scrollY; desenhar(); window.scrollTo(0, r);
  });
  if (buscaEl) buscaEl.addEventListener("input", function () { busca = buscaEl.value.trim().toLowerCase(); var r = window.scrollY; desenhar(); window.scrollTo(0, r); });
  // trocar de personagem recarrega as marcações
  window.addEventListener("storage", desenhar);

  desenhar();
})();
