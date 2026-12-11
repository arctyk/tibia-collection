/* Página Rotações: o usuário cria rotações de bosses com nome (aqui ou pela lista "Rotação:" do Bosstiary),
   muda a ordem arrastando, conta as kills (+1) e cronometra cada execução, guardando o histórico.
   Dados salvos neste navegador:
     rotacaoListas      [{id, nome, bosses}] (via TCBosstiary)
     rotacaoCronometro  {inicio: ms, rot: id} enquanto o cronômetro está rodando (sobrevive a recarregar a página)
     rotacaoEscolhida   id da rotação selecionada no cronômetro
     rotacaoAbertas     ids das rotações expandidas na lista
     rotacaoHistorico   [{inicio, fim, ms, bosses, rot, nome}] */
(function () {
  "use strict";

  var BT = window.TCBosstiary;
  var BOSSES = window.BOSSES || [];
  var EXTRA = window.BOSSES_EXTRA || {};
  var CEL = window.TCCelulas || {};
  var POR_NOME = {};
  BOSSES.forEach(function (b) { POR_NOME[b.nome] = b; });
  var TIPOS = { bane: "Bane", archfoe: "Archfoe", nemesis: "Nemesis" };
  var el = document.getElementById("conteudo-rotacoes");
  if (!el || !BT) return;

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function ler(k, padrao) { try { var v = localStorage.getItem(k); return v == null ? padrao : JSON.parse(v); } catch (e) { return padrao; } }
  function guardar(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } }
  function chaveBt(b) { return b.bosstiary || b.nome; }
  function dois(n) { return (n < 10 ? "0" : "") + n; }
  // 1:02:03 / 12:05 (sem horas quando não precisa); com décimos no cronômetro
  function tempo(ms, decimos) {
    var t = Math.max(0, Math.floor(ms / 100)), d = t % 10, s = Math.floor(t / 10), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    s = s % 60;
    return (h ? h + ":" + dois(m) : dois(m)) + ":" + dois(s) + (decimos ? '<small>.' + d + "</small>" : "");
  }
  function dataHora(ms) {
    var d = new Date(ms);
    return dois(d.getDate()) + "/" + dois(d.getMonth() + 1) + "/" + d.getFullYear() + " " + dois(d.getHours()) + ":" + dois(d.getMinutes());
  }
  function hora(ms) { var d = new Date(ms); return dois(d.getHours()) + ":" + dois(d.getMinutes()); }
  function spriteBoss(b) {
    var r = b.recorte;
    if (!b.sprite) return '<span class="sem-img">?</span>';
    if (!r) return '<img class="sprite" src="' + esc(b.sprite) + '" alt="">';
    var k = Math.min(1, 48 / Math.max(r[2], r[3]));
    function px(n) { return Math.round(n * k) + "px"; }
    return '<div class="spr-corte" style="width:' + px(r[2]) + ";height:" + px(r[3]) + '">' +
      '<img class="sprite" src="' + esc(b.sprite) + '" alt="" style="width:' + px(r[4]) + ";height:" + px(r[5]) +
      ";margin-left:-" + px(r[0]) + ";margin-top:-" + px(r[1]) + '"></div>';
  }

  function caixa(titulo, conteudo, id) {
    return '<div class="Box"' + (id ? ' id="' + id + '"' : "") + '><div class="Corner-tl"></div><div class="Corner-tr"></div>' +
      '<div class="Border_1"></div><div class="BorderTitleText"><div class="Title">' + titulo + "</div></div>" +
      '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' + conteudo + "</div></div></div>" +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
  }

  // ---------- estado ----------
  function rotacoes() { return BT.rotacoes(); }
  function bossesDe(r) { return (r ? r.bosses : []).filter(function (n) { return POR_NOME[n]; }); }
  function historico() { var h = ler("rotacaoHistorico", []); return Array.isArray(h) ? h : []; }
  function cronometro() { return ler("rotacaoCronometro", null); }
  function abertas() { var a = ler("rotacaoAbertas", []); return Array.isArray(a) ? a : []; }
  function alternarAberta(id, abrir) {
    var a = abertas().filter(function (x) { return x !== id; });
    if (abrir) a.push(id);
    guardar("rotacaoAbertas", a);
  }
  // rotação do cronômetro: a que está rodando, senão a escolhida, senão a primeira
  function escolhida() {
    var c = cronometro(), l = rotacoes(), id = (c && c.rot) || ler("rotacaoEscolhida", null);
    return l.filter(function (r) { return r.id === id; })[0] || l[0] || null;
  }
  function daRotacao(h, id) { return h.filter(function (x) { return (x.rot || "") === (id || ""); }); }
  function melhor(h) { return h.reduce(function (m, x) { return !m || x.ms < m.ms ? x : m; }, null); }
  function nomeRot(x) {
    var r = x.rot && BT.rotacaoPorId(x.rot);
    return r ? r.nome : x.nome || "—";
  }

  var criando = false, editando = null;   // formulário de nova rotação / rotação sendo renomeada

  // ---------- barra vermelha ----------
  function barra() {
    var h = historico(), r = escolhida(), hr = r ? daRotacao(h, r.id) : [], m = melhor(hr);
    return '<div class="Box"><div class="Corner-tl"></div><div class="Corner-tr"></div><div class="Border_1"></div>' +
      '<div class="BorderTitleText InfoTitle"><div class="InfoBar">' +
      "<span>Rotações: <b>" + rotacoes().length + "</b></span>" +
      "<span>Execuções: <b>" + h.length + "</b></span>" +
      (r ? "<span>Melhor tempo de " + esc(r.nome) + ": <b>" + (m ? tempo(m.ms) : "—") + "</b></span>" : "") +
      "</div></div>" + '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
  }

  // ---------- cronômetro ----------
  function blocoCronometro() {
    var l = rotacoes(), r = escolhida();
    return '<div class="cr-painel">' +
      '<div class="cr-visor"><div class="cr-tempo" id="cr-tempo">00:00<small>.0</small></div><div class="cr-info" id="cr-info"></div></div>' +
      '<div class="cr-lado">' +
        '<label class="cr-rot">Rotação: <select id="cr-rot"' + (l.length ? "" : " disabled") + ">" +
          (l.length ? l.map(function (x) {
            return '<option value="' + esc(x.id) + '"' + (r && x.id === r.id ? " selected" : "") + ">" + esc(x.nome) +
              " (" + bossesDe(x).length + " bosses)</option>";
          }).join("") : "<option>Nenhuma rotação criada</option>") + "</select></label>" +
        '<div class="cr-botoes">' +
          '<button type="button" class="BigButton cr-bt" id="cr-start"><span class="BigButtonText">Start</span></button>' +
          '<button type="button" class="BigButton cr-bt" id="cr-stop"><span class="BigButtonText">Stop</span></button>' +
          '<button type="button" class="botao-sec cr-descartar" id="cr-descartar" title="Para o cronômetro sem salvar o tempo">Descartar</button>' +
        "</div>" +
      "</div>" +
      '<div class="cr-comp" id="cr-comp"></div>' +
    "</div>";
  }
  var timer = null;
  function atualizarCronometro() {
    var c = cronometro(), r = escolhida(), h = r ? daRotacao(historico(), r.id) : [], m = melhor(h);
    var t = document.getElementById("cr-tempo"), info = document.getElementById("cr-info");
    if (!t) return;
    var rodando = !!(c && c.inicio);
    var ms = rodando ? Date.now() - c.inicio : 0;
    t.innerHTML = tempo(ms, true);
    t.classList.toggle("rodando", rodando);
    t.classList.toggle("acima", rodando && !!m && ms > m.ms);
    info.textContent = rodando ? "Em andamento desde " + hora(c.inicio) + (m ? (ms > m.ms ? " · acima do melhor tempo" : " · dentro do melhor tempo") : "")
      : !r ? "Crie uma rotação abaixo antes de começar."
      : "Aperte Start ao começar e Stop ao terminar.";
    document.getElementById("cr-start").disabled = rodando || !r;
    document.getElementById("cr-stop").disabled = !rodando;
    document.getElementById("cr-descartar").hidden = !rodando;
    document.getElementById("cr-rot").disabled = rodando || !r;
    var media = h.length ? h.slice(-5).reduce(function (s, x) { return s + x.ms; }, 0) / Math.min(5, h.length) : 0;
    document.getElementById("cr-comp").innerHTML = !r ? "" : h.length
      ? esc(r.nome) + " · Melhor: <b>" + tempo(m.ms) + "</b> · Média das últimas " + Math.min(5, h.length) + ": <b>" + tempo(media) + "</b>"
      : "Nenhuma execução de " + esc(r.nome) + " cronometrada ainda.";
    if (rodando && !timer) timer = setInterval(atualizarCronometro, 100);
    if (!rodando && timer) { clearInterval(timer); timer = null; }
  }
  function start() {
    var r = escolhida();
    if (cronometro() || !r) return;
    guardar("rotacaoCronometro", { inicio: Date.now(), rot: r.id });
    atualizarCronometro();
  }
  function stop() {
    var c = cronometro();
    if (!c || !c.inicio) return;
    var fim = Date.now(), h = historico(), r = (c.rot && BT.rotacaoPorId(c.rot)) || escolhida();
    h.push({ inicio: c.inicio, fim: fim, ms: fim - c.inicio, bosses: bossesDe(r).length, rot: r ? r.id : "", nome: r ? r.nome : "" });
    guardar("rotacaoHistorico", h);
    guardar("rotacaoCronometro", null);
    redesenhar();
  }
  function descartar() {
    if (!window.confirm("Parar o cronômetro sem salvar este tempo?")) return;
    guardar("rotacaoCronometro", null);
    atualizarCronometro();
  }

  // ---------- minhas rotações ----------
  // alvos e fases da luta (campo "fases" do bosses.js) com o elemento que cada um mais toma
  var ELS = ["fisico", "terra", "fogo", "morte", "energia", "sagrado", "gelo"];
  // papel (bosses.js, fases[].papel): boss = miniboss/forma do boss; minion = matar durante a luta; evitar = não atacar
  var PAPEIS = [["boss", "Bosses e fases"], ["minion", "Minions"], ["evitar", "Não atacar"]];
  function alvos(b) {
    var grupos = PAPEIS.map(function (p) {
      var itens = (b.fases || []).filter(function (f) { return (f.papel || "minion") === p[0]; })
        .map(function (f) { return p[0] === "evitar" ? '<li><span class="rot-alvo-nome">' + esc(f.nome) + "</span></li>" : alvo(f); }).join("");
      return itens ? '<div class="rot-alvos-grupo rot-papel-' + p[0] + '"><span class="rot-alvos-rot">' + p[1] + ":</span>" +
        '<ul class="rot-alvos">' + itens + "</ul></div>" : "";
    }).join("");
    return grupos ? '<div class="rot-alvos-caixa" title="Elemento que cada alvo mais toma">' + grupos + "</div>" : "";
  }
  function alvo(f) {
    var v = ELS.map(function (e) { return [e, parseInt(f.elementos && f.elementos[e], 10)]; })
      .filter(function (x) { return !isNaN(x[1]); });
    var nome = '<span class="rot-alvo-nome">' + esc(f.nome) + "</span>";
    if (!v.length) return "<li>" + nome + "</li>";  // a wiki não tem as resistências
    var max = Math.max.apply(null, v.map(function (x) { return x[1]; })), quais;
    function icones(l) { return l.map(function (x) { return CEL.elemento ? CEL.elemento(x[0]) : esc(x[0]); }).join(""); }
    var fracos = v.filter(function (x) { return x[1] === max; }), ruins = v.filter(function (x) { return x[1] < max; });
    if (max <= 0) quais = '<span class="rot-alvo-txt">imune</span>';
    else if (!ruins.length) quais = '<span class="rot-alvo-txt">qualquer</span>';
    // sem fraqueza de verdade (o máximo é 100%): mostra só o que evitar, em vez de 5-6 ícones empatados
    else if (max === 100 && fracos.length > ruins.length) quais = '<span class="rot-alvo-txt">qualquer, menos</span>' + icones(ruins);
    else quais = icones(fracos) + (max !== 100 ? '<span class="rot-alvo-txt">' + max + "%</span>" : "");
    return "<li>" + nome + quais + "</li>";
  }
  function linhaBoss(nome, i) {
    var b = POR_NOME[nome], ex = EXTRA[nome] || {}, k = chaveBt(b), temKills = b.tipo && BT.KILLS[b.tipo];
    return '<li class="rot-item" data-nome="' + esc(nome) + '">' +
      '<span class="rot-alca" title="Arraste para mudar a ordem" aria-hidden="true"></span>' +
      '<span class="rot-num">' + (i + 1) + "</span>" +
      '<span class="rot-spr">' + spriteBoss(b) + "</span>" +
      '<span class="rot-nome"><b>' + esc(nome) + "</b>" +
        (b.tipo ? '<small class="rot-tipo">' + TIPOS[b.tipo] + "</small>" : "") +
        (b.local ? '<small class="rot-local">' + esc(b.local) + "</small>" : "") + "</span>" +
      '<span class="rot-dano">' + (CEL.dano ? CEL.dano(b) : "") + "</span>" +
      '<span class="rot-mec">' + (ex.resumo ? esc(ex.resumo) : '<span class="sem-dano">—</span>') + alvos(b) + "</span>" +
      '<span class="rot-kills">' + (temKills
        ? '<span class="bk-ed"><input type="number" class="bk-in" min="0" step="1" inputmode="numeric" value="' + (BT.kills(k) || "") +
            '" placeholder="0" data-k="' + esc(k) + '" data-t="' + b.tipo + '" aria-label="Kills de ' + esc(nome) + '">' +
            '<span class="bk-tot">/ ' + BT.killsMastery(b.tipo) + "</span></span>" +
          '<button type="button" class="botao-sec bk-mais" data-k="' + esc(k) + '" data-t="' + b.tipo + '" title="Mais uma kill">+1</button>'
        : "") + "</span>" +
      '<button type="button" class="botao-sec rot-x rot-tirar" title="Tirar da rotação" aria-label="Tirar ' + esc(nome) + ' da rotação">×</button>' +
    "</li>";
  }
  function grupo(r, h) {
    var l = bossesDe(r), aberta = abertas().indexOf(r.id) !== -1, hr = daRotacao(h, r.id), m = melhor(hr);
    var nome = editando === r.id
      ? '<span class="rot-form"><input class="rot-nome-in" maxlength="40" value="' + esc(r.nome) + '" aria-label="Nome da rotação">' +
        '<button type="button" class="botao-sec rot-salvar">Salvar</button><button type="button" class="botao-sec rot-cancelar">Cancelar</button></span>'
      : '<b class="rot-titulo">' + esc(r.nome) + "</b>";
    return '<div class="rot-grupo' + (aberta ? " aberta" : "") + '" data-id="' + esc(r.id) + '">' +
      '<div class="rot-cab">' +
        '<button type="button" class="botao-sec rot-abrir" aria-expanded="' + aberta + '" title="' + (aberta ? "Recolher" : "Expandir") + '">' +
          '<span class="seta-bt aberta"></span></button>' + nome +
        '<span class="rot-resumo">' + l.length + " boss" + (l.length === 1 ? "" : "es") +
          " · " + hr.length + " execuç" + (hr.length === 1 ? "ão" : "ões") + (m ? " · melhor <b>" + tempo(m.ms) + "</b>" : "") + "</span>" +
        '<span class="rot-acoes">' +
          '<button type="button" class="botao-sec rot-editar" title="Mudar o nome da rotação">Editar</button>' +
          '<button type="button" class="botao-sec rot-excluir" title="Excluir esta rotação">Excluir</button></span>' +
      "</div>" +
      (aberta ? '<div class="rot-corpo">' +
        '<div class="rot-add"><label for="rot-busca-' + esc(r.id) + '">Adicionar boss:</label>' +
          '<span class="rot-busca-caixa"><input id="rot-busca-' + esc(r.id) + '" class="rot-busca" placeholder="Nome do boss..." autocomplete="off"' +
            ' role="combobox" aria-autocomplete="list" aria-expanded="false">' +
            '<button type="button" class="rot-busca-bt" tabindex="-1" title="Ver a lista de bosses" aria-label="Ver a lista de bosses"></button></span>' +
          '<button type="button" class="botao-sec rot-adicionar">Adicionar</button>' +
          '<span class="rot-dica">Arraste os bosses para mudar a ordem.</span>' +
        "</div>" +
        (l.length ? '<div class="rot-cols"><span>Boss</span><span>Dano por vocação</span><span>Mecânica</span><span>Kills</span></div>' +
          '<ol class="rot-lista">' + l.map(linhaBoss).join("") + "</ol>"
          : '<p class="rot-vazia">Nenhum boss nesta rotação ainda.</p>') +
      "</div>" : "") +
    "</div>";
  }
  function blocoRotacoes() {
    var l = rotacoes(), h = historico();
    return '<div class="rot-topo">' +
        (criando
          ? '<span class="rot-form"><label for="rot-novo">Nome da rotação:</label><input id="rot-novo" maxlength="40" value="Rotação ' + (l.length + 1) + '">' +
            '<button type="button" class="botao-sec" id="rot-criar-ok">Criar</button><button type="button" class="botao-sec rot-cancelar">Cancelar</button></span>'
          : '<button type="button" class="botao-sec rot-nova" id="rot-criar">+ Criar nova rotação</button>') +
        '<span class="rot-dica">Também dá para adicionar bosses pela lista <b>Rotação:</b> na <a href="bosstiary.html">página do Bosstiary</a>.</span>' +
      "</div>" +
      (l.length ? l.map(function (r) { return grupo(r, h); }).join("")
        : '<p class="rot-vazia">Nenhuma rotação ainda. Crie a primeira no botão acima.</p>');
  }

  // ---------- histórico ----------
  function blocoHistorico() {
    var h = historico();
    if (!h.length) return '<p class="rot-vazia">Os tempos aparecem aqui quando você aperta Stop.</p>';
    var linhas = h.map(function (x, i) { return { x: x, i: i }; }).reverse().map(function (o, n) {
      var x = o.x, mesma = daRotacao(h.slice(0, o.i), x.rot), ant = mesma[mesma.length - 1], m = melhor(daRotacao(h, x.rot));
      var dif = x === m ? "" : "+" + tempo(x.ms - m.ms);
      var evol = ant ? (x.ms < ant.ms ? '<span class="rot-melhorou" title="Mais rápido que a anterior desta rotação">▼ ' + tempo(ant.ms - x.ms) + "</span>"
        : x.ms > ant.ms ? '<span class="rot-piorou" title="Mais lento que a anterior desta rotação">▲ ' + tempo(x.ms - ant.ms) + "</span>" : "=") : "";
      return '<tr class="' + (n % 2 ? "Even" : "Odd") + (x === m ? " rot-recorde" : "") + '">' +
        '<td class="col-num">' + (o.i + 1) + "</td>" +
        '<td class="rot-hnome">' + esc(nomeRot(x)) + "</td>" +
        "<td>" + dataHora(x.inicio) + "</td>" +
        '<td class="rot-t"><b>' + tempo(x.ms) + "</b>" + (x === m ? ' <span class="rot-selo">Melhor</span>' : "") + "</td>" +
        "<td>" + evol + "</td>" +
        '<td class="rot-dif">' + dif + "</td>" +
        '<td class="col-num">' + (x.bosses || "—") + "</td>" +
        '<td class="col-det"><button type="button" class="botao-sec rot-x rot-apagar" data-i="' + o.i + '" title="Apagar este registro">×</button></td></tr>';
    }).join("");
    return '<div class="TableContainer"><div class="Table1"><div class="InnerTableContainer"><div class="TableContentContainer">' +
      '<table class="TableContent tabela-rotacoes"><thead><tr><th class="col-num">#</th><th>Rotação</th><th>Data</th><th>Tempo</th>' +
      '<th title="Comparado com a execução anterior da mesma rotação">Em relação à anterior</th>' +
      '<th title="Comparado com o melhor tempo da mesma rotação">Diferença p/ o melhor</th><th>Bosses</th><th></th></tr></thead><tbody>' + linhas +
      "</tbody></table></div></div></div></div>";
  }

  function redesenhar() {
    el.innerHTML = barra() + caixa("Cronômetro", blocoCronometro(), "cronometro") +
      caixa("Minhas rotações", blocoRotacoes(), "rotacoes") + caixa("Histórico de rotações", blocoHistorico(), "historico");
    atualizarCronometro();
    if (window.TCStats) window.TCStats.atualizar();
  }
  function focar(sel) { var x = el.querySelector(sel); if (x) { x.focus(); if (x.select) x.select(); } }

  // ---------- arrastar para reordenar (mouse, caneta ou toque) ----------
  var arrastando = null;
  el.addEventListener("pointerdown", function (e) {
    var item = e.target.closest(".rot-item");
    if (!item || e.button > 0 || e.target.closest("input, button, a, select")) return;
    e.preventDefault();
    arrastando = item;
    item.classList.add("arrastando");
    item.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove", function (e) {
    if (!arrastando) return;
    var ol = arrastando.parentNode, itens = [].slice.call(ol.children);
    for (var i = 0; i < itens.length; i++) {
      var it = itens[i];
      if (it === arrastando) continue;
      var r = it.getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) {
        if (it.previousElementSibling !== arrastando) ol.insertBefore(arrastando, it);
        return;
      }
    }
    if (ol.lastElementChild !== arrastando) ol.appendChild(arrastando);
  });
  function soltar() {
    if (!arrastando) return;
    arrastando.classList.remove("arrastando");
    var ol = arrastando.parentNode, id = ol.closest(".rot-grupo").getAttribute("data-id");
    arrastando = null;
    BT.ordenarRotacao(id, [].map.call(ol.children, function (li) { return li.getAttribute("data-nome"); }));
    [].forEach.call(ol.children, function (li, i) { li.querySelector(".rot-num").textContent = i + 1; });
  }
  el.addEventListener("pointerup", soltar);
  el.addEventListener("pointercancel", soltar);

  // ---------- lista de sugestões do "Adicionar boss" (abre logo abaixo do campo) ----------
  function normal(t) { return String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function fecharSugestoes() {
    el.querySelectorAll(".rot-sug").forEach(function (x) { x.remove(); });
    el.querySelectorAll('.rot-busca[aria-expanded="true"]').forEach(function (x) { x.setAttribute("aria-expanded", "false"); });
  }
  function mostrarSugestoes(inp) {
    var g = inp.closest(".rot-grupo"), r = BT.rotacaoPorId(g.getAttribute("data-id")), ja = r ? r.bosses : [];
    var t = normal(inp.value.trim());
    var l = BOSSES.filter(function (b) { return ja.indexOf(b.nome) === -1 && (!t || normal(b.nome + " " + (b.local || "")).indexOf(t) !== -1); })
      .sort(function (a, b) {
        var ia = normal(a.nome).indexOf(t) === 0 ? 0 : 1, ib = normal(b.nome).indexOf(t) === 0 ? 0 : 1;
        return ia - ib || a.nome.localeCompare(b.nome);
      });
    fecharSugestoes();
    var caixa = inp.parentNode, ul = document.createElement("ul");
    ul.className = "rot-sug";
    ul.setAttribute("role", "listbox");
    ul.innerHTML = l.length ? l.map(function (b, i) {
      return '<li role="option" class="rot-sug-it' + (i === 0 && t ? " ativo" : "") + '" data-nome="' + esc(b.nome) + '">' +
        "<b>" + esc(b.nome) + "</b>" + (b.tipo ? " <small>" + TIPOS[b.tipo] + "</small>" : "") + "</li>";
    }).join("") : '<li class="rot-sug-vazio">Nenhum boss encontrado</li>';
    caixa.appendChild(ul);
    inp.setAttribute("aria-expanded", "true");
  }
  function moverSugestao(inp, passo) {
    var its = [].slice.call(inp.parentNode.querySelectorAll(".rot-sug-it"));
    if (!its.length) return;
    var i = its.findIndex(function (x) { return x.classList.contains("ativo"); });
    if (i >= 0) its[i].classList.remove("ativo");
    var n = its[(i + passo + its.length) % its.length];
    n.classList.add("ativo");
    n.scrollIntoView({ block: "nearest" });
  }

  // ---------- eventos ----------
  function adicionar(g) {
    var inp = g.querySelector(".rot-busca"), v = inp.value.trim().toLowerCase(), id = g.getAttribute("data-id");
    var b = BOSSES.filter(function (x) { return x.nome.toLowerCase() === v; })[0];
    if (!b) { inp.focus(); inp.classList.add("rot-erro"); return; }
    BT.alternarNaRotacao(id, b.nome, true);
    redesenhar();
    focar('.rot-grupo[data-id="' + id + '"] .rot-busca');
  }
  function criar() {
    var inp = document.getElementById("rot-novo"), r = BT.criarRotacao(inp ? inp.value : "");
    criando = false;
    alternarAberta(r.id, true);
    if (!cronometro()) guardar("rotacaoEscolhida", r.id);
    redesenhar();
    focar('.rot-grupo[data-id="' + r.id + '"] .rot-busca');
  }
  function salvarNome(g) {
    BT.renomearRotacao(g.getAttribute("data-id"), g.querySelector(".rot-nome-in").value);
    editando = null;
    redesenhar();
  }
  el.addEventListener("click", function (e) {
    var t = e.target, g = t.closest(".rot-grupo"), id = g && g.getAttribute("data-id");
    if (t.closest("#cr-start")) return start();
    if (t.closest("#cr-stop")) return stop();
    if (t.closest("#cr-descartar")) return descartar();
    if (t.closest("#rot-criar")) { criando = true; redesenhar(); return focar("#rot-novo"); }
    if (t.closest("#rot-criar-ok")) return criar();
    if (t.closest(".rot-cancelar")) { criando = false; editando = null; return redesenhar(); }
    if (t.closest(".rot-salvar")) return salvarNome(g);
    if (t.closest(".rot-editar")) { editando = id; redesenhar(); return focar(".rot-nome-in"); }
    if (t.closest(".rot-excluir")) {
      var r = BT.rotacaoPorId(id), c = cronometro();
      if (c && c.rot === id) return window.alert("Esta rotação está sendo cronometrada. Aperte Stop ou Descartar antes de excluir.");
      if (!r || !window.confirm('Excluir a rotação "' + r.nome + '"? Os tempos dela continuam no histórico.')) return;
      BT.excluirRotacao(id);
      alternarAberta(id, false);
      return redesenhar();
    }
    var sug = t.closest(".rot-sug-it");
    if (sug) { g.querySelector(".rot-busca").value = sug.getAttribute("data-nome"); fecharSugestoes(); return adicionar(g); }
    if (t.closest(".rot-busca-bt")) {
      var bi = g.querySelector(".rot-busca");
      if (bi.getAttribute("aria-expanded") === "true") fecharSugestoes(); else { mostrarSugestoes(bi); bi.focus(); }
      return;
    }
    if (!t.closest(".rot-busca")) fecharSugestoes();
    if (t.closest(".rot-adicionar")) return adicionar(g);
    if (g && !t.closest(".rot-corpo, .rot-acoes, .rot-form") && t.closest(".rot-cab")) {
      alternarAberta(id, !g.classList.contains("aberta"));
      return redesenhar();
    }
    var mais = t.closest(".bk-mais");
    if (mais) {
      var n = BT.maisUmaKill(mais.getAttribute("data-k"), mais.getAttribute("data-t"));
      el.querySelectorAll('.bk-in[data-k="' + mais.getAttribute("data-k").replace(/"/g, '\\"') + '"]').forEach(function (x) { x.value = n; });
      if (window.TCStats) window.TCStats.atualizar();
      return;
    }
    var tirar = t.closest(".rot-tirar");
    if (tirar) { BT.alternarNaRotacao(id, tirar.closest(".rot-item").getAttribute("data-nome"), false); return redesenhar(); }
    var apagar = t.closest(".rot-apagar");
    if (apagar) {
      var h = historico(), i = Number(apagar.getAttribute("data-i"));
      if (!h[i] || !window.confirm("Apagar o registro de " + nomeRot(h[i]) + " em " + dataHora(h[i].inicio) + " (" + tempo(h[i].ms) + ")?")) return;
      h.splice(i, 1);
      guardar("rotacaoHistorico", h);
      redesenhar();
    }
  });
  el.addEventListener("change", function (e) {
    if (e.target.id === "cr-rot") { guardar("rotacaoEscolhida", e.target.value); redesenhar(); }
  });
  el.addEventListener("input", function (e) {
    var c = e.target.closest(".bk-in");
    if (c) {
      BT.definirKills(c.getAttribute("data-k"), c.getAttribute("data-t"), c.value);
      el.querySelectorAll('.bk-in[data-k="' + c.getAttribute("data-k").replace(/"/g, '\\"') + '"]').forEach(function (x) { if (x !== c) x.value = c.value; });
      if (window.TCStats) window.TCStats.atualizar();
    }
    if (e.target.classList.contains("rot-busca")) { e.target.classList.remove("rot-erro"); mostrarSugestoes(e.target); }
  });
  el.addEventListener("focusin", function (e) { if (e.target.classList.contains("rot-busca")) mostrarSugestoes(e.target); });
  document.addEventListener("click", function (e) { if (!el.contains(e.target)) fecharSugestoes(); });
  el.addEventListener("keydown", function (e) {
    var t = e.target, g = t.closest(".rot-grupo");
    if (t.classList.contains("rot-busca") && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      if (t.getAttribute("aria-expanded") !== "true") mostrarSugestoes(t); else moverSugestao(t, e.key === "ArrowDown" ? 1 : -1);
      return;
    }
    if (t.classList.contains("rot-busca") && e.key === "Escape") { fecharSugestoes(); return; }
    if (e.key === "Enter") {
      if (t.classList.contains("rot-busca")) {
        e.preventDefault();
        var at = t.parentNode.querySelector(".rot-sug-it.ativo");
        if (at) t.value = at.getAttribute("data-nome");
        fecharSugestoes();
        adicionar(g);
      }
      else if (t.id === "rot-novo") { e.preventDefault(); criar(); }
      else if (t.classList.contains("rot-nome-in")) { e.preventDefault(); salvarNome(g); }
    } else if (e.key === "Escape" && (t.id === "rot-novo" || t.classList.contains("rot-nome-in"))) {
      criando = false; editando = null; redesenhar();
    }
  });
  // outra aba mudou as rotações, kills ou o cronômetro: acompanha (menos enquanto um nome está sendo digitado)
  window.addEventListener("storage", function (e) {
    if (/^rotacao|^bosstiary/.test(e.key || "") && !criando && !editando) redesenhar();
  });

  redesenhar();
})();
