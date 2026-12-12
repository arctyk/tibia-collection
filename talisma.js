/* Página Bounty Talisman (talisma.html):
   #progresso  o progresso do Bounty Talisman do personagem (4 bônus, Bounty Points, slots de criaturas, compras com Elite Bounty Points)
   #itens      os itens pedidos nas Delivery Tasks (TASK_ITENS, coletar_extras.py), com filtro pelo nível da task e link para o mapa.
   Regras (TibiaWiki "Task Board" e "Bounty Talisman", tibia.gg): cada bônus começa em 2,5% (Bestiary: 5%) e vai até 50% (100%);
   o 1º upgrade custa 5 Bounty Points e cada um custa 12 a mais que o anterior. Depois de 10% os passos e os custos mudam: o que se
   sabe vem de jogadores (TibiaQA). Ícones do jogo em img/talisma/ (TibiaWiki EN e BR).
   O progresso fica em "bountyTalisma" e os itens marcados em "mapaMinhas" (os mesmos da aba Minhas do mapa), por personagem. */
(function () {
  "use strict";

  var T = window.TCCriaturas;
  var raiz = document.getElementById("conteudo-talisma");
  var buscaEl = document.getElementById("busca");
  if (!T || !raiz) return;
  var esc = T.esc, milhar = T.milhar;

  function dec(v) { var n = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isNaN(n) ? null : n; }
  function int(v) { var n = parseInt(String(v == null ? "" : v).replace(/[^\d]/g, ""), 10); return isNaN(n) ? null : n; }
  function pct(n) { return Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + "%"; }
  function caixa(id, titulo, conteudo) {
    return '<div class="Box calc-box" id="' + id + '"><div class="Corner-tl"></div><div class="Corner-tr"></div><div class="Border_1"></div>' +
      '<div class="BorderTitleText"><div class="Title">' + titulo + "</div></div>" +
      '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' + conteudo + "</div></div></div>" +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div><div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
  }

  // level do personagem ativo (quadro Personagem), para o filtro dos itens e as tasks que ele pode pegar
  function levelAtivo() {
    var e = T.ler("personagens", null);
    if (!e || !e.lista) return null;
    var p = e.lista.filter(function (x) { return x.id === e.ativo; })[0];
    return p && p.info && p.info.level ? +p.info.level : null;
  }

  /* ================= Bounty Talisman ================= */
  // fx = 2 no Bestiary: mesmos upgrades, porcentagens em dobro
  var BONUS = [
    { id: "dano", nome: "Dano contra a criatura", fx: 1, dica: "Mais dano na criatura da Bounty Task ativa. Também aumenta o bônus de dano do Prey." },
    { id: "leech", nome: "Life Leech", fx: 1, dica: "Parte do dano causado na criatura da task volta como vida." },
    { id: "loot", nome: "Mais loot", fx: 1, dica: "Mais loot da criatura da Bounty Task ativa." },
    { id: "bestiario", nome: "Bestiary em dobro", fx: 2, dica: "Chance de a kill contar duas vezes no Bestiary." }
  ];
  // faixas dos bônus que vão até 50% (n = upgrades feitos no início da faixa). Depois de 30% ninguém relatou ainda.
  var FAIXAS = [
    { de: 2.5, ate: 10, passo: 0.5, n: 0 },
    { de: 10, ate: 20, passo: 0.25, n: 15 },
    { de: 20, ate: 30, passo: 0.1, n: 55 }
  ];
  var N_CONHECIDO = 155;   // upgrades até 30% (60% no Bestiary)
  var MAX = 50;
  var TIERS = [   // Bounty Tasks: pontos por task (Silver ×2, Gold ×4, Platinum ×8)
    { id: "Beginner", pts: 3, kills: "50–100" }, { id: "Adept", pts: 7, kills: "100–200" },
    { id: "Expert", pts: 16, kills: "200–400" }, { id: "Master", pts: 27, kills: "300–600" }
  ];
  var SLOTS = [0, 300, 600, 900, 1200];   // custo de cada slot de criatura preferida/evitada (o 1º é grátis)

  // porcentagem (escala de 50%) -> upgrades feitos; null se não for um valor possível
  function upgrades(p) {
    if (p <= 2.5) return 0;
    for (var i = 0; i < FAIXAS.length; i++) {
      var f = FAIXAS[i];
      if (p <= f.ate + 1e-9) {
        var k = (p - f.de) / f.passo, r = Math.round(k);
        return Math.abs(k - r) < 1e-6 ? f.n + r : null;
      }
    }
    return null;   // acima de 30%: passos desconhecidos
  }
  function porcentagem(n) {
    for (var i = FAIXAS.length - 1; i >= 0; i--) {
      if (n >= FAIXAS[i].n) return Math.round((FAIXAS[i].de + (n - FAIXAS[i].n) * FAIXAS[i].passo) * 100) / 100;
    }
    return 2.5;
  }
  function faixaDe(n) {   // faixa do upgrade número n (1 = o primeiro)
    for (var i = FAIXAS.length - 1; i >= 0; i--) if (n > FAIXAS[i].n) return FAIXAS[i];
    return FAIXAS[0];
  }
  // custo do upgrade número n: 12n - 7 até 10% (confirmado); depois, +2 por upgrade (relatado por jogador no TibiaQA)
  function custo(n) { return n <= 15 ? 12 * n - 7 : 173 + 2 * (n - 15); }
  function custoAte(de, ate) { var s = 0; for (var n = de + 1; n <= ate; n++) s += custo(n); return s; }

  var TAL_PADRAO = { dano: 2.5, leech: 2.5, loot: 2.5, bestiario: 5, metas: {}, pontos: "", slots: 1, ebp: "", eliteWeekly: false, eliteReroll: false,
    promoHunt: 0, promoElite: 0 };     // Bonus Promotion Points comprados no Hunting Task Shop (0 a 50 cada)
  var tal = Object.assign({}, TAL_PADRAO, T.ler("bountyTalisma", {}));
  tal.metas = tal.metas || {};
  // expansões da Store (as mesmas da página Charms > Expansões, chave "expansoes"): aqui só a de Weekly Tasks
  function expansoes() { return Object.assign({ charm: false, prey: false, weekly: false }, T.ler("expansoes", {})); }
  function promo(v) { v = parseInt(v, 10); return isNaN(v) ? 0 : Math.max(0, Math.min(PROMO_MAX, v)); }
  function salvarTal() { T.guardar("bountyTalisma", tal); if (window.TCStats) window.TCStats.atualizar(); }

  // ícones do jogo (img/talisma/): os dos quatro bônus, do talismã semanal, do reroll e das Bounty Tasks vêm da TibiaWiki BR;
  // talismã, Reroll Token e Bounty Tasks, da TibiaWiki EN; Bounty Points, do Anniversary Calendar da TibiaWiki BR
  // (32px; pontosMini é o mesmo recortado em 24px, mostrado em 12px junto dos números: classe tl-ic-bp). Se faltar o arquivo, o ícone some.
  var ICONE = { dano: "Bounty_Talisman_Damage_Boost.png", leech: "Bounty_Talisman_Life_Leech.png", loot: "Bounty_Talisman_Loot_Boost.png",
    bestiario: "Bounty_Talisman_Bestiary_Boost.png", semanal: "Bounty_Talisman_Weekly.png", rerollMais: "Bounty_Reroll_Token_Increase.png",
    silver: "Bounty_Task_Silver.png", gold: "Bounty_Task_Gold.png", platinum: "Bounty_Task_Platinum.png", elite: "Bounty_Task_Elite.png",
    talisma: "talisma.gif", pontos: "bounty-points.png", pontosMini: "bounty-points-24.png", reroll: "reroll.png", tasks: "tasks.png",
    // Hunting Task Shop: ícone da loja e moeda (TibiaWiki EN); Promotion Points (TibiaWiki BR, arquivo
    // "Elite Bounty Points Promotion.png", que é o da compra com Hunting Task Points) e moeda Elite (TibiaWiki BR).
    // A compra com Elite Bounty Points usa no jogo a placa com caveira das Elite Tasks com as lanças atrás; sem esse arquivo
    // nas wikis, Promotion_Points_Elite.png (32px) foi montado com Bounty_Task_Elite.png e as lanças de Promotion_Points.png.
    loja: "Hunting_Task_Shop_(Icon).png", hunt: "Hunting_Task_Points.png", promo: "Promotion_Points.png", promoElite: "Promotion_Points_Elite.png",
    elitePts: "elite-pontos.png" };
  // Bonus Promotion Points: até 50 de cada tipo; o n-ésimo custa 100 + 50·n·(n−1) (TibiaWiki "Task Board");
  // o de elite usa a mesma tabela, em Elite Bounty Points (TibiaWiki BR "Bounty Tasks")
  var PROMO_MAX = 50;
  function custoPromo(n) { return 100 + 50 * n * (n - 1); }
  function custoPromoAte(de, ate) { var s = 0; for (var k = de + 1; k <= ate; k++) s += custoPromo(k); return s; }
  function icone(id, cls, titulo) {
    return '<img class="pixel px tl-ic ' + (cls || "") + '" src="img/talisma/' + ICONE[id] + '" alt=""' + (titulo ? ' title="' + esc(titulo) + '"' : "") +
      ' onerror="this.remove()">';
  }
  function bp() { return icone("pontosMini", "tl-ic-mini tl-ic-bp", "Bounty Points"); }
  function tasksPara(pontos) {
    return TIERS.map(function (t) { return '<span title="' + t.id + ": " + t.pts + ' Bounty Points por task">' + T.badgeTarefa(t.id, true) + " " + milhar(Math.ceil(pontos / t.pts)) + "</span>"; }).join(" ");
  }

  function cartaoBonus(b) {
    var v = tal[b.id], p = v / b.fx, n = upgrades(p), max = MAX * b.fx;
    var barra = Math.max(0, Math.min(100, (v - 2.5 * b.fx) / (max - 2.5 * b.fx) * 100));
    var h = '<div class="tl-card" data-bonus="' + b.id + '">' +
      '<div class="tl-topo">' + icone(b.id, "tl-ic-bonus") + "<b>" + esc(b.nome) + '</b><span class="tl-max">até ' + pct(max) + "</span></div>" +
      '<p class="tl-dica">' + esc(b.dica) + "</p>" +
      '<div class="tl-atual"><button type="button" class="botao-sec tl-passo" data-d="-1" title="Um upgrade a menos" aria-label="Um upgrade a menos">−</button>' +
        '<label><span class="sr">' + esc(b.nome) + ' atual (%)</span><input class="tl-valor" data-bonus="' + b.id + '" value="' + esc(String(v).replace(".", ",")) + '" inputmode="decimal">%</label>' +
        '<button type="button" class="botao-sec tl-passo" data-d="1" title="Um upgrade a mais" aria-label="Um upgrade a mais">+</button></div>' +
      '<div class="tl-barra" title="' + pct(v) + " de " + pct(max) + '"><span style="width:' + barra.toFixed(1) + '%"></span></div>';
    if (n == null) {
      h += '<p class="tl-aviso">' + (p > 30 ? "Acima de " + pct(30 * b.fx) + " os passos ainda não são conhecidos: a página não calcula o custo." :
        "Esse valor não existe no talismã: os passos são de " + pct(0.5 * b.fx) + " até " + pct(10 * b.fx) + ", " + pct(0.25 * b.fx) + " até " + pct(20 * b.fx) +
        " e " + pct(0.1 * b.fx) + " até " + pct(30 * b.fx) + ".") + "</p>";
    } else {
      h += '<table class="tl-dados"><tr><th>Upgrades feitos</th><td>' + n + "</td></tr>" +
        "<tr><th>Bounty Points gastos</th><td>" + bp() + milhar(custoAte(0, n)) + "</td></tr>";
      if (n < N_CONHECIDO) {
        h += "<tr><th>Próximo</th><td>" + pct(porcentagem(n + 1) * b.fx) + " por " + bp() + "<b>" + milhar(custo(n + 1)) + "</b></td></tr>";
      } else h += '<tr><th>Próximo</th><td>passo depois de ' + pct(30 * b.fx) + " ainda desconhecido</td></tr>";
      var meta = dec(tal.metas[b.id]), nm = meta != null ? upgrades(meta / b.fx) : null;
      h += '<tr><th><label for="meta-' + b.id + '">Meta (%)</label></th><td><input id="meta-' + b.id + '" class="tl-meta" data-bonus="' + b.id + '" value="' +
        esc(tal.metas[b.id] || "") + '" inputmode="decimal" placeholder="ex.: ' + pct(10 * b.fx).replace("%", "") + '"></td></tr>';
      if (meta != null) {
        if (nm == null) h += '<tr><td colspan="2" class="tl-aviso">Meta fora dos valores conhecidos (até ' + pct(30 * b.fx) + ").</td></tr>";
        else if (nm <= n) h += '<tr><td colspan="2" class="tl-ok">Meta alcançada.</td></tr>';
        else {
          var falta = custoAte(n, nm);
          h += "<tr><th>Falta para a meta</th><td>" + bp() + "<b>" + milhar(falta) + "</b> pontos (" + (nm - n) + " upgrades)</td></tr>" +
            '<tr><th>Tasks normais</th><td class="tl-tasks">' + tasksPara(falta) + "</td></tr>";
        }
      }
      h += "</table>";
    }
    return h + "</div>";
  }

  // Hunting Task Shop: as quatro compras que ficam no personagem (como os cartões da loja no Task Board)
  function cartaoPromo(id, titulo, ic, moeda, desc) {
    var n = tal[id], prox = n < PROMO_MAX ? custoPromo(n + 1) : 0, resto = custoPromoAte(n, PROMO_MAX);
    return '<div class="tl-loja-card' + (n >= PROMO_MAX ? " feito" : "") + '">' +
      '<div class="tl-loja-tit">' + titulo + "</div>" +
      '<div class="tl-loja-corpo"><div class="tl-loja-ic">' + ic + "</div><div>" +
        '<p class="tl-loja-desc">' + desc + "</p>" +
        '<div class="tl-promo"><button type="button" class="botao-sec tl-promo-passo" data-promo="' + id + '" data-d="-1" aria-label="Um a menos">−</button>' +
          '<input class="tl-promo-n" data-promo="' + id + '" value="' + n + '" inputmode="numeric" aria-label="' + titulo + ' comprados">' +
          '<button type="button" class="botao-sec tl-promo-passo" data-promo="' + id + '" data-d="1" aria-label="Um a mais">+</button>' +
          '<span class="tl-promo-de">/ ' + PROMO_MAX + " comprados</span></div>" +
        '<div class="tl-barra" title="' + n + " de " + PROMO_MAX + '"><span style="width:' + (n / PROMO_MAX * 100).toFixed(1) + '%"></span></div>' +
      "</div></div>" +
      '<div class="tl-loja-pe">' + (prox ? "Próximo: " + moeda + "<b>" + milhar(prox) + "</b> · até os 50: " + moeda + milhar(resto) : "Todos os 50 comprados.") + "</div></div>";
  }
  function cartaoCompra(id, titulo, ic, preco, desc) {
    return '<label class="tl-loja-card' + (tal[id] ? " feito" : "") + '">' +
      '<div class="tl-loja-tit">' + titulo + "</div>" +
      '<div class="tl-loja-corpo"><div class="tl-loja-ic">' + ic + "</div><div>" +
        '<p class="tl-loja-desc">' + desc + "</p>" +
        '<span class="calc-chk tl-loja-chk"><input type="checkbox" id="' + (id === "eliteWeekly" ? "tl-weekly" : "tl-reroll") + '"' + (tal[id] ? " checked" : "") + "> Comprado</span>" +
      "</div></div>" +
      '<div class="tl-loja-pe">' + (tal[id] ? "Já comprado." : "Preço: " + icone("elitePts", "tl-ic-mini", "Elite Bounty Points") + "<b>" + milhar(preco) + "</b>") + "</div></label>";
  }
  function htmlLoja() {
    var hunt = icone("hunt", "tl-ic-mini", "Hunting Task Points"), elite = icone("elitePts", "tl-ic-mini", "Elite Bounty Points");
    return '<div class="mc-sec" id="loja">' + icone("loja", "tl-ic-sec") + "Hunting Task Shop <small>compras que ficam no personagem</small></div>" +
      '<div class="tl-loja">' +
        cartaoPromo("promoHunt", "Bonus Promotion Point", icone("promo", "px-1"), hunt,
          "Promotion Points para a Wheel of Destiny, comprados com Hunting Task Points (das Weekly Tasks).") +
        cartaoPromo("promoElite", "Bonus Promotion Point (Elite Tasks)", icone("promoElite"), elite,
          "Os mesmos Promotion Points, com Elite Bounty Points. Limite de 50 separado do outro.") +
        cartaoCompra("eliteWeekly", "Bounty Talisman Weekly Upgrade", icone("semanal"), 2500,
          "Os bônus do Bounty Talisman passam a valer nas criaturas das Weekly Kill Tasks (não nas de \u201cAny Creature\u201d).") +
        cartaoCompra("eliteReroll", "Increased Reroll Token Limit", icone("rerollMais"), 1000,
          "Guarda até 20 Reroll Tokens, em vez de 10.") +
      "</div>";
  }

  function htmlProgresso() {
    var lv = levelAtivo();
    var pontos = int(tal.pontos), ebp = int(tal.ebp);
    // com os pontos que tem: quantos upgrades dá para fazer em cada bônus
    var compra = pontos ? BONUS.map(function (b) {
      var n = upgrades(tal[b.id] / b.fx);
      if (n == null || n >= N_CONHECIDO) return null;
      var k = 0, s = 0;
      while (n + k < N_CONHECIDO && s + custo(n + k + 1) <= pontos) { s += custo(n + k + 1); k++; }
      return "<li><b>" + esc(b.nome) + "</b>: " + (k ? k + (k === 1 ? " upgrade" : " upgrades") + ", até " + pct(porcentagem(n + k) * b.fx) + " (" + milhar(s) + " pontos)" :
        "ainda não dá (o próximo custa " + milhar(custo(n + 1)) + ")") + "</li>";
    }).filter(Boolean).join("") : "";
    var slotsProx = tal.slots < 5 ? SLOTS[tal.slots] : 0, slotsFalta = SLOTS.slice(tal.slots).reduce(function (a, b) { return a + b; }, 0);

    return '<p class="calc-intro tl-intro">O <b>Bounty Talisman</b>' + icone("talisma", "tl-ic-talisma", "Bounty Talisman") + '(extra slot, 5.000 gp nos joalheiros) guarda quatro bônus que valem só contra a criatura da ' +
        "<b>Bounty Task</b> ativa e só com ele equipado. Os upgrades são do personagem, não do item. Anote aqui onde cada bônus está: fica salvo para o personagem ativo.</p>" +
      '<div class="tl-grade">' + BONUS.map(cartaoBonus).join("") + "</div>" +
      '<p class="ctrl-dica">Até ' + pct(10) + " (Bestiary " + pct(20) + ") o passo é " + pct(0.5) + ": 5 pontos no 1º upgrade e +12 em cada um. " +
        "Depois o passo cai para " + pct(0.25) + " e " + pct(0.1) + " (o dobro no Bestiary) e o custo sobe +2 por upgrade, segundo jogadores.</p>" +

      '<div class="tl-linha">' +
        '<div class="tl-bloco"><div class="mc-sec">' + icone("pontos", "tl-ic-sec") + "Bounty Points</div>" +
          '<label class="calc-campo"><span>Pontos que você tem</span><input id="tl-pontos" value="' + esc(tal.pontos) + '" inputmode="numeric" placeholder="ex.: 1500"></label>' +
          (compra ? '<ul class="tl-compra">' + compra + "</ul>" : '<p class="ctrl-dica">Digite os pontos para ver quantos upgrades dá para fazer em cada bônus.</p>') +
        "</div>" +
        '<div class="tl-bloco"><div class="mc-sec">Criaturas preferidas e evitadas</div>' +
          '<label class="calc-campo"><span>Slots liberados</span><select id="tl-slots">' + [1, 2, 3, 4, 5].map(function (s) {
            return '<option value="' + s + '"' + (s === tal.slots ? " selected" : "") + ">" + s + (s === 1 ? " (grátis)" : "") + "</option>"; }).join("") + "</select></label>" +
          '<p class="ctrl-dica">' + (tal.slots < 5 ? "Próximo slot: <b>" + milhar(slotsProx) + "</b> Bounty Points · todos os que faltam: " + milhar(slotsFalta) + "." : "Todos os slots liberados.") +
          " Criatura preferida aparece mais nas tasks; evitada, menos. (Custos: TibiaQA.)</p>" +
        "</div>" +
        '<div class="tl-bloco"><div class="mc-sec"><img class="pixel px tl-ic tl-ic-sec tl-ic-grande" src="img/store/weekly-task-expansion.png" alt="" title="Permanent Weekly Task Expansion">Weekly Tasks</div>' +
          '<label class="calc-chk"><input type="checkbox" id="tl-weekly-exp"' + (expansoes().weekly ? " checked" : "") + "> Tenho a Permanent Weekly Task Expansion</label>" +
          '<p class="ctrl-dica">' + (expansoes().weekly ? "<b>9</b> Kill Tasks e <b>9</b> Delivery Tasks por semana." : "<b>6</b> Kill Tasks e <b>6</b> Delivery Tasks por semana; com a expansão da Store, 9 de cada.") +
          ' As outras expansões ficam em <a href="expansoes.html">My Character &gt; Expansões</a>.</p>' +
        "</div>" +
        '<div class="tl-bloco"><div class="mc-sec">' + icone("elite", "tl-ic-sec") + "Elite Bounty Points <small>(Winter Update 2026)</small></div>" +
          '<label class="calc-campo"><span>Pontos que você tem</span><input id="tl-ebp" value="' + esc(tal.ebp) + '" inputmode="numeric" placeholder="ex.: 800"></label>' +
          (function () {
            var falta = (tal.eliteWeekly ? 0 : 2500) + (tal.eliteReroll ? 0 : 1000);
            var prox = tal.promoElite < PROMO_MAX ? custoPromo(tal.promoElite + 1) : 0;
            return '<p class="ctrl-dica">' + (falta ? "Faltam " + milhar(Math.max(0, falta - (ebp || 0))) + " para o Weekly Upgrade e o Reroll Token Limit" +
                (prox ? "; o próximo Promotion Point de elite custa " + milhar(prox) : "") + "." : "Weekly Upgrade e Reroll Token Limit já comprados.") +
              " Elite Bounty Points vêm das Elite Bounty Tasks (criatura com +75% de dano e −25% de dano recebido, +100% de XP). Compras no Hunting Task Shop, abaixo.</p>";
          })() +
        "</div>" +
      "</div>" +
      htmlLoja() +

      '<div class="mc-sec">' + icone("tasks", "tl-ic-sec") + "Bounty Tasks</div>" +
      '<div class="tabela-rolagem"><table class="tabela-outfits tl-tiers"><thead><tr><th>Dificuldade</th><th>Level mínimo</th><th>Criaturas do bestiário</th><th>Kills</th>' +
        "<th>" + icone("pontosMini", "tl-ic-mini tl-ic-bp") + "Bounty Points</th><th>" + icone("silver", "tl-ic-tier") + "Silver ×2</th><th>" + icone("gold", "tl-ic-tier") +
        "Gold ×4</th><th>" + icone("platinum", "tl-ic-tier") + "Platinum ×8</th></tr></thead><tbody>" +
        TIERS.map(function (t, i) {
          var pode = lv == null || lv >= T.TAREFA_LEVEL[t.id];
          return '<tr class="' + (i % 2 ? "Even" : "Odd") + (pode ? "" : " fora") + '"><td>' + T.badgeTarefa(t.id) + "</td><td>" + T.TAREFA_LEVEL[t.id] +
            (pode ? "" : ' <small class="sem-dano">(você: ' + lv + ")</small>") + "</td><td>" + esc(T.TAREFA_INFO[t.id].replace(/ · level \d+\+/, "")) + "</td><td>" + t.kills +
            "</td><td><b>" + t.pts + "</b></td><td>" + t.pts * 2 + "</td><td>" + t.pts * 4 + "</td><td>" + t.pts * 8 + "</td></tr>";
        }).join("") + "</tbody></table></div>" +
      '<p class="ctrl-dica">Cada task dá também 1 ' + icone("reroll", "tl-ic-mini") + 'Reroll Token (e um grátis por dia, até 10 guardados). Criaturas Very Rare não aparecem. ' +
        'Kills de invocações não contam; em party com experiência compartilhada, todos ganham a kill. Veja as criaturas de cada dificuldade em ' +
        '<a href="bestiario.html#criaturas">Bestiary &gt; Criaturas</a> (filtro Delivery Task).</p>';
  }

  /* ================= Itens de Task ================= */
  var ITENS = (window.TASK_ITENS || []).map(function (it) {
    var cs = [], vistos = {};
    (it.drop || []).forEach(function (n) { var c = T.achar(n); if (c && !vistos[c.nome]) { vistos[c.nome] = 1; cs.push(c); } });
    var tiers = T.TAREFAS.filter(function (t) { return cs.some(function (c) { return T.tarefas(c).indexOf(t) !== -1; }); });
    return { it: it, nome: it.nome, criaturas: cs, outros: (it.drop || []).filter(function (n) { return !T.achar(n); }), tiers: tiers,
      valor: it.npc ? it.npc * it.max : null };
  });
  var CATS = Array.from(new Set(ITENS.map(function (x) { return x.it.cat; })));
  var CAT_PT = { Armors: "Armaduras", Boots: "Botas", "Creature Products": "Produtos de criatura", Helmets: "Capacetes", Legs: "Calças",
    Others: "Outros", Shields: "Escudos", Weapons: "Armas" };
  var ORDENS = [["nome", "Nome A-Z"], ["npc-desc", "Maior preço NPC"], ["valor-desc", "Maior valor (máx. × NPC)"], ["qtd-desc", "Mais unidades"], ["qtd-asc", "Menos unidades"], ["criaturas-desc", "Mais criaturas dropam"]];
  var FI_PADRAO = { tarefas: [], cat: "", level: "", ordem: "nome", marcados: false, semDrop: false };
  function padraoFi() { return JSON.parse(JSON.stringify(FI_PADRAO)); }   // cópia: os chips mexem nos arrays
  var fi = Object.assign(padraoFi(), T.ler("talismaItensFiltro", {}));
  if (fi.level === "" && levelAtivo()) fi.level = String(levelAtivo());
  function salvarFi() { T.guardar("talismaItensFiltro", fi); }
  function minhas() { return Object.assign({ criaturas: [], itens: [] }, T.ler("mapaMinhas", {})); }
  var busca = "", mostrar = 100;

  function filtrados() {
    var m = minhas().itens, lv = int(fi.level);
    var l = ITENS.filter(function (x) {
      if (busca && x.nome.toLowerCase().indexOf(busca) === -1 &&
        !x.criaturas.some(function (c) { return T.nome(c).toLowerCase().indexOf(busca) !== -1; })) return false;
      if (fi.cat && x.it.cat !== fi.cat) return false;
      if (fi.tarefas.length && !x.tiers.some(function (t) { return fi.tarefas.indexOf(t) !== -1; })) return false;
      if (lv && x.tiers.length && !x.tiers.some(function (t) { return T.TAREFA_LEVEL[t] <= lv; })) return false;
      if (fi.marcados && m.indexOf(x.nome) === -1) return false;
      if (fi.semDrop && x.criaturas.length) return false;
      return true;
    });
    var fn = {
      "npc-desc": function (a, b) { return (b.it.npc || 0) - (a.it.npc || 0); },
      "valor-desc": function (a, b) { return (b.valor || 0) - (a.valor || 0); },
      "qtd-desc": function (a, b) { return b.it.max - a.it.max; },
      "qtd-asc": function (a, b) { return a.it.min - b.it.min; },
      "criaturas-desc": function (a, b) { return b.criaturas.length - a.criaturas.length; }
    }[fi.ordem] || function () { return 0; };
    return l.sort(function (a, b) { return fn(a, b) || a.nome.localeCompare(b.nome); });
  }

  function chip(valor, ativo, titulo) {
    return '<button type="button" class="seg chip-f' + (ativo ? " ativo" : "") + '" data-tier="' + valor + '" title="' + esc(titulo) + '">' + T.badgeTarefa(valor, true) + " " + valor + "</button>";
  }
  function celulaCriaturas(x) {
    if (!x.criaturas.length) return '<span class="sem-dano">' + (x.outros.length ? esc(x.outros.join(", ")) : "—") + "</span>";
    var max = 5;
    return '<div class="ti-criaturas">' + x.criaturas.slice(0, max).map(function (c) {
      return '<a class="ti-cri" href="mapa.html#c=' + encodeURIComponent(c.nome) + '" title="' + esc(T.nome(c) + " · " + (T.tarefas(c).join(", ") || "fora das tasks") + " · ver no mapa") + '">' +
        T.sprite(c, 28) + "</a>";
    }).join("") + (x.criaturas.length > max ? '<span class="ti-mais" title="' + esc(x.criaturas.slice(max).map(T.nome).join(", ")) + '">+' + (x.criaturas.length - max) + "</span>" : "") + "</div>";
  }
  function htmlItens() {
    var lista = filtrados(), m = minhas().itens, lv = levelAtivo();
    var corpo = lista.slice(0, mostrar).map(function (x, i) {
      var it = x.it, on = m.indexOf(x.nome) !== -1;
      return '<tr class="' + (i % 2 ? "Even" : "Odd") + '">' +
        '<td class="col-check"><button type="button" class="estrela' + (on ? " on" : "") + '" data-item="' + esc(x.nome) + '" title="' + (on ? "Tirar das minhas tasks" : "Marcar como task da semana (aparece em Minhas, no mapa)") +
          '" aria-pressed="' + on + '">' + (on ? "★" : "☆") + "</button></td>" +
        '<td class="col-nome"><div class="nome-cel"><span class="lm-item"><img src="' + esc(T.imgItem(it)) + '" alt="" loading="lazy"></span><div class="nome-txt">' +
          '<a href="' + esc(T.wiki(it.nome)) + '" target="_blank" rel="noopener"><b>' + esc(it.nome) + '</b></a><div class="sub-f">' + esc(CAT_PT[it.cat] || it.cat) + "</div></div></div></td>" +
        '<td class="col-num">' + (it.min === it.max ? it.min : it.min + "–" + it.max) + "</td>" +
        '<td class="col-num">' + (it.npc ? milhar(it.npc) : "?") + "</td>" +
        '<td class="col-num">' + (x.valor ? milhar(x.valor) : "?") + "</td>" +
        '<td class="col-tarefas">' + (x.tiers.map(function (t) { return T.badgeTarefa(t, true); }).join("") || '<span class="sem-dano">—</span>') + "</td>" +
        "<td>" + celulaCriaturas(x) + "</td>" +
        '<td class="col-mapa">' + (x.criaturas.length ? '<a class="bt-mapa" href="mapa.html#i=' + encodeURIComponent(it.nome) + '" title="Ver no mapa onde ficam as criaturas que dropam">Mapa</a>' : "") + "</td></tr>";
    }).join("");
    return '<p class="calc-intro">Itens pedidos nas <b>Delivery Tasks</b> das Weekly Tasks (6 por semana, ou 9 com a expansão da Store). ' +
        "Cada entrega dá experiência na hora e, na segunda-feira, 75 Hunting Task Points (× o multiplicador da semana) e 1 Soulseal. " +
        "Itens do depot e do stash podem ser entregues direto; os comprados no Market precisam sair da caixa de entrada antes.</p>" +
      '<div class="filtro-grade">' +
        '<div class="filtro-linha"><span class="ctrl-rotulo">Delivery Task:</span>' + T.TAREFAS.map(function (t) {
          return chip(t, fi.tarefas.indexOf(t) !== -1, T.TAREFA_INFO[t]); }).join("") + "</div>" +
        '<div class="filtro-linha controles">' +
          '<label class="ctrl"><span class="ctrl-rotulo">Seu level:</span><input class="txt-f txt-curto" id="ti-level" value="' + esc(fi.level) + '" inputmode="numeric" placeholder="todos"' +
            ' title="Esconde os itens que só caem de criaturas de tasks acima do seu level (Adept 30, Expert 150, Master 400)"></label>' +
          '<label class="ctrl"><span class="ctrl-rotulo">Tipo:</span><select id="ti-cat"><option value="">Todos</option>' + CATS.map(function (c) {
            return '<option value="' + esc(c) + '"' + (c === fi.cat ? " selected" : "") + ">" + esc(CAT_PT[c] || c) + "</option>"; }).join("") + "</select></label>" +
          '<label class="ctrl"><span class="ctrl-rotulo">Ordenar:</span><select id="ti-ordem">' + ORDENS.map(function (o) {
            return '<option value="' + o[0] + '"' + (o[0] === fi.ordem ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></label>" +
          '<label class="calc-chk"><input type="checkbox" id="ti-marcados"' + (fi.marcados ? " checked" : "") + "> Só as marcadas ★</label>" +
          '<label class="calc-chk"><input type="checkbox" id="ti-semdrop"' + (fi.semDrop ? " checked" : "") + "> Só sem criatura no bestiário</label>" +
          '<button type="button" class="botao-sec" id="ti-limpar">Limpar filtro</button>' +
        "</div>" +
        '<p class="ctrl-dica">O nível da task de cada item vem das criaturas que dropam o item (a dificuldade e a ocorrência delas no bestiário). ' +
          "A wiki não diz em que nível cada item é pedido, então use como guia." + (lv ? " Level do personagem ativo: " + lv + "." : "") +
          " A busca do topo procura pelo item e pelas criaturas. ★ marca o item como task da semana: ele aparece na aba Minhas do mapa.</p>" +
      "</div>" +
      '<div class="mf-conta">' + milhar(lista.length) + (lista.length === 1 ? " item" : " itens") + " de " + milhar(ITENS.length) + "</div>" +
      (lista.length ? '<div class="tabela-rolagem"><table class="tabela-outfits tabela-itens-task"><thead><tr>' +
        '<th class="col-check" title="Task da semana">★</th><th>Item</th><th title="Quantidade pedida na task">Pede</th><th title="Preço de venda ao NPC">NPC (gp)</th>' +
        '<th title="Quantidade máxima × preço NPC">Valor máx.</th><th>Del. Task</th><th>Criaturas que dropam</th><th></th></tr></thead><tbody>' + corpo + "</tbody></table></div>" +
        (lista.length > mostrar ? '<p class="mais-f"><button type="button" class="botao-sec" id="ti-mais">Mostrar mais ' + Math.min(100, lista.length - mostrar) +
          " (de " + (lista.length - mostrar) + " restantes)</button></p>" : "") : '<p class="vazio-cel">Nenhum item passa nesse filtro.</p>');
  }

  /* ================= navegação ================= */
  var PAGINAS = [
    { id: "progresso", nome: "Bounty Talisman", html: htmlProgresso },
    { id: "itens", nome: "Itens de Task", html: htmlItens }
  ];
  var atual = null;
  function abrir() {
    var id = location.hash.slice(1);
    atual = PAGINAS.filter(function (p) { return p.id === id; })[0] || PAGINAS[0];
    mostrar = 100;
    desenhar();
    document.title = atual.nome + " · Tibia Collection";
    window.scrollTo(0, 0);
  }
  function desenhar() {
    var foco = document.activeElement && raiz.contains(document.activeElement) ? document.activeElement.id : null;
    raiz.innerHTML = '<div class="calc-nav">' + PAGINAS.map(function (p) {
      return '<a class="seg' + (p === atual ? " ativo" : "") + '" href="#' + p.id + '">' + p.nome + "</a>"; }).join("") + "</div>" +
      caixa(atual.id, atual.nome, atual.html());
    if (foco && document.getElementById(foco)) {
      var el = document.getElementById(foco);
      el.focus();
      if (el.setSelectionRange && el.type !== "checkbox") try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) { /* select */ }
    }
  }
  // só redesenha o cartão do bônus (o campo em edição não perde o foco nem o cursor)
  function redesenharBonus(id) {
    var b = BONUS.filter(function (x) { return x.id === id; })[0], velho = raiz.querySelector('.tl-card[data-bonus="' + id + '"]');
    if (!b || !velho) return desenhar();
    var ativo = document.activeElement, cls = ativo && ativo.classList.contains("tl-meta") ? "tl-meta" : ativo && ativo.classList.contains("tl-valor") ? "tl-valor" : null;
    var pos = ativo && ativo.selectionStart;
    var d = document.createElement("div");
    d.innerHTML = cartaoBonus(b);
    velho.parentNode.replaceChild(d.firstChild, velho);
    if (cls) {
      var novo = raiz.querySelector('.tl-card[data-bonus="' + id + '"] .' + cls);
      if (novo) { novo.focus(); try { novo.setSelectionRange(pos, pos); } catch (e) { /* ok */ } }
    }
  }

  raiz.addEventListener("input", function (e) {
    var t = e.target, b = t.getAttribute("data-bonus");
    if (t.classList.contains("tl-valor")) {
      var v = dec(t.value);
      if (v != null) { tal[b] = v; salvarTal(); redesenharBonus(b); }
      return;
    }
    if (t.classList.contains("tl-meta")) { tal.metas[b] = t.value.trim(); salvarTal(); redesenharBonus(b); return; }
    if (t.id === "tl-pontos" || t.id === "tl-ebp") { tal[t.id === "tl-pontos" ? "pontos" : "ebp"] = t.value.trim(); salvarTal(); desenhar(); return; }
    if (t.id === "ti-level") { fi.level = t.value.trim(); salvarFi(); mostrar = 100; desenhar(); }
  });
  raiz.addEventListener("change", function (e) {
    var t = e.target;
    if (t.id === "tl-weekly-exp") {
      var ex = expansoes(); ex.weekly = t.checked; T.guardar("expansoes", ex);
      if (window.TCStats) window.TCStats.atualizar();
      desenhar(); return;
    }
    if (t.id === "tl-slots") tal.slots = +t.value;
    else if (t.id === "tl-weekly") tal.eliteWeekly = t.checked;
    else if (t.id === "tl-reroll") tal.eliteReroll = t.checked;
    else if (t.classList.contains("tl-promo-n")) tal[t.getAttribute("data-promo")] = promo(t.value);
    else if (t.id === "ti-cat") fi.cat = t.value;
    else if (t.id === "ti-ordem") fi.ordem = t.value;
    else if (t.id === "ti-marcados") fi.marcados = t.checked;
    else if (t.id === "ti-semdrop") fi.semDrop = t.checked;
    else return;
    salvarTal(); salvarFi(); mostrar = 100; desenhar();
  });
  raiz.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    if (b.classList.contains("tl-promo-passo")) {
      var pid = b.getAttribute("data-promo");
      tal[pid] = promo(tal[pid] + +b.getAttribute("data-d"));
      salvarTal(); desenhar(); return;
    }
    if (b.classList.contains("tl-passo")) {
      var id = b.closest(".tl-card").getAttribute("data-bonus"), bo = BONUS.filter(function (x) { return x.id === id; })[0];
      var n = upgrades(tal[id] / bo.fx);
      if (n == null) n = upgrades(Math.min(30, Math.max(2.5, Math.round(tal[id] / bo.fx * 10) / 10))) || 0;
      n = Math.max(0, Math.min(N_CONHECIDO, n + (+b.getAttribute("data-d"))));
      tal[id] = Math.round(porcentagem(n) * bo.fx * 100) / 100; salvarTal(); redesenharBonus(id); return;
    }
    if (b.hasAttribute("data-tier")) {
      var t = b.getAttribute("data-tier"), i = fi.tarefas.indexOf(t);
      if (i === -1) fi.tarefas.push(t); else fi.tarefas.splice(i, 1);
    } else if (b.classList.contains("estrela") && b.hasAttribute("data-item")) {
      var m = minhas(), nome = b.getAttribute("data-item"), j = m.itens.indexOf(nome);
      if (j === -1) m.itens.push(nome); else m.itens.splice(j, 1);
      T.guardar("mapaMinhas", m);
    } else if (b.id === "ti-limpar") fi = padraoFi();
    else if (b.id === "ti-mais") { mostrar += 100; desenhar(); return; }
    else return;
    salvarFi(); desenhar();
  });
  if (buscaEl) buscaEl.addEventListener("input", function () {
    busca = buscaEl.value.trim().toLowerCase();
    if (atual.id !== "itens") { location.hash = "itens"; return; }
    mostrar = 100; desenhar();
  });
  window.addEventListener("hashchange", abrir);
  abrir();
})();
