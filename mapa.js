/* Página Map: mapa interativo do Tibia com os spawns das criaturas do bestiário.
   Mapa: img/mapa/floor-NN.png (1 pixel = 1 sqm, projeto tibiamaps). Spawns: mapa-spawns.js (gerar_mapa.py).
   Abas: Monstros (filtros como Delivery Task, HP, quantidade de spawns), Itens de Tarefa (quem dropa cada item
   das Delivery Tasks) e Minhas (criaturas e itens marcados com estrela, salvos por personagem). */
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
  var ANDAR_TERREO = 7;

  /* ---------------- dados ---------------- */
  // só criaturas do bestiário que têm spawn no mapa
  var CRIATURAS = T.lista.filter(function (c) { return SP[c.nome]; }).map(function (c) {
    var s = SP[c.nome];
    // free: tem pelo menos um local de free account; premium: só em área premium; null: não se sabe (dados do Canary)
    var conta = s.s.some(function (x) { return x[6] === 0; }) ? "free" : s.s.some(function (x) { return x[6] === 1; }) ? "premium" : null;
    return { c: c, nome: c.nome, total: s.p.length / 3, spots: s.s, hp: T.hp(c), xp: T.xp(c), xph: T.xpPorHp(c), tarefas: T.tarefas(c), conta: conta };
  });
  var POR_NOME = {};
  CRIATURAS.forEach(function (k) { POR_NOME[k.nome] = k; });
  ITENS.forEach(function (it) {
    it.criaturas = (it.drop || []).map(function (n) { var c = T.achar(n); return c && POR_NOME[c.nome]; }).filter(Boolean);
  });

  var FAIXAS_SPAWN = [["1-20", 1, 20], ["21-50", 21, 50], ["51-100", 51, 100], ["100+", 101, 1e9]];
  var FAIXAS_HP = [["Low", 0, 999, "até 999"], ["Medium", 1000, 4999, "1.000 a 4.999"], ["High", 5000, 14999, "5.000 a 14.999"], ["Very High", 15000, 1e12, "15.000 ou mais"]];
  var ORDENS = [["spawns-desc", "Mais spawns"], ["spawns-asc", "Menos spawns"], ["xphp-desc", "Melhor XP/HP"], ["hp-asc", "Menor HP"], ["hp-desc", "Maior HP"], ["nome", "Nome A-Z"]];

  var PADRAO = { aba: "monstros", spawns: [], hp: [], tarefas: [], difs: [], conta: [], classe: "", situacao: "", ordem: "spawns-desc", filtrosAbertos: true, cat: "" };
  var f = Object.assign({}, PADRAO, T.ler("mapaFiltro", {}));
  var minhas = Object.assign({ criaturas: [], itens: [] }, T.ler("mapaMinhas", {}));
  var busca = "";
  var sel = { criatura: null, item: null };
  var andar = ANDAR_TERREO;

  function salvarFiltro() { T.guardar("mapaFiltro", f); }
  function salvarMinhas() { T.guardar("mapaMinhas", minhas); }
  function completos() { return T.ler("bestiarioCompletos", {}); }

  function passa(k, comp) {
    var c = k.c;
    if (busca && T.nome(c).toLowerCase().indexOf(busca) === -1) return false;
    if (f.spawns.length && !FAIXAS_SPAWN.some(function (x) { return f.spawns.indexOf(x[0]) !== -1 && k.total >= x[1] && k.total <= x[2]; })) return false;
    if (f.hp.length && !FAIXAS_HP.some(function (x) { return f.hp.indexOf(x[0]) !== -1 && k.hp != null && k.hp >= x[1] && k.hp <= x[2]; })) return false;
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
      "xphp-desc": function (a, b) { return (b.xph || 0) - (a.xph || 0); },
      "hp-asc": function (a, b) { return (a.hp == null ? 1e12 : a.hp) - (b.hp == null ? 1e12 : b.hp); },
      "hp-desc": function (a, b) { return (b.hp || 0) - (a.hp || 0); },
      "nome": function () { return 0; }
    }[o] || function () { return 0; };
    return lista.slice().sort(function (a, b) { return fn(a, b) || T.nome(a.c).localeCompare(T.nome(b.c)); });
  }

  // criaturas cujos spots aparecem no mapa agora
  function criaturasNoMapa() {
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
    if (f.aba === "itens") return [];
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
            '<button type="button" class="seg aba-m" data-aba="itens">Itens de Tarefa</button>' +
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
  mapa.setView(ll(32369 - M.x0, 32241 - M.y0), 0);   // Thais
  // a coluna do mapa muda de largura depois que o resto da página carrega (quadros laterais, fontes): sem avisar o Leaflet,
  // ele continua achando o tamanho antigo e os ícones saem do lugar ao arrastar
  if (window.ResizeObserver) new ResizeObserver(function () { mapa.invalidateSize({ pan: false }); }).observe(document.getElementById("mapa"));
  window.addEventListener("load", function () {
    mapa.invalidateSize({ pan: false });
    // a janela do mapa tem a altura da tela (style.css): ao abrir a página, rola até ela para vê-la inteira.
    // Não rola se a pessoa já tiver rolado, nem na tela estreita (lá o mapa fica embaixo da lista)
    if (window.scrollY === 0 && window.innerWidth > 820) {
      var topo = document.getElementById("mapa-box").getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, Math.max(0, topo - 4));
    }
  });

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

  function iconeSprite(k, n, ativo) {
    return L.divIcon({
      className: "spot-ic" + (ativo ? " ativo" : "") + (n > 1 ? "" : " solo"),
      iconSize: [34, 34], iconAnchor: [17, 17],
      html: T.sprite(k.c, 32) + (n > 1 ? '<span class="spot-n">' + milhar(n) + "</span>" : "")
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
    var selecionado = !!(sel.criatura || sel.item || f.aba === "minhas");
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

  // cada spawn da criatura escolhida, como ponto, no andar atual
  function desenharPontos() {
    camadaPontos.clearLayers();
    var k = sel.criatura;
    if (!k || mapa.getZoom() >= 1) return;     // de perto os grupos já se desfazem e cada spawn aparece
    var p = SP[k.nome].p;
    for (var i = 0; i < p.length; i += 3) {
      if (p[i + 2] !== andar) continue;
      camadaPontos.addLayer(L.circleMarker(ll(p[i], p[i + 1]), { radius: 4, weight: 1, color: "#000", fillColor: "#ff3b2f", fillOpacity: 0.9, interactive: false }));
    }
  }
  function desenhar() { desenharSpots(); desenharPontos(); }

  /* ---------------- seleção ---------------- */
  function irPara(s) {
    if (andar !== s[2]) trocarAndar(s[2]);
    mapa.setView(ll(s[0], s[1]), Math.max(mapa.getZoom(), 1));
  }
  function selecionarCriatura(k, centralizar) {
    if (sel.criatura !== k) { abaCriatura = "locais"; localAberto = -1; }
    sel.criatura = k;
    if (centralizar !== false && k.spots.length) irPara(k.spots[0]);
    location.replace("#c=" + encodeURIComponent(k.nome));
    desenhar();
    renderPainel();
  }
  function selecionarItem(it) {
    sel.item = it; sel.criatura = null;
    // vai para o maior spot entre as criaturas que dropam (muitos ficam no subsolo)
    var melhor = null;
    it.criaturas.forEach(function (k) { if (k.spots[0] && (!melhor || k.spots[0][3] > melhor[3])) melhor = k.spots[0]; });
    if (melhor) irPara(melhor);
    location.replace("#i=" + encodeURIComponent(it.nome));
    desenhar();
    renderPainel();
  }
  function voltar() {
    if (sel.criatura && sel.item) sel.criatura = null;
    else { sel.criatura = null; sel.item = null; }
    location.replace("#");
    desenhar();
    renderPainel();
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
        '<div class="mf-grupo"><span class="mf-rot">Contagem de spawns</span>' + FAIXAS_SPAWN.map(function (x) { return chip("spawns", x[0], x[0]); }).join("") + "</div>" +
        '<div class="mf-grupo"><span class="mf-rot">Faixa de HP</span>' + FAIXAS_HP.map(function (x) { return chip("hp", x[0], x[0], "HP " + x[3]); }).join("") + "</div>" +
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
          '<span class="ml-txt"><b>' + esc(nomeLocal(sp)) + cristal(sp) + '</b><small><span class="ml-rot">Andar</span> ' + andaresTxt + "</small></span>" +
          '<span class="ml-mobs">' + milhar(sp[3]) + "<small>mobs</small></span>" +
          (linhas.length > 1 ? '<span class="ml-seta" aria-hidden="true"></span>' : "") + "</button>" +
          (aberto && linhas.length > 1 ? '<div class="ml-andares">' + linhas.map(function (l) {
            return '<button type="button" class="ml-andar' + (l[0] === andar ? " ativo" : "") + '" data-spot-andar="' + i + ":" + l[0] + '"><span>' + nomeAndar(l[0]) + "</span><span>" +
              milhar(l[1]) + (l[1] === 1 ? " mob" : " mobs") + "</span></button>";
          }).join("") + "</div>" : "") + "</li>";
      }).join("") + "</ol>" +
      '<p class="ctrl-dica"><span class="cristal free"></span> free account · <span class="cristal premium"></span> premium account. ' +
      "Clique num local para ir até ele e ver os monstros por andar.</p>";
    }
    // cabeçalho compacto (uma linha de nome e uma de números) para sobrar espaço para a lista de locais
    var num = function (v, rot) { return '<span><b>' + v + "</b> " + rot + "</span>"; };
    return '<div class="mc-cab compacto"><button type="button" class="bt-voltar" title="Voltar" aria-label="Voltar">‹</button>' + T.sprite(c, 32) +
        '<div class="mc-cab-txt"><div class="mc-linha1"><b class="mc-nome">' + esc(T.nome(c)) + "</b>" + estrela("criatura", k.nome) +
          k.tarefas.map(function (t) { return T.badgeTarefa(t, true); }).join("") + "</div>" +
        '<div class="mc-num">' + num(k.hp != null ? milhar(k.hp) : "?", "HP") + num(k.xp != null ? milhar(k.xp) : "?", "XP") +
          num(k.xph != null ? k.xph.toFixed(2).replace(".", ",") : "—", "XP/HP") + num(milhar(k.total), "spawns") + "</div></div></div>" +
      '<div class="mapa-abas mc-abas">' + [["locais", "Locais (" + ls.length + ")"], ["loot", "Loot (" + its.length + ")"], ["status", "Status"]].map(function (a) {
        return '<button type="button" class="seg aba-c' + (abaCriatura === a[0] ? " ativo" : "") + '" data-aba-c="' + a[0] + '">' + a[1] + "</button>";
      }).join("") + "</div>" + corpo;
  }

  function painelItem(it) {
    var lista = it.criaturas.slice().sort(function (a, b) { return b.total - a.total; });
    var sem = (it.drop || []).filter(function (n) { var c = T.achar(n); return !(c && POR_NOME[c.nome]); });
    return '<div class="mc-cab compacto"><button type="button" class="bt-voltar" title="Voltar" aria-label="Voltar">‹</button>' +
        '<span class="lm-item"><img src="' + esc(T.imgItem(it)) + '" alt=""></span>' +
        '<div class="mc-cab-txt"><div class="mc-linha1"><b class="mc-nome">' + esc(it.nome) + "</b>" + estrela("item", it.nome) + "</div>" +
        '<div class="mc-num"><span>' + esc(it.cat) + "</span><span>pede <b>" + it.min + "–" + it.max + "</b></span>" +
        (it.npc ? "<span>NPC <b>" + milhar(it.npc) + "</b> gp</span>" : "") + "</div></div></div>" +
      '<div class="mc-sec">Criaturas que dropam (' + lista.length + ")</div>" +
      (lista.length ? '<ul class="lista-m">' + lista.map(function (k) { return linhaCriatura(k); }).join("") + "</ul>" : '<p class="vazio-cel">Nenhuma criatura com spawn no mapa.</p>') +
      (sem.length ? '<p class="ctrl-dica">Também dropam (sem spawn no mapa): ' + esc(sem.join(", ")) + ".</p>" : "");
  }

  var mostrarN = 80;
  function renderPainel() {
    raiz.querySelectorAll(".aba-m").forEach(function (b) { b.classList.toggle("ativo", b.getAttribute("data-aba") === f.aba); });
    var h;
    if (sel.criatura) h = painelCriatura(sel.criatura);
    else if (sel.item) h = painelItem(sel.item);
    else if (f.aba === "itens") {
      var cats = Array.from(new Set(ITENS.map(function (i) { return i.cat; })));
      var its = ITENS.filter(function (i) { return (!f.cat || i.cat === f.cat) && (!busca || i.nome.toLowerCase().indexOf(busca) !== -1 ||
        i.criaturas.some(function (k) { return T.nome(k.c).toLowerCase().indexOf(busca) !== -1; })); })
        .sort(function (a, b) { return a.nome.localeCompare(b.nome); });
      h = '<p class="ctrl-dica">Itens pedidos nas Delivery Tasks (TibiaWiki). Clique para ver quem dropa e onde.</p>' +
        '<div class="mf-grupo"><label class="mf-rot" for="mf-cat">Tipo</label><select id="mf-cat" data-campo="cat"><option value="">Todos</option>' +
        cats.map(function (c) { return "<option" + (c === f.cat ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("") + "</select></div>" +
        '<div class="mf-conta">' + its.length + " itens</div>" +
        '<ul class="lista-m">' + its.slice(0, mostrarN).map(linhaItem).join("") + "</ul>" +
        (its.length > mostrarN ? '<button type="button" class="botao-sec bt-mais-m">Mostrar mais</button>' : "");
    } else if (f.aba === "minhas") {
      var cs = minhas.criaturas.map(function (n) { return POR_NOME[n]; }).filter(Boolean);
      var is = minhas.itens.map(function (n) { return ITENS.filter(function (x) { return x.nome === n; })[0]; }).filter(Boolean);
      h = '<p class="ctrl-dica">Marque ☆ nas criaturas e itens das suas tasks da semana. O mapa mostra só eles. Fica salvo por personagem.</p>' +
        (cs.length || is.length ? "" : '<p class="vazio-cel">Nada marcado ainda.</p>') +
        (cs.length ? '<div class="mc-sec">Criaturas</div><ul class="lista-m">' + cs.map(function (k) { return linhaCriatura(k); }).join("") + "</ul>" : "") +
        (is.length ? '<div class="mc-sec">Itens</div><ul class="lista-m">' + is.map(linhaItem).join("") + "</ul>" : "") +
        (cs.length || is.length ? '<button type="button" class="botao-sec bt-limpar-minhas">Limpar Minhas</button>' : "");
    } else {
      var comp = completos();
      var lista = ordenar(CRIATURAS.filter(function (k) { return passa(k, comp); }));
      h = filtros() + '<div class="mf-conta">' + lista.length + " monstros</div>" +
        '<ul class="lista-m">' + lista.slice(0, mostrarN).map(function (k) { return linhaCriatura(k); }).join("") + "</ul>" +
        (lista.length > mostrarN ? '<button type="button" class="botao-sec bt-mais-m">Mostrar mais (' + (lista.length - mostrarN) + ")</button>" : "");
    }
    painel.innerHTML = h;
  }

  /* ---------------- eventos ---------------- */
  raiz.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b || !raiz.contains(b) || b.closest(".leaflet-control")) return;
    if (b.classList.contains("aba-m")) {
      f.aba = b.getAttribute("data-aba"); sel.criatura = null; sel.item = null; mostrarN = 80;
      location.replace("#"); salvarFiltro(); desenhar(); renderPainel(); painel.scrollTop = 0; return;
    }
    if (b.classList.contains("estrela")) {
      var lista = b.getAttribute("data-tipo") === "item" ? minhas.itens : minhas.criaturas, n = b.getAttribute("data-nome"), i = lista.indexOf(n);
      if (i === -1) lista.push(n); else lista.splice(i, 1);
      salvarMinhas(); renderPainel(); if (f.aba === "minhas") desenhar(); return;
    }
    if (b.hasAttribute("data-criatura")) { selecionarCriatura(POR_NOME[b.getAttribute("data-criatura")]); painel.scrollTop = 0; return; }
    if (b.hasAttribute("data-item")) {
      var nome = b.getAttribute("data-item");
      selecionarItem(ITENS.filter(function (x) { return x.nome === nome; })[0]); painel.scrollTop = 0; return;
    }
    if (b.hasAttribute("data-aba-c")) { abaCriatura = b.getAttribute("data-aba-c"); renderPainel(); return; }
    if (b.hasAttribute("data-andar")) { trocarAndar(+b.getAttribute("data-andar")); renderPainel(); return; }
    if (b.hasAttribute("data-spot")) {
      var si = +b.getAttribute("data-spot");
      localAberto = localAberto === si && (sel.criatura.spots[si][8] || []).length > 2 ? -1 : si;
      irPara(sel.criatura.spots[si]); renderPainel(); return;
    }
    if (b.hasAttribute("data-spot-andar")) {
      var pa = b.getAttribute("data-spot-andar").split(":"), sp = sel.criatura.spots[+pa[0]];
      trocarAndar(+pa[1]); mapa.setView(ll(sp[0], sp[1]), Math.max(mapa.getZoom(), 1)); renderPainel(); return;
    }
    if (b.classList.contains("chip-m") && b.hasAttribute("data-grupo")) {
      var g = b.getAttribute("data-grupo"), v = b.getAttribute("data-valor"), j = f[g].indexOf(v);
      if (j === -1) f[g].push(v); else f[g].splice(j, 1);
    } else if (b.classList.contains("bt-filtros")) f.filtrosAbertos = !f.filtrosAbertos;
    else if (b.classList.contains("bt-limpar-m")) f = Object.assign({}, PADRAO, { aba: f.aba });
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
    if (sel.criatura || sel.item) { sel.criatura = null; sel.item = null; location.replace("#"); }
    if (f.aba === "minhas") f.aba = "monstros";
    mostrarN = 80; desenhar(); renderPainel();
  });

  function telaCheia(on) {
    box.classList.toggle("tela-cheia", on);
    document.body.classList.toggle("sem-rolagem", on);
    raiz.querySelector(".bt-tela-cheia").textContent = on ? "Sair da tela cheia" : "Tela cheia";
    setTimeout(function () { mapa.invalidateSize(); desenharSpots(); }, 50);
  }

  /* ---------------- início: #c=Criatura ou #i=Item abre direto ---------------- */
  trocarAndar(ANDAR_TERREO);
  var h = decodeURIComponent(location.hash.slice(1));
  if (h.indexOf("c=") === 0 && POR_NOME[h.slice(2)]) { f.aba = "monstros"; selecionarCriatura(POR_NOME[h.slice(2)]); }
  else if (h.indexOf("i=") === 0) {
    var it = ITENS.filter(function (x) { return x.nome === h.slice(2); })[0];
    if (it) { f.aba = "itens"; selecionarItem(it); } else renderPainel();
  } else renderPainel();
})();
