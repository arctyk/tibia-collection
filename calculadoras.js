/* Página Calculators: Loot Split, Exercise Weapons, Imbuements, Exp Share, Stamina, Blessings e Charm Finder.
   Cada calculadora aparece sozinha (calculadoras.html#id). Fórmulas: TibiaWiki. Os valores digitados ficam salvos neste navegador. */
(function () {
  "use strict";

  var T = window.TCCriaturas;
  var raiz = document.getElementById("conteudo-calc");
  if (!T || !raiz) return;
  var esc = T.esc, milhar = T.milhar;

  /* ---------------- utilidades ---------------- */
  function int(v) { var n = parseInt(String(v == null ? "" : v).replace(/[^\d-]/g, ""), 10); return isNaN(n) ? 0 : n; }
  function dec(v) { var n = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isNaN(n) ? 0 : n; }
  function fmt(n, casas) {
    return Number(n).toLocaleString("pt-BR", { minimumFractionDigits: casas || 0, maximumFractionDigits: casas || 0 });
  }
  function kk(n) {   // 1.234.567 -> "1,23kk"
    var a = Math.abs(n);
    if (a >= 1e6) return fmt(n / 1e6, 2) + "kk";
    if (a >= 1e3) return fmt(n / 1e3, 1) + "k";
    return fmt(n);
  }
  function caixa(id, titulo, conteudo) {
    return '<div class="Box calc-box" id="' + id + '"><div class="Corner-tl"></div><div class="Corner-tr"></div><div class="Border_1"></div>' +
      '<div class="BorderTitleText"><div class="Title">' + titulo + "</div></div>" +
      '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' + conteudo + "</div></div></div>" +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div><div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
  }
  function campo(id, rotulo, valor, extra) {
    return '<label class="calc-campo"><span>' + rotulo + '</span><input id="' + id + '" value="' + esc(valor) + '" ' + (extra || 'inputmode="numeric"') + "></label>";
  }
  function copiar(txt, bt) {
    var ok = function () { var o = bt.textContent; bt.textContent = "Copiado!"; setTimeout(function () { bt.textContent = o; }, 1200); };
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(ok, function () { window.prompt("Copie:", txt); });
    else window.prompt("Copie:", txt);
  }

  // valores salvos (personagem: por personagem; o resto vale para todos)
  var pers = Object.assign({ level: "", hp: "", mana: "", charmNivel: "3" }, T.ler("calcPersonagem", {}));
  var calc = Object.assign({ cfLog: "", cfCharms: ["zap", "freeze", "enflame", "poison", "curse", "divine", "wound", "overpower", "overflux"], cfSlots: "6", cfDano: "",
    lsLog: "", lsExtras: {}, lsFora: [],
    exModo: "alvo", exVoc: "", exSkill: "", exAtual: "", exPct: "100", exAlvo: "", exDummy: "0", exDobro: "0", exQtd: { r: "", d: "", l: "" },
    imNome: "Vampirism", imPrecos: {}, imToken: "",
    esLevel: "", esLevels: "", esVocs: [], esXp: "",
    stAtual: "", stAlvo: "42:00", blLevel: "", blTof: "1" }, T.ler("calcValores", {}));
  function salvar() { T.guardar("calcPersonagem", pers); T.guardar("calcValores", calc); }

  // personagem ativo (quadro Personagem): preenche o level se ainda estiver vazio
  (function () {
    var e = T.ler("personagens", null);
    if (!e || !e.lista) return;
    var p = e.lista.filter(function (x) { return x.id === e.ativo; })[0];
    if (p && p.info && p.info.level && !pers.level) {
      pers.level = String(p.info.level);
      if (p.info.vocacao) pers.voc = String(p.info.vocacao);
      var est = estimarVida(p.info.vocacao, p.info.level);
      if (est && !pers.hp) { pers.hp = String(est.hp); pers.mana = String(est.mana); }
    }
  })();
  // HP e mana sem equipamento, pela vocação (TibiaWiki: Hitpoints / Mana)
  function estimarVida(voc, lv) {
    voc = String(voc || "").toLowerCase(); lv = int(lv);
    if (lv < 8) return null;
    var g = voc.indexOf("knight") !== -1 ? [15, 5] : voc.indexOf("paladin") !== -1 ? [10, 15] :
      voc.indexOf("sorcerer") !== -1 || voc.indexOf("druid") !== -1 ? [5, 30] : voc.indexOf("monk") !== -1 ? [10, 10] : null;
    return g ? { hp: 185 + g[0] * (lv - 8), mana: 90 + g[1] * (lv - 8) } : null;
  }

  /* ---------------- charms ---------------- */
  // el = índice no array de resistências (físico, terra, fogo, gelo, energia, morte, sagrado)
  var CHARMS = [
    { id: "wound", nome: "Wound", el: 0 }, { id: "poison", nome: "Poison", el: 1 }, { id: "enflame", nome: "Enflame", el: 2 },
    { id: "freeze", nome: "Freeze", el: 3 }, { id: "zap", nome: "Zap", el: 4 }, { id: "curse", nome: "Curse", el: 5 },
    { id: "divine", nome: "Divine Wrath", el: 6 },
    { id: "overpower", nome: "Overpower", fixo: "hp" }, { id: "overflux", nome: "Overflux", fixo: "mana" }
  ];
  var CHANCE = { 1: 0.05, 2: 0.10, 3: 0.11 };
  // dano de um disparo do charm na criatura (antes da mitigação do monstro)
  function danoCharm(ch, hpCriatura, res, p) {
    if (ch.fixo === "hp") return Math.min(0.05 * int(p.hp), 0.08 * hpCriatura);
    if (ch.fixo === "mana") return Math.min(0.025 * int(p.mana), 0.08 * hpCriatura);
    var base = Math.min(0.05 * hpCriatura, 2 * int(p.level));
    return base * (res ? res[ch.el] : 100) / 100;
  }
  function seletorNivel(id) {
    return '<label class="calc-campo"><span>Nível dos charms</span><select id="' + id + '">' +
      [["1", "I (5% de chance)"], ["2", "II (10%)"], ["3", "III (11%)"]].map(function (o) {
        return '<option value="' + o[0] + '"' + (pers.charmNivel === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></label>";
  }
  function camposPersonagem(pref) {
    return '<div class="calc-linha">' + campo(pref + "-level", "Level", pers.level) + campo(pref + "-hp", "Vida máxima", pers.hp) +
      campo(pref + "-mana", "Mana máxima", pers.mana) + seletorNivel(pref + "-nivel") + "</div>";
  }

  /* ---------------- Charm Finder ---------------- */
  var EXEMPLO_HUNT = "Session data: From 2026-11-30, 20:00:00 to 2026-11-30, 21:00:00\nSession: 01:00h\nRaw XP Gain: 4,500,000\nXP Gain: 6,750,000\n" +
    "Loot: 1,200,000\nSupplies: 450,000\nBalance: 750,000\nDamage: 9,800,000\nHealing: 1,100,000\nKilled Monsters:\n  420x dragon\n  210x dragon lord\n" +
    "  95x frost dragon\n  60x hydra\n  35x wyrm\nLooted Items:\n  3,210x a gold coin";
  function htmlCharmFinder() {
    return '<p class="calc-intro">Cole o <b>Hunt Analyzer</b> de uma hunt e marque os charms que você tem. O cálculo escolhe qual charm colocar em ' +
      "cada criatura para dar o maior dano total (mais kills e mais vida = mais ataques em que o charm pode disparar).</p>" +
      camposPersonagem("cf") +
      '<div class="calc-linha"><label class="calc-campo"><span>Charms ativos ao mesmo tempo</span><input id="cf-slots" value="' + esc(calc.cfSlots) +
        '" inputmode="numeric"></label><label class="calc-campo"><span>Dano médio por ataque (opcional)</span><input id="cf-dano" value="' + esc(calc.cfDano) +
        '" inputmode="numeric" placeholder="ex.: 1500"></label></div>' +
      '<div class="calc-charms"><span class="ctrl-rotulo">Charms que você tem:</span>' + CHARMS.map(function (ch) {
        return '<label class="calc-chk"><input type="checkbox" class="cf-charm" value="' + ch.id + '"' + (calc.cfCharms.indexOf(ch.id) !== -1 ? " checked" : "") + "> " + ch.nome + "</label>";
      }).join("") + "</div>" +
      '<label class="calc-campo largo"><span>Hunt Analyzer</span><textarea id="cf-log" rows="8" placeholder="Cole aqui o texto copiado do Hunt Analyzer (Copy to clipboard)">' +
        esc(calc.cfLog) + "</textarea></label>" +
      '<div class="calc-botoes"><button type="button" class="botao-sec" id="cf-exemplo">Usar exemplo</button>' +
        '<button type="button" class="botao-sec" id="cf-limpar">Limpar</button></div>' +
      '<div id="cf-res"></div>';
  }
  // "Killed Monsters:" -> [{nome, kills, c}]
  function lerKills(txt) {
    var res = [], dentro = false;
    String(txt || "").split(/\r?\n/).forEach(function (l) {
      if (/^\s*Killed Monsters\s*:/i.test(l)) { dentro = true; return; }
      if (!dentro) return;
      if (/^\s*[A-Za-z][^:]*:\s*$/.test(l) || /^\S.*:/.test(l)) { dentro = false; return; }   // próxima seção (Looted Items:)
      var m = l.match(/^\s*([\d.,]+)\s*x\s+(.+?)\s*$/i);
      if (!m) return;
      var nome = m[2].replace(/^(a|an|the)\s+/i, ""), c = acharPlural(nome);
      res.push({ nome: nome, kills: int(m[1]), c: c });
    });
    return res;
  }
  function acharPlural(n) {
    var tent = [n, n.replace(/ies$/i, "y"), n.replace(/ves$/i, "f"), n.replace(/es$/i, ""), n.replace(/s$/i, ""),
      n.replace(/(\w+)s(\s.*)$/i, "$1$2"), n.replace(/men$/i, "man")];
    for (var i = 0; i < tent.length; i++) { var c = T.achar(tent[i]); if (c) return c; }
    return null;
  }
  function calcCharmFinder() {
    var out = document.getElementById("cf-res");
    var kills = lerKills(calc.cfLog);
    if (!calc.cfLog.trim()) { out.innerHTML = ""; return; }
    if (!kills.length) { out.innerHTML = '<p class="vazio-cel">Não achei a parte "Killed Monsters:" no texto colado.</p>'; return; }
    if (!int(pers.level)) { out.innerHTML = '<p class="vazio-cel">Preencha level, vida e mana do personagem para calcular o dano dos charms.</p>'; return; }
    var validos = kills.filter(function (k) { return k.c && T.hp(k.c); });
    var donos = CHARMS.filter(function (ch) { return calc.cfCharms.indexOf(ch.id) !== -1; });
    var slots = Math.max(1, Math.min(int(calc.cfSlots) || 1, donos.length || 1));
    var chance = CHANCE[pers.charmNivel];
    // valor de um charm numa criatura: kills × vida × dano por disparo (∝ dano total do charm na hunt)
    var valor = validos.map(function (k) {
      var hp = T.hp(k.c), res = T.elementos(k.c);
      return donos.map(function (ch) { var d = danoCharm(ch, hp, res, pers); return { d: d, v: k.kills * hp * d }; });
    });
    // programação dinâmica: cada criatura recebe no máximo 1 charm, cada charm vai para no máximo 1 criatura
    var nC = donos.length, estados = { 0: { v: 0, esc: [] } };
    validos.forEach(function (k, i) {
      var novos = {};
      Object.keys(estados).forEach(function (mk) {
        var e = estados[mk], m = +mk;
        if (!novos[m] || novos[m].v < e.v) novos[m] = { v: e.v, esc: e.esc };
        if (e.esc.length >= slots) return;
        for (var j = 0; j < nC; j++) {
          if (m & (1 << j) || valor[i][j].v <= 0) continue;
          var nm = m | (1 << j), nv = e.v + valor[i][j].v;
          if (!novos[nm] || novos[nm].v < nv) novos[nm] = { v: nv, esc: e.esc.concat([[i, j]]) };
        }
      });
      estados = novos;
    });
    var melhor = { v: -1, esc: [] };
    Object.keys(estados).forEach(function (m) { if (estados[m].v > melhor.v) melhor = estados[m]; });
    var porCriatura = {};
    melhor.esc.forEach(function (x) { porCriatura[x[0]] = x[1]; });
    var danoMedio = int(calc.cfDano);
    var linhas = validos.map(function (k, i) {
      var j = porCriatura[i], ch = j != null ? donos[j] : null;
      var alt = donos.map(function (c2, jj) { return { ch: c2, d: valor[i][jj].d }; }).sort(function (a, b) { return b.d - a.d; })[0];
      return { k: k, ch: ch, d: ch ? valor[i][j].d : 0, alt: alt };
    }).sort(function (a, b) { return (b.ch ? 1 : 0) - (a.ch ? 1 : 0) || b.k.kills * T.hp(b.k.c) - a.k.kills * T.hp(a.k.c); });
    var semDados = kills.filter(function (k) { return !(k.c && T.hp(k.c)); });
    out.innerHTML = '<div class="tabela-rolagem"><table class="tabela-outfits calc-tabela"><thead><tr><th>Criatura</th><th>Kills</th><th>HP</th>' +
      "<th>Charm recomendado</th><th>Dano por disparo</th>" + (danoMedio ? "<th>Dano a mais (aprox.)</th>" : "") + "</tr></thead><tbody>" +
      linhas.map(function (l, i) {
        var hp = T.hp(l.k.c);
        return '<tr class="' + (i % 2 ? "Even" : "Odd") + (l.ch ? " melhor" : "") + '"><td><div class="nome-cel-calc">' + T.sprite(l.k.c, 28) + "<b>" + esc(T.nome(l.k.c)) + "</b></div></td>" +
          '<td class="col-num">' + milhar(l.k.kills) + '</td><td class="col-num">' + milhar(hp) + "</td>" +
          "<td>" + (l.ch ? "<b>" + l.ch.nome + "</b>" : '<span class="sem-dano">sem charm' + (l.alt ? " (melhor livre: " + l.alt.ch.nome + ")" : "") + "</span>") + "</td>" +
          '<td class="col-num">' + (l.ch ? fmt(l.d) + " <small>(" + fmt(l.d / hp * 100, 1) + "%)</small>" : "—") + "</td>" +
          (danoMedio ? '<td class="col-num">' + (l.ch ? "+" + fmt(chance * l.d / danoMedio * 100, 1) + "%" : "—") + "</td>" : "") + "</tr>";
      }).join("") + "</tbody></table></div>" +
      '<p class="ctrl-dica">Charms ativos: ' + Math.min(slots, melhor.esc.length) + " de " + slots + ". Free account: 2 charms ao mesmo tempo; premium: 6; " +
      'com a expansão da Store, todos. "Dano a mais" = chance × dano do charm ÷ seu dano médio por ataque.' +
      (semDados.length ? " Sem dados no bestiário: " + esc(semDados.map(function (k) { return k.nome; }).join(", ")) + "." : "") + "</p>";
  }

  /* ---------------- Loot Split ---------------- */
  var EXEMPLO_PARTY = "Session data: From 2026-11-30, 20:00:00 to 2026-11-30, 21:30:00\nSession: 01:30h\nLoot Type: Market\nLoot: 4,820,000\n" +
    "Supplies: 1,960,000\nBalance: 2,860,000\nAldor Ironfist (Leader)\n\tLoot: 1,900,000\n\tSupplies: 620,000\n\tBalance: 1,280,000\n\tDamage: 2,100,000\n\tHealing: 900,000\n" +
    "Mira Leafsong\n\tLoot: 420,000\n\tSupplies: 540,000\n\tBalance: -120,000\n\tDamage: 3,050,000\n\tHealing: 2,400,000\n" +
    "Tarn Swiftarrow\n\tLoot: 1,500,000\n\tSupplies: 380,000\n\tBalance: 1,120,000\n\tDamage: 4,200,000\n\tHealing: 300,000\n" +
    "Zeph Stormcaller\n\tLoot: 1,000,000\n\tSupplies: 420,000\n\tBalance: 580,000\n\tDamage: 4,600,000\n\tHealing: 150,000";
  function htmlLootSplit() {
    return '<p class="calc-intro">Cole o <b>Party Hunt Analyzer</b> (botão "Copy to clipboard"). O lucro total é dividido em partes iguais e ' +
      "a calculadora mostra as transferências para cada um ficar com a mesma parte, já no formato do banco do NPC.</p>" +
      '<label class="calc-campo largo"><span>Party Hunt Analyzer</span><textarea id="ls-log" rows="8" placeholder="Cole aqui o texto do Party Hunt Analyzer">' +
        esc(calc.lsLog) + "</textarea></label>" +
      '<div class="calc-botoes"><button type="button" class="botao-sec" id="ls-exemplo">Usar exemplo</button>' +
        '<button type="button" class="botao-sec" id="ls-limpar">Limpar</button></div>' +
      '<div id="ls-res"></div>';
  }
  function lerParty(txt) {
    var jogadores = [], atual = null, sessao = 0;
    String(txt || "").split(/\r?\n/).forEach(function (l) {
      var s = l.match(/^\s*Session:\s*(\d+):(\d+)h/i);
      if (s) { sessao = int(s[1]) * 60 + int(s[2]); return; }
      if (!l.trim()) return;
      var kv = l.match(/^(\s*)(Loot|Supplies|Balance|Damage|Healing)\s*:\s*(-?[\d.,]+)/i);
      if (kv) {
        if (atual && (kv[1].length || jogadores.length)) atual[kv[2].toLowerCase()] = int(kv[3]);
        return;
      }
      if (/:/.test(l)) return;                     // Session data, Loot Type etc.
      atual = { nome: l.trim().replace(/\s*\(Leader\)\s*$/i, ""), lider: /\(Leader\)/i.test(l), loot: 0, supplies: 0, balance: 0, damage: 0, healing: 0 };
      jogadores.push(atual);
    });
    return { jogadores: jogadores, minutos: sessao };
  }
  function calcLootSplit() {
    var out = document.getElementById("ls-res");
    if (!calc.lsLog.trim()) { out.innerHTML = ""; return; }
    var p = lerParty(calc.lsLog);
    if (p.jogadores.length < 2) { out.innerHTML = '<p class="vazio-cel">Não achei pelo menos 2 jogadores no texto colado.</p>'; return; }
    var dentro = p.jogadores.filter(function (j) { return calc.lsFora.indexOf(j.nome) === -1; });
    p.jogadores.forEach(function (j) { j.extra = int(calc.lsExtras[j.nome]); j.liquido = j.balance - j.extra; });
    var total = dentro.reduce(function (s, j) { return s + j.liquido; }, 0);
    var parte = dentro.length ? Math.floor(total / dentro.length) : 0;
    // quem ficou com mais que a parte paga quem ficou com menos (do maior para o maior)
    var pagam = [], recebem = [];
    dentro.forEach(function (j) { var d = j.liquido - parte; if (d > 0) pagam.push({ j: j, v: d }); else if (d < 0) recebem.push({ j: j, v: -d }); });
    pagam.sort(function (a, b) { return b.v - a.v; }); recebem.sort(function (a, b) { return b.v - a.v; });
    var transf = [];
    var i = 0, k = 0;
    while (i < pagam.length && k < recebem.length) {
      var v = Math.min(pagam[i].v, recebem[k].v);
      if (v >= 1) transf.push({ de: pagam[i].j.nome, para: recebem[k].j.nome, v: v });
      pagam[i].v -= v; recebem[k].v -= v;
      if (pagam[i].v < 1) i++;
      if (recebem[k].v < 1) k++;
    }
    var horas = p.minutos / 60;
    out.innerHTML = '<div class="ls-resumo"><div><span>Lucro total</span><b class="' + (total < 0 ? "neg" : "pos") + '">' + fmt(total) + " gp</b></div>" +
      "<div><span>Para cada um (" + dentro.length + ")</span><b class=\"" + (parte < 0 ? "neg" : "pos") + '">' + fmt(parte) + " gp</b></div>" +
      (horas ? "<div><span>Por hora, cada</span><b>" + kk(parte / horas) + "/h</b></div><div><span>Sessão</span><b>" + Math.floor(p.minutos / 60) + "h" +
        String(p.minutos % 60).padStart(2, "0") + "</b></div>" : "") + "</div>" +
      '<div class="tabela-rolagem"><table class="tabela-outfits calc-tabela"><thead><tr><th>Divide?</th><th>Jogador</th><th>Loot</th><th>Supplies</th>' +
      '<th>Balance</th><th title="Gastos que o analyzer não conta (prey wildcard, boosts, imbuements...)">Gastos extras</th><th>Acerto</th></tr></thead><tbody>' +
      p.jogadores.map(function (j, n) {
        var fora = calc.lsFora.indexOf(j.nome) !== -1, d = fora ? 0 : parte - j.liquido;
        return '<tr class="' + (n % 2 ? "Even" : "Odd") + (fora ? " fora" : "") + '"><td class="col-num"><input type="checkbox" class="ls-dentro" data-nome="' + esc(j.nome) + '"' + (fora ? "" : " checked") + "></td>" +
          "<td><b>" + esc(j.nome) + "</b>" + (j.lider ? ' <small>(líder)</small>' : "") + "</td>" +
          '<td class="col-num">' + fmt(j.loot) + '</td><td class="col-num">' + fmt(j.supplies) + '</td><td class="col-num ' + (j.balance < 0 ? "neg" : "pos") + '">' + fmt(j.balance) + "</td>" +
          '<td class="col-num"><input class="ls-extra" data-nome="' + esc(j.nome) + '" value="' + (j.extra || "") + '" inputmode="numeric" placeholder="0"></td>' +
          '<td class="col-num">' + (fora ? "—" : d > 0 ? '<span class="pos">recebe ' + fmt(d) + "</span>" : d < 0 ? '<span class="neg">paga ' + fmt(-d) + "</span>" : "ok") + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<div class="mc-sec">Transferências</div>' +
      (transf.length ? '<div class="tabela-rolagem"><table class="tabela-outfits calc-tabela ls-tabela-transf"><thead><tr><th>Quem paga</th><th></th><th>Quem recebe</th>' +
        '<th>Valor</th><th>Comando no banco (dito por quem paga)</th></tr></thead><tbody>' + transf.map(function (t, n) {
        var cmd = "transfer " + Math.round(t.v) + " to " + t.para;
        return '<tr class="' + (n % 2 ? "Even" : "Odd") + '"><td><b class="neg">' + esc(t.de) + '</b></td><td class="ls-seta">→</td><td><b class="pos">' + esc(t.para) + "</b></td>" +
          '<td class="col-num"><b>' + fmt(t.v) + ' gp</b></td><td><code>' + esc(cmd) + '</code> <button type="button" class="botao-sec ls-copiar" data-cmd="' + esc(cmd) + '">Copiar</button></td></tr>';
      }).join("") + "</tbody></table></div>" +
        '<button type="button" class="botao-sec" id="ls-copiar-tudo">Copiar resumo</button>' : '<p class="vazio-cel">Ninguém precisa transferir.</p>') +
      '<p class="ctrl-dica">O comando <code>transfer</code> é dito ao NPC do banco por quem paga. Gastos extras saem do balance da pessoa antes da divisão. ' +
      "Desmarque quem não entra na divisão.</p>";
    out._transf = transf;
    out._parte = parte;
  }

  /* ---------------- Exercise Weapons ---------------- */
  // TibiaWiki (Formulae, Exercise Weapons): pontos para passar do skill s = A × b^(s − c)
  var SKILLS = {
    magic: { nome: "Magic Level", A: 1600, c: 0, carga: 600, arma: "Wand/Rod", unid: "mana" },
    melee: { nome: "Sword/Axe/Club", A: 50, c: 10, carga: 7.2, arma: "Sword/Axe/Club", unid: "tentativas" },
    fist: { nome: "Fist Fighting", A: 50, c: 10, carga: 7.2, arma: "Wraps", unid: "tentativas" },
    distance: { nome: "Distance", A: 30, c: 10, carga: 4.32, arma: "Bow", unid: "tentativas" },
    shield: { nome: "Shielding", A: 100, c: 10, carga: 14.4, arma: "Shield", unid: "bloqueios" }
  };
  var VOCS = {
    knight: { nome: "Knight", b: { magic: 3, melee: 1.1, fist: 1.1, distance: 1.4, shield: 1.1 }, pad: "melee" },
    paladin: { nome: "Paladin", b: { magic: 1.4, melee: 1.2, fist: 1.2, distance: 1.1, shield: 1.1 }, pad: "distance" },
    sorcerer: { nome: "Sorcerer", b: { magic: 1.1, melee: 2, fist: 1.5, distance: 2, shield: 1.5 }, pad: "magic" },
    druid: { nome: "Druid", b: { magic: 1.1, melee: 1.8, fist: 1.5, distance: 1.8, shield: 1.5 }, pad: "magic" },
    monk: { nome: "Monk", b: { magic: 1.25, melee: 1.4, fist: 1.1, distance: 1.5, shield: 1.15 }, pad: "fist" }
  };
  var ARMAS = [
    { id: "r", nome: "Exercise", cargas: 500, gp: 434028, tc: 25 },
    { id: "d", nome: "Durable", cargas: 1800, gp: 1562500, tc: 90 },
    { id: "l", nome: "Lasting", cargas: 14400, gp: 12500000, tc: 720 }
  ];
  function vocDoTexto(v) {
    v = String(v || "").toLowerCase();
    for (var k in VOCS) if (v.indexOf(k) !== -1) return k;
    return "";
  }
  if (!calc.exVoc) calc.exVoc = vocDoTexto(pers.voc) || "knight";
  if (!calc.exSkill) calc.exSkill = VOCS[calc.exVoc].pad;
  function tempo(seg) {
    seg = Math.round(seg);
    var d = Math.floor(seg / 86400), h = Math.floor(seg % 86400 / 3600), m = Math.floor(seg % 3600 / 60);
    return (d ? d + "d " : "") + (d || h ? h + "h " : "") + m + "min";
  }
  function opcoes(lista, atual) {
    return lista.map(function (o) { return '<option value="' + o[0] + '"' + (String(atual) === String(o[0]) ? " selected" : "") + ">" + o[1] + "</option>"; }).join("");
  }
  function htmlExercise() {
    return '<p class="calc-intro">Quantas exercise weapons você precisa para chegar no skill desejado, ou até onde chega com as armas que tem. ' +
      "Cada carga dura 2 segundos e vale 7,2 golpes (melee e wraps), 4,32 tentativas (bow), 14,4 bloqueios (shield) ou 600 de mana (wand/rod).</p>" +
      '<div class="calc-modo"><button type="button" data-ex-modo="alvo" class="seg' + (calc.exModo === "alvo" ? " ativo" : "") + '">Skill desejado</button>' +
      '<button type="button" data-ex-modo="armas" class="seg' + (calc.exModo === "armas" ? " ativo" : "") + '">Armas usadas</button></div>' +
      '<div class="calc-linha">' +
      '<label class="calc-campo"><span>Vocação</span><select id="ex-voc">' + opcoes(Object.keys(VOCS).map(function (k) { return [k, VOCS[k].nome]; }), calc.exVoc) + "</select></label>" +
      '<label class="calc-campo"><span>Skill</span><select id="ex-skill">' + opcoes(Object.keys(SKILLS).map(function (k) { return [k, SKILLS[k].nome]; }), calc.exSkill) + "</select></label>" +
      campo("ex-atual", "Skill atual", calc.exAtual) +
      campo("ex-pct", "% que falta para o próximo", calc.exPct, 'inputmode="decimal"') + "</div>" +
      '<div class="calc-linha" id="ex-entrada"></div>' +
      '<div class="calc-linha">' +
      '<label class="calc-campo"><span>Exercise dummy</span><select id="ex-dummy">' + opcoes([["0", "Comum (depot/templo)"], ["1", "Da casa (+10%)"]], calc.exDummy) + "</select></label>" +
      '<label class="calc-campo"><span>Evento</span><select id="ex-dobro">' + opcoes([["0", "Normal"], ["1", "Double skill (×2)"]], calc.exDobro) + "</select></label></div>" +
      '<div id="ex-res"></div>';
  }
  function entradaExercise() {
    var el = document.getElementById("ex-entrada");
    el.innerHTML = calc.exModo === "alvo" ? campo("ex-alvo", "Skill desejado", calc.exAlvo) :
      ARMAS.map(function (a) { return campo("ex-q-" + a.id, a.nome + " (" + milhar(a.cargas) + " cargas)", calc.exQtd[a.id], 'inputmode="numeric" placeholder="0"'); }).join("");
  }
  function calcExercise() {
    var out = document.getElementById("ex-res"), sk = SKILLS[calc.exSkill], b = VOCS[calc.exVoc].b[calc.exSkill];
    var atual = int(calc.exAtual), pct = Math.min(100, Math.max(0, dec(calc.exPct))) / 100;
    var mult = (calc.exDummy === "1" ? 1.1 : 1) * (calc.exDobro === "1" ? 2 : 1), porCarga = sk.carga * mult;
    function P(s) { return sk.A * Math.pow(b, s - sk.c); }
    var minimo = sk.c;
    if (!calc.exAtual || atual < minimo) { out.innerHTML = calc.exAtual ? '<p class="vazio-cel">O skill mínimo é ' + minimo + ".</p>" : ""; return; }
    if (calc.exModo === "alvo") {
      var alvo = int(calc.exAlvo);
      if (!alvo || alvo <= atual) { out.innerHTML = alvo ? '<p class="vazio-cel">O skill desejado precisa ser maior que o atual.</p>' : ""; return; }
      if (alvo - atual > 400) { out.innerHTML = '<p class="vazio-cel">Diferença grande demais.</p>'; return; }
      var pts = pct * P(atual);
      for (var s = atual + 1; s < alvo; s++) pts += P(s);
      var cargas = Math.ceil(pts / porCarga);
      // combinação mais barata (o preço por carga é igual, então o que muda é a sobra)
      var melhor = null;
      for (var l = 0; l <= Math.ceil(cargas / 14400); l++) {
        var r1 = Math.max(0, cargas - l * 14400);
        for (var d = 0; d <= Math.ceil(r1 / 1800); d++) {
          var r = Math.ceil(Math.max(0, r1 - d * 1800) / 500);
          var gp = l * ARMAS[2].gp + d * ARMAS[1].gp + r * ARMAS[0].gp;
          if (!melhor || gp < melhor.gp || (gp === melhor.gp && l + d + r < melhor.n)) melhor = { l: l, d: d, r: r, gp: gp, n: l + d + r };
        }
      }
      var tcMelhor = melhor.l * 720 + melhor.d * 90 + melhor.r * 25;
      var cargasMelhor = melhor.l * 14400 + melhor.d * 1800 + melhor.r * 500;
      out.innerHTML = '<div class="ls-resumo"><div><span>' + (sk.unid === "mana" ? "Mana a gastar" : "Pontos de skill (" + sk.unid + ")") + "</span><b>" + fmt(pts) + "</b></div>" +
        "<div><span>Cargas necessárias</span><b>" + fmt(cargas) + "</b></div>" +
        "<div><span>Tempo treinando</span><b>" + tempo(cargas * 2) + "</b></div></div>" +
        '<div class="tabela-rolagem"><table class="tabela-outfits calc-tabela"><thead><tr><th>Comprando só</th><th>Quantidade</th><th>Gold</th><th>Tibia Coins</th></tr></thead><tbody>' +
        ARMAS.map(function (a, i) {
          var q = Math.ceil(cargas / a.cargas);
          return '<tr class="' + (i % 2 ? "Even" : "Odd") + '"><td><b>' + a.nome + " " + sk.arma + "</b></td>" +
            '<td class="col-num">' + fmt(q) + '</td><td class="col-num">' + kk(q * a.gp) + '</td><td class="col-num">' + fmt(q * a.tc) + "</td></tr>";
        }).join("") +
        '<tr class="melhor"><td><b>Combinação mais barata</b> <span class="tag-melhor">melhor</span></td><td>' +
          [[melhor.l, "Lasting"], [melhor.d, "Durable"], [melhor.r, "Exercise"]].filter(function (x) { return x[0]; }).map(function (x) { return x[0] + "× " + x[1]; }).join(" + ") +
          '</td><td class="col-num">' + kk(melhor.gp) + '</td><td class="col-num">' + fmt(tcMelhor) + "</td></tr>" +
        "</tbody></table></div>" +
        '<p class="ctrl-dica">A combinação mais barata sobra ' + fmt(cargasMelhor - cargas) + " cargas. Preços do NPC (desde 01/10/2026): Exercise 434.028 gp (25 TC), Durable 1.562.500 gp (90 TC), " +
        "Lasting 12.500.000 gp (720 TC). Comprar com Tibia Coins sai mais barato se 1 TC custar menos de 17.361 gp no seu servidor.</p>";
    } else {
      var totalCargas = ARMAS.reduce(function (s, a) { return s + int(calc.exQtd[a.id]) * a.cargas; }, 0);
      if (!totalCargas) { out.innerHTML = ""; return; }
      var resto = totalCargas * porCarga, nivel = atual, falta = pct * P(atual);
      while (resto >= falta && nivel < atual + 400) { resto -= falta; nivel++; falta = P(nivel); }
      var pctFinal = (falta - resto) / P(nivel) * 100;
      out.innerHTML = '<div class="ls-resumo"><div><span>Skill final</span><b class="pos">' + nivel + "</b></div>" +
        "<div><span>% que falta para o " + (nivel + 1) + "</span><b>" + fmt(pctFinal, 2) + "%</b></div>" +
        "<div><span>Skills ganhos</span><b>+" + (nivel - atual) + "</b></div>" +
        "<div><span>Cargas</span><b>" + fmt(totalCargas) + "</b></div>" +
        "<div><span>Tempo treinando</span><b>" + tempo(totalCargas * 2) + "</b></div>" +
        "<div><span>Custo no NPC</span><b>" + kk(ARMAS.reduce(function (s, a) { return s + int(calc.exQtd[a.id]) * a.gp; }, 0)) + "</b></div></div>";
    }
  }

  /* ---------------- Imbuements (gold tokens × mercado) ---------------- */
  // Só Vampirism, Void e Strike têm pacotes de materiais que o NPC troca por gold tokens: 2 tokens por pacote de cada nível.
  var IMBUES = [
    ["Vampirism", "life leech", [[25, "Vampire Teeth"], [15, "Bloody Pincers"], [5, "Piece of Dead Brain"]]],
    ["Void", "mana leech", [[25, "Rope Belt"], [25, "Silencer Claws"], [5, "Some Grimeleech Wings"]]],
    ["Strike", "crítico", [[20, "Protective Charm"], [25, "Sabretooth"], [5, "Vexclaw Talon"]]]
  ];
  var TIERS = [{ nome: "Basic", taxa: 7500 }, { nome: "Intricate", taxa: 60000 }, { nome: "Powerful", taxa: 250000 }];
  function imbAtual() { return IMBUES.filter(function (x) { return x[0] === calc.imNome; })[0] || IMBUES[0]; }
  function imgWiki(nome, lado) {
    var src = T.imgItem({ nome: nome });
    return '<img class="calc-ico" src="' + esc(src) + '" alt="" width="' + (lado || 32) + '" height="' + (lado || 32) + '" referrerpolicy="no-referrer" onerror="this.style.visibility=\'hidden\'">';
  }
  function htmlImbue() {
    calc.imNome = imbAtual()[0];
    return '<p class="calc-intro">Vampirism, Void e Strike são os únicos imbuements cujos materiais a NPC Yana troca por gold tokens. ' +
      "Os pacotes somam os níveis: Basic (2 tokens) traz o material do Basic, Intricate (4 tokens) traz os do Basic e do Intricate e Powerful (6 tokens) traz todos. " +
      "Digite os preços do Market e veja, em cada nível, se vale trocar tokens, comprar tudo no Market ou pegar um pacote menor e completar no Market.</p>" +
      '<div class="calc-modo">' + IMBUES.map(function (x) {
        return '<button type="button" class="seg' + (calc.imNome === x[0] ? " ativo" : "") + '" data-im="' + x[0] + '">' + x[0] + " <small>(" + x[1] + ")</small></button>";
      }).join("") + "</div>" +
      '<div class="calc-linha"><label class="calc-campo calc-mat"><span>' + imgWiki("Gold Token") + " Gold Token (preço de 1)</span>" +
        '<input id="im-token" value="' + esc(calc.imToken) + '" inputmode="numeric" placeholder="ex.: 45000"></label></div>' +
      '<div class="calc-linha" id="im-mats"></div><div id="im-res"></div>';
  }
  function materiaisImbue() {
    document.getElementById("im-mats").innerHTML = imbAtual()[2].map(function (m, i) {
      return '<label class="calc-campo calc-mat"><span>' + imgWiki(m[1]) + "<span>" + esc(m[1]) + "<small>" + TIERS[i].nome + ": " + m[0] + " unidades</small></span></span>" +
        '<input class="im-preco" data-item="' + esc(m[1]) + '" value="' + esc(calc.imPrecos[m[1]] || "") + '" inputmode="numeric" placeholder="preço de 1"></label>';
    }).join("");
  }
  // Como no TibiaPal: a Yana troca gold tokens por pacotes cumulativos (Basic = 2 tokens: material do Basic;
  // Intricate = 4: Basic + Intricate; Powerful = 6: todos). Para cada nível, compara comprar tudo no Market com
  // pegar um pacote de tokens e completar o resto no Market, e fica com o mais barato.
  function calcImbue() {
    var out = document.getElementById("im-res"), mats = imbAtual()[2], token = int(calc.imToken);
    var precos = mats.map(function (m) { return int(calc.imPrecos[m[1]]); });
    if (!token || precos.some(function (p) { return !p; })) {
      out.innerHTML = '<p class="vazio-cel">Digite o preço do gold token e dos três materiais.</p>'; return;
    }
    var custoMat = mats.map(function (m, i) { return m[0] * precos[i]; });
    function soma(de, ate) { var s = 0; for (var i = de; i < ate; i++) s += custoMat[i]; return s; }
    var blocos = [2, 1, 0].map(function (t) {          // Powerful primeiro, como no TibiaPal
      var n = t + 1;
      var opcoes = [{ pacote: -1, custo: soma(0, n), rotulo: "Tudo no Market" }];
      for (var k = 0; k < n; k++) {
        opcoes.push({ pacote: k, custo: (k + 1) * 2 * token + soma(k + 1, n),
          rotulo: "Pacote " + TIERS[k].nome + " (" + (k + 1) * 2 + " tokens)" + (k + 1 < n ? " + Market" : "") });
      }
      var melhor = opcoes.slice().sort(function (a, b) { return a.custo - b.custo; })[0];
      var total = melhor.custo + TIERS[t].taxa;
      var linhas = '<tr class="Odd"><td><img class="calc-ico" src="' + esc(T.imgItem({ nome: "Gold Token" })) + '" alt="" width="32" height="32" referrerpolicy="no-referrer"> ' +
        "Gold Tokens (" + n * 2 + ")</td><td>" +
        (melhor.pacote >= 0 ? '<b class="pos">Sim, pacote ' + TIERS[melhor.pacote].nome + " (" + (melhor.pacote + 1) * 2 + " tokens)</b>" : '<b class="neg">Não</b>') + "</td></tr>" +
        mats.slice(0, n).map(function (m, i) {
          var doPacote = i <= melhor.pacote;
          return '<tr class="' + (i % 2 ? "Odd" : "Even") + '"><td>' + imgWiki(m[1]) + " " + esc(m[1]) + " (" + m[0] + ")</td><td>" +
            (doPacote ? '<b class="neg">Não</b>' : '<b class="pos">Sim, do Market</b> <small>(' + fmt(custoMat[i]) + ")</small>") + "</td></tr>";
        }).join("");
      return '<div class="imb-bloco"><div class="imb-tit">' + TIERS[t].nome + " " + esc(imbAtual()[0]) + "</div>" +
        '<p class="imb-total">Custo total (com a taxa do santuário): <b>' + fmt(total) + " gp</b>, ou <b>" + fmt(total / 20) + " gp por hora</b>.</p>" +
        '<table class="tabela-outfits calc-tabela imb-tab"><thead><tr><th>Item</th><th>Comprar?</th></tr></thead><tbody>' + linhas + "</tbody></table>" +
        '<p class="imb-comp">' + opcoes.map(function (o) {
          return (o === melhor ? "<b>" : "") + o.rotulo + ": " + fmt(o.custo) + (o === melhor ? "</b>" : ""); }).join(" · ") + " (sem a taxa)</p></div>";
    }).join("");
    out.innerHTML = blocos +
      '<p class="ctrl-dica">Taxa do santuário: Basic 7.500, Intricate 60.000 e Powerful 250.000 gp (TibiaWiki). O imbuement dura 20 horas de uso.</p>';
  }

  /* ---------------- Exp Share ---------------- */
  var VOC_NOMES = ["Knight", "Paladin", "Sorcerer", "Druid", "Monk"];
  function bonusShare(n) { return n <= 0 ? 0 : n === 1 ? 20 : n === 2 ? 35 : n === 3 ? 70 : 100; }
  function htmlExpShare() {
    return '<p class="calc-intro">Para dividir a experiência, o level mais baixo da party precisa ser pelo menos 2/3 do mais alto, arredondado para baixo (ex.: level 100 divide com 66 a 151). ' +
      "Vocações diferentes aumentam o bônus de experiência compartilhada.</p>" +
      '<div class="calc-linha">' + campo("es-level", "Seu level", calc.esLevel || pers.level) + "</div>" +
      '<div id="es-faixa"></div>' +
      '<div class="mc-sec">Checar uma party</div>' +
      '<div class="calc-linha"><label class="calc-campo largo"><span>Levels da party (separados por vírgula)</span><input id="es-levels" value="' + esc(calc.esLevels) +
        '" placeholder="ex.: 420, 350, 310, 298"></label></div>' +
      '<div class="calc-charms"><span class="ctrl-rotulo">Vocações na party:</span>' + VOC_NOMES.map(function (v) {
        return '<label class="calc-chk"><input type="checkbox" class="es-voc" value="' + v + '"' + (calc.esVocs.indexOf(v) !== -1 ? " checked" : "") + "> " + v + "</label>";
      }).join("") + "</div>" +
      '<div class="calc-linha">' + campo("es-xp", "XP base de um monstro (opcional)", calc.esXp, 'inputmode="numeric" placeholder="ex.: 6000"') + "</div>" +
      '<div id="es-res"></div>';
  }
  function calcExpShare() {
    var lv = int(calc.esLevel || pers.level), f = document.getElementById("es-faixa"), out = document.getElementById("es-res");
    f.innerHTML = lv ? '<div class="ls-resumo"><div><span>Level mínimo</span><b>' + Math.floor(lv * 2 / 3) + "</b></div>" +
      "<div><span>Level máximo</span><b>" + Math.floor(lv * 1.5 + 1) + "</b></div></div>" : "";
    var lvs = String(calc.esLevels || "").split(/[^\d]+/).map(int).filter(function (x) { return x > 0; });
    var nV = calc.esVocs.length, bonus = bonusShare(nV), xp = int(calc.esXp);
    if (!lvs.length && !nV) { out.innerHTML = ""; return; }
    var html = "";
    if (lvs.length) {
      var max = Math.max.apply(null, lvs), min = Math.min.apply(null, lvs), precisa = Math.floor(max * 2 / 3), ok = min >= precisa;
      html += '<div class="ls-resumo"><div><span>Divide experiência?</span><b class="' + (ok ? "pos" : "neg") + '">' + (ok ? "Sim" : "Não") + "</b></div>" +
        "<div><span>Mais alto / mais baixo</span><b>" + max + " / " + min + "</b></div>" +
        "<div><span>Mínimo para o level " + max + "</span><b>" + precisa + "</b></div></div>" +
        (ok ? "" : '<p class="vazio-cel">Fora da faixa: ' + lvs.filter(function (x) { return x < precisa; }).join(", ") + ".</p>");
    }
    if (nV) html += '<div class="ls-resumo"><div><span>Vocações diferentes</span><b>' + nV + "</b></div><div><span>Bônus de party</span><b class=\"pos\">+" + bonus + "%</b></div>" +
      (xp && lvs.length ? "<div><span>XP de cada um por monstro</span><b>" + fmt(xp * (1 + bonus / 100) / lvs.length) + "</b></div>" : "") + "</div>";
    html += '<p class="ctrl-dica">Bônus: 1 vocação 20%, 2 vocações 35%, 3 vocações 70%, 4 ou mais 100% (TibiaWiki). Cada membro recebe XP do monstro × (1 + bônus) ÷ tamanho da party, ' +
      "e depois os bônus próprios (stamina, prey, boosts).</p>";
    out.innerHTML = html;
  }

  /* ---------------- Stamina ---------------- */
  function lerHora(s) {
    var m = String(s || "").trim().match(/^(\d{1,2})(?:[:h.,](\d{1,2}))?$/);
    if (!m) return null;
    var v = int(m[1]) * 60 + int(m[2] || 0);
    return v >= 0 && v <= 42 * 60 ? v : null;
  }
  function hhmm(min) { return Math.floor(min / 60) + ":" + String(min % 60).padStart(2, "0"); }
  // offline: 1 min de stamina a cada 3 min até 39:00; acima disso, a cada 6 min; começa depois de 10 min deslogado
  function offline(de, ate) {
    if (ate <= de) return 0;
    var verde = 39 * 60;
    return 10 + Math.max(0, Math.min(ate, verde) - de) * 3 + Math.max(0, ate - Math.max(de, verde)) * 6;
  }
  function htmlStamina() {
    return '<p class="calc-intro">Quanto tempo deslogado para recuperar a stamina. Até 39:00 você ganha 1 minuto a cada 3 minutos offline; ' +
      "de 39:00 a 42:00 (stamina verde), 1 minuto a cada 6. A recuperação começa 10 minutos depois de deslogar.</p>" +
      '<div class="calc-linha">' + campo("st-atual", "Stamina atual (hh:mm)", calc.stAtual, 'inputmode="numeric" placeholder="ex.: 35:20"') +
      campo("st-alvo", "Stamina desejada", calc.stAlvo, 'inputmode="numeric" placeholder="42:00"') + "</div>" +
      '<div id="st-res"></div>';
  }
  function quando(min) {
    var d = new Date(Date.now() + min * 60000);
    return d.toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  }
  function calcStamina() {
    var out = document.getElementById("st-res"), de = lerHora(calc.stAtual), ate = lerHora(calc.stAlvo || "42:00");
    if (de == null || ate == null) { out.innerHTML = calc.stAtual ? '<p class="vazio-cel">Use o formato hh:mm, até 42:00.</p>' : ""; return; }
    if (ate <= de) { out.innerHTML = '<p class="vazio-cel">Sua stamina já está em ' + hhmm(de) + ".</p>"; return; }
    var t = offline(de, ate);
    var alvos = [36 * 60, 39 * 60, 40 * 60, 41 * 60, 42 * 60].filter(function (a) { return a > de; });
    out.innerHTML = '<div class="ls-resumo"><div><span>Tempo offline</span><b>' + tempo(t * 60) + "</b></div>" +
      "<div><span>Se deslogar agora, fica pronta</span><b>" + quando(t) + "</b></div></div>" +
      '<div class="tabela-rolagem"><table class="tabela-outfits calc-tabela"><thead><tr><th>Stamina</th><th>Tempo offline</th><th>Pronta em</th></tr></thead><tbody>' +
      alvos.map(function (a, i) {
        return '<tr class="' + (i % 2 ? "Even" : "Odd") + (a === ate ? " melhor" : "") + '"><td class="col-num"><b>' + hhmm(a) + "</b>" + (a > 39 * 60 ? " <small>(verde)</small>" : "") +
          '</td><td class="col-num">' + tempo(offline(de, a) * 60) + '</td><td class="col-num">' + quando(offline(de, a)) + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<p class="ctrl-dica">Uma Stamina Extension recupera 1 hora na hora.</p>';
  }

  /* ---------------- Blessings ---------------- */
  function precoBless(l) { return l <= 30 ? 2000 : l < 120 ? 200 * (l - 20) : 20000 + 75 * (l - 120); }
  function precoEnhanced(l) { return l <= 30 ? 2600 : l < 120 ? 260 * (l - 20) : 26000 + 100 * (l - 120); }
  function precoTof(l) { return l <= 30 ? 2000 : Math.min(50000, 200 * (l - 20)); }
  function htmlBless() {
    return '<p class="calc-intro">Preço das blessings pelo seu level (TibiaWiki). Cada blessing reduz a perda de experiência e skills ao morrer, ' +
      "e com todas você não perde itens.</p>" +
      '<div class="calc-linha">' + campo("bl-level", "Level", calc.blLevel || pers.level) +
      '<label class="calc-chk bl-tof"><input type="checkbox" id="bl-tof"' + (calc.blTof === "1" ? " checked" : "") + "> Incluir Twist of Fate (PvP)</label></div>" +
      '<div id="bl-res"></div>';
  }
  function calcBless() {
    var out = document.getElementById("bl-res"), l = int(calc.blLevel || pers.level);
    if (!l) { out.innerHTML = ""; return; }
    var r = precoBless(l), e = precoEnhanced(l), t = precoTof(l), tof = calc.blTof === "1";
    var lista = [["Wisdom of Solitude", r, "regular"], ["Spark of the Phoenix", r, "regular"], ["Fire of the Suns", r, "regular"],
      ["Spiritual Shielding", r, "regular"], ["The Embrace of Tibia", r, "regular"],
      ["Heart of the Mountain", e, "enhanced"], ["Blood of the Mountain", e, "enhanced"]];
    if (tof) lista.push(["Twist of Fate", t, "PvP"]);
    var total7 = 5 * r + 2 * e;
    out.innerHTML = '<div class="ls-resumo"><div><span>5 regulares</span><b>' + fmt(5 * r) + "</b></div>" +
      "<div><span>Henricus (5 de uma vez, +10%)</span><b>" + fmt(Math.round(5 * r * 1.1)) + "</b></div>" +
      "<div><span>Todas as 7</span><b>" + fmt(total7) + "</b></div>" +
      (tof ? "<div><span>7 + Twist of Fate</span><b class=\"pos\">" + fmt(total7 + t) + "</b></div>" : "") +
      "<div><span>Store (7 blessings)</span><b>130 TC</b></div></div>" +
      '<div class="tabela-rolagem"><table class="tabela-outfits calc-tabela"><thead><tr><th>Blessing</th><th>Tipo</th><th>Preço</th></tr></thead><tbody>' +
      lista.map(function (b, i) {
        var arq = b[0].replace(/^The /, "");
        return '<tr class="' + (i % 2 ? "Even" : "Odd") + '"><td><div class="nome-cel-calc">' + imgWiki(arq, 32) + "<b>" + b[0] + "</b></div></td><td>" + b[2] + '</td><td class="col-num">' + fmt(b[1]) + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<p class="ctrl-dica">Regular: 2.000 até o level 30, 200 × (level − 20) até o 120 e 20.000 + 75 por level acima do 120. Enhanced: 30% a mais até o 120, ' +
      "depois 26.000 + 100 por level. Twist of Fate: 200 × (level − 20), no máximo 50.000. Com um Phoenix Egg na mochila, a Spark of the Phoenix sai 10% mais barata.</p>";
  }

  /* ---------------- montagem: uma calculadora por página ---------------- */
  var PAGINAS = [
    { id: "loot-split", nome: "Loot Split", html: htmlLootSplit, calc: calcLootSplit },
    { id: "exercise", nome: "Exercise Weapons", html: htmlExercise, calc: function () { entradaExercise(); calcExercise(); } },
    { id: "imbue", nome: "Imbuements", html: htmlImbue, calc: function () { materiaisImbue(); calcImbue(); } },
    { id: "exp-share", nome: "Exp Share", html: htmlExpShare, calc: calcExpShare },
    { id: "stamina", nome: "Stamina", html: htmlStamina, calc: calcStamina },
    { id: "bless", nome: "Blessings", html: htmlBless, calc: calcBless },
    { id: "charm-finder", nome: "Charm Finder", html: htmlCharmFinder, calc: calcCharmFinder }
  ];
  var atualPag = null;
  function abrir() {
    var id = location.hash.slice(1);
    var pg = PAGINAS.filter(function (p) { return p.id === id; })[0] || PAGINAS[0];
    if (atualPag === pg) return;
    atualPag = pg;
    raiz.innerHTML = '<div class="calc-nav">' + PAGINAS.map(function (p) {
      return '<a class="seg' + (p === pg ? " ativo" : "") + '" href="#' + p.id + '">' + p.nome + "</a>"; }).join("") + "</div>" +
      caixa(pg.id, pg.nome, pg.html());
    document.title = pg.nome + " · Calculators · Tibia Collection";
    pg.calc();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", abrir);

  var MAPA_CAMPOS = { "cf-slots": "cfSlots", "cf-dano": "cfDano", "cf-log": "cfLog", "ls-log": "lsLog",
    "ex-voc": "exVoc", "ex-skill": "exSkill", "ex-atual": "exAtual", "ex-pct": "exPct", "ex-alvo": "exAlvo", "ex-dummy": "exDummy", "ex-dobro": "exDobro",
    "im-token": "imToken", "es-level": "esLevel", "es-levels": "esLevels", "es-xp": "esXp",
    "st-atual": "stAtual", "st-alvo": "stAlvo", "bl-level": "blLevel" };
  function aoMudar(e) {
    var t = e.target, id = t.id, m;
    if ((m = id.match(/^cf-(level|hp|mana|nivel)$/))) {
      pers[m[1] === "nivel" ? "charmNivel" : m[1]] = t.value.trim();
      salvar(); calcCharmFinder(); return;
    }
    if ((m = id.match(/^ex-q-(\w)$/))) { calc.exQtd[m[1]] = t.value; salvar(); calcExercise(); return; }
    if (id === "ex-voc") {   // troca a vocação: sugere o skill principal dela
      calc.exVoc = t.value; calc.exSkill = VOCS[t.value].pad; document.getElementById("ex-skill").value = calc.exSkill;
      salvar(); calcExercise(); return;
    }
    if (MAPA_CAMPOS[id]) {
      calc[MAPA_CAMPOS[id]] = t.value;
      salvar();
      if (atualPag) (atualPag.id === "exercise" ? calcExercise : atualPag.id === "imbue" ? calcImbue : atualPag.calc)();
      return;
    }
    if (id === "bl-tof") { calc.blTof = t.checked ? "1" : "0"; salvar(); calcBless(); return; }
    if (t.classList.contains("im-preco")) { calc.imPrecos[t.getAttribute("data-item")] = t.value.replace(/\D/g, ""); salvar(); calcImbue(); return; }
    if (t.classList.contains("es-voc")) {
      calc.esVocs = [].map.call(raiz.querySelectorAll(".es-voc:checked"), function (x) { return x.value; });
      salvar(); calcExpShare(); return;
    }
    if (t.classList.contains("cf-charm")) {
      calc.cfCharms = [].map.call(raiz.querySelectorAll(".cf-charm:checked"), function (x) { return x.value; });
      salvar(); calcCharmFinder(); return;
    }
    if (t.classList.contains("ls-extra") && e.type === "change") {
      calc.lsExtras[t.getAttribute("data-nome")] = int(t.value);
      salvar(); calcLootSplit(); return;
    }
    if (t.classList.contains("ls-dentro")) {
      var n = t.getAttribute("data-nome"), i = calc.lsFora.indexOf(n);
      if (t.checked && i !== -1) calc.lsFora.splice(i, 1);
      if (!t.checked && i === -1) calc.lsFora.push(n);
      salvar(); calcLootSplit();
    }
  }
  raiz.addEventListener("input", function (e) { if (!e.target.classList.contains("ls-extra") && e.target.tagName !== "SELECT") aoMudar(e); });
  raiz.addEventListener("change", function (e) { if (e.target.tagName === "SELECT" || e.target.type === "checkbox" || e.target.classList.contains("ls-extra")) aoMudar(e); });
  raiz.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    var id = b.id;
    if (b.hasAttribute("data-im")) {
      calc.imNome = b.getAttribute("data-im"); salvar();
      [].forEach.call(raiz.querySelectorAll("[data-im]"), function (x) { x.classList.toggle("ativo", x === b); });
      materiaisImbue(); calcImbue();
    } else if (b.hasAttribute("data-ex-modo")) {
      calc.exModo = b.getAttribute("data-ex-modo"); salvar();
      [].forEach.call(raiz.querySelectorAll("[data-ex-modo]"), function (x) { x.classList.toggle("ativo", x === b); });
      entradaExercise(); calcExercise();
    } else if (id === "cf-exemplo" || id === "cf-limpar") {
      calc.cfLog = id === "cf-exemplo" ? EXEMPLO_HUNT : ""; document.getElementById("cf-log").value = calc.cfLog; salvar(); calcCharmFinder();
    } else if (id === "ls-exemplo" || id === "ls-limpar") {
      calc.lsLog = id === "ls-exemplo" ? EXEMPLO_PARTY : ""; calc.lsExtras = {}; calc.lsFora = [];
      document.getElementById("ls-log").value = calc.lsLog; salvar(); calcLootSplit();
    } else if (b.classList.contains("ls-copiar")) {
      copiar(b.getAttribute("data-cmd"), b);
    } else if (id === "ls-copiar-tudo") {
      var r = document.getElementById("ls-res");
      copiar("Loot split: " + fmt(r._parte) + " gp para cada\n" + r._transf.map(function (t) {
        return t.de + " -> transfer " + Math.round(t.v) + " to " + t.para; }).join("\n"), b);
    }
  });
  abrir();
})();
