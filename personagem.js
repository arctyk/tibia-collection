// My Character > Stats: ficha completa do personagem ativo (tibia.com pela API do TibiaData),
// posição no ranking de experiência do mundo e histórico de experiência guardado por este site.
(function () {
  "use strict";

  var raiz = document.getElementById("conteudo-personagem");
  if (!raiz) return;

  var API = "https://api.tibiadata.com/v4/";
  var VALIDADE_FICHA = 15 * 60 * 1000;          // busca a ficha de novo depois de 15 min
  var VALIDADE_RANK = 60 * 60 * 1000;           // e o ranking depois de 1 h
  var PAGINAS_RANK = 20;                        // 20 páginas de 50 = top 1000 do mundo
  var DIAS_GRAFICO = 30;

  var ficha = ler("personagemFicha", null);     // { em, c: {...}, rank: { pos, exp, level, em } | { fora: true, em } }
  var historico = ler("personagemExp", {});     // { "2026-12-08": [level, exp|null] }
  var buscando = false, buscandoRank = false, erro = "";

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
      var rankAntigo = ficha && ficha.c && ficha.c.name === c.name ? ficha.rank : null;
      ficha = { em: Date.now(), c: c, rank: rankAntigo };
      guardar("personagemFicha", ficha);
      anotar(c.level, rankAntigo && rankAntigo.level === c.level ? rankAntigo.exp : null);
    }).catch(function (e) {
      erro = String(e && e.message) === "nao-encontrado" ? "Personagem não encontrado no tibia.com."
        : "Não foi possível falar com o tibia.com agora (o TibiaData pode estar fora do ar ou em manutenção). Mostrando os últimos dados guardados.";
    }).then(function () {
      buscando = false; render();
      if (!erro) buscarRank(forcar);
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
    var nome = c ? c.name : p.nome, level = c ? c.level : info.level;
    var online = c && (c.other_characters || []).some(function (o) { return o.name === c.name && o.status === "online"; });
    var voc = c ? c.vocation : info.vocacao;
    return '<div class="pc-topo">' +
      '<div class="pc-nome">' + esc(nome) + (online ? ' <span class="pc-online">online</span>' : "") + "</div>" +
      '<div class="pc-sub">' + [level ? "Level " + esc(level) : "", esc(VOCACAO[voc] || voc || ""), esc(c ? c.world : info.mundo || "")]
        .filter(Boolean).join(" · ") + "</div>" +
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
      ["Nome", esc(c.name) + (c.traded ? ' <span class="pc-tag">trocado</span>' : "")],
      ["Nomes anteriores", (c.former_names || []).map(esc).join(", ")],
      ["Título", titulos],
      ["Sexo", c.sex === "female" ? "Feminino" : c.sex === "male" ? "Masculino" : esc(c.sex)],
      ["Vocação", esc(c.vocation)],
      ["Level", esc(c.level)],
      ["Achievement points", milhar(c.achievement_points || 0)],
      ["Mundo", '<a href="https://www.tibia.com/community/?subtopic=worlds&world=' + encodeURIComponent(c.world) + '" target="_blank" rel="noopener">' + esc(c.world) + "</a>"],
      ["Mundos anteriores", (c.former_worlds || []).map(esc).join(", ")],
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
      ["Cargo", esc(a.position)]
    ]);
    var outros = (c.other_characters || []).filter(function (o) { return o.name !== c.name; });
    var tab = outros.length ? '<h3 class="pc-h3">Outros personagens da conta (' + outros.length + ")</h3>" +
      tabela('<th>Personagem</th><th>Mundo</th><th class="pc-c">Status</th>', outros.map(function (o, i) {
        return '<tr class="' + (i % 2 ? "Even" : "Odd") + '"><td>' + linkPersonagem(o.name) +
          (o.main ? ' <span class="pc-tag">main</span>' : "") + (o.traded ? ' <span class="pc-tag">trocado</span>' : "") +
          (o.deleted ? ' <span class="pc-tag pc-tag-del">deletado</span>' : "") + "</td><td>" + esc(o.world) + '</td><td class="pc-c">' +
          (o.status === "online" ? '<span class="pc-online">online</span>' : '<span class="pc-fraco">offline</span>') + "</td></tr>";
      }).join(""), "pc-outros")
      : '<p class="pc-fraco pc-nota">A conta não mostra outros personagens (ou estão ocultos no tibia.com).</p>';
    if (!a.created && !outros.length) return '<p class="pc-fraco pc-nota">As informações da conta estão ocultas no tibia.com.</p>';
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
      if (pontos.length > 10 && i % Math.ceil(pontos.length / 8) && i !== pontos.length - 1) return "";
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

  function blocoAchievements(c) {
    var a = c.achievements || [];
    var topo = '<p class="pc-nota">' + milhar(c.achievement_points || 0) + " achievement points." +
      (a.length ? " Achievements que o personagem escolheu exibir no tibia.com:" : " O personagem não exibe achievements no tibia.com.") + "</p>";
    return topo + (a.length ? '<ul class="pc-ach">' + a.map(function (x) {
      return '<li><span class="pc-estrelas" title="Grau ' + esc(x.grade) + '">' + new Array((x.grade || 1) + 1).join("★") + "</span>" +
        '<a href="' + esc(wiki(x.name)) + '" target="_blank" rel="noopener">' + esc(x.name) + "</a>" + (x.secret ? ' <span class="pc-tag">secreto</span>' : "") + "</li>";
    }).join("") + "</ul>" : "");
  }

  // ---------- página ----------
  function barra(c) {
    return '<div class="Box"><div class="Corner-tl"></div><div class="Corner-tr"></div><div class="Border_1"></div>' +
      '<div class="BorderTitleText InfoTitle"><div class="InfoBar">' +
      "<span>" + (buscando ? "Buscando no tibia.com…" : ficha && ficha.em ? "Dados de " + haQuanto(ficha.em) : "Sem dados ainda") + "</span>" +
      (c ? "<span>Mortes recentes: <b>" + (c.deaths || []).length + "</b></span><span>Achievements: <b>" + milhar(c.achievement_points || 0) + "</b></span>" : "") +
      '<span class="pc-acoes"><button type="button" class="botao-sec pc-atualizar" id="pc-atualizar"' + (buscando ? " disabled" : "") + ">Atualizar</button>" +
        '<button type="button" class="botao-sec pc-atualizar" id="pc-outfitter" title="Montar o visual do personagem (o que aparece no pedestal)">Outfitter</button>' +
        '<button type="button" class="botao-sec pc-atualizar" id="pc-remover">Remover personagem</button></span>' +
      "</div></div>" +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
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
    raiz.innerHTML = barra(c) +
      (erro ? '<p class="pc-erro">' + esc(erro) + "</p>" : "") +
      caixa("ficha", "Ficha do personagem", cabecalho(p, c) + blocoFicha(p, c)) +
      (c ? caixa("experiencia", "Experiência", blocoExp(c)) +
        caixa("conta", "Conta", blocoConta(c)) +
        caixa("mortes", "Mortes recentes", blocoMortes(c)) +
        caixa("achievements", "Achievements", blocoAchievements(c))
        : buscando ? "" : caixa("sem-ficha", "Mais informações", '<p class="pc-fraco pc-nota">A ficha completa (experiência, ranking, conta, mortes e achievements) ' +
          "aparece quando o tibia.com responder. Tente o botão Atualizar daqui a pouco.</p>"));
    window.scrollTo(0, y);
  }

  // ---------- eventos ----------
  raiz.addEventListener("click", function (e) {
    var P = window.TCPersonagens;
    if (e.target.closest("#pc-atualizar")) { buscarFicha(true); if (P && P.atualizar) P.atualizar(); }
    if (e.target.closest("#pc-outfitter") && P && P.abrirOutfitter) P.abrirOutfitter();
    if (e.target.closest("#pc-remover") && P && P.remover) P.remover();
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
