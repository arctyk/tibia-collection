// My Character > Stats: ficha completa do personagem ativo (tibia.com pela API do TibiaData),
// posição no ranking de experiência do mundo e histórico de experiência guardado por este site.
(function () {
  "use strict";

  var raiz = document.getElementById("conteudo-personagem");
  if (!raiz) return;

  var API = "https://api.tibiadata.com/v4/";
  var VALIDADE_FICHA = 15 * 60 * 1000;          // busca a ficha de novo depois de 15 min
  var VALIDADE_RANK = 60 * 60 * 1000;           // e o ranking depois de 1 h
  var VALIDADE_RANKINGS = 3 * 60 * 60 * 1000;   // os outros rankings (magic level, charms...) depois de 3 h
  var PAGINAS_RANK = 20;                        // 20 páginas de 50 = top 1000 do mundo
  var DIAS_GRAFICO = 30;

  var ficha = ler("personagemFicha", null);     // { em, c: {...}, rank: { pos, exp, level, em } | { fora: true, em } }
  var historico = ler("personagemExp", {});     // { "2026-12-08": [level, exp|null] }
  // mudanças que o site percebeu na ficha (o tibia.com não publica a data delas):
  // { base: { nomes:[], mundos:[], traded, casado, exclusao }, eventos: [{ em: ms, tipo, texto, aprox }] }
  var eventos = ler("personagemEventos", null);
  var buscando = false, buscandoRank = false, buscandoRankings = false, erro = "";

  // ---------- utilidades ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function milhar(n) { return Number(n).toLocaleString("pt-BR"); }
  function ler(k, padrao) { try { var v = localStorage.getItem(k); return v == null ? padrao : JSON.parse(v); } catch (e) { return padrao; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } }
  function wiki(p) { return "https://tibia.fandom.com/wiki/" + encodeURIComponent(String(p).replace(/ /g, "_")); }
  function linkPersonagem(nome) {
    return '<a href="https://www.tibia.com/community/?subtopic=characters&name=' + encodeURIComponent(nome) +
      '" target="_blank" rel="noopener">' + esc(nome) + "</a>";
  }
  function data(iso, comHora) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d)) return esc(iso);
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) +
      (comHora ? ", " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "");
  }
  function haQuanto(ms) {
    var s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return "agora";
    if (s < 3600) return "há " + Math.round(s / 60) + " min";
    if (s < 86400) return "há " + Math.round(s / 3600) + " h";
    var d = Math.round(s / 86400);
    return "há " + d + (d === 1 ? " dia" : " dias");
  }
  function idade(iso) {
    var ini = new Date(iso);
    if (isNaN(ini)) return "";
    var hoje = new Date(), anos = hoje.getFullYear() - ini.getFullYear();
    var aniv = new Date(ini); aniv.setFullYear(ini.getFullYear() + anos);
    if (aniv > hoje) { anos--; aniv.setFullYear(aniv.getFullYear() - 1); }
    var dias = Math.floor((hoje - aniv) / 86400000);
    return (anos ? anos + (anos === 1 ? " ano" : " anos") + " e " : "") + dias + (dias === 1 ? " dia" : " dias");
  }
  function hojeChave(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  // experiência total para chegar a um level (fórmula oficial)
  function expDoLevel(l) { return Math.round(50 / 3 * (l * l * l - 6 * l * l + 17 * l - 12)); }
  var VOCACAO = { "None": "Sem vocação", "Knight": "Knight", "Elite Knight": "Elite Knight", "Paladin": "Paladin", "Royal Paladin": "Royal Paladin",
    "Sorcerer": "Sorcerer", "Master Sorcerer": "Master Sorcerer", "Druid": "Druid", "Elder Druid": "Elder Druid", "Monk": "Monk", "Exalted Monk": "Exalted Monk" };
  var CONTA = { "Premium Account": "Premium Account", "Free Account": "Free Account" };

  function caixa(id, titulo, conteudo) {
    return '<div class="Box" id="' + id + '"><div class="Corner-tl"></div><div class="Corner-tr"></div>' +
      '<div class="Border_1"></div><div class="BorderTitleText"><div class="Title">' + titulo + "</div></div>" +
      '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' + conteudo + "</div></div></div>" +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
  }
  function tabela(cab, corpo, classe) {
    return '<div class="TableContainer"><div class="Table1"><div class="InnerTableContainer"><div class="TableContentContainer">' +
      '<table class="TableContent tabela-lista ' + (classe || "") + '">' + (cab ? "<thead><tr>" + cab + "</tr></thead>" : "") +
      "<tbody>" + corpo + "</tbody></table></div></div></div></div>";
  }
  // tabela de duas colunas, como a ficha do tibia.com (linha vazia é pulada)
  function ficha2(linhas) {
    var n = 0;
    return tabela("", linhas.filter(function (l) { return l && l[1] !== "" && l[1] != null; }).map(function (l) {
      return '<tr class="' + (n++ % 2 ? "Even" : "Odd") + '"><td class="pc-rot">' + l[0] + ':</td><td>' + l[1] + "</td></tr>";
    }).join(""), "pc-ficha");
  }

  // ---------- personagem ativo ----------
  function ativo() {
    var P = window.TCPersonagens;
    if (!P) return null;
    var e = P.estado();
    return e.lista.filter(function (x) { return x.id === e.ativo; })[0] || null;
  }

  // ---------- busca ----------
  function getJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok && r.status !== 404) throw new Error("http-" + r.status);
      return r.json();
    });
  }
  function buscarFicha(forcar) {
    var p = ativo();
    if (!p || buscando) return;
    if (!forcar && ficha && ficha.c && ficha.c.name && ficha.c.name.toLowerCase() === p.nome.toLowerCase() && Date.now() - ficha.em < VALIDADE_FICHA) {
      buscarRank(false);
      buscarRankings(false);
      return;
    }
    buscando = true; erro = ""; render();
    getJSON(API + "character/" + encodeURIComponent(p.nome)).then(function (j) {
      var ch = j && j.character;
      if (!ch || !ch.character || !ch.character.name) throw new Error("nao-encontrado");
      var c = ch.character;
      c.deaths = ch.deaths || [];
      c.achievements = ch.achievements || [];
      c.account_information = ch.account_information || null;
      c.other_characters = ch.other_characters || [];
      c.account_badges = ch.account_badges || [];
      var mesmo = ficha && ficha.c && ficha.c.name === c.name;
      var rankAntigo = mesmo ? ficha.rank : null;
      ficha = { em: Date.now(), c: c, rank: rankAntigo, rankings: mesmo ? ficha.rankings : null };
      guardar("personagemFicha", ficha);
      perceberMudancas(c);
      anotar(c.level, rankAntigo && rankAntigo.level === c.level ? rankAntigo.exp : null);
    }).catch(function (e) {
      erro = String(e && e.message) === "nao-encontrado" ? "Personagem não encontrado no tibia.com."
        : "Não foi possível falar com o tibia.com agora (o TibiaData pode estar fora do ar ou em manutenção). Mostrando os últimos dados guardados.";
    }).then(function () {
      buscando = false; render();
      if (!erro) { buscarRank(forcar); buscarRankings(forcar); }
    });
  }
  // posição no ranking de experiência do mundo: percorre as páginas até achar o nome
  // (para cedo quando a página já só tem levels abaixo do dele)
  function buscarRank(forcar) {
    if (!ficha || !ficha.c || buscandoRank) return;
    if (!forcar && ficha.rank && Date.now() - ficha.rank.em < VALIDADE_RANK) return;
    var c = ficha.c, mundo = c.world, nome = c.name.toLowerCase();
    buscandoRank = true; render();
    function pagina(n) {
      return getJSON(API + "highscores/" + encodeURIComponent(mundo) + "/experience/all/" + n).then(function (j) {
        var hs = j && j.highscores, lista = (hs && hs.highscore_list) || [];
        for (var i = 0; i < lista.length; i++) {
          if (String(lista[i].name).toLowerCase() === nome) return { pos: lista[i].rank, exp: lista[i].value, level: lista[i].level, em: Date.now() };
        }
        var ult = lista[lista.length - 1], total = hs && hs.highscore_page && hs.highscore_page.total_pages;
        if (!lista.length || n >= PAGINAS_RANK || (total && n >= total) || (ult && ult.level < c.level)) return { fora: true, em: Date.now() };
        return pagina(n + 1);
      });
    }
    pagina(1).then(function (r) {
      ficha.rank = r;
      guardar("personagemFicha", ficha);
      if (r.exp != null) anotar(r.level, r.exp);
    }).catch(function () { /* ranking fica para a próxima */ }).then(function () { buscandoRank = false; render(); });
  }
  // ---------- outros rankings do mundo (highscores do tibia.com: top 1000 de cada categoria) ----------
  // A API não deixa filtrar por vocação, então a posição é no mundo, com todas as vocações.
  var RANKINGS = [
    { id: "magiclevel", nome: "Magic Level" },
    { id: "swordfighting", nome: "Sword Fighting", voc: "Knight" },
    { id: "axefighting", nome: "Axe Fighting", voc: "Knight" },
    { id: "clubfighting", nome: "Club Fighting", voc: "Knight" },
    { id: "distancefighting", nome: "Distance Fighting", voc: "Paladin" },
    { id: "fistfighting", nome: "Fist Fighting", voc: "Monk" },
    { id: "shielding", nome: "Shielding", voc: "Knight Paladin Monk" },
    { id: "achievements", nome: "Achievements" },
    { id: "charmpoints", nome: "Charm Points" },
    { id: "bosspoints", nome: "Boss Points" },
    { id: "bountypoints", nome: "Bounty Points" },
    { id: "goshnarstaint", nome: "Goshnar's Taint" },
    { id: "dromescore", nome: "Drome Score" },
    { id: "loyaltypoints", nome: "Loyalty Points" }
  ];
  // categorias que fazem sentido para a vocação (skills de combate só para quem usa)
  function rankingsDe(c) {
    var v = String(c.vocation || "");
    return RANKINGS.filter(function (r) {
      return !r.voc || r.voc.split(" ").some(function (x) { return v.indexOf(x) !== -1; });
    });
  }
  // procura o nome numa categoria. Se já foi achado antes, começa pela mesma página e vai para as vizinhas
  // (o valor costuma só subir, então olha primeiro as páginas de cima); se não, percorre do começo.
  function acharNoRanking(mundo, cat, nome, antes) {
    var vistas = {}, total = 20;
    function pagina(n) {
      vistas[n] = true;
      return getJSON(API + "highscores/" + encodeURIComponent(mundo) + "/" + cat + "/all/" + n).then(function (j) {
        var hs = j && j.highscores, lista = (hs && hs.highscore_list) || [];
        if (hs && hs.highscore_page && hs.highscore_page.total_pages) total = Math.min(20, hs.highscore_page.total_pages);
        for (var i = 0; i < lista.length; i++) {
          if (String(lista[i].name).toLowerCase() === nome) return { pos: lista[i].rank, valor: lista[i].value, pag: n };
        }
        return null;
      });
    }
    var ordem = [];
    if (antes && antes.pag) [0, -1, 1, -2, -3].forEach(function (d) { var k = antes.pag + d; if (k >= 1 && k <= 20) ordem.push(k); });
    function seguir(i) {
      var n = i < ordem.length ? ordem[i] : null;
      if (n == null) {                     // varre o resto, em ordem
        for (var k = 1; k <= total; k++) if (!vistas[k]) { n = k; break; }
        if (n == null) return Promise.resolve({ fora: true });
      }
      if (n > total) return seguir(i + 1);
      return pagina(n).then(function (r) { return r || seguir(i + 1); });
    }
    return seguir(0);
  }
  function buscarRankings(forcar) {
    if (!ficha || !ficha.c || buscandoRankings) return;
    var rk = ficha.rankings;
    if (!forcar && rk && rk.em && Date.now() - rk.em < VALIDADE_RANKINGS) return;
    var c = ficha.c, nome = c.name.toLowerCase(), antigos = (rk && rk.itens) || {}, itens = {};
    buscandoRankings = true; render();
    Promise.all(rankingsDe(c).map(function (r) {
      return acharNoRanking(c.world, r.id, nome, antigos[r.id]).then(function (x) {
        itens[r.id] = x;
      }, function () {
        if (antigos[r.id]) itens[r.id] = antigos[r.id];   // falhou: fica o último
      }).then(function () {
        ficha.rankings = { em: rk && rk.em, itens: Object.assign({}, antigos, itens) };
        render();
      });
    })).then(function () {
      ficha.rankings = { em: Date.now(), itens: itens };
      guardar("personagemFicha", ficha);
    }).then(function () { buscandoRankings = false; render(); });
  }
  function blocoRankings(c) {
    var rk = ficha.rankings || {}, itens = rk.itens || {}, r = ficha.rank;
    var linhas = [["Experience", r && r.exp != null ? milhar(r.exp) : "", r && r.pos ? r.pos : r && r.fora ? "fora" : null]];
    rankingsDe(c).forEach(function (x) {
      var i = itens[x.id];
      linhas.push([x.nome, i && i.valor != null ? milhar(i.valor) : "", i ? (i.pos || (i.fora ? "fora" : null)) : null]);
    });
    var corpo = linhas.map(function (l, i) {
      var pos = l[2] === "fora" ? '<span class="pc-fraco">fora do top 1.000</span>'
        : l[2] ? "#" + milhar(l[2]) : '<span class="pc-fraco">' + (buscandoRankings || buscandoRank ? "buscando…" : "—") + "</span>";
      return '<tr class="' + (i % 2 ? "Even" : "Odd") + '"><td>' + esc(l[0]) + '</td><td class="pc-n">' + (l[1] || '<span class="pc-fraco">—</span>') +
        '</td><td class="pc-n">' + pos + "</td></tr>";
    }).join("");
    return '<p class="pc-fraco pc-nota">Posição de ' + esc(c.name) + " nos highscores do tibia.com em " + esc(c.world) +
      " (todas as vocações). O tibia.com só publica os 1.000 melhores de cada mundo; abaixo disso não dá para saber a posição nem o valor." +
      (rk.em ? " Atualizado " + haQuanto(rk.em) + "." : "") + "</p>" +
      tabela('<th>Ranking</th><th class="pc-n">Valor</th><th class="pc-n">Posição em ' + esc(c.world) + "</th>", corpo, "pc-rankings");
  }

  // ---------- histórico: compara a ficha nova com a última vista e anota o que mudou ----------
  function perceberMudancas(c) {
    var agora = Date.now(), primeira = !eventos || !eventos.base;
    if (primeira) eventos = { base: { nomes: [], mundos: [], traded: false, casado: "", exclusao: "" }, eventos: [] };
    var b = eventos.base, ev = eventos.eventos;
    function novo(tipo, texto) { ev.push({ em: agora, tipo: tipo, texto: texto, aprox: true, antes: primeira }); }
    (c.former_names || []).forEach(function (n) {
      if (b.nomes.indexOf(n) === -1) { novo("nome", "Mudou de nome: " + n + " → " + c.name); b.nomes.push(n); }
    });
    (c.former_worlds || []).forEach(function (w) {
      if (b.mundos.indexOf(w) === -1) { novo("mundo", "Transferido de " + w + " para " + c.world); b.mundos.push(w); }
    });
    if (c.traded && !b.traded) novo("venda", "Personagem comercializado no Char Bazaar");
    b.traded = !!c.traded;
    if (c.married_to && c.married_to !== b.casado) novo("casamento", "Casou com " + c.married_to);
    b.casado = c.married_to || "";
    if (c.deletion_date && c.deletion_date !== b.exclusao) novo("exclusao", "Marcado para ser deletado em " + data(c.deletion_date, true));
    if (!c.deletion_date && b.exclusao) novo("exclusao", "Exclusão cancelada");
    b.exclusao = c.deletion_date || "";
    guardar("personagemEventos", eventos);
  }

  // um registro por dia (o último do dia vale)
  function anotar(level, exp) {
    var k = hojeChave(), ant = historico[k];
    historico[k] = [level, exp != null ? exp : (ant && ant[0] === level ? ant[1] : null)];
    var chaves = Object.keys(historico).sort();
    while (chaves.length > 400) delete historico[chaves.shift()];
    guardar("personagemExp", historico);
  }

  // ---------- blocos ----------
  function cabecalho(p, c) {
    var info = p.info || {};
    var nome = c ? c.name : p.nome;
    var online = c && (c.other_characters || []).some(function (o) { return o.name === c.name && o.status === "online"; });
    return '<div class="pc-topo">' +
      '<div class="pc-nome">' + esc(nome) + (online ? ' <span class="pc-online">online</span>' : "") + "</div>" +
      ((c && c.title && c.title !== "None") || info.titulo ? '<div class="pc-titulo">“' + esc(c ? c.title : info.titulo) + "”</div>" : "") +
      "</div>";
  }

  function blocoFicha(p, c) {
    if (!c) {
      var i = p.info || {};
      return ficha2([
        ["Nome", esc(p.nome)], ["Level", esc(i.level)], ["Vocação", esc(i.vocacao)], ["Sexo", i.sexo === "female" ? "Feminino" : i.sexo === "male" ? "Masculino" : ""],
        ["Mundo", esc(i.mundo)], ["Residência", esc(i.residencia)], ["Guild", esc(i.guild)], ["Achievement points", esc(i.achievements)],
        ["Casado(a) com", i.casada ? linkPersonagem(i.casada) : ""], ["Último login", data(i.ultimoLogin, true)], ["Status da conta", esc(i.conta)]
      ]);
    }
    var guild = c.guild && c.guild.name ? '<a href="https://www.tibia.com/community/?subtopic=guilds&page=view&GuildName=' +
      encodeURIComponent(c.guild.name) + '" target="_blank" rel="noopener">' + esc(c.guild.name) + "</a>" +
      (c.guild.rank ? ' <span class="pc-fraco">(' + esc(c.guild.rank) + ")</span>" : "") : "";
    var houses = (c.houses || []).map(function (h) {
      return esc(h.name) + ' <span class="pc-fraco">(' + esc(h.town) + (h.paid ? ", paga até " + data(h.paid) : "") + ")</span>";
    }).join("<br>");
    var titulos = c.title && c.title !== "None" ? esc(c.title) : "Nenhum";
    if (c.unlocked_titles != null) titulos += ' <span class="pc-fraco">(' + c.unlocked_titles + " desbloqueados)</span>";
    return ficha2([
      ["Nome", esc(c.name)],
      ["Título", titulos],
      ["Sexo", c.sex === "female" ? "Feminino" : c.sex === "male" ? "Masculino" : esc(c.sex)],
      ["Vocação", esc(c.vocation)],
      ["Level", esc(c.level)],
      ["Achievement points", milhar(c.achievement_points || 0)],
      ["Mundo", '<a href="https://www.tibia.com/community/?subtopic=worlds&world=' + encodeURIComponent(c.world) + '" target="_blank" rel="noopener">' + esc(c.world) + "</a>"],
      ["Residência", c.residence ? '<a href="' + esc(wiki(c.residence)) + '" target="_blank" rel="noopener">' + esc(c.residence) + "</a>" : ""],
      ["Casado(a) com", c.married_to ? linkPersonagem(c.married_to) : ""],
      ["Houses", houses],
      ["Guild", guild],
      ["Último login", c.last_login ? data(c.last_login, true) + ' <span class="pc-fraco">(' + haQuanto(new Date(c.last_login).getTime()) + ")</span>" : "Nunca"],
      ["Status da conta", esc(CONTA[c.account_status] || c.account_status)],
      ["Comentário", c.comment ? '<span class="pc-comentario">' + esc(c.comment).replace(/\n/g, "<br>") + "</span>" : ""]
    ]);
  }

  function blocoConta(c) {
    var a = c.account_information || {};
    var linhas = ficha2([
      ["Conta criada em", a.created ? data(a.created) + ' <span class="pc-fraco">(idade tibiana: ' + idade(a.created) + ")</span>" : ""],
      ["Loyalty title", esc(a.loyalty_title && a.loyalty_title !== "(no title)" ? a.loyalty_title : "")],
      ["Cargo", esc(a.position || c.position)]
    ]);
    // medalhas da conta (as imagens vêm do tibia.com, como na ficha oficial)
    var bd = (c.account_badges || []).filter(function (b) { return b && b.name; });
    if (bd.length) linhas += '<h3 class="pc-h3">Account badges (' + bd.length + ")</h3>" + '<div class="pc-badges">' + bd.map(function (b) {
      var dica = esc(b.name + (b.description ? ": " + b.description : ""));
      return '<span class="pc-badge" title="' + dica + '">' + (b.icon_url ? '<img src="' + esc(b.icon_url) + '" alt="' + esc(b.name) + '" width="32" height="32" loading="lazy">' : esc(b.name)) + "</span>";
    }).join("") + "</div>";
    var outros = (c.other_characters || []).filter(function (o) { return o.name !== c.name; });
    var tab = outros.length ? '<h3 class="pc-h3">Outros personagens da conta (' + outros.length + ")</h3>" +
      tabela('<th>Personagem</th><th>Mundo</th><th class="pc-c">Status</th>', outros.map(function (o, i) {
        return '<tr class="' + (i % 2 ? "Even" : "Odd") + '"><td>' + linkPersonagem(o.name) +
          (o.main ? ' <img class="pc-main" src="tema/maincharacter.png" width="9" height="8" alt="main" title="Main character">' : "") + (o.traded ? ' <span class="pc-tag" title="Vendido há pouco tempo no Char Bazaar">comercializado</span>' : "") +
          (o.deleted ? ' <span class="pc-tag pc-tag-del">deletado</span>' : "") + "</td><td>" + esc(o.world) + '</td><td class="pc-c">' +
          (o.status === "online" ? '<span class="pc-online">online</span>' : '<span class="pc-fraco">offline</span>') + "</td></tr>";
      }).join(""), "pc-outros")
      : '<p class="pc-fraco pc-nota">A conta não mostra outros personagens (ou estão ocultos no tibia.com).</p>';
    if (!a.created && !outros.length && !bd.length) return '<p class="pc-fraco pc-nota">As informações da conta estão ocultas no tibia.com.</p>';
    return linhas + tab;
  }

  function tile(rot, valor, extra) {
    return '<div class="pc-tile"><div class="pc-tile-rot">' + rot + '</div><div class="pc-tile-val">' + valor + "</div>" +
      (extra ? '<div class="pc-tile-ext">' + extra + "</div>" : "") + "</div>";
  }
  function blocoExp(c) {
    var r = ficha.rank, ini = expDoLevel(c.level), prox = expDoLevel(c.level + 1);
    var temExp = r && r.exp != null && r.level === c.level && r.exp >= ini && r.exp < prox;
    var pct = temExp ? Math.max(0, Math.min(100, (r.exp - ini) / (prox - ini) * 100)) : null;
    var rank = buscandoRank ? '<span class="pc-fraco">buscando…</span>'
      : r && r.pos ? "#" + milhar(r.pos) : r && r.fora ? '<span class="pc-fraco">fora do top 1.000</span>' : "—";
    var html = '<div class="pc-tiles">' +
      tile("Level", milhar(c.level)) +
      tile("Experiência", temExp ? milhar(r.exp) : "—", temExp ? "" : "só aparece se estiver no top 1.000 do mundo") +
      tile("Ranking em " + esc(c.world), rank, r && r.em ? "atualizado " + haQuanto(r.em) : "") +
      tile("Para o level " + (c.level + 1), temExp ? milhar(prox - r.exp) : milhar(prox - ini) + " total",
        temExp ? '<div class="pc-barra" title="' + pct.toFixed(1).replace(".", ",") + '%"><span style="width:' + pct.toFixed(1) + '%"></span></div>' +
          pct.toFixed(1).replace(".", ",") + "% do level" : "experiência do level " + c.level + " ao " + (c.level + 1)) +
      "</div>";
    return html + grafico();
  }

  // ganho de experiência por dia, a partir dos registros guardados por este site
  function grafico() {
    var dias = Object.keys(historico).sort(), pontos = [];
    for (var i = 1; i < dias.length; i++) {
      var a = historico[dias[i - 1]], b = historico[dias[i]];
      if (a[1] != null && b[1] != null) pontos.push({ dia: dias[i], ganho: b[1] - a[1], level: b[0], desde: dias[i - 1] });
    }
    pontos = pontos.slice(-DIAS_GRAFICO);
    var cab = '<h3 class="pc-h3">Experiência por dia</h3>';
    if (!pontos.length) {
      return cab + '<p class="pc-fraco pc-nota">O histórico começa a partir de agora: cada vez que você abre esta página o site guarda a experiência do dia ' +
        "(neste navegador). Com dois dias registrados o gráfico aparece aqui. A experiência exata só vem do ranking do mundo (top 1.000).</p>";
    }
    var W = 640, H = 180, mE = 56, mB = 24, mT = 8, largura = W - mE - 8, altura = H - mB - mT;
    var max = Math.max.apply(null, pontos.map(function (p) { return Math.abs(p.ganho); })) || 1;
    var passo = largura / pontos.length, bw = Math.max(4, Math.min(18, passo * 0.6));
    function y(v) { return mT + altura - v / max * altura; }
    var eixo = [0, max / 2, max].map(function (v) {
      return '<line x1="' + mE + '" x2="' + (W - 8) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="pc-grade"/>' +
        '<text x="' + (mE - 6) + '" y="' + (y(v) + 3) + '" text-anchor="end" class="pc-eixo">' + abreviar(v) + "</text>";
    }).join("");
    var barras = pontos.map(function (p, i) {
      var x = mE + passo * i + (passo - bw) / 2, v = Math.max(0, p.ganho), h = Math.max(v ? 2 : 0, v / max * altura);
      var r = Math.min(4, bw / 2, h);
      var d = h ? "M" + x + "," + (mT + altura) + "V" + (mT + altura - h + r) + "Q" + x + "," + (mT + altura - h) + " " + (x + r) + "," + (mT + altura - h) +
        "H" + (x + bw - r) + "Q" + (x + bw) + "," + (mT + altura - h) + " " + (x + bw) + "," + (mT + altura - h + r) + "V" + (mT + altura) + "Z" : "";
      var dica = diaCurto(p.dia) + ": " + (p.ganho >= 0 ? "+" : "") + milhar(p.ganho) + " de experiência (level " + p.level + ")";
      return '<g class="pc-bar" data-dica="' + esc(dica) + '"><rect x="' + (mE + passo * i) + '" y="' + mT + '" width="' + passo + '" height="' + altura +
        '" class="pc-alvo"/>' + (d ? '<path d="' + d + '"/>' : "") + "</g>";
    }).join("");
    var rotulos = pontos.map(function (p, i) {
      // com muitos dias, só alguns rótulos (e o último), sem deixar um colado no outro
      var passoR = Math.ceil(pontos.length / 8), ult = pontos.length - 1;
      if (pontos.length > 10 && (i === ult ? false : i % passoR || ult - i < passoR / 2)) return "";
      return '<text x="' + (mE + passo * i + passo / 2) + '" y="' + (H - 6) + '" text-anchor="middle" class="pc-eixo">' + diaCurto(p.dia) + "</text>";
    }).join("");
    var total = pontos.reduce(function (s, p) { return s + p.ganho; }, 0);
    var tab = '<details class="pc-tabela-hist"><summary>Ver em tabela</summary>' +
      tabela('<th>Dia</th><th class="pc-n">Level</th><th class="pc-n">Experiência ganha</th>', pontos.slice().reverse().map(function (p, i) {
        return '<tr class="' + (i % 2 ? "Even" : "Odd") + '"><td>' + diaCurto(p.dia) + '</td><td class="pc-n">' + p.level + '</td><td class="pc-n">' +
          (p.ganho >= 0 ? "+" : "") + milhar(p.ganho) + "</td></tr>";
      }).join(""), "pc-hist") + "</details>";
    return cab + '<p class="pc-fraco pc-nota">Últimos ' + pontos.length + " dias registrados: " + (total >= 0 ? "+" : "") + milhar(total) +
      " de experiência (média de " + milhar(Math.round(total / pontos.length)) + " por dia).</p>" +
      '<div class="pc-graf"><svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Experiência ganha por dia">' + eixo + barras + rotulos +
      '</svg><div class="pc-dica" hidden></div></div>' + tab;
  }
  function abreviar(v) {
    if (v >= 1e6) return (Math.round(v / 1e5) / 10).toLocaleString("pt-BR") + "kk";
    if (v >= 1e3) return Math.round(v / 1e3).toLocaleString("pt-BR") + "k";
    return Math.round(v).toLocaleString("pt-BR");
  }
  function diaCurto(k) { var p = k.split("-"); return p[2] + "/" + p[1]; }

  function blocoMortes(c) {
    var m = c.deaths || [];
    if (!m.length) return '<p class="pc-fraco pc-nota">Nenhuma morte nos últimos 30 dias (o tibia.com só mostra as mortes recentes).</p>';
    return tabela('<th>Data</th><th class="pc-n">Level</th><th>Causa</th>', m.map(function (d, i) {
      return '<tr class="' + (i % 2 ? "Even" : "Odd") + '"><td class="pc-data">' + data(d.time, true) + '</td><td class="pc-n">' + esc(d.level) +
        "</td><td>" + esc(d.reason || "") + "</td></tr>";
    }).join(""), "pc-mortes");
  }

  // ícones do tibia.com (salvos em tema/): estrela de grau, selo de achievement secreto e o "M" do main character
  var ESTRELA = '<img class="pc-estrela" src="tema/achievement-grade-symbol.gif" width="18" height="18" alt="★">';
  var SECRETO = '<img class="pc-secreto" src="tema/achievement-secret-symbol.png" width="44" height="20" alt="Secret" title="Achievement secreto">';
  // linha do tempo: datas exatas (conta criada, exclusão marcada, levels anotados por este site)
  // e as mudanças que o site percebeu (data aproximada: o dia em que percebeu)
  function blocoHistorico(c) {
    var itens = [];
    var a = c.account_information || {};
    if (a.created) itens.push({ em: new Date(a.created).getTime(), dia: true, texto: "Conta criada" });
    // levels: compara os dias registrados por este site
    var dias = Object.keys(historico).sort();
    for (var i = 1; i < dias.length; i++) {
      var l0 = historico[dias[i - 1]][0], l1 = historico[dias[i]][0];
      if (l1 > l0) itens.push({ em: new Date(dias[i] + "T12:00:00").getTime(), dia: true, texto: "Subiu para o level " + l1 + (l1 - l0 > 1 ? " (+" + (l1 - l0) + ")" : "") });
      else if (l1 < l0) itens.push({ em: new Date(dias[i] + "T12:00:00").getTime(), dia: true, texto: "Desceu para o level " + l1 });
    }
    ((eventos && eventos.eventos) || []).forEach(function (e) {
      itens.push({ em: e.em, dia: true, texto: e.texto, aprox: e.aprox, antes: e.antes });
    });
    if (c.deletion_date) itens.push({ em: new Date(c.deletion_date).getTime(), texto: '<span class="pc-erro-txt">Será deletado</span>', html: true });
    itens.sort(function (x, y) { return y.em - x.em; });
    var nota = '<p class="pc-fraco pc-nota">O tibia.com não publica quando o personagem mudou de nome, foi vendido ou trocou de mundo. ' +
      "O site anota essas mudanças no dia em que percebe, cada vez que a ficha é atualizada (neste navegador). " +
      "Os levels também vêm dos dias em que você abriu esta página.</p>";
    if (!itens.length) return nota + '<p class="pc-fraco pc-nota">Nada registrado ainda.</p>';
    return nota + tabela('<th>Data</th><th>Evento</th>', itens.map(function (x, i) {
      var quando = x.antes ? "antes de " + data(new Date(x.em).toISOString()) : data(new Date(x.em).toISOString(), !x.dia);
      return '<tr class="' + (i % 2 ? "Even" : "Odd") + '"><td class="pc-data">' + quando +
        (x.aprox && !x.antes ? ' <span class="pc-fraco" title="Dia em que o site percebeu a mudança">(percebido)</span>' : "") +
        "</td><td>" + (x.html ? x.texto : esc(x.texto)) + "</td></tr>";
    }).join(""), "pc-historico");
  }

  function blocoAchievements(c) {
    var a = c.achievements || [];
    var topo = '<p class="pc-nota">' + milhar(c.achievement_points || 0) + " achievement points." +
      (a.length ? " Achievements que o personagem escolheu exibir no tibia.com:" : " O personagem não exibe achievements no tibia.com.") + "</p>";
    return topo + (a.length ? '<ul class="pc-ach">' + a.map(function (x) {
      var g = Math.max(1, Math.min(3, x.grade || 1));
      return '<li><span class="pc-estrelas" title="Grau ' + g + '">' + new Array(g + 1).join(ESTRELA) + "</span>" +
        '<a href="' + esc(wiki(x.name)) + '" target="_blank" rel="noopener">' + esc(x.name) + "</a>" + (x.secret ? " " + SECRETO : "") + "</li>";
    }).join("") + "</ul>" : "");
  }

  // ---------- página ----------
  // status da atualização, pequeno, no começo da barra vermelha (a mensagem completa fica na dica)
  function statusAtualizacao() {
    var quando = ficha && ficha.em ? haQuanto(ficha.em) : "";
    var tipo, texto, dica;
    if (buscando) { tipo = "busca"; texto = "Atualizando…"; dica = "Buscando os dados no tibia.com"; }
    else if (erro) {
      tipo = "erro";
      texto = erro.indexOf("não encontrado") !== -1 ? "Não encontrado no tibia.com" : quando ? "Dados atualizados " + quando : "Sem dados";
      dica = erro;
    } else if (quando) { tipo = "ok"; texto = "Dados atualizados " + quando; dica = "Dados do tibia.com, atualizados " + quando; }
    else { tipo = "erro"; texto = "Sem dados ainda"; dica = ""; }
    // cristal verde: atualizado (pisca enquanto busca); vermelho: a última tentativa falhou
    var cristal = tipo === "erro" ? "vermelho" : "verde";
    // uma imagem desenhada para cada escala de tela (100%, 150%, 200%): o pixel art não é esticado
    var arq = "tema/cristal-" + cristal;
    return '<span class="pc-status pc-status-' + tipo + '" title="' + esc(dica) + '"><img class="pc-cristal" src="' + arq + '.png" srcset="' +
      arq + ".png 1x, " + arq + "@1.5x.png 1.5x, " + arq + '@2x.png 2x" width="16" height="22" alt="">' + esc(texto) + "</span>";
  }

  var menuTrocar = false, menuNovo = false, novoBuscando = false, novoMsg = "", novoNome = "";
  // + Novo: campo de nome numa caixinha logo abaixo do botão
  function caixaNovo() {
    return '<div class="pc-novo-caixa"><input id="pc-novo-nome" maxlength="30" placeholder="Nome do personagem" autocomplete="off" aria-label="Nome do personagem" value="' + esc(novoNome) + '"' +
      (novoBuscando ? " disabled" : "") + '><div class="pc-novo-botoes"><button type="button" class="botao-sec" id="pc-novo-ok"' + (novoBuscando ? " disabled" : "") + ">" +
      (novoBuscando ? "Buscando…" : "Adicionar") + '</button><button type="button" class="botao-sec" id="pc-novo-cancelar">Cancelar</button></div>' +
      (novoMsg ? '<p class="pc-novo-msg">' + esc(novoMsg) + "</p>" : "") + "</div>";
  }
  function enviarNovo() {
    var P = window.TCPersonagens, inp = document.getElementById("pc-novo-nome");
    novoNome = inp ? inp.value.trim() : "";
    if (!novoNome) { if (inp) inp.focus(); return; }
    if (!P || !P.adicionarNome) return;
    novoBuscando = true; novoMsg = ""; render();
    P.adicionarNome(novoNome, function (msg) {
      novoBuscando = false;
      if (msg === null) return;
      novoMsg = msg || ""; render();
      var i = document.getElementById("pc-novo-nome"); if (i) i.focus();
    });
  }
  function fecharMenus() { menuTrocar = false; menuNovo = false; novoMsg = ""; }
  function listaTrocar() {
    var P = window.TCPersonagens, e = P ? P.estado() : { lista: [] };
    return '<ul class="pd-lista pc-trocar-lista" role="menu">' + e.lista.map(function (p) {
      var at = p.id === e.ativo;
      return '<li><button type="button" role="menuitem" class="pg-menu-it pc-trocar-it' + (at ? " ativo" : "") + '" data-id="' + esc(p.id) + '">' +
        '<span class="pg-menu-ck">' + (at ? "✓" : "") + '</span><span class="pd-lista-txt"><b>' + esc(p.nome) + "</b>" +
        (p.info ? "<small>" + esc(p.info.level + " · " + p.info.vocacao) + "</small>" : "") + "</span></button></li>";
    }).join("") + "</ul>";
  }
  function barra() {
    return '<div class="pc-barra-wrap"><div class="Box"><div class="Corner-tl"></div><div class="Corner-tr"></div><div class="Border_1"></div>' +
      '<div class="BorderTitleText InfoTitle"><div class="InfoBar pc-infobar">' +
      '<span class="pc-acoes"><button type="button" class="botao-sec pc-atualizar pd-trocar" id="pc-trocar" aria-haspopup="true" aria-expanded="' + menuTrocar + '" title="Trocar de personagem">' +
        'Trocar<span class="pg-sel-seta"></span></button>' +
        '<button type="button" class="botao-sec pc-atualizar" id="pc-novo" aria-expanded="' + menuNovo + '" title="Adicionar um personagem">+ Novo</button>' +
        '<button type="button" class="botao-sec pc-atualizar" id="pc-remover">Remover personagem</button></span>' +
      '<span class="pc-acoes pc-acoes-dir">' + statusAtualizacao() +
        '<button type="button" class="botao-sec pc-atualizar" id="pc-atualizar"' + (buscando ? " disabled" : "") + ">Atualizar</button></span>" +
      "</div></div>" +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>' +
      (menuTrocar ? listaTrocar() : "") + (menuNovo ? caixaNovo() : "") + "</div>";
  }

  function render() {
    var p = ativo();
    if (!p) {
      raiz.innerHTML = caixa("pc-vazio", "My Character", '<p class="pc-nota">Cadastre um personagem no pedestal da coluna da esquerda (logo abaixo da logo) para ver a ficha completa dele aqui.</p>');
      return;
    }
    // ficha de outro personagem (trocou de personagem): não serve
    var c = ficha && ficha.c && ficha.c.name && ficha.c.name.toLowerCase() === p.nome.toLowerCase() ? ficha.c : null;
    var y = window.scrollY;
    raiz.innerHTML = barra() +
      caixa("ficha", "Personagem", cabecalho(p, c) + blocoFicha(p, c)) +
      (c ? caixa("experiencia", "Experiência", blocoExp(c)) +
        caixa("rankings", "Rankings", blocoRankings(c)) +
        caixa("conta", "Conta", blocoConta(c)) +
        caixa("mortes", "Mortes recentes", blocoMortes(c)) +
        caixa("achievements", "Achievements", blocoAchievements(c)) +
        caixa("historico", "Histórico", blocoHistorico(c))
        : buscando ? "" : caixa("sem-ficha", "Mais informações", '<p class="pc-fraco pc-nota">A ficha completa (experiência, ranking, conta, mortes e achievements) ' +
          "aparece quando o tibia.com responder. Tente o botão Atualizar daqui a pouco.</p>"));
    // lista do Trocar e caixa do + Novo: logo abaixo do botão que abriu
    [["#pc-trocar", ".pc-trocar-lista"], ["#pc-novo", ".pc-novo-caixa"]].forEach(function (par) {
      var b = raiz.querySelector(par[0]), m = raiz.querySelector(par[1]), w = raiz.querySelector(".pc-barra-wrap");
      if (!b || !m || !w) return;
      var rb = b.getBoundingClientRect(), rw = w.getBoundingClientRect();
      m.style.left = Math.round(rb.left - rw.left) + "px";
      m.style.top = Math.round(rb.bottom - rw.top + 3) + "px";
    });
    window.scrollTo(0, y);
  }

  // ---------- eventos ----------
  raiz.addEventListener("click", function (e) {
    var P = window.TCPersonagens;
    if (e.target.closest("#pc-atualizar")) { buscarFicha(true); if (P && P.atualizar) P.atualizar(); }
    if (e.target.closest("#pc-trocar")) { var a = !menuTrocar; fecharMenus(); menuTrocar = a; render(); return; }
    var it = e.target.closest(".pc-trocar-it");
    if (it) { menuTrocar = false; if (!it.classList.contains("ativo") && P) P.trocar(it.getAttribute("data-id")); else render(); return; }
    if (e.target.closest("#pc-novo")) {
      var b = !menuNovo; fecharMenus(); menuNovo = b; render();
      var i = document.getElementById("pc-novo-nome"); if (i) i.focus();
      return;
    }
    if (e.target.closest("#pc-novo-ok")) return enviarNovo();
    if (e.target.closest("#pc-novo-cancelar")) { fecharMenus(); novoNome = ""; render(); return; }
    if (e.target.closest("#pc-remover") && P && P.remover) P.remover();
  });
  // clique fora (ou Esc) fecha a lista do Trocar
  document.addEventListener("click", function (e) {
    if ((menuTrocar || menuNovo) && !novoBuscando && e.target.isConnected && !e.target.closest(".pc-barra-wrap")) { fecharMenus(); render(); }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && (menuTrocar || menuNovo) && !novoBuscando) { fecharMenus(); render(); }
    if (e.key === "Enter" && e.target.id === "pc-novo-nome") { e.preventDefault(); enviarNovo(); }
  });
  raiz.addEventListener("mousemove", function (e) {
    var g = e.target.closest(".pc-bar"), dica = raiz.querySelector(".pc-dica");
    if (!dica) return;
    raiz.querySelectorAll(".pc-bar.ativo").forEach(function (b) { if (b !== g) b.classList.remove("ativo"); });
    if (!g) { dica.hidden = true; return; }
    g.classList.add("ativo");
    var caixaG = dica.parentNode.getBoundingClientRect();
    dica.textContent = g.getAttribute("data-dica");
    dica.hidden = false;
    var x = e.clientX - caixaG.left, larg = dica.offsetWidth;
    dica.style.left = Math.max(0, Math.min(caixaG.width - larg, x - larg / 2)) + "px";
    dica.style.top = (e.clientY - caixaG.top - dica.offsetHeight - 10) + "px";
  });
  raiz.addEventListener("mouseleave", function () {
    var dica = raiz.querySelector(".pc-dica");
    if (dica) dica.hidden = true;
  });

  render();
  buscarFicha(false);
})();
