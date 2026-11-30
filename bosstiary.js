/* Regras do Bosstiary e marcações do usuário (compartilhado pela página de bosses e pelo quadro de estatísticas).
   Fonte: TibiaWiki (Cyclopedia#Bosstiary e Bosstiary/Categories), nov/2026.
     Níveis: 1 = Prowess, 2 = Expertise, 3 = Mastery.
     Bane:    25 / 100 / 300 kills ->  5 / 15 / 30 pontos (50 no total)
     Archfoe:  5 /  20 /  60 kills -> 10 / 30 / 60 pontos (100 no total)
     Nemesis:  1 /   3 /   5 kills -> 10 / 30 / 60 pontos (100 no total)
   Bônus de loot de equipamento do boss no slot: 25% + 1% a cada 10 pontos até 250 (50%); +1% a cada 20 pontos até
   1250 (100%); depois cada +1% custa 5 pontos a mais que o anterior (25, 30, 35...). Mastery soma +25% ao boss no slot.
   Slots: o 1º ao conseguir o primeiro Prowess; o 2º com 1500 pontos. */
(function () {
  "use strict";

  var KILLS = { bane: [25, 100, 300], archfoe: [5, 20, 60], nemesis: [1, 3, 5] };
  var PONTOS = { bane: [5, 15, 30], archfoe: [10, 30, 60], nemesis: [10, 30, 60] };
  var NIVEIS = ["", "Prowess", "Expertise", "Mastery"];
  var CHAVE = "bosstiaryNiveis";

  function ler() { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; } }
  function guardar(v) { try { localStorage.setItem(CHAVE, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } }

  // pontos acumulados até o nível n (0 a 3)
  function pontosAte(tipo, n) {
    var p = PONTOS[tipo] || PONTOS.archfoe;
    return p.slice(0, n).reduce(function (s, x) { return s + x; }, 0);
  }

  function bonus(p) {
    if (p <= 250) return 25 + Math.floor(p / 10);
    if (p <= 1250) return 50 + Math.floor((p - 250) / 20);
    var resto = p - 1250, n = 0;
    while (resto >= 25 + 5 * n) { resto -= 25 + 5 * n; n++; }
    return 100 + n;
  }
  // pontos que faltam para o próximo +1% de bônus
  function faltaProximo(p) {
    var b = bonus(p), q = p;
    while (bonus(q) === b) q++;
    return q - p;
  }

  // lista: [{k: chave do Bosstiary, t: "bane"|"archfoe"|"nemesis"}] (uma por entrada, sem repetir)
  function resumo(lista) {
    var niveis = ler(), r = { pontos: 0, max: 0, prowess: 0, expertise: 0, mastery: 0, total: lista.length };
    lista.forEach(function (x) {
      var n = niveis[x.k] || 0;
      r.pontos += pontosAte(x.t, n);
      r.max += pontosAte(x.t, 3);
      if (n >= 1) r.prowess++;
      if (n >= 2) r.expertise++;
      if (n >= 3) r.mastery++;
    });
    r.bonus = bonus(r.pontos);
    r.bonusMax = bonus(r.max);
    r.slots = r.prowess ? (r.pontos >= 1500 ? 2 : 1) : 0;
    r.falta = faltaProximo(r.pontos);
    return r;
  }

  // ---------- kills de cada boss (contador da página de bosses e da rotação) ----------
  // Kills e nível andam juntos: digitar as kills marca (ou desmarca) Prowess / Expertise / Mastery,
  // e marcar um nível põe as kills dele (ver definirNivel).
  var CHAVE_KILLS = "bosstiaryKills";
  var sincronizado = false;
  function lerKillsBruto() { try { return JSON.parse(localStorage.getItem(CHAVE_KILLS)) || {}; } catch (e) { return {}; } }
  function guardarKills(v) { try { localStorage.setItem(CHAVE_KILLS, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } }
  // níveis marcados antes de existir o contador: as kills sobem até o mínimo do nível marcado (uma vez por página)
  function sincronizar() {
    sincronizado = true;
    var tipos = {};
    (window.BOSSTIARY_LISTA || []).forEach(function (x) { tipos[x.k] = x.t; });
    (window.BOSSES || []).forEach(function (b) { if (b.tipo) tipos[b.bosstiary || b.nome] = b.tipo; });
    var niveis = ler(), v = lerKillsBruto(), mudou = false;
    Object.keys(niveis).forEach(function (k) {
      var n = niveis[k], lim = KILLS[tipos[k]];
      if (lim && n > 0 && (v[k] || 0) < lim[n - 1]) { v[k] = lim[n - 1]; mudou = true; }
    });
    if (mudou) guardarKills(v);
  }
  function lerKills() { if (!sincronizado) sincronizar(); return lerKillsBruto(); }
  function nivelPorKills(tipo, n) {
    var k = KILLS[tipo] || KILLS.archfoe, nv = 0;
    k.forEach(function (x, i) { if (n >= x) nv = i + 1; });
    return nv;
  }
  function definirKills(k, tipo, n) {
    var v = lerKills();
    n = Math.max(0, Math.floor(Number(n) || 0));
    if (n > 0) v[k] = n; else delete v[k];
    guardarKills(v);
    var nv = nivelPorKills(tipo, n), niveis = ler();
    if (nv !== (niveis[k] || 0)) { if (nv > 0) niveis[k] = nv; else delete niveis[k]; guardar(niveis); }
    return n;
  }

  // ---------- rotações (várias, com nome; bosses na ordem escolhida) ----------
  // rotacaoListas = [{id, nome, bosses: [nomes]}]. A versão antiga guardava uma lista só em rotacaoLista:
  // ela vira a "Rotação 1" e o histórico sem rotação passa a ser dela.
  var CHAVE_ROTS = "rotacaoListas";
  function novoId() { return "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function guardarRotacoes(l) { try { localStorage.setItem(CHAVE_ROTS, JSON.stringify(l)); } catch (e) { /* sem armazenamento */ } }
  function lerRotacoes() {
    try { var v = JSON.parse(localStorage.getItem(CHAVE_ROTS)); if (Array.isArray(v)) return v; } catch (e) { /* inválido */ }
    var antiga = [];
    try { antiga = JSON.parse(localStorage.getItem("rotacaoLista")) || []; } catch (e) { /* inválido */ }
    if (!Array.isArray(antiga) || !antiga.length) return [];
    var r = [{ id: novoId(), nome: "Rotação 1", bosses: antiga }];
    guardarRotacoes(r);
    try {
      var h = JSON.parse(localStorage.getItem("rotacaoHistorico")) || [];
      h.forEach(function (x) { if (!x.rot) { x.rot = r[0].id; x.nome = r[0].nome; } });
      localStorage.setItem("rotacaoHistorico", JSON.stringify(h));
      localStorage.removeItem("rotacaoLista");
    } catch (e) { /* sem armazenamento */ }
    return r;
  }
  function rotacaoPorId(id) { return lerRotacoes().filter(function (r) { return r.id === id; })[0] || null; }
  function criarRotacao(nome, bosses) {
    var l = lerRotacoes(), r = { id: novoId(), nome: String(nome).trim() || "Rotação " + (l.length + 1), bosses: bosses || [] };
    l.push(r);
    guardarRotacoes(l);
    return r;
  }
  function mudarRotacao(id, fn) {
    var l = lerRotacoes();
    l.forEach(function (r) { if (r.id === id) fn(r); });
    guardarRotacoes(l);
  }

  window.TCBosstiary = {
    KILLS: KILLS, PONTOS: PONTOS, NIVEIS: NIVEIS,
    ler: ler, guardar: guardar, pontosAte: pontosAte, bonus: bonus, resumo: resumo,
    nivel: function (k) { return ler()[k] || 0; },
    definir: function (k, n) {
      var v = ler();
      if (n > 0) v[k] = n; else delete v[k];
      guardar(v);
    },
    kills: function (k) { return lerKills()[k] || 0; },
    definirKills: definirKills,
    // marcar o nível n conta as kills dele (P = 25 kills de um bane, por exemplo); desmarcar baixa as kills
    // para o nível que sobrou, quando elas passavam dele
    definirNivel: function (k, tipo, n) {
      var lim = KILLS[tipo] || KILLS.archfoe, kills = lerKills()[k] || 0, v = ler();
      if (n > 0) v[k] = n; else delete v[k];
      guardar(v);
      var alvo = kills;
      if (n > 0 && kills < lim[n - 1]) alvo = lim[n - 1];
      if (n < 3 && kills >= lim[n]) alvo = n > 0 ? lim[n - 1] : 0;
      if (alvo !== kills) {
        var t = lerKills();
        if (alvo > 0) t[k] = alvo; else delete t[k];
        guardarKills(t);
      }
    },
    maisUmaKill: function (k, tipo) { return definirKills(k, tipo, (lerKills()[k] || 0) + 1); },
    killsMastery: function (tipo) { return (KILLS[tipo] || KILLS.archfoe)[2]; },
    rotacoes: lerRotacoes,
    guardarRotacoes: guardarRotacoes,
    rotacaoPorId: rotacaoPorId,
    criarRotacao: criarRotacao,
    renomearRotacao: function (id, nome) { mudarRotacao(id, function (r) { r.nome = String(nome).trim() || r.nome; }); },
    excluirRotacao: function (id) { guardarRotacoes(lerRotacoes().filter(function (r) { return r.id !== id; })); },
    ordenarRotacao: function (id, bosses) { mudarRotacao(id, function (r) { r.bosses = bosses; }); },
    alternarNaRotacao: function (id, nome, incluir) {
      mudarRotacao(id, function (r) {
        r.bosses = r.bosses.filter(function (x) { return x !== nome; });
        if (incluir) r.bosses.push(nome);
      });
    },
    rotacoesDoBoss: function (nome) { return lerRotacoes().filter(function (r) { return r.bosses.indexOf(nome) !== -1; }); }
  };
})();
