/* Funções comuns às páginas que usam as criaturas do bestiário (filtro do Bestiary, Map e Calculators).
   Depende de bestiario-dados.js e, se carregado, criaturas-extra.js. Expõe window.TCCriaturas. */
(function () {
  "use strict";

  var LISTA = window.BESTIARIO || [];
  var EXTRA = window.CRIATURAS_EXTRA || {};

  // dificuldade do bestiário -> Delivery Tasks em que a criatura pode aparecer (Task Board, Winter Update 2025)
  var TAREFAS = ["Beginner", "Adept", "Expert", "Master"];
  var TAREFA_DIF = { Easy: ["Beginner", "Adept"], Medium: ["Adept", "Expert"], Hard: ["Expert", "Master"], Challenging: ["Master"] };
  var TAREFA_INFO = {
    Beginner: "Criaturas Fáceis (Common e Uncommon)", Adept: "Criaturas Fáceis e Médias · level 30+",
    Expert: "Criaturas Médias e Difíceis · level 150+", Master: "Criaturas Difíceis e Desafiadoras · level 400+"
  };

  var DIFS = ["Harmless", "Trivial", "Easy", "Medium", "Hard", "Challenging", "Unknown"];
  var DIF_PT = { Harmless: "Inofensivo", Trivial: "Trivial", Easy: "Fácil", Medium: "Médio", Hard: "Difícil", Challenging: "Desafiador", Unknown: "A confirmar" };
  var RARIDADES = ["Common", "Uncommon", "Rare", "Very Rare"];
  var RARIDADE_PT = { Common: "Comum", Uncommon: "Incomum", Rare: "Rara", "Very Rare": "Muito rara" };

  // mesma ordem do campo "el" de criaturas-extra.js
  var ELEMENTOS = [
    { id: "fisico", nome: "Físico", ico: "img/icones/fisico.png" },
    { id: "terra", nome: "Terra", ico: "img/icones/terra.gif" },
    { id: "fogo", nome: "Fogo", ico: "img/icones/fogo.gif" },
    { id: "gelo", nome: "Gelo", ico: "img/icones/gelo.gif" },
    { id: "energia", nome: "Energia", ico: "img/icones/energia.gif" },
    { id: "morte", nome: "Morte", ico: "img/icones/morte.gif" },
    { id: "sagrado", nome: "Sagrado", ico: "img/icones/sagrado.gif" }
  ];

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function milhar(n) { return Number(n).toLocaleString("pt-BR"); }
  function num(v) { var n = parseInt(String(v == null ? "" : v).replace(/[^\d]/g, ""), 10); return isNaN(n) ? null : n; }
  function nome(c) { return c.exibir || c.nome; }
  function wiki(p) { return "https://tibia.fandom.com/wiki/" + encodeURIComponent(p.replace(/ /g, "_")); }
  function ler(k, padrao) { try { var v = localStorage.getItem(k); return v == null ? padrao : JSON.parse(v); } catch (e) { return padrao; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } }

  function hp(c) { return num(c.hp); }
  function xp(c) { return num(c.xp); }
  function xpPorHp(c) { var h = hp(c), x = xp(c); return h && x != null ? x / h : null; }
  // ocorrência também conta (TibiaWiki "Task Board", tibia.gg): Very Rare nunca aparece; Beginner só tem Common e Uncommon
  function tarefas(c) {
    if (c.raridade === "Very Rare") return [];
    var t = TAREFA_DIF[c.dificuldade] || [];
    return c.raridade === "Rare" ? t.filter(function (x) { return x !== "Beginner"; }) : t;
  }
  // level mínimo de cada dificuldade (Weekly Tasks e, desde o Winter Update 2026, Bounty Tasks)
  var TAREFA_LEVEL = { Beginner: 1, Adept: 30, Expert: 150, Master: 400 };
  function elementos(c) { var e = EXTRA[c.nome]; return e ? e.el : null; }
  function extra(c) { return EXTRA[c.nome] || {}; }

  // sprite recortado e centralizado (mesmo desenho da tabela do Bestiary)
  function sprite(c, lado) {
    lado = lado || 44;
    if (!c.sprite) return '<div class="spr" style="flex-basis:' + (lado + 2) + "px;height:" + (lado + 2) + 'px"></div>';
    var r = c.recorte;
    if (!r) return '<div class="spr"><img loading="lazy" src="' + esc(c.sprite) + '" alt=""></div>';
    var k = Math.min(1, lado / Math.max(r[2], r[3]));
    var px = function (n) { return Math.round(n * k) + "px"; };
    return '<div class="spr" style="flex-basis:' + (lado + 2) + "px;height:" + (lado + 2) + 'px"><div class="spr-corte" style="width:' + px(r[2]) + ";height:" + px(r[3]) + '">' +
      '<img loading="lazy" src="' + esc(c.sprite) + '" alt="" style="width:' + px(r[4]) + ";height:" + px(r[5]) +
      ";margin-left:-" + px(r[0]) + ";margin-top:-" + px(r[1]) + '"></div></div>';
  }

  function badgeTarefa(t, curto) {
    return '<span class="badge-tarefa tarefa-' + t.toLowerCase() + '" title="Delivery Task ' + t + ": " + esc(TAREFA_INFO[t]) + '">' +
      (curto ? t.charAt(0) : t) + "</span>";
  }

  // fraquezas (> 100%) em ordem, como chips com ícone
  function chipsElementos(c, so) {
    var el = elementos(c);
    if (!el) return '<span class="sem-dano">—</span>';
    var itens = ELEMENTOS.map(function (e, i) { return { e: e, v: el[i] }; })
      .filter(function (x) { return so === "todos" ? true : x.v > 100; })
      .sort(function (a, b) { return b.v - a.v; });
    if (!itens.length) return '<span class="sem-dano">nenhuma</span>';
    return itens.map(function (x) {
      return '<span class="el-mod' + (x.v > 100 ? " fraco" : x.v < 100 ? " forte" : "") + '" title="' + x.e.nome + ": recebe " + x.v + '% do dano">' +
        '<img class="pixel" src="' + x.e.ico + '" alt="">' + x.v + "%</span>";
    }).join(" ");
  }

  // imagem de item: a coleta salva em img/task-itens/; o que faltar vem direto da TibiaWiki
  function imgItem(item) {
    return item.img || (window.IMG_WIKI && window.IMG_WIKI[item.nome]) || "https://tibia.fandom.com/wiki/Special:FilePath/" + encodeURIComponent(item.nome.replace(/ /g, "_")) + ".gif";
  }

  var PORNOME = {};
  LISTA.forEach(function (c) { PORNOME[c.nome] = c; PORNOME[c.nome.toLowerCase()] = c; PORNOME[nome(c).toLowerCase()] = c; });
  function achar(n) { return PORNOME[n] || PORNOME[String(n).toLowerCase()] || null; }

  window.TCCriaturas = {
    lista: LISTA, extra: extra, achar: achar,
    TAREFAS: TAREFAS, TAREFA_INFO: TAREFA_INFO, TAREFA_LEVEL: TAREFA_LEVEL, DIFS: DIFS, DIF_PT: DIF_PT, RARIDADES: RARIDADES, RARIDADE_PT: RARIDADE_PT, ELEMENTOS: ELEMENTOS,
    esc: esc, milhar: milhar, num: num, nome: nome, wiki: wiki, ler: ler, guardar: guardar,
    hp: hp, xp: xp, xpPorHp: xpPorHp, tarefas: tarefas, elementos: elementos,
    sprite: sprite, badgeTarefa: badgeTarefa, chipsElementos: chipsElementos, imgItem: imgItem
  };
})();
