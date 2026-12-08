/* Página Map: mapa interativo do Tibia com os spawns das criaturas do bestiário.
   Mapa: img/mapa/floor-NN.png (1 pixel = 1 sqm, projeto tibiamaps). Spawns: mapa-spawns.js (gerar_mapa.py).
   Abas: Monstros (filtros como Delivery Task, dificuldade, classe; no fim, as criaturas do bestiário sem spawn
   conhecido, com o local aproximado da TibiaWiki) e Minhas (criaturas e itens marcados com estrela, salvos por personagem).
   Os itens das Delivery Tasks ficam em Bounty Talisman > Itens de Task (talisma.html), que abre o mapa com #i=Item. */
(function () {
  "use strict";

  var T = window.TCCriaturas, L = window.L;
  var raiz = document.getElementById("conteudo-mapa");
  var buscaEl = document.getElementById("busca");
  if (!T || !raiz) return;
  if (!L || !window.SPAWNS || !window.MAPA) {
    raiz.innerHTML = '<p class="vazio-cel">Os dados do mapa não foram encontrados. Rode <code>python gerar_mapa.py</code>.</p>';
    return;
  }
  var esc = T.esc, milhar = T.milhar;
  var M = window.MAPA, SP = window.SPAWNS, ITENS = window.TASK_ITENS || [];
  var SEM = window.SEM_SPAWN || {};
  var ANDAR_TERREO = 7;

  /* ---------------- dados ---------------- */
  // só criaturas do bestiário que têm spawn no mapa
  var CRIATURAS = T.lista.filter(function (c) { return SP[c.nome]; }).map(function (c) {
    var s = SP[c.nome];
    // free: tem pelo menos um local de free account; premium: só em área premium; null: não se sabe (dados do Canary)
    var conta = s.s.some(function (x) { return x[6] === 0; }) ? "free" : s.s.some(function (x) { return x[6] === 1; }) ? "premium" : null;
    return { c: c, nome: c.nome, total: s.p.length / 3, spots: s.s, hp: T.hp(c), xp: T.xp(c), tarefas: T.tarefas(c), conta: conta };
  });
  var POR_NOME = {};
  CRIATURAS.forEach(function (k) { POR_NOME[k.nome] = k; });
  // criaturas do bestiário sem spawn no TibiaRoute nem no Canary: p = locais aproximados (x, y, z, ...), pode ser vazio
  var SEM_LISTA = T.lista.filter(function (c) { return SEM[c.nome] && !SP[c.nome]; }).map(function (c) {
    return { c: c, nome: c.nome, p: SEM[c.nome], tarefas: T.tarefas(c), hp: T.hp(c) };
  }).sort(function (a, b) { return T.nome(a.c).localeCompare(T.nome(b.c)); });
  var SEM_NOME = {};
  SEM_LISTA.forEach(function (k) { SEM_NOME[k.nome] = k; });
  ITENS.forEach(function (it) {
    it.criaturas = (it.drop || []).map(function (n) { var c = T.achar(n); return c && POR_NOME[c.nome]; }).filter(Boolean);
  });

  var ORDENS = [["spawns-desc", "Mais spawns"], ["spawns-asc", "Menos spawns"], ["hp-asc", "Menor HP"], ["hp-desc", "Maior HP"], ["nome", "Nome A-Z"]];

  var PADRAO = { aba: "monstros", semAberto: false, tarefas: [], difs: [], conta: [], classe: "", situacao: "", ordem: "spawns-desc", filtrosAbertos: true, cat: "" };
  function padrao() { return JSON.parse(JSON.stringify(PADRAO)); }   // cópia: os chips mexem nos arrays
  var f = Object.assign(padrao(), T.ler("mapaFiltro", {}));
  if (f.ordem === "xphp-desc") f.ordem = PADRAO.ordem;   // a ordem por XP/HP saiu
  delete f.spawns; delete f.hp;   // filtros de contagem de spawns e faixa de HP saíram
  if (f.aba !== "minhas") f.aba = "monstros";   // a aba "itens" saiu do mapa (foi para o Bounty Talisman)
  var minhas = Object.assign({ criaturas: [], itens: [] }, T.ler("mapaMinhas", {}));
  var busca = "";
  var sel = { criatura: null, item: null, sem: null, grupo: null };   // grupo: várias criaturas juntas no mapa, cada uma de uma cor
  var escolhendo = false;   // a lista está aberta para escolher a próxima criatura do grupo
  var CORES = ["#e8412e", "#2f7fe0", "#2aa04a", "#d98a00"];   // no máximo 4 criaturas juntas
  var andar = ANDAR_TERREO;

  function salvarFiltro() { T.guardar("mapaFiltro", f); }
  function salvarMinhas() { T.guardar("mapaMinhas", minhas); }
  function completos() { return T.ler("bestiarioCompletos", {}); }

  function passa(k, comp) {
    var c = k.c;
    if (busca && T.nome(c).toLowerCase().indexOf(busca) === -1) return false;
    if (f.tarefas.length && !k.tarefas.some(function (t) { return f.tarefas.indexOf(t) !== -1; })) return false;
    if (f.difs.length && f.difs.indexOf(c.dificuldade) === -1) return false;
    if (f.conta.length && f.conta.indexOf(k.conta) === -1) return false;
    if (f.classe && (c.classe || "Outras") !== f.classe) return false;
    if (f.situacao === "faltando" && comp[c.nome]) return false;
    if (f.situacao === "completas" && !comp[c.nome]) return false;
    return true;
  }
  function ordenar(lista) {
    var o = f.ordem;
    var fn = {
      "spawns-desc": function (a, b) { return b.total - a.total; },
      "spawns-asc": function (a, b) { return a.total - b.total; },
      "hp-asc": function (a, b) { return (a.hp == null ? 1e12 : a.hp) - (b.hp == null ? 1e12 : b.hp); },
      "hp-desc": function (a, b) { return (b.hp || 0) - (a.hp || 0); },
      "nome": function () { return 0; }
    }[o] || function () { return 0; };
    return lista.slice().sort(function (a, b) { return fn(a, b) || T.nome(a.c).localeCompare(T.nome(b.c)); });
  }

  // criaturas cujos spots aparecem no mapa agora
  function criaturasNoMapa() {
    if (sel.sem) return [];
    if (sel.grupo) return sel.grupo;
    if (sel.criatura) return [sel.criatura];
    if (sel.item) return sel.item.criaturas;
    if (f.aba === "minhas") {
      var l = minhas.criaturas.map(function (n) { return POR_NOME[n]; }).filter(Boolean);
      minhas.itens.forEach(function (n) {
        var it = ITENS.filter(function (x) { return x.nome === n; })[0];
        if (it) it.criaturas.forEach(function (k) { if (l.indexOf(k) === -1) l.push(k); });
      });
      return l;
    }
    var comp = completos();
    return CRIATURAS.filter(function (k) { return passa(k, comp); });
  }

  /* ---------------- layout ---------------- */
  raiz.innerHTML =
    '<div class="Box" id="mapa-box"><div class="Corner-tl"></div><div class="Corner-tr"></div><div class="Border_1"></div>' +
    '<div class="BorderTitleText"><div class="Title">Map</div>' +
      '<button type="button" class="bt-recolher bt-tela-cheia" title="Mapa em tela cheia (Esc para sair)">Tela cheia</button></div>' +
    '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' +
      '<div class="mapa-layout">' +
        '<aside class="mapa-lateral">' +
          '<div class="mapa-abas" role="tablist">' +
            '<button type="button" class="seg aba-m" data-aba="monstros">Monstros</button>' +
            '<button type="button" class="seg aba-m" data-aba="minhas">Minhas</button>' +
          "</div>" +
          '<div class="mapa-painel"></div>' +
        "</aside>" +
        '<div class="mapa-area"><div id="mapa"></div>' +
          '<div class="mapa-coord" aria-live="off"></div>' +
          '<div class="mapa-status"></div>' +
        "</div>" +
      "</div>" +
    "</div></div></div>" +
    '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div><div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';

  var painel = raiz.querySelector(".mapa-painel");
  var statusEl = raiz.querySelector(".mapa-status");
  var coordEl = raiz.querySelector(".mapa-coord");
  var box = document.getElementById("mapa-box");

  /* ---------------- mapa (Leaflet) ---------------- */
  // coordenadas do Leaflet: lat = -(y - y0), lng = x - x0 (1 unidade = 1 sqm)
  function ll(x, y) { return L.latLng(-(y + 0.5), x + 0.5); }
  function sqm(latlng) { return { x: Math.floor(latlng.lng) + M.x0, y: Math.floor(-latlng.lat) + M.y0 }; }

  var limites = L.latLngBounds([[-M.altura, 0], [0, M.largura]]);
  var mapa = L.map("mapa", {
    crs: L.CRS.Simple, minZoom: -3, maxZoom: 4, zoomSnap: 1, zoomControl: false, attributionControl: false,
    maxBounds: limites.pad(0.2), preferCanvas: true
  });
  L.control.zoom({ position: "topleft", zoomInTitle: "Aproximar", zoomOutTitle: "Afastar" }).addTo(mapa);
  var camadaAndar = L.imageOverlay("img/mapa/floor-07.png", limites, { className: "mapa-andar" }).addTo(mapa);
  var camadaSpots = L.layerGroup().addTo(mapa);
  var camadaPontos = L.layerGroup().addTo(mapa);
  var camadaAprox = L.layerGroup().addTo(mapa);
  mapa.setView(ll(32369 - M.x0, 32241 - M.y0), 0);   // Thais (visão inicial; voltar() repete esta mesma chamada)
  // a coluna do mapa muda de largura depois que o resto da página carrega (quadros laterais, fontes): sem avisar o Leaflet,
  // ele continua achando o tamanho antigo e os ícones saem do lugar ao arrastar
  if (window.ResizeObserver) new ResizeObserver(function () { mapa.invalidateSize({ pan: false }); }).observe(document.getElementById("mapa"));
  // A janela do mapa cabe na tela sem rolar a página: a altura é o que sobra entre o topo do quadro e o fim da tela,
  // e a área do mapa fica quadrada (lado = o menor entre essa altura e a largura disponível); a lista lateral fica com o resto.
  // Na tela estreita (≤ 820px) e na tela cheia vale o style.css.
  var layoutEl = raiz.querySelector(".mapa-layout"), areaEl = raiz.querySelector(".mapa-area"), latEl = raiz.querySelector(".mapa-lateral"), ultimoTam = "";
  function ajustarTamanho() {
    if (box.classList.contains("tela-cheia") || window.innerWidth <= 820) {
      layoutEl.style.height = ""; areaEl.style.flex = ""; latEl.style.flex = ""; latEl.style.width = ""; ultimoTam = ""; return;
    }
    var topo = layoutEl.getBoundingClientRect().top + window.scrollY;
    var baixo = 20;                                   // borda de baixo do quadro e um respiro
    var alt = Math.max(360, Math.floor(window.innerHeight - topo - baixo));
    var larg = layoutEl.clientWidth - 250 - 8;       // menos a lista lateral (mínimo 250px) e o espaço entre elas
    var lado = Math.max(300, Math.min(alt, larg));
    var tam = lado + "|" + window.innerWidth;
    if (tam === ultimoTam) return;
    ultimoTam = tam;
    layoutEl.style.height = lado + "px";
    areaEl.style.flex = "0 0 " + lado + "px";
    latEl.style.flex = "1 1 250px"; latEl.style.width = "auto";
    mapa.invalidateSize({ pan: false });
  }
  ajustarTamanho();
  window.addEventListener("resize", ajustarTamanho);
  window.addEventListener("load", ajustarTamanho);
  // o quadro Personagem e as fontes entram depois e empurram o mapa para baixo: refaz a conta quando a coluna muda
  if (window.ResizeObserver) new ResizeObserver(function () { ajustarTamanho(); }).observe(document.getElementById("ContentColumn"));

  // seletor de andar (+ / número / -), como no jogo: 7 é o térreo, números menores ficam acima
  var ControleAndar = L.Control.extend({
    options: { position: "topleft" },
    onAdd: function () {
      var d = L.DomUtil.create("div", "leaflet-bar mapa-andares");
      d.innerHTML = '<a href="#" role="button" data-d="-1" title="Subir um andar">▲</a><span class="andar-num" title="Andar"></span>' +
        '<a href="#" role="button" data-d="1" title="Descer um andar">▼</a>';
      L.DomEvent.disableClickPropagation(d);
      d.addEventListener("click", function (e) {
        var a = e.target.closest("a");
        if (!a) return;
        e.preventDefault();
        trocarAndar(andar + (+a.getAttribute("data-d")));
      });
      return d;
    }
  });
  new ControleAndar().addTo(mapa);
  var andarNumEl = raiz.querySelector(".andar-num");

  function nomeAndar(z) { return z === ANDAR_TERREO ? "0" : (z < ANDAR_TERREO ? "+" : "−") + Math.abs(ANDAR_TERREO - z); }
  function trocarAndar(z) {
    z = Math.max(0, Math.min(15, z));
    andar = z;
    camadaAndar.setUrl("img/mapa/floor-" + (z < 10 ? "0" : "") + z + ".png");
    andarNumEl.textContent = nomeAndar(z);
    andarNumEl.title = "Andar " + z + " (" + nomeAndar(z) + " em relação ao térreo)";
    desenhar();
  }

  mapa.on("mousemove", function (e) {
    var p = sqm(e.latlng);
    coordEl.textContent = p.x + ", " + p.y + ", " + andar;
  });
  mapa.on("mouseout", function () { coordEl.textContent = ""; });
  mapa.on("moveend", function () { desenharSpots(); });
  mapa.on("zoomend", function () { desenhar(); });
  document.addEventListener("keydown", function (e) {
    if (e.target.matches("input, select, textarea")) return;
    if (e.key === "PageUp") { trocarAndar(andar - 1); e.preventDefault(); }
    else if (e.key === "PageDown") { trocarAndar(andar + 1); e.preventDefault(); }
    else if (e.key === "Escape" && box.classList.contains("tela-cheia")) telaCheia(false);
  });

  function corDe(k) { var i = sel.grupo ? sel.grupo.indexOf(k) : -1; return i === -1 ? null : CORES[i]; }
  function iconeSprite(k, n, ativo) {
    var cor = corDe(k);
    return L.divIcon({
      className: "spot-ic" + (ativo ? " ativo" : "") + (n > 1 ? "" : " solo") + (cor ? " com-cor" : ""),
      iconSize: [34, 34], iconAnchor: [17, 17],
      html: (cor ? '<span class="spot-anel" style="border-color:' + cor + '"></span>' : "") + T.sprite(k.c, 32) +
        (n > 1 ? '<span class="spot-n"' + (cor ? ' style="background:' + cor + ';color:#fff"' : "") + ">" + milhar(n) + "</span>" : "")
    });
  }

  // Agrupamento como no TibiaRoute: com o mapa afastado, os spawns de cada criatura que caem perto um do outro (na tela)
  // viram um ícone só com o número de monstros; aproximando, os grupos se desfazem até cada spawn ter o seu ícone.
  // A conta é feita no mapa inteiro, em pixels absolutos do zoom, então os ícones não mudam ao arrastar.
  var ZOOM_MAX = 4;
  function raioGrupo(z) { return z >= ZOOM_MAX ? 0 : z >= 3 ? 40 : z >= 1 ? 48 : 60; }
  var cacheGrupos = { chave: "", lista: [] };
  function gruposVisiveis(lista, z, selecionado) {
    var R = raioGrupo(z), esc2 = Math.pow(2, z);
    var chave = z + "|" + andar + "|" + selecionado + "|" + lista.map(function (k) { return k.nome; }).join(",");
    if (cacheGrupos.chave === chave) return cacheGrupos.lista;
    var todos = [];
    lista.forEach(function (k) {
      var p = SP[k.nome].p, celulas = {}, grupos = [];
      for (var i = 0; i < p.length; i += 3) {
        if (p[i + 2] !== andar) continue;
        var px = (p[i] + 0.5) * esc2, py = (p[i + 1] + 0.5) * esc2;
        var id = R ? Math.floor(px / R) + ":" + Math.floor(py / R) : i;
        var g = celulas[id];
        if (!g) { g = celulas[id] = { k: k, sx: 0, sy: 0, n: 0 }; grupos.push(g); }
        g.sx += p[i]; g.sy += p[i + 1]; g.n++;
      }
      grupos.forEach(function (g) { g.x = g.sx / g.n; g.y = g.sy / g.n; });
      if (R) {
        // junta grupos vizinhos da mesma criatura que ficaram perto demais (a grade corta montes ao meio)
        grupos.sort(function (a, b) { return b.n - a.n; });
        var ficam = [], r2 = R * R * 0.6;
        grupos.forEach(function (g) {
          var alvo = null;
          for (var j = 0; j < ficam.length && !alvo; j++) {
            var dx = (ficam[j].x - g.x) * esc2, dy = (ficam[j].y - g.y) * esc2;
            if (dx * dx + dy * dy < r2) alvo = ficam[j];
          }
          if (!alvo) { ficam.push(g); return; }
          var n = alvo.n + g.n;
          alvo.x = (alvo.x * alvo.n + g.x * g.n) / n; alvo.y = (alvo.y * alvo.n + g.y * g.n) / n; alvo.n = n;
        });
        grupos = ficam;
      }
      grupos.forEach(function (g) { g.p = L.latLng(-(g.y + 0.5), g.x + 0.5); todos.push(g); });
    });
    // várias criaturas ao mesmo tempo: onde os ícones de criaturas diferentes se encostam, fica o grupo maior
    var fica = todos;
    if (!selecionado && lista.length > 1 && z < ZOOM_MAX) {
      todos.sort(function (a, b) { return b.n - a.n || (a.k.nome < b.k.nome ? -1 : 1); });
      var grade = {}, d = 30, d2 = d * d;
      fica = todos.filter(function (g) {
        var x = (g.x + 0.5) * esc2, y = (g.y + 0.5) * esc2, gx = Math.floor(x / d), gy = Math.floor(y / d);
        for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
          var cel = grade[(gx + dx) + ":" + (gy + dy)];
          if (cel && cel.some(function (q) { var a = q[0] - x, b = q[1] - y; return a * a + b * b < d2; })) return false;
        }
        (grade[gx + ":" + gy] = grade[gx + ":" + gy] || []).push([x, y]);
        return true;
      });
    }
    cacheGrupos = { chave: chave, lista: fica };
    return fica;
  }
  // local (spot) da criatura mais perto de um ponto, no andar atual
  function spotPerto(k, x, y) {
    var melhor = null, d = 1e12;
    k.spots.forEach(function (s) {
      if (andar < s[4] || andar > s[5]) return;
      var a = s[0] - x, b = s[1] - y, q = a * a + b * b;
      if (q < d) { d = q; melhor = s; }
    });
    return melhor;
  }
  function cristal(s) {
    var pr = s ? s[6] : -1;
    if (pr == null || pr < 0) return "";
    return '<span class="cristal ' + (pr ? "premium" : "free") + '" title="' + (pr ? "Premium account" : "Free account") + '"></span>';
  }
  function desenharSpots() {
    camadaSpots.clearLayers();
    var lista = criaturasNoMapa(), z = mapa.getZoom(), vis = mapa.getBounds().pad(0.3);
    var selecionado = !!(sel.criatura || sel.item || sel.grupo || f.aba === "minhas");
    var n = 0;
    gruposVisiveis(lista, z, selecionado).forEach(function (g) {
      if (!vis.contains(g.p) || n++ > 1500) return;
      var m = L.marker(g.p, { icon: iconeSprite(g.k, g.n, sel.criatura === g.k), riseOnHover: true, keyboard: false });
      m.bindTooltip(function () {
        var s = spotPerto(g.k, g.x, g.y);
        return "<b>" + esc(T.nome(g.k.c)) + "</b><br>" + milhar(g.n) + (g.n === 1 ? " monstro" : " monstros") + (z < ZOOM_MAX ? " aqui" : "") +
          (s ? "<br>" + cristal(s) + esc(nomeLocal(s)) : "") + "<br>HP " + (g.k.hp != null ? milhar(g.k.hp) : "?");
      }, { direction: "top", offset: [0, -14] });
      m.on("click", function () {
        if (sel.grupo) { if (g.n > 1 && mapa.getZoom() < ZOOM_MAX) mapa.setView(g.p, Math.min(ZOOM_MAX, mapa.getZoom() + 2)); return; }
        if (sel.criatura !== g.k) selecionarCriatura(g.k, false);
        // grupo: aproxima até ele se desfazer
        if (g.n > 1 && mapa.getZoom() < ZOOM_MAX) mapa.setView(g.p, Math.min(ZOOM_MAX, mapa.getZoom() + 2));
      });
      camadaSpots.addLayer(m);
    });
    var total = lista.reduce(function (s, k) { return s + k.total; }, 0);
    statusEl.textContent = milhar(lista.length) + (lista.length === 1 ? " monstro | " : " monstros | ") + milhar(total) + " spawns";
  }

  // nome da região de um spot: a cidade mais próxima (templo), para a lista de locais
  var CIDADES = [["Thais", 32369, 32241], ["Carlin", 32360, 31782], ["Venore", 32957, 32076], ["Ab'Dendriel", 32732, 31634],
    ["Kazordoon", 32649, 31925], ["Edron", 33217, 31814], ["Darashia", 33213, 32454], ["Ankrahmun", 33194, 32853],
    ["Port Hope", 32594, 32745], ["Liberty Bay", 32317, 32826], ["Svargrond", 32212, 31132], ["Yalahar", 32787, 31276],
    ["Farmine", 33023, 31521], ["Gray Beach", 33447, 31323], ["Roshamuul", 33513, 32363], ["Rathleton", 33594, 31899],
    ["Krailos", 33657, 31665], ["Issavi", 33921, 31477], ["Feyrist", 33490, 32221], ["Marapur", 33842, 32853],
    ["Rookgaard", 32097, 32219], ["Dawnport", 32064, 31894], ["Cormaya", 33300, 31990], ["Goroma", 32000, 32620],
    ["Zao", 33170, 31200], ["Banuta", 32820, 32590], ["Okolnir", 32230, 31040], ["Tiquanda", 32800, 32800],
    ["Folda", 32050, 31580], ["Calassa", 31930, 32760], ["Vengoth", 32900, 31470], ["Fenrock", 32580, 31390]];
  function regiao(s) {
    var x = s[0] + M.x0, y = s[1] + M.y0, melhor = null, d = 1e12;
    CIDADES.forEach(function (c) { var a = c[1] - x, b = c[2] - y, q = a * a + b * b; if (q < d) { d = q; melhor = c; } });
    return Math.sqrt(d) < 90 ? melhor[0] : "região de " + melhor[0];
  }

  // nome da área (TibiaRoute); nos locais que vieram do Canary, a cidade mais próxima
  var LOCAIS = window.MAPA_LOCAIS || [];
  function nomeLocal(s) { return s[7] != null && s[7] >= 0 && LOCAIS[s[7]] ? LOCAIS[s[7]] : regiao(s); }

  // cidade com depot mais perto do spot, em linha reta (não conta barco nem caminho): ajuda a decidir para onde viajar
  var COM_DEPOT = ["Thais", "Carlin", "Venore", "Ab'Dendriel", "Kazordoon", "Edron", "Darashia", "Ankrahmun", "Port Hope", "Liberty Bay",
    "Svargrond", "Yalahar", "Farmine", "Gray Beach", "Roshamuul", "Rathleton", "Krailos", "Issavi", "Marapur", "Rookgaard", "Dawnport"];
  var DEPOTS = CIDADES.filter(function (c) { return COM_DEPOT.indexOf(c[0]) !== -1; });
  function depotPerto(s) {
    var x = s[0] + M.x0, y = s[1] + M.y0, melhor = null, d = 1e12;
    DEPOTS.forEach(function (c) { var a = c[1] - x, b = c[2] - y, q = a * a + b * b; if (q < d) { d = q; melhor = c; } });
    return { nome: melhor[0], d: Math.round(Math.sqrt(d) / 10) * 10 };
  }
  function txtDepot(s) {
    var dp = depotPerto(s);
    return '<span class="ml-dep" title="Cidade com depot mais perto, em linha reta">' + '<span class="ml-rot">Depot</span> ' + esc(dp.nome) +
      " <i>~" + milhar(Math.max(10, dp.d)) + " sqm</i></span>";
  }

  // cada spawn da criatura escolhida, como ponto, no andar atual
  function desenharPontos() {
    camadaPontos.clearLayers();
    var lista = sel.grupo || (sel.criatura ? [sel.criatura] : []);
    if (!lista.length || mapa.getZoom() >= 1) return;     // de perto os grupos já se desfazem e cada spawn aparece
    lista.forEach(function (k) {
      var p = SP[k.nome].p, cor = corDe(k) || "#ff3b2f";
      for (var i = 0; i < p.length; i += 3) {
        if (p[i + 2] !== andar) continue;
        camadaPontos.addLayer(L.circleMarker(ll(p[i], p[i + 1]), { radius: 4, weight: 1, color: "#000", fillColor: cor, fillOpacity: 0.9, interactive: false }));
      }
    });
  }
  // criatura sem spawn: um ícone tracejado em cada local aproximado (TibiaWiki), no andar atual
  function desenharAprox() {
    camadaAprox.clearLayers();
    var k = sel.sem;
    if (!k) return;
    for (var i = 0; i < k.p.length; i += 3) {
      if (k.p[i + 2] !== andar) continue;
      var m = L.marker(ll(k.p[i], k.p[i + 1]), { keyboard: false, icon: L.divIcon({ className: "spot-ic aprox ativo solo", iconSize: [34, 34], iconAnchor: [17, 17], html: T.sprite(k.c, 32) }) });
      m.bindTooltip("<b>" + esc(T.nome(k.c)) + "</b><br>Local aproximado (TibiaWiki)", { direction: "top", offset: [0, -14] });
      camadaAprox.addLayer(m);
    }
    statusEl.textContent = T.nome(k.c) + " | sem spawn conhecido" + (k.p.length ? " · " + k.p.length / 3 + (k.p.length === 3 ? " local aproximado" : " locais aproximados") : "");
  }
  function desenhar() { desenharSpots(); desenharPontos(); desenharAprox(); }

  /* ---------------- seleção ---------------- */
  function irPara(s, zMin) {
    if (andar !== s[2]) trocarAndar(s[2]);
    mapa.setView(ll(s[0], s[1]), Math.max(mapa.getZoom(), zMin || 1));
  }
  function selecionarSem(k) {
    sel.sem = k; sel.criatura = null;   // o item fica: "voltar" volta para ele
    if (k.p.length) irPara([k.p[0], k.p[1], k.p[2]]);
    location.replace("#s=" + encodeURIComponent(k.nome));
    desenhar();
    renderPainel();
  }
  function selecionarCriatura(k, centralizar) {
    if (sel.criatura !== k) { abaCriatura = "locais"; localAberto = -1; }
    sel.criatura = k; sel.sem = null; sel.grupo = null; escolhendo = false;
    if (centralizar !== false && k.spots.length) irPara(k.spots[0]);
    location.replace("#c=" + encodeURIComponent(k.nome));
    desenhar();
    renderPainel();
  }
  function selecionarItem(it) {
    sel.item = it; sel.criatura = null; sel.sem = null;
    // vai para o maior spot entre as criaturas que dropam (muitos ficam no subsolo)
    var melhor = null;
    it.criaturas.forEach(function (k) { if (k.spots[0] && (!melhor || k.spots[0][3] > melhor[3])) melhor = k.spots[0]; });
    if (melhor) irPara(melhor);
    location.replace("#i=" + encodeURIComponent(it.nome));
    desenhar();
    renderPainel();
  }
  function voltar() {
    if ((sel.criatura || sel.sem) && sel.item) { sel.criatura = null; sel.sem = null; }
    else {
      // de volta à lista geral: o mapa volta para a visão inicial (Thais, térreo, zoom 0)
      sel.criatura = null; sel.item = null; sel.sem = null; sel.grupo = null; escolhendo = false;
      if (andar !== ANDAR_TERREO) trocarAndar(ANDAR_TERREO);
      mapa.setView(ll(32369 - M.x0, 32241 - M.y0), 0);
    }
    location.replace("#");
    desenhar();
    renderPainel();
  }

  // link que abre o mapa direto num spawn: #c=Criatura&spot=N (N começa em 1, na ordem da lista de locais)
  function linkSpot(k, i) { return location.href.split("#")[0] + "#c=" + encodeURIComponent(k.nome) + "&spot=" + (i + 1); }
  function copiarLink(bt, url) {
    var rot = bt.querySelector("span"), antes = rot.textContent;
    function ok() { rot.textContent = "Link copiado!"; setTimeout(function () { rot.textContent = antes; }, 1600); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(ok, function () { window.prompt("Copie o link:", url); });
    else window.prompt("Copie o link:", url);
  }

  /* várias criaturas juntas: cada uma com uma cor, e a lista dos lugares onde duas ou mais caçam perto uma da outra */
  function hashGrupo() { return "#g=" + sel.grupo.map(function (k) { return encodeURIComponent(k.nome); }).join(","); }
  var cacheComuns = { chave: "", lista: [] };
  // um "lugar em comum" é um spot de uma criatura com spots de outra(s) a até RAIO sqm, com andares que se cruzam
  function lugaresComuns() {
    var chave = sel.grupo.map(function (k) { return k.nome; }).join(",");
    if (cacheComuns.chave === chave) return cacheComuns.lista;
    var RAIO2 = 50 * 50, todos = [];
    sel.grupo.forEach(function (k, ci) { k.spots.forEach(function (s) { todos.push({ s: s, ci: ci }); }); });
    function perto(a, b) {
      var dx = a.s[0] - b.s[0], dy = a.s[1] - b.s[1];
      return dx * dx + dy * dy <= RAIO2 && a.s[4] <= b.s[5] && b.s[4] <= a.s[5];
    }
    var cands = todos.map(function (a) {
      var por = {};
      todos.forEach(function (b) { if (perto(a, b)) por[b.ci] = (por[b.ci] || 0) + b.s[3]; });
      var cis = Object.keys(por);
      return { a: a, s: a.s, por: por, n: cis.length, mobs: cis.reduce(function (t, c) { return t + por[c]; }, 0) };
    }).filter(function (c) { return c.n >= 2; }).sort(function (x, y) { return y.n - x.n || y.mobs - x.mobs; });
    var usados = [], res = [];
    cands.forEach(function (c) {
      if (usados.some(function (u) { return perto(u, c.a); })) return;
      usados.push(c.a); res.push(c);
    });
    cacheComuns = { chave: chave, lista: res };
    return res;
  }
  function atualizarGrupo(centralizar) {
    location.replace(hashGrupo());
    var com = lugaresComuns();
    if (centralizar && com.length) irPara(com[0].s, 1);
    desenhar(); renderPainel(); painel.scrollTop = 0;
  }
  function desfazerGrupo() {   // sobrou uma criatura: volta para o painel dela
    var k = sel.grupo[0];
    sel.grupo = null; escolhendo = false;
    selecionarCriatura(k, false);
  }
  function bolinha(k) { return '<span class="mg-cor" style="background:' + corDe(k) + '"></span>'; }
  function painelGrupo() {
    var g = sel.grupo, com = lugaresComuns();
    return '<div class="mc-cab compacto"><button type="button" class="bt-voltar" title="Voltar" aria-label="Voltar">‹</button>' +
        '<div class="mc-cab-txt"><div class="mc-linha1"><b class="mc-nome">Criaturas juntas</b></div>' +
        '<div class="mc-num"><span><b>' + g.length + "</b> criaturas</span><span><b>" + milhar(g.reduce(function (t, k) { return t + k.total; }, 0)) + "</b> spawns</span></div></div></div>" +
      '<ul class="lista-m mg-lista">' + g.map(function (k) {
        return '<li class="lm">' + bolinha(k) + T.sprite(k.c, 28) + '<span class="lm-txt"><b>' + esc(T.nome(k.c)) + "</b><small>" +
          k.tarefas.map(function (t) { return T.badgeTarefa(t, true); }).join("") + " " + milhar(k.total) + " spawns</small></span>" +
          '<button type="button" class="mg-tirar" data-tirar="' + esc(k.nome) + '" title="Tirar do mapa" aria-label="Tirar ' + esc(T.nome(k.c)) + '">×</button></li>';
      }).join("") + "</ul>" +
      (g.length < CORES.length ? '<button type="button" class="botao-sec bt-add-grupo">+ Adicionar criatura</button>' : "") +
      '<div class="mc-sec">Lugares com mais de uma delas (' + com.length + ")</div>" +
      (com.length ? '<ol class="mc-locais">' + com.slice(0, 60).map(function (c, i) {
        var andaresTxt = c.s[4] === c.s[5] ? nomeAndar(c.s[4]) : nomeAndar(c.s[4]) + " a " + nomeAndar(c.s[5]);
        return '<li class="ml-item"><button type="button" class="mc-local' + (andar >= c.s[4] && andar <= c.s[5] ? " aqui" : "") + '" data-comum="' + i + '">' +
          '<span class="ml-n">#' + (i + 1) + "</span>" +
          '<span class="ml-txt"><b>' + esc(nomeLocal(c.s)) + cristal(c.s) + '</b><small class="mg-pts">' + g.map(function (k, ci) {
            return c.por[ci] ? '<span title="' + esc(T.nome(k.c)) + '">' + bolinha(k) + milhar(c.por[ci]) + "</span>" : "";
          }).join("") + '</small><small><span class="ml-rot">Andar</span> ' + andaresTxt + " " + txtDepot(c.s) + "</small></span>" +
          '<span class="ml-mobs">' + milhar(c.mobs) + "<small>mobs</small></span></button></li>";
      }).join("") + "</ol>" : '<p class="vazio-cel">Nenhum lugar com duas delas perto uma da outra.</p>') +
      '<p class="ctrl-dica">Lugares onde os spawns de duas ou mais ficam a até 50 sqm um do outro, em andares que se cruzam. ' +
        "Bom para fazer duas tasks ou dois bestiários na mesma caçada.</p>";
  }

  /* ---------------- painel lateral ---------------- */
  function chip(grupo, valor, rotulo, titulo) {
    return '<button type="button" class="seg chip-m' + (f[grupo].indexOf(valor) !== -1 ? " ativo" : "") + '" data-grupo="' + grupo + '" data-valor="' + esc(valor) + '"' +
      (titulo ? ' title="' + esc(titulo) + '"' : "") + ">" + esc(rotulo) + "</button>";
  }
  function estrela(tipo, nome) {
    var lista = tipo === "item" ? minhas.itens : minhas.criaturas, on = lista.indexOf(nome) !== -1;
    return '<button type="button" class="estrela' + (on ? " on" : "") + '" data-tipo="' + tipo + '" data-nome="' + esc(nome) + '" title="' +
      (on ? "Tirar de Minhas" : "Adicionar a Minhas") + '" aria-pressed="' + on + '">' + (on ? "★" : "☆") + "</button>";
  }
  function linhaCriatura(k, extra) {
    var c = k.c;
    return '<li class="lm' + (sel.criatura === k ? " ativo" : "") + '"><button type="button" class="lm-bt" data-criatura="' + esc(k.nome) + '">' +
      T.sprite(c, 28) + '<span class="lm-txt"><b>' + esc(T.nome(c)) + (k.conta ? cristal([0, 0, 0, 0, 0, 0, k.conta === "premium" ? 1 : 0]) : "") + "</b>" +
      '<small>' + k.tarefas.map(function (t) { return T.badgeTarefa(t, true); }).join("") + " HP " + (k.hp != null ? milhar(k.hp) : "?") +
      " · " + milhar(k.total) + " spawns" + (extra || "") + "</small></span></button>" + estrela("criatura", k.nome) + "</li>";
  }
  function linhaItem(it) {
    return '<li class="lm' + (sel.item === it ? " ativo" : "") + '"><button type="button" class="lm-bt" data-item="' + esc(it.nome) + '">' +
      '<span class="lm-item"><img src="' + esc(T.imgItem(it)) + '" alt="" loading="lazy"></span><span class="lm-txt"><b>' + esc(it.nome) + "</b>" +
      "<small>" + it.min + "–" + it.max + " un. · " + it.criaturas.length + (it.criaturas.length === 1 ? " criatura" : " criaturas") + "</small></span></button>" +
      estrela("item", it.nome) + "</li>";
  }

  function filtros() {
    var classes = Array.from(new Set(CRIATURAS.map(function (k) { return k.c.classe || "Outras"; }))).sort();
    return '<div class="mapa-filtros">' +
      '<button type="button" class="bt-filtros" aria-expanded="' + f.filtrosAbertos + '"><span class="seta-bt' + (f.filtrosAbertos ? " aberta" : "") + '"></span>Filtros</button>' +
      (f.filtrosAbertos ?
        '<div class="mf-grupo"><span class="mf-rot">Delivery Task</span>' + T.TAREFAS.map(function (t) { return chip("tarefas", t, t, T.TAREFA_INFO[t]); }).join("") + "</div>" +
        '<div class="mf-grupo"><span class="mf-rot">Conta</span>' + chip("conta", "free", "Free", "Tem spawn em área de free account") +
          chip("conta", "premium", "Premium", "Só em área premium") + "</div>" +
        '<div class="mf-grupo"><span class="mf-rot">Dificuldade</span>' + ["Harmless", "Trivial", "Easy", "Medium", "Hard", "Challenging"].map(function (d) { return chip("difs", d, T.DIF_PT[d]); }).join("") + "</div>" +
        '<div class="mf-grupo"><label class="mf-rot" for="mf-classe">Classe</label><select id="mf-classe" data-campo="classe"><option value="">Todas</option>' +
          classes.map(function (c) { return '<option' + (c === f.classe ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("") + "</select></div>" +
        '<div class="mf-grupo"><label class="mf-rot" for="mf-sit">Bestiário</label><select id="mf-sit" data-campo="situacao">' +
          [["", "Todas"], ["faltando", "Não completas"], ["completas", "Completas"]].map(function (o) {
            return '<option value="' + o[0] + '"' + (o[0] === f.situacao ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></div>" +
        '<div class="mf-grupo"><label class="mf-rot" for="mf-ordem">Ordenar por</label><select id="mf-ordem" data-campo="ordem">' +
          ORDENS.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === f.ordem ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></div>" +
        '<button type="button" class="botao-sec bt-limpar-m">Limpar filtros</button>' : "") +
      "</div>";
  }

  // locais: cada spot do TibiaRoute é uma área (nome, free/premium, spawns por andar); já vêm do maior para o menor
  function locais(k) { return k.spots; }
  function itensDa(k) {
    return ITENS.filter(function (it) { return it.criaturas.indexOf(k) !== -1; });
  }
  var abaCriatura = "locais", localAberto = -1;
  function painelCriatura(k) {
    var c = k.c, porAndar = {};
    var p = SP[k.nome].p;
    for (var i = 2; i < p.length; i += 3) porAndar[p[i]] = (porAndar[p[i]] || 0) + 1;
    var andares = Object.keys(porAndar).map(Number).sort(function (a, b) { return a - b; });
    var ls = locais(k), its = itensDa(k);
    var corpo;
    if (abaCriatura === "loot") {
      corpo = its.length ? '<p class="ctrl-dica">Itens de Delivery Task que ' + esc(T.nome(c)) + " dropa.</p>" +
        '<ul class="lista-m">' + its.map(linhaItem).join("") + "</ul>" : '<p class="vazio-cel">Não dropa itens de Delivery Task.</p>';
    } else if (abaCriatura === "status") {
      corpo = '<table class="mc-dados"><tr><th>Classe</th><td colspan="3">' + esc(c.classe || "Outras") + " · " + esc(T.DIF_PT[c.dificuldade]) + "</td></tr>" +
        "<tr><th>HP</th><td>" + (k.hp != null ? milhar(k.hp) : "?") + "</td><th>XP</th><td>" + (k.xp != null ? milhar(k.xp) : "?") + "</td></tr></table>" +
        '<div class="mc-sec">Resistências</div><div class="mc-el">' + T.chipsElementos(c, "todos") + "</div>" +
        (c.respawn ? '<p class="mc-resp"><b>Respawn sugerido:</b> ' + esc(c.respawn) + "</p>" : "") +
        '<div class="mc-sec">Spawns por andar</div><div class="mc-andares">' + andares.map(function (z) {
          return '<button type="button" class="seg chip-m' + (z === andar ? " ativo" : "") + '" data-andar="' + z + '">' + nomeAndar(z) + " <small>(" + porAndar[z] + ")</small></button>";
        }).join("") + "</div>" +
        '<p class="mc-links"><a href="' + esc(T.wiki(c.nome)) + '" target="_blank" rel="noopener">Ver na TibiaWiki</a></p>';
    } else {
      corpo = '<ol class="mc-locais">' + ls.slice(0, 80).map(function (sp, i) {
        var aqui = andar >= sp[4] && andar <= sp[5], aberto = localAberto === i, por = sp[8] || [sp[2], sp[3]];
        var andaresTxt = sp[4] === sp[5] ? nomeAndar(sp[4]) : nomeAndar(sp[4]) + " a " + nomeAndar(sp[5]);
        var linhas = [];
        for (var j = 0; j < por.length; j += 2) linhas.push([por[j], por[j + 1]]);
        return '<li class="ml-item' + (aberto ? " aberto" : "") + '"><button type="button" class="mc-local' + (aqui ? " aqui" : "") + '" data-spot="' + i + '" aria-expanded="' + aberto + '">' +
          '<span class="ml-n">#' + (i + 1) + "</span>" +
          '<span class="ml-txt"><b>' + esc(nomeLocal(sp)) + cristal(sp) + '</b><small><span class="ml-rot">Andar</span> ' + andaresTxt + " " + txtDepot(sp) + "</small></span>" +
          '<span class="ml-mobs">' + milhar(sp[3]) + "<small>mobs</small></span>" +
          '<span class="ml-seta" aria-hidden="true"></span></button>' +
          (aberto ? '<div class="ml-andares">' + (linhas.length > 1 ? linhas.map(function (l) {
            return '<button type="button" class="ml-andar' + (l[0] === andar ? " ativo" : "") + '" data-spot-andar="' + i + ":" + l[0] + '"><span>' + nomeAndar(l[0]) + "</span><span>" +
              milhar(l[1]) + (l[1] === 1 ? " mob" : " mobs") + "</span></button>";
          }).join("") : "") +
          '<button type="button" class="ml-andar ml-link" data-link="' + i + '" title="Copia um link que abre o mapa direto neste spawn">' +
            "<span>Copiar link deste spawn</span><span>🔗</span></button></div>" : "") + "</li>";
      }).join("") + "</ol>" +
      '<p class="ctrl-dica"><span class="cristal free"></span> free account · <span class="cristal premium"></span> premium account. ' +
      "Clique num local para ir até ele, ver os monstros por andar e copiar o link do spawn. Depot: cidade com depot mais perto, em linha reta.</p>";
    }
    // cabeçalho compacto (uma linha de nome e uma de números) para sobrar espaço para a lista de locais
    var num = function (v, rot) { return '<span><b>' + v + "</b> " + rot + "</span>"; };
    return '<div class="mc-cab compacto"><button type="button" class="bt-voltar" title="Voltar" aria-label="Voltar">‹</button>' + T.sprite(c, 32) +
        '<div class="mc-cab-txt"><div class="mc-linha1"><b class="mc-nome">' + esc(T.nome(c)) + "</b>" + estrela("criatura", k.nome) +
          k.tarefas.map(function (t) { return T.badgeTarefa(t, true); }).join("") + "</div>" +
        '<div class="mc-num">' + num(k.hp != null ? milhar(k.hp) : "?", "HP") + num(k.xp != null ? milhar(k.xp) : "?", "XP") +
          num(milhar(k.total), "spawns") + "</div></div></div>" +
      '<button type="button" class="bt-juntar" title="Mostra os spawns desta e de outras criaturas ao mesmo tempo, cada uma de uma cor">+ Ver junto com outra criatura</button>' +
      '<div class="mapa-abas mc-abas">' + [["locais", "Locais (" + ls.length + ")"], ["loot", "Loot (" + its.length + ")"], ["status", "Status"]].map(function (a) {
        return '<button type="button" class="seg aba-c' + (abaCriatura === a[0] ? " ativo" : "") + '" data-aba-c="' + a[0] + '">' + a[1] + "</button>";
      }).join("") + "</div>" + corpo;
  }

  function painelItem(it) {
    var lista = it.criaturas.slice().sort(function (a, b) { return b.total - a.total; });
    var sem = (it.drop || []).filter(function (n) { var c = T.achar(n); return !(c && POR_NOME[c.nome]); });
    // as do bestiário sem spawn conhecido viram linhas clicáveis (local aproximado); o resto (bosses etc.) fica só no texto
    var semB = sem.map(function (n) { var c = T.achar(n); return c && SEM_NOME[c.nome]; }).filter(Boolean);
    sem = sem.filter(function (n) { var c = T.achar(n); return !(c && SEM_NOME[c.nome]); });
    return '<div class="mc-cab compacto"><button type="button" class="bt-voltar" title="Voltar" aria-label="Voltar">‹</button>' +
        '<span class="lm-item"><img src="' + esc(T.imgItem(it)) + '" alt=""></span>' +
        '<div class="mc-cab-txt"><div class="mc-linha1"><b class="mc-nome">' + esc(it.nome) + "</b>" + estrela("item", it.nome) + "</div>" +
        '<div class="mc-num"><span>' + esc(it.cat) + "</span><span>pede <b>" + it.min + "–" + it.max + "</b></span>" +
        (it.npc ? "<span>NPC <b>" + milhar(it.npc) + "</b> gp</span>" : "") + "</div></div></div>" +
      '<div class="mc-sec">Criaturas que dropam (' + lista.length + ")</div>" +
      (lista.length ? '<ul class="lista-m">' + lista.map(function (k) { return linhaCriatura(k); }).join("") + "</ul>" : '<p class="vazio-cel">Nenhuma criatura com spawn no mapa.</p>') +
      (semB.length ? '<div class="mc-sec">Sem spawn conhecido (' + semB.length + ')</div><ul class="lista-m">' + semB.map(linhaSem).join("") + "</ul>" : "") +
      (sem.length ? '<p class="ctrl-dica">Também dropam (fora do bestiário, como bosses): ' + esc(sem.join(", ")) + ".</p>" : "") +
      '<p class="mc-links"><a href="talisma.html#itens">Todos os Itens de Task</a> · <a href="' + esc(T.wiki(it.nome)) + '" target="_blank" rel="noopener">Ver na TibiaWiki</a></p>';
  }

  function linhaSem(k) {
    return '<li class="lm"><button type="button" class="lm-bt" data-sem="' + esc(k.nome) + '">' + T.sprite(k.c, 28) +
      '<span class="lm-txt"><b>' + esc(T.nome(k.c)) + "</b><small>" + k.tarefas.map(function (t) { return T.badgeTarefa(t, true); }).join("") +
      " HP " + (k.hp != null ? milhar(k.hp) : "?") + " · " + (k.p.length ? "local aproximado" : "sem local no mapa") + "</small></span></button>" +
      estrela("criatura", k.nome) + "</li>";
  }
  function painelSem(k) {
    var c = k.c, locs = [];
    for (var i = 0; i < k.p.length; i += 3) locs.push([k.p[i], k.p[i + 1], k.p[i + 2]]);
    return '<div class="mc-cab compacto"><button type="button" class="bt-voltar" title="Voltar" aria-label="Voltar">‹</button>' + T.sprite(c, 32) +
        '<div class="mc-cab-txt"><div class="mc-linha1"><b class="mc-nome">' + esc(T.nome(c)) + "</b>" +
          k.tarefas.map(function (t) { return T.badgeTarefa(t, true); }).join("") + "</div>" +
        '<div class="mc-num"><span><b>' + (k.hp != null ? milhar(k.hp) : "?") + "</b> HP</span><span><b>" + (T.xp(c) != null ? milhar(T.xp(c)) : "?") + "</b> XP</span></div></div></div>" +
      '<p class="ctrl-dica">Sem spawn conhecido no mapa: as fontes de spawns (TibiaRoute e Canary) não têm esta criatura. ' +
        "Costuma ser criatura de área nova, de quest, de raid ou de evento.</p>" +
      (c.locais ? '<div class="mc-sec">Onde fica (TibiaWiki)</div><p class="mc-resp">' + esc(c.locais) + "</p>" : "") +
      (locs.length ? '<div class="mc-sec">Locais aproximados</div><ol class="mc-locais">' + locs.map(function (l, i) {
        return '<li class="ml-item"><button type="button" class="mc-local' + (l[2] === andar ? " aqui" : "") + '" data-aprox="' + i + '"><span class="ml-n">#' + (i + 1) + "</span>" +
          '<span class="ml-txt"><b>' + esc(regiao(l)) + '</b><small><span class="ml-rot">Andar</span> ' + nomeAndar(l[2]) + "</small></span></button></li>";
      }).join("") + "</ol>" : '<p class="vazio-cel">A TibiaWiki não dá coordenadas para esta criatura.</p>') +
      '<p class="mc-links"><a href="' + esc(T.wiki(c.nome)) + '" target="_blank" rel="noopener">Ver na TibiaWiki</a></p>';
  }

  var mostrarN = 80;
  function renderPainel() {
    raiz.querySelectorAll(".aba-m").forEach(function (b) { b.classList.toggle("ativo", b.getAttribute("data-aba") === f.aba); });
    var h;
    if (escolhendo) h = '<div class="mg-escolha">Escolha a criatura para ver junto com ' +
      sel.grupo.map(function (k) { return bolinha(k) + "<b>" + esc(T.nome(k.c)) + "</b>"; }).join(", ") +
      '. <button type="button" class="botao-sec bt-cancelar-escolha">Cancelar</button></div>' + listaMonstros();
    else if (sel.sem) h = painelSem(sel.sem);
    else if (sel.criatura) h = painelCriatura(sel.criatura);
    else if (sel.grupo) h = painelGrupo();
    else if (sel.item) h = painelItem(sel.item);
    else if (f.aba === "minhas") {
      var cs = minhas.criaturas.map(function (n) { return POR_NOME[n] || SEM_NOME[n]; }).filter(Boolean);
      var is = minhas.itens.map(function (n) { return ITENS.filter(function (x) { return x.nome === n; })[0]; }).filter(Boolean);
      h = '<p class="ctrl-dica">Marque ☆ nas criaturas e itens das suas tasks da semana. O mapa mostra só eles. Fica salvo por personagem.</p>' +
        (cs.length || is.length ? "" : '<p class="vazio-cel">Nada marcado ainda.</p>') +
        (cs.length ? '<div class="mc-sec">Criaturas</div><ul class="lista-m">' + cs.map(function (k) { return k.spots ? linhaCriatura(k) : linhaSem(k); }).join("") + "</ul>" : "") +
        (is.length ? '<div class="mc-sec">Itens</div><ul class="lista-m">' + is.map(linhaItem).join("") + "</ul>" : "") +
        (cs.length || is.length ? '<button type="button" class="botao-sec bt-limpar-minhas">Limpar Minhas</button>' : "");
    } else h = listaMonstros();
    painel.innerHTML = h;
  }
  function listaMonstros() {
      var h, comp = completos();
      var lista = ordenar(CRIATURAS.filter(function (k) { return passa(k, comp) && !(escolhendo && sel.grupo.indexOf(k) !== -1); }));
      h = filtros() + '<div class="mf-conta">' + lista.length + " monstros</div>" +
        '<ul class="lista-m">' + lista.slice(0, mostrarN).map(function (k) { return linhaCriatura(k); }).join("") + "</ul>" +
        (lista.length > mostrarN ? '<button type="button" class="botao-sec bt-mais-m">Mostrar mais (' + (lista.length - mostrarN) + ")</button>" : "");
      // no fim: as criaturas sem spawn conhecido (só a busca e os filtros de Delivery Task, dificuldade e classe valem para elas)
      var sem = SEM_LISTA.filter(function (k) {
        var c = k.c;
        if (busca && T.nome(c).toLowerCase().indexOf(busca) === -1) return false;
        if (f.tarefas.length && !k.tarefas.some(function (t) { return f.tarefas.indexOf(t) !== -1; })) return false;
        if (f.difs.length && f.difs.indexOf(c.dificuldade) === -1) return false;
        if (f.classe && (c.classe || "Outras") !== f.classe) return false;
        if (f.situacao === "faltando" && comp[c.nome]) return false;
        if (f.situacao === "completas" && !comp[c.nome]) return false;
        return !f.conta.length;
      });
      // escolhendo a próxima criatura do grupo, as sem spawn não entram (não têm o que mostrar junto)
      if (sem.length && !escolhendo) h += '<button type="button" class="bt-filtros bt-sem" aria-expanded="' + (f.semAberto || !!busca) + '"><span class="seta-bt' + (f.semAberto || busca ? " aberta" : "") + '"></span>' +
        "Sem spawn no mapa (" + sem.length + ")</button>" +
        (f.semAberto || busca ? '<p class="ctrl-dica">Criaturas do bestiário que as fontes de spawns não têm (área nova, quest, raid ou evento). Clique para ver o local pela TibiaWiki.</p>' +
          '<ul class="lista-m">' + sem.map(linhaSem).join("") + "</ul>" : "");
      return h;
  }

  /* ---------------- eventos ---------------- */
  raiz.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b || !raiz.contains(b) || b.closest(".leaflet-control")) return;
    if (b.classList.contains("aba-m")) {
      f.aba = b.getAttribute("data-aba"); sel.criatura = null; sel.item = null; sel.sem = null; sel.grupo = null; escolhendo = false; mostrarN = 80;
      location.replace("#"); salvarFiltro(); desenhar(); renderPainel(); painel.scrollTop = 0; return;
    }
    if (b.classList.contains("estrela")) {
      var lista = b.getAttribute("data-tipo") === "item" ? minhas.itens : minhas.criaturas, n = b.getAttribute("data-nome"), i = lista.indexOf(n);
      if (i === -1) lista.push(n); else lista.splice(i, 1);
      salvarMinhas(); renderPainel(); if (f.aba === "minhas") desenhar(); return;
    }
    if (b.hasAttribute("data-sem")) { selecionarSem(SEM_NOME[b.getAttribute("data-sem")]); painel.scrollTop = 0; return; }
    if (b.hasAttribute("data-aprox")) {
      var ai = 3 * +b.getAttribute("data-aprox"), pk = sel.sem.p;
      irPara([pk[ai], pk[ai + 1], pk[ai + 2]]); renderPainel(); return;
    }
    if (b.classList.contains("bt-sem")) { f.semAberto = !f.semAberto; salvarFiltro(); renderPainel(); return; }
    if (b.hasAttribute("data-criatura")) {
      var kc = POR_NOME[b.getAttribute("data-criatura")];
      if (escolhendo) {
        if (sel.grupo.indexOf(kc) === -1 && sel.grupo.length < CORES.length) sel.grupo.push(kc);
        escolhendo = false; buscaEl.value = ""; busca = ""; atualizarGrupo(true); return;
      }
      selecionarCriatura(kc); painel.scrollTop = 0; return;
    }
    if (b.hasAttribute("data-item")) {
      var nome = b.getAttribute("data-item");
      selecionarItem(ITENS.filter(function (x) { return x.nome === nome; })[0]); painel.scrollTop = 0; return;
    }
    if (b.hasAttribute("data-aba-c")) { abaCriatura = b.getAttribute("data-aba-c"); renderPainel(); return; }
    if (b.hasAttribute("data-andar")) { trocarAndar(+b.getAttribute("data-andar")); renderPainel(); return; }
    if (b.hasAttribute("data-spot")) {
      var si = +b.getAttribute("data-spot");
      localAberto = localAberto === si ? -1 : si;
      location.replace("#c=" + encodeURIComponent(sel.criatura.nome) + (localAberto === si ? "&spot=" + (si + 1) : ""));
      irPara(sel.criatura.spots[si]); renderPainel(); return;
    }
    if (b.hasAttribute("data-link")) { copiarLink(b, linkSpot(sel.criatura, +b.getAttribute("data-link"))); return; }
    // várias criaturas juntas
    if (b.classList.contains("bt-juntar")) {
      sel.grupo = [sel.criatura]; sel.criatura = null; escolhendo = true; f.aba = "monstros"; mostrarN = 80;
      location.replace(hashGrupo()); desenhar(); renderPainel(); painel.scrollTop = 0; return;
    }
    if (b.classList.contains("bt-add-grupo")) { escolhendo = true; mostrarN = 80; renderPainel(); painel.scrollTop = 0; return; }
    if (b.classList.contains("bt-cancelar-escolha")) { escolhendo = false; if (sel.grupo.length === 1) desfazerGrupo(); else renderPainel(); return; }
    if (b.hasAttribute("data-tirar")) {
      var ti = sel.grupo.indexOf(POR_NOME[b.getAttribute("data-tirar")]);
      if (ti !== -1) sel.grupo.splice(ti, 1);
      if (sel.grupo.length === 1) desfazerGrupo(); else atualizarGrupo(false);
      return;
    }
    if (b.hasAttribute("data-comum")) { irPara(lugaresComuns()[+b.getAttribute("data-comum")].s, 2); return; }
    if (b.hasAttribute("data-spot-andar")) {
      var pa = b.getAttribute("data-spot-andar").split(":"), sp = sel.criatura.spots[+pa[0]];
      trocarAndar(+pa[1]); mapa.setView(ll(sp[0], sp[1]), Math.max(mapa.getZoom(), 1)); renderPainel(); return;
    }
    if (b.classList.contains("chip-m") && b.hasAttribute("data-grupo")) {
      var g = b.getAttribute("data-grupo"), v = b.getAttribute("data-valor"), j = f[g].indexOf(v);
      if (j === -1) f[g].push(v); else f[g].splice(j, 1);
    } else if (b.classList.contains("bt-filtros")) f.filtrosAbertos = !f.filtrosAbertos;
    else if (b.classList.contains("bt-limpar-m")) f = Object.assign(padrao(), { aba: f.aba });
    else if (b.classList.contains("bt-voltar")) { voltar(); return; }
    else if (b.classList.contains("bt-mais-m")) { mostrarN += 80; renderPainel(); return; }
    else if (b.classList.contains("bt-limpar-minhas")) { if (window.confirm("Tirar todas as criaturas e itens de Minhas?")) { minhas = { criaturas: [], itens: [] }; salvarMinhas(); } }
    else if (b.classList.contains("bt-tela-cheia")) { telaCheia(!box.classList.contains("tela-cheia")); return; }
    else return;
    mostrarN = 80; salvarFiltro(); desenhar(); renderPainel();
  });
  raiz.addEventListener("change", function (e) {
    var campo = e.target.getAttribute("data-campo");
    if (!campo) return;
    f[campo] = e.target.value; mostrarN = 80;
    salvarFiltro(); desenhar(); renderPainel();
  });
  buscaEl.addEventListener("input", function () {
    busca = buscaEl.value.trim().toLowerCase();
    // escolhendo a próxima criatura do grupo, a busca só filtra a lista
    if (!escolhendo && (sel.criatura || sel.item || sel.sem || sel.grupo)) { sel.criatura = null; sel.item = null; sel.sem = null; sel.grupo = null; location.replace("#"); }
    if (f.aba === "minhas") f.aba = "monstros";
    mostrarN = 80; desenhar(); renderPainel();
  });

  function telaCheia(on) {
    box.classList.toggle("tela-cheia", on);
    document.body.classList.toggle("sem-rolagem", on);
    raiz.querySelector(".bt-tela-cheia").textContent = on ? "Sair da tela cheia" : "Tela cheia";
    ajustarTamanho();
    setTimeout(function () { mapa.invalidateSize(); desenharSpots(); }, 50);
  }

  /* ---------------- início: #c=Criatura ou #i=Item abre direto ---------------- */
  trocarAndar(ANDAR_TERREO);
  // #c=Criatura&spot=N abre num spawn; #g=A,B,C abre várias criaturas juntas
  var cru = location.hash.slice(1), partes = cru.split("&"), h = decodeURIComponent(partes[0] || "");
  var spotN = 0;
  partes.slice(1).forEach(function (p) { var m = /^spot=(\d+)$/.exec(p); if (m) spotN = +m[1]; });
  var doGrupo = cru.indexOf("g=") === 0 ? partes[0].slice(2).split(",").map(function (n) { return POR_NOME[decodeURIComponent(n)]; }).filter(Boolean) : [];
  if (doGrupo.length > 1) { f.aba = "monstros"; sel.grupo = doGrupo.slice(0, CORES.length); atualizarGrupo(true); }
  else if (doGrupo.length === 1) { f.aba = "monstros"; selecionarCriatura(doGrupo[0]); }
  else if (h.indexOf("c=") === 0 && POR_NOME[h.slice(2)]) {
    var kh = POR_NOME[h.slice(2)];
    f.aba = "monstros"; selecionarCriatura(kh);
    if (spotN >= 1 && spotN <= kh.spots.length) {
      localAberto = spotN - 1;
      location.replace("#c=" + encodeURIComponent(kh.nome) + "&spot=" + spotN);
      irPara(kh.spots[spotN - 1], 2); renderPainel();
    }
  }
  else if ((h.indexOf("c=") === 0 || h.indexOf("s=") === 0) && SEM_NOME[h.slice(2)]) { f.aba = "monstros"; selecionarSem(SEM_NOME[h.slice(2)]); }
  else if (h.indexOf("i=") === 0) {
    var it = ITENS.filter(function (x) { return x.nome === h.slice(2); })[0];
    if (it) { f.aba = "monstros"; selecionarItem(it); } else renderPainel();
  } else renderPainel();
})();
