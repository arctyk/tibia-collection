/* Filtro avançado de criaturas (página do Bestiary).
   O usuário monta o filtro como quiser: Delivery Task, dificuldade, classe, ocorrência, faixa de HP e XP,
   fraqueza a um elemento, situação no bestiário; e ordena por HP, XP, XP/HP etc.
   O bloco vive num elemento próprio que o bestiario.js coloca de volta no lugar a cada render
   (window.TCFiltro.montar), então o que foi digitado não se perde. */
(function () {
  "use strict";

  var T = window.TCCriaturas;
  if (!T) return;
  var esc = T.esc, milhar = T.milhar;
  var CHAVE = "filtroCriaturas", POR_PAGINA = 50;

  var PADRAO = { tarefas: [], difs: [], classe: "", raridades: [], hpMin: "", hpMax: "", xpMin: "", xpMax: "",
    fraco: "", situacao: "", busca: "", ordem: "hp-asc", aberto: false, soCore: false };
  var f = Object.assign({}, PADRAO, T.ler(CHAVE, {}));
  var mostrar = POR_PAGINA;

  var CLASSES = Array.from(new Set(T.lista.map(function (c) { return c.classe || "Outras"; }))).sort();
  var ORDENS = [
    ["hp-asc", "Menor HP"], ["hp-desc", "Maior HP"], ["xp-desc", "Maior XP"], ["xphp-desc", "Melhor XP/HP"],
    ["nome", "Nome (A-Z)"], ["pontos-desc", "Mais charm points"], ["kills-asc", "Menos kills para completar"], ["kills-desc", "Mais kills para completar"], ["fraco-desc", "Maior fraqueza ao elemento"]
  ];
  // atalhos prontos (o exemplo clássico: Delivery Task Master, do menor HP para o maior)
  var ATALHOS = [
    ["Master por HP", { tarefas: ["Master"], ordem: "hp-asc" }],
    ["Expert por HP", { tarefas: ["Expert"], ordem: "hp-asc" }],
    ["Adept por HP", { tarefas: ["Adept"], ordem: "hp-asc" }],
    ["Beginner por HP", { tarefas: ["Beginner"], ordem: "hp-asc" }],
    ["Melhor XP/HP", { ordem: "xphp-desc", hpMin: "1000" }],
    ["Faltando, menos kills", { situacao: "faltando", ordem: "kills-asc" }]
  ];

  var el = document.createElement("div");
  el.id = "filtro";
  el.className = "Box secao-separada";

  function salvar() { T.guardar(CHAVE, f); }
  function completos() { return T.ler("bestiarioCompletos", {}); }
  // kills que faltam para completar: o total do bestiário menos as que você anotou na lista (0 se já completou;
  // null se a TibiaWiki não tem o total)
  function faltam(c, comp) {
    if (!c.kills) return null;
    if (comp[c.nome]) return 0;
    var tem = T.ler("bestiarioKills", {})[c.nome] || 0;
    return Math.max(c.kills - Math.min(tem, c.kills), 0);
  }
  function idxElemento(id) { for (var i = 0; i < T.ELEMENTOS.length; i++) if (T.ELEMENTOS[i].id === id) return i; return -1; }
  function modFraco(c) { var e = T.elementos(c), i = idxElemento(f.fraco); return e && i >= 0 ? e[i] : null; }

  function passa(c, comp) {
    if (f.tarefas.length && !T.tarefas(c).some(function (t) { return f.tarefas.indexOf(t) !== -1; })) return false;
    if (f.difs.length && f.difs.indexOf(c.dificuldade) === -1) return false;
    if (f.classe && (c.classe || "Outras") !== f.classe) return false;
    if (f.raridades.length && f.raridades.indexOf(c.raridade) === -1) return false;
    var hp = T.hp(c), xp = T.xp(c);
    if (f.hpMin !== "" && (hp == null || hp < +f.hpMin)) return false;
    if (f.hpMax !== "" && (hp == null || hp > +f.hpMax)) return false;
    if (f.xpMin !== "" && (xp == null || xp < +f.xpMin)) return false;
    if (f.xpMax !== "" && (xp == null || xp > +f.xpMax)) return false;
    if (f.fraco) { var m = modFraco(c); if (m == null || m <= 100) return false; }
    if (f.situacao === "faltando" && comp[c.nome]) return false;
    if (f.situacao === "completas" && !comp[c.nome]) return false;
    if (f.soCore && !c.soulCore) return false;
    if (f.busca) {
      var b = f.busca.toLowerCase();
      if ((T.nome(c) + " " + (c.respawn || "") + " " + (c.locais || "")).toLowerCase().indexOf(b) === -1) return false;
    }
    return true;
  }

  function ordenar(lista) {
    var o = f.ordem, chave, dir = 1, comp = completos();
    if (o === "hp-asc") chave = function (c) { var v = T.hp(c); return v == null ? 1e12 : v; };
    else if (o === "hp-desc") { chave = function (c) { var v = T.hp(c); return v == null ? -1 : v; }; dir = -1; }
    else if (o === "xp-desc") { chave = function (c) { var v = T.xp(c); return v == null ? -1 : v; }; dir = -1; }
    else if (o === "xphp-desc") { chave = function (c) { var v = T.xpPorHp(c); return v == null ? -1 : v; }; dir = -1; }
    else if (o === "pontos-desc") { chave = function (c) { return c.pontos || 0; }; dir = -1; }
    // as completas (0) e as sem total ficam no fim nos dois sentidos
    else if (o === "kills-asc") chave = function (c) { var v = faltam(c, comp); return v == null ? 1e12 : v === 0 ? 1e11 : v; };
    else if (o === "kills-desc") { chave = function (c) { var v = faltam(c, comp); return v == null ? -2 : v === 0 ? -1 : v; }; dir = -1; }
    else if (o === "fraco-desc") { chave = function (c) { var v = modFraco(c); return v == null ? -1 : v; }; dir = -1; }
    else chave = function (c) { return T.nome(c); };
    return lista.slice().sort(function (a, b) {
      var x = chave(a), y = chave(b);
      var r = typeof x === "string" ? x.localeCompare(y) : x - y;
      return r * dir || T.nome(a).localeCompare(T.nome(b));
    });
  }

  function chip(grupo, valor, rotulo, ativo, titulo) {
    return '<button type="button" class="seg chip-f' + (ativo ? " ativo" : "") + '" data-grupo="' + grupo + '" data-valor="' + esc(valor) + '"' +
      (titulo ? ' title="' + esc(titulo) + '"' : "") + ">" + rotulo + "</button>";
  }

  function controles() {
    var tarefas = T.TAREFAS.map(function (t) { return chip("tarefas", t, t, f.tarefas.indexOf(t) !== -1, T.TAREFA_INFO[t]); }).join("");
    var difs = T.DIFS.filter(function (d) { return d !== "Unknown"; }).map(function (d) { return chip("difs", d, T.DIF_PT[d], f.difs.indexOf(d) !== -1); }).join("");
    var rars = T.RARIDADES.map(function (r) { return chip("raridades", r, T.RARIDADE_PT[r], f.raridades.indexOf(r) !== -1); }).join("");
    function sel(id, opcoes, atual) {
      return '<select data-campo="' + id + '">' + opcoes.map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(atual) ? " selected" : "") + ">" + esc(o[1]) + "</option>";
      }).join("") + "</select>";
    }
    function faixa(campoMin, campoMax) {
      return '<input type="number" min="0" inputmode="numeric" class="num-f" data-campo="' + campoMin + '" value="' + esc(f[campoMin]) + '" placeholder="mín.">' +
        ' a <input type="number" min="0" inputmode="numeric" class="num-f" data-campo="' + campoMax + '" value="' + esc(f[campoMax]) + '" placeholder="máx.">';
    }
    return '<div class="filtro-grade">' +
      '<div class="filtro-linha"><span class="ctrl-rotulo">Delivery Task:</span>' + tarefas + "</div>" +
      '<div class="filtro-linha"><span class="ctrl-rotulo">Dificuldade:</span>' + difs + "</div>" +
      '<div class="filtro-linha"><span class="ctrl-rotulo">Ocorrência:</span>' + rars + "</div>" +
      '<div class="filtro-linha controles">' +
        '<label class="ctrl"><span class="ctrl-rotulo">Classe:</span>' + sel("classe", [["", "Todas"]].concat(CLASSES.map(function (c) { return [c, c]; })), f.classe) + "</label>" +
        '<label class="ctrl"><span class="ctrl-rotulo">HP:</span>' + faixa("hpMin", "hpMax") + "</label>" +
        '<label class="ctrl"><span class="ctrl-rotulo">XP:</span>' + faixa("xpMin", "xpMax") + "</label>" +
      "</div>" +
      '<div class="filtro-linha controles">' +
        '<label class="ctrl"><span class="ctrl-rotulo">Fraca a:</span>' + sel("fraco", [["", "Qualquer elemento"]].concat(T.ELEMENTOS.map(function (e) { return [e.id, e.nome]; })), f.fraco) + "</label>" +
        '<label class="ctrl"><span class="ctrl-rotulo">Situação:</span>' + sel("situacao", [["", "Todas"], ["faltando", "Não completas"], ["completas", "Completas"]], f.situacao) + "</label>" +
        '<label class="ctrl"><input type="checkbox" data-campo="soCore"' + (f.soCore ? " checked" : "") + "> Só com Soul Core</label>" +
        '<label class="ctrl"><span class="ctrl-rotulo">Nome ou local:</span><input type="search" class="txt-f" data-campo="busca" value="' + esc(f.busca) + '" placeholder="ex.: Issavi"></label>' +
      "</div>" +
      '<div class="filtro-linha controles">' +
        '<label class="ctrl"><span class="ctrl-rotulo">Ordenar por:</span>' + sel("ordem", ORDENS, f.ordem) + "</label>" +
        '<span class="ctrl-rotulo">Atalhos:</span>' + ATALHOS.map(function (a, i) { return '<button type="button" class="botao-sec bt-atalho" data-atalho="' + i + '">' + esc(a[0]) + "</button>"; }).join("") +
        '<button type="button" class="botao-sec bt-limpar-f">Limpar filtro</button>' +
      "</div>" +
      '<p class="ctrl-dica">Delivery Task: as criaturas pedidas em cada nível do Task Board seguem a dificuldade do bestiário ' +
        "(Beginner: fáceis · Adept: fáceis e médias · Expert: médias e difíceis · Master: difíceis e desafiadoras). " +
        "Marque mais de uma opção no mesmo grupo para somar. Fraqueza: dano recebido acima de 100% (TibiaWiki).</p>" +
      "</div>";
  }

  function tabelaResultados(lista, comp) {
    if (!lista.length) return '<p class="vazio-cel">Nenhuma criatura passa nesse filtro.</p>';
    var corpo = lista.slice(0, mostrar).map(function (c, i) {
      var feito = !!comp[c.nome], hp = T.hp(c), xp = T.xp(c);
      return '<tr class="' + (i % 2 ? "Even" : "Odd") + (feito ? " feito" : "") + '">' +
        '<td class="col-pos">' + (i + 1) + "</td>" +
        '<td class="col-nome"><div class="nome-cel">' + T.sprite(c, 36) + '<div class="nome-txt"><a href="' + esc(T.wiki(c.nome)) + '" target="_blank" rel="noopener"><b>' +
          esc(T.nome(c)) + "</b></a>" + (feito ? ' <span class="ok-f" title="Bestiário completo">✓</span>' : "") +
          '<div class="sub-f">' + esc(c.classe || "Outras") + " · " + esc(T.RARIDADE_PT[c.raridade] || c.raridade) + "</div></div></div></td>" +
        '<td class="dif dif-' + c.dificuldade.toLowerCase() + '">' + esc(T.DIF_PT[c.dificuldade]) + "</td>" +
        '<td class="col-tarefas">' + (T.tarefas(c).map(function (t) { return T.badgeTarefa(t); }).join(" ") || '<span class="sem-dano">—</span>') + "</td>" +
        '<td class="col-num">' + (hp != null ? milhar(hp) : "?") + "</td>" +
        '<td class="col-num">' + (xp != null ? milhar(xp) : "?") + "</td>" +
        '<td class="col-num col-faltam">' + celulaFaltam(c, comp) + "</td>" +
        '<td class="col-fraq">' + T.chipsElementos(c) + "</td>" +
        '<td class="col-respawn">' + (c.respawn ? esc(c.respawn) : '<span class="sem-dano">—</span>') + "</td>" +
        '<td class="col-mapa"><a class="bt-mapa" href="mapa.html#c=' + encodeURIComponent(c.nome) + '" title="Ver os spawns no mapa">Mapa</a></td>' +
        "</tr>";
    }).join("");
    return '<div class="tabela-rolagem"><table class="tabela-outfits tabela-filtro"><thead><tr>' +
      '<th class="col-pos">#</th><th>Criatura</th><th>Dificuldade</th><th>Delivery Task</th><th>HP</th><th>XP</th>' +
      '<th title="Kills que faltam para completar o bestiário (descontando as que você anotou na lista)">Faltam</th><th>Fraquezas</th><th>Respawn sugerido</th><th></th></tr></thead><tbody>' + corpo + "</tbody></table></div>" +
      (lista.length > mostrar ? '<p class="mais-f"><button type="button" class="botao-sec bt-mais-f">Mostrar mais ' +
        Math.min(POR_PAGINA, lista.length - mostrar) + " (de " + (lista.length - mostrar) + " restantes)</button></p>" : "");
  }

  function celulaFaltam(c, comp) {
    var v = faltam(c, comp);
    if (v == null) return "?";
    if (v === 0) return '<span class="sem-dano" title="Bestiário completo">—</span>';
    return "<b>" + milhar(v) + '</b><div class="sub-f">de ' + milhar(c.kills) + "</div>";
  }

  function textoLista(lista) {
    var comp = completos();
    return lista.map(function (c, i) {
      var hp = T.hp(c), xp = T.xp(c), v = faltam(c, comp);
      return (i + 1) + ". " + T.nome(c) + " — HP " + (hp != null ? milhar(hp) : "?") + " · XP " + (xp != null ? milhar(xp) : "?") +
        (v ? " · faltam " + milhar(v) + " kills" : "") +
        (c.respawn ? " · " + c.respawn : "");
    }).join("\n");
  }

  var ultimaLista = [];
  function render() {
    var comp = completos();
    var lista = ordenar(T.lista.filter(function (c) { return passa(c, comp); }));
    ultimaLista = lista;
    var ativos = f.tarefas.length + f.difs.length + f.raridades.length + (f.classe ? 1 : 0) + (f.hpMin !== "" || f.hpMax !== "" ? 1 : 0) +
      (f.xpMin !== "" || f.xpMax !== "" ? 1 : 0) + (f.fraco ? 1 : 0) + (f.situacao ? 1 : 0) + (f.soCore ? 1 : 0) + (f.busca ? 1 : 0);
    f.aberto = true;   // o filtro agora tem a página dele (bestiario.html#filtro): fica sempre aberto
    var botao = "";
    var corpo = f.aberto ? controles() +
      '<div class="resumo-f"><b>' + milhar(lista.length) + "</b> criaturas" + (ativos ? " com " + ativos + (ativos > 1 ? " filtros" : " filtro") : " (sem filtro)") +
        ' <button type="button" class="botao-sec bt-copiar-f">Copiar lista</button><span class="copiado-f" hidden>Copiado!</span></div>' +
      '<div class="resultados-f">' + tabelaResultados(lista, comp) + "</div>" : "";
    el.innerHTML = '<div class="Corner-tl"></div><div class="Corner-tr"></div><div class="Border_1"></div>' +
      '<div class="BorderTitleText"><div class="Title">Filtro avançado</div>' + botao + "</div>" +
      (f.aberto ? '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' + corpo + "</div></div></div>" : "") +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div><div class="CornerWrapper-b"><div class="Corner-br"></div></div>';
  }

  // só os resultados (para não perder o foco do campo enquanto digita)
  function renderResultados() {
    var r = el.querySelector(".resultados-f"), s = el.querySelector(".resumo-f b");
    if (!r) { render(); return; }
    var comp = completos();
    ultimaLista = ordenar(T.lista.filter(function (c) { return passa(c, comp); }));
    r.innerHTML = tabelaResultados(ultimaLista, comp);
    if (s) s.textContent = milhar(ultimaLista.length);
  }

  el.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    if (b.classList.contains("chip-f")) {
      var g = b.getAttribute("data-grupo"), v = b.getAttribute("data-valor"), i = f[g].indexOf(v);
      if (i === -1) f[g].push(v); else f[g].splice(i, 1);
    } else if (b.classList.contains("bt-atalho")) {
      f = Object.assign({}, PADRAO, { aberto: true }, JSON.parse(JSON.stringify(ATALHOS[+b.getAttribute("data-atalho")][1])));
    } else if (b.classList.contains("bt-limpar-f")) {
      f = Object.assign({}, PADRAO, { aberto: true });
    } else if (b.classList.contains("bt-recolher-f")) {
      f.aberto = !f.aberto;
    } else if (b.classList.contains("bt-mais-f")) {
      mostrar += POR_PAGINA; renderResultados(); return;
    } else if (b.classList.contains("bt-copiar-f")) {
      var txt = textoLista(ultimaLista), ok = el.querySelector(".copiado-f");
      var feito = function () { if (ok) { ok.hidden = false; setTimeout(function () { ok.hidden = true; }, 1500); } };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(feito, function () { window.prompt("Copie a lista:", txt); });
      else window.prompt("Copie a lista:", txt);
      return;
    } else return;
    mostrar = POR_PAGINA;
    salvar(); render();
  });
  function mudou(e) {
    var campo = e.target.getAttribute("data-campo");
    if (!campo) return;
    f[campo] = e.target.type === "checkbox" ? e.target.checked : e.target.value.trim();
    mostrar = POR_PAGINA;
    salvar();
    if (e.type === "input") renderResultados(); else render();
  }
  el.addEventListener("input", function (e) { if (e.target.matches("input[type=number], input[type=search]")) mudou(e); });
  el.addEventListener("change", function (e) { if (!e.target.matches("input[type=number], input[type=search]")) mudou(e); });

  render();
  window.TCFiltro = {
    // o bestiario.js chama depois de redesenhar a página: recoloca o bloco no lugar e atualiza os ✓
    montar: function () {
      var slot = document.getElementById("filtro-slot");
      if (slot && el.parentNode !== slot) slot.appendChild(el);
      renderResultados();
    }
  };
})();
