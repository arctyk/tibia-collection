/* Quadro "Estatísticas" na coluna da direita, igual em todas as páginas.
   Lê as marcações salvas neste navegador (as mesmas chaves que cada página usa) e carrega sozinho
   os arquivos de dados que a página atual não tem (ex.: na página de bosses carrega outfits, bestiário e montarias).
   As páginas chamam TCStats.atualizar() depois de cada mudança. */
(function () {
  "use strict";

  var DADOS = [
    ["OUTFITS", "outfits-dados.js"],
    ["BESTIARIO", "bestiario-dados.js"],
    ["MONTARIAS", "montarias-dados.js"],
    ["BOSSTIARY_LISTA", "bosstiary-lista.js"]
  ];
  var ICONES = "img/bestiario-icones/";
  var coluna = null;

  function ler(k, padrao) { try { var v = localStorage.getItem(k); return v == null ? padrao : JSON.parse(v); } catch (e) { return padrao; } }
  function milhar(n) { return Number(n).toLocaleString("pt-BR"); }
  function soma(l, f) { return l.reduce(function (s, x) { return s + f(x); }, 0); }
  function pct(a, b) { return b ? Math.round(a * 100 / b) : 0; }

  // ícones (os mesmos do site e do jogo), gerados por gerar_tema.py em img/icones/st-<nome>-<px>.png:
  // todos com 16px (20px nos títulos dos grupos) e um arquivo por escala de tela, para não serem esticados
  var ICO = {
    outfits: "g-outfits", montarias: "g-montarias", bestiario: "g-bestiario", bosses: "g-bosses",
    bosstiary: "bosstiary", slots: "slots",
    outfit: "outfit", montaria: "montaria", addon: "addon", completo: "completo", store: "store",
    bestiary: "bestiary", charm: "charm", warden: "warden", core: "core"
  };
  // Prowess / Expertise / Mastery: 1, 2 e 3 estrelas (até 31x10): ficam no tamanho original, sem espremer em 16px
  // ícones do jogo em pixel art, no tamanho original. As estrelas ficam numa caixa da largura da do Mastery
  // (3 estrelas), para Prowess / Expertise / Mastery começarem o texto no mesmo ponto.
  var NATIVOS = {
    prowess: ["img/icones/bt-prowess.png", "st-estrelas"], expertise: ["img/icones/bt-expertise.png", "st-estrelas"],
    mastery: ["img/icones/bt-mastery.png", "st-estrelas"],
    "bestiario-completo": ["img/icones/bestiario-completo.png", "px-jogo"],      // Task Board: "Bestiary completed"
    "bosstiary-tracker": ["img/icones/bosstiary-tracker.png", "px-jogo"]         // janela "Bosstiary Tracker" do cliente
  };
  // sprites maiores que 16px (o Mage tem 33x32): em telas de 150% e 200% aparecem no tamanho original, pixel por
  // pixel (o srcset "1.5x"/"2x" faz o navegador mostrar 33/1,5 = 22px e 33/2 = 16,5px), em vez de reduzidos e borrados;
  // em 100% fica a versão de 16px
  var ORIGINAIS = { outfit: "img/icones/st-outfit-33.png" };
  function ico(nome) {
    var n = NATIVOS[nome], o = ORIGINAIS[nome];
    if (n) return '<span class="st-ico st-ico-larga ' + n[1] + '"><img class="pixel" src="' + n[0] + '" alt=""></span>';
    if (o) return '<span class="st-ico st-ico-larga px-jogo"><img class="pixel" src="img/icones/st-' + nome + '-16.png" srcset="img/icones/st-' +
      nome + '-16.png 1x, ' + o + " 1.5x, " + o + ' 2x" alt=""></span>';
    var t = nome.indexOf("g-") === 0 ? 20 : 16, b = "img/icones/st-" + nome + "-";
    return '<img class="st-ico" src="' + b + t + '.png" srcset="' + b + t + ".png 1x, " + b + (t * 1.5) + ".png 1.5x, " +
      b + (t * 2) + '.png 2x" width="' + t + '" height="' + t + '" alt="">';
  }

  // uma linha: ícone + rótulo + número na mesma linha; logo embaixo, colada, a barra
  function linha(icone, rotulo, feito, total, extra) {
    var p = pct(feito, total);
    return '<div class="st-linha' + (total && feito >= total ? " st-completa" : "") + '">' +
      '<div class="st-rot" title="' + rotulo + '">' + ico(icone) + "<span>" + rotulo + "</span>" +
      '<span class="st-val"><b>' + milhar(feito) + "</b>/" + milhar(total) + "</span></div>" +
      '<div class="st-progresso"><div class="st-barra" title="' + p + '%"><div style="width:' + p + '%"></div></div></div>' +
      (extra ? '<div class="st-extra">' + extra + "</div>" : "") + "</div>";
  }
  function grupo(icone, titulo, link, corpo) {
    return '<div class="st-grupo"><a class="st-tit" href="' + link + '">' + ico(icone) + titulo + "</a>" + corpo + "</div>";
  }

  function blocoBosstiary() {
    var BT = window.TCBosstiary, L = window.BOSSTIARY_LISTA;
    if (!BT || !L) return "";
    var r = BT.resumo(L);
    return grupo(ICO.bosses, "Bosstiary", "bosstiary.html",
      linha("prowess", "Prowess", r.prowess, r.total) +
      linha("expertise", "Expertise", r.expertise, r.total) +
      linha("mastery", "Mastery", r.mastery, r.total) +
      linha("bosstiary-tracker", "Boss points", r.pontos, r.max) +
      '<div class="st-total">' + ico(ICO.bosstiary) + '<span title="Bônus de loot de equipamento do boss no slot (+25% se ele tiver Mastery). Máximo possível hoje: ' +
        r.bonusMax + '%">Bônus de loot: <b>' + r.bonus + "%</b> <small>(+1% em " + r.falta + " pts)</small></span></div>" +
      '<div class="st-total">' + ico(ICO.slots) + '<span title="1º slot no primeiro Prowess; 2º com 1.500 pontos">Boss slots: <b>' + r.slots + "</b>/2" +
        (r.slots === 1 ? " <small>(2º em " + milhar(1500 - r.pontos) + " pts)</small>" : "") + "</span></div>");
  }

  function blocoOutfits() {
    var O = window.OUTFITS;
    if (!O) return "";
    var tenho = ler("outfitsTenho", {});
    function base(o) { return o.tipo === "Basic" || o.tipo === "Premium"; }        // vêm com a conta/Premium
    function tem(o, k) { return (k === "o" && base(o)) || !!(tenho[o.nome] && tenho[o.nome][k]); }
    function addons(o) { return o.comoAddons !== "sem addons"; }
    var normais = O.filter(function (o) { return !o.loja; }), loja = O.filter(function (o) { return o.loja; });
    var aTot = 0, aFeitos = 0, completos = 0;
    O.forEach(function (o) {
      if (o.nome === "Yalaharian") {            // um addon só: Sage (lado bom) ou Villain (lado mau)
        aTot += 1; aFeitos += tem(o, "a1") || tem(o, "a2") ? 1 : 0;
        if (tem(o, "o") && (tem(o, "a1") || tem(o, "a2"))) completos++;
        return;
      }
      if (addons(o)) { aTot += 2; aFeitos += (tem(o, "a1") ? 1 : 0) + (tem(o, "a2") ? 1 : 0); }
      if (tem(o, "o") && (!addons(o) || (tem(o, "a1") && tem(o, "a2")))) completos++;
    });
    function conta(l) { return l.filter(function (o) { return tem(o, "o"); }).length; }
    return grupo(ICO.outfits, "Outfits", "outfits.html#por-outfit",
      linha(ICO.outfit, "Outfits", conta(normais), normais.length) +
      linha(ICO.store, "Store Outfits", conta(loja), loja.length) +
      linha(ICO.addon, "Addons", aFeitos, aTot) +
      linha(ICO.completo, "Completos (com addons)", completos, O.length));
  }

  function blocoMontarias() {
    var M = window.MONTARIAS;
    if (!M) return "";
    var tenho = ler("montariasTenho", {});
    var normais = M.filter(function (m) { return !m.loja; }), loja = M.filter(function (m) { return m.loja; });
    function conta(l) { return l.filter(function (m) { return tenho[m.nome]; }).length; }
    return grupo(ICO.montarias, "Mounts", "montarias.html#montarias",
      linha(ICO.montaria, "Mounts", conta(normais), normais.length) +
      linha(ICO.store, "Store Mounts", conta(loja), loja.length));
  }

  function blocoBestiario() {
    var C = window.BESTIARIO;
    if (!C) return "";
    var completos = ler("bestiarioCompletos", {}), wardens = ler("bestiarioWardens", {}), cores = ler("bestiarioSoulCores", {});
    var feitas = C.filter(function (c) { return completos[c.nome]; });
    var ptsTot = soma(C, function (c) { return c.pontos || 0; }), pts = soma(feitas, function (c) { return c.pontos || 0; });
    var comW = C.filter(function (c) { return c.pontosWarden; });
    var wFeitos = C.filter(function (c) { return wardens[c.nome]; });
    var wPts = soma(wFeitos, function (c) { return c.pontosWarden || 0; });
    var comCore = C.filter(function (c) { return c.soulCore; });
    return grupo(ICO.bestiario, "Bestiary", "bestiario.html#criaturas",
      linha("bestiario-completo", "Bestiários completos", feitas.length, C.length) +
      linha(ICO.charm, "Charm points", pts, ptsTot) +
      linha(ICO.warden, "Echo Wardens mortos", wFeitos.length, comW.length, "+" + milhar(wPts) + " charm points") +
      linha(ICO.core, "Soul Cores completos", comCore.filter(function (c) { return cores[c.nome]; }).length, comCore.length) +
      '<div class="st-total">' + ico(ICO.charm) + "<span>Total de charm points: <b>" + milhar(pts + wPts) + "</b></span></div>");
  }

  function caixa(conteudo) {
    return '<div class="Box caixa-stats"><div class="Corner-tl"></div><div class="Corner-tr"></div>' +
      '<div class="Border_1"></div><div class="BorderTitleText"><div class="Title">Estatísticas</div></div>' +
      '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' + conteudo + "</div></div></div>" +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
  }

  // o quadro começa na altura da barra vermelha do topo do conteúdo (ou da primeira caixa, se a página não tiver)
  function alinhar() {
    if (!coluna) return;
    var pag = document.getElementById("Pagina");
    var box = document.querySelector("#ContentColumn .Box");
    if (!pag || !box) return;
    var topo = box.getBoundingClientRect().top - pag.getBoundingClientRect().top;
    coluna.style.paddingTop = Math.max(0, Math.round(topo - 4)) + "px";   // -4: margem de cima da Box
  }

  // ---------- exportar / importar as marcações (backup, outro navegador ou outro endereço do site) ----------
  // só as chaves do Tibia Collection (o localStorage é dividido com outros sites do mesmo domínio)
  var NOSSAS = /^(bestiario|bosstiary|outfit|montaria|menuAbertos|rotacao|personage)/;   // personagens e as marcações de cada um
  function msg(t, erro) {
    var m = document.getElementById("st-msg");
    if (m) { m.textContent = t; m.classList.toggle("st-erro", !!erro); }
  }
  function exportar() {
    var dados = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (NOSSAS.test(k)) dados[k] = localStorage.getItem(k);
      }
    } catch (e) { msg("Este navegador não deixou ler as marcações.", true); return; }
    var hoje = new Date().toISOString().slice(0, 10);
    var json = JSON.stringify({ app: "Tibia Collection", versao: 1, exportado: new Date().toISOString(), dados: dados }, null, 1);
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    a.download = "tibia-collection-marcacoes-" + hoje + ".json";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    msg("Arquivo exportado (" + Object.keys(dados).length + " grupos de marcações).");
  }
  function importar(arquivo) {
    var r = new FileReader();
    r.onload = function () {
      var obj;
      try { obj = JSON.parse(r.result); } catch (e) { obj = null; }
      if (!obj || obj.app !== "Tibia Collection" || !obj.dados) { msg("Esse arquivo não é um backup do Tibia Collection.", true); return; }
      var chaves = Object.keys(obj.dados).filter(function (k) { return NOSSAS.test(k) && typeof obj.dados[k] === "string"; });
      if (!window.confirm("Importar o backup de " + String(obj.exportado || "").slice(0, 10).split("-").reverse().join("/") +
          "?\nAs marcações deste navegador serão substituídas pelas do arquivo.")) return;
      try {
        for (var i = localStorage.length - 1; i >= 0; i--) { var k = localStorage.key(i); if (NOSSAS.test(k)) localStorage.removeItem(k); }
        chaves.forEach(function (k) { localStorage.setItem(k, obj.dados[k]); });
      } catch (e) { msg("Não foi possível salvar as marcações neste navegador.", true); return; }
      location.reload();
    };
    r.onerror = function () { msg("Não foi possível ler o arquivo.", true); };
    r.readAsText(arquivo);
  }

  function atualizar() {
    if (!coluna) return;
    coluna.innerHTML = caixa(blocoBosstiary() + blocoBestiario() + blocoOutfits() + blocoMontarias() +
      '<div class="st-backup" title="Suas marcações ficam salvas neste navegador. Exporte um backup para levar a outro navegador ou computador.">' +
        '<span class="st-nota">Marcações:</span>' +
        '<button type="button" class="botao-sec st-bk" data-acao="exportar" title="Baixa um arquivo com todas as suas marcações (bosses, bestiário, outfits e mounts)">Exportar</button>' +
        '<button type="button" class="botao-sec st-bk" data-acao="importar" title="Carrega um arquivo exportado antes (substitui as marcações deste navegador)">Importar</button>' +
        '<input type="file" id="st-arquivo" accept=".json,application/json" hidden>' +
      "</div>" + '<p class="st-msg" id="st-msg" role="status"></p>');
    alinhar();
  }

  function iniciar() {
    var pag = document.getElementById("Pagina");
    if (!pag) return;
    coluna = document.createElement("div");
    coluna.id = "StatsColumn";
    coluna.className = "Content";
    pag.appendChild(coluna);
    coluna.addEventListener("click", function (e) {
      var b = e.target.closest(".st-bk");
      if (!b) return;
      if (b.getAttribute("data-acao") === "exportar") exportar();
      else document.getElementById("st-arquivo").click();
    });
    coluna.addEventListener("change", function (e) {
      if (e.target.id === "st-arquivo" && e.target.files[0]) importar(e.target.files[0]);
    });
    var faltam = DADOS.filter(function (d) { return !window[d[0]]; });
    var pendentes = faltam.length;
    atualizar();
    faltam.forEach(function (d) {
      var s = document.createElement("script");
      s.src = d[1] + "?v=" + Math.floor(Date.now() / 6e5);    // muda a cada 10 min: cache curto
      s.onload = s.onerror = function () { if (--pendentes === 0) atualizar(); };
      document.body.appendChild(s);
    });
    window.addEventListener("resize", alinhar);
    window.addEventListener("load", alinhar);
    // marcações feitas em outra aba
    window.addEventListener("storage", atualizar);
  }

  window.TCStats = { atualizar: atualizar };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
