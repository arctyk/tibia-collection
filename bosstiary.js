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

  window.TCBosstiary = {
    KILLS: KILLS, PONTOS: PONTOS, NIVEIS: NIVEIS,
    ler: ler, guardar: guardar, pontosAte: pontosAte, bonus: bonus, resumo: resumo,
    nivel: function (k) { return ler()[k] || 0; },
    definir: function (k, n) {
      var v = ler();
      if (n > 0) v[k] = n; else delete v[k];
      guardar(v);
    }
  };
})();
