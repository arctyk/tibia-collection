/* Filtro avançado de criaturas (página do Bestiary).
   O usuário monta o filtro como quiser: Delivery Task, dificuldade, ocorrência, classe, situação no bestiário
   e nome ou local; e ordena a lista clicando no cabeçalho da tabela (nome, dificuldade, HP, XP, kills que faltam,
   fraquezas ou fraqueza a um elemento).
   O bloco vive num elemento próprio que o bestiario.js coloca de volta no lugar a cada render
   (window.TCFiltro.montar), então o que foi digitado não se perde. */
(function () {
  "use strict";

  var T = window.TCCriaturas;
  if (!T) return;
  var esc = T.esc, milhar = T.milhar;
  var CHAVE = "filtroCriaturas", POR_PAGINA = 50;

  var PADRAO = { tarefas: [], difs: [], classe: "", raridades: [], situacao: "", busca: "", col: "hp", dir: 1, aberto: false };
  function padrao() { return JSON.parse(JSON.stringify(PADRAO)); }   // cópia: os chips mexem nos arrays
  var f = Object.assign(padrao(), T.ler(CHAVE, {}));
  // campos que saíram do filtro (faixa de HP/XP, "Fraca a", "Só com Soul Core", "Ordenar por")
  ["hpMin", "hpMax", "xpMin", "xpMax", "fraco", "soCore", "ordem"].forEach(function (k) { delete f[k]; });
  f.col = "jogo"; f.dir = 1;   // o filtro sempre abre na ordem do jogo; o usuário muda clicando no cabeçalho
  var mostrar = POR_PAGINA;

  var CLASSES = Array.from(new Set(T.lista.map(function (c) { return c.classe || "Outras"; }))).sort();
  // sentido do primeiro clique em cada coluna (o segundo clique inverte)
  var DIR_INICIAL = { jogo: 1, nome: 1, dif: 1, hp: 1, xp: -1, faltam: 1, pontos: -1 };
  // número de cada criatura na ordem do bestiário do jogo: classes em ordem alfabética e, dentro delas, a race id
  var NUM_JOGO = {};
  T.lista.slice().sort(function (a, b) {
    return CLASSES.indexOf(a.classe || "Outras") - CLASSES.indexOf(b.classe || "Outras") ||
      (a.raceId || 9e5) - (b.raceId || 9e5) || T.nome(a).localeCompare(T.nome(b));
  }).forEach(function (c, i) { NUM_JOGO[c.nome] = i + 1; });   // elementos: -1 (mais fraca primeiro)
  var el = document.createElement("div");
  el.id = "criaturas";   // a tabela de criaturas da página do Bestiary (juntou com o antigo "Filtro avançado")
  el.className = "Box secao-separada";

  function salvar() { T.guardar(CHAVE, f); }
  function completos() { return T.ler("bestiarioCompletos", {}); }
  var ICONES = "img/bestiario-icones/";
  var ICO_CHARM = ICONES + "charm-icon.gif", ICO_WARDEN = ICONES + "echo-warden.png", ICO_CORE = ICONES + "animus-mastery.png";
  // kills que faltam para completar: o total do bestiário menos as que você anotou na lista (0 se já completou;
  // null se a TibiaWiki não tem o total)
  function faltam(c, comp) {
    if (!c.kills) return null;
    if (comp[c.nome]) return 0;
    var tem = T.ler("bestiarioKills", {})[c.nome] || 0;
    return Math.max(c.kills - Math.min(tem, c.kills), 0);
  }
  function idxElemento(id) { for (var i = 0; i < T.ELEMENTOS.length; i++) if (T.ELEMENTOS[i].id === id) return i; return -1; }
  // "fraq-fogo" etc. = o dano que a criatura recebe daquele elemento
  function modFraco(c, col) {
    var e = T.elementos(c);
    if (!e) return null;
    var i = idxElemento(col.slice(5));
    return i >= 0 && e[i] != null ? e[i] : null;
  }

  function passa(c, comp) {
    if (f.tarefas.length && !T.tarefas(c).some(function (t) { return f.tarefas.indexOf(t) !== -1; })) return false;
    if (f.difs.length && f.difs.indexOf(c.dificuldade) === -1) return false;
    if (f.classe && (c.classe || "Outras") !== f.classe) return false;
    if (f.raridades.length && f.raridades.indexOf(c.raridade) === -1) return false;
    if (f.situacao === "faltando" && comp[c.nome]) return false;
    if (f.situacao === "completas" && !comp[c.nome]) return false;
    if (f.busca) {
      var b = f.busca.toLowerCase();
      if ((T.nome(c) + " " + (c.respawn || "") + " " + (c.locais || "")).toLowerCase().indexOf(b) === -1) return false;
    }
    return true;
  }

  // chave de ordenação: [grupo, valor]. Grupo 0 = normal; 1 e 2 vão sempre para o fim, nos dois sentidos
  // (1 = bestiário já completo, na coluna Faltam; 2 = dado desconhecido)
  function chaveOrdem(c, comp) {
    var col = f.col, v;
    if (col === "jogo") return [0, NUM_JOGO[c.nome] || 1e9];
    if (col === "nome") return [0, T.nome(c)];
    if (col === "dif") { v = T.DIFS.indexOf(c.dificuldade); return c.dificuldade === "Unknown" || v < 0 ? [2, 0] : [0, v]; }
    if (col === "hp") v = T.hp(c);
    else if (col === "xp") v = T.xp(c);
    else if (col === "faltam") { v = faltam(c, comp); if (v === 0) return [1, 0]; }
    else if (col === "pontos") v = c.pontos || null;
    else v = modFraco(c, col);
    return v == null ? [2, 0] : [0, v];
  }
  function ordenar(lista) {
    var comp = completos(), dir = f.dir;
    return lista.map(function (c) { return { c: c, k: chaveOrdem(c, comp) }; }).sort(function (a, b) {
      if (a.k[0] !== b.k[0]) return a.k[0] - b.k[0];
      var x = a.k[1], y = b.k[1];
      var r = a.k[0] ? 0 : (typeof x === "string" ? x.localeCompare(y) : x - y) * dir;
      return r || T.nome(a.c).localeCompare(T.nome(b.c));
    }).map(function (o) { return o.c; });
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
    return '<div class="filtro-grade">' +
      '<div class="filtro-linha"><span class="ctrl-rotulo">Delivery Task:</span>' + tarefas + "</div>" +
      '<div class="filtro-linha"><span class="ctrl-rotulo">Dificuldade:</span>' + difs + "</div>" +
      '<div class="filtro-linha"><span class="ctrl-rotulo">Ocorrência:</span>' + rars + "</div>" +
      '<div class="filtro-linha controles">' +
        '<label class="ctrl"><span class="ctrl-rotulo">Classe:</span>' + sel("classe", [["", "Todas"]].concat(CLASSES.map(function (c) { return [c, c]; })), f.classe) + "</label>" +
        '<label class="ctrl"><span class="ctrl-rotulo">Situação:</span>' + sel("situacao", [["", "Todas"], ["faltando", "Não completas"], ["completas", "Completas"]], f.situacao) + "</label>" +
        '<label class="ctrl"><span class="ctrl-rotulo">Nome ou local:</span><input type="search" class="txt-f" data-campo="busca" value="' + esc(f.busca) + '" placeholder="ex.: Issavi"></label>' +
        '<button type="button" class="botao-sec bt-limpar-f">Limpar filtro</button>' +
        '<a class="BigButton bt-extrair" href="#" role="button"><span class="BigButtonText">Extrair Lista</span></a>' +
      "</div>" +
      '<p class="ctrl-dica">Delivery Task: as criaturas pedidas em cada nível do Task Board seguem a dificuldade do bestiário ' +
        "(Beginner: fáceis Common e Uncommon · Adept: fáceis e médias, level 30+ · Expert: médias e difíceis, level 150+ · Master: difíceis e desafiadoras, level 400+); " +
        "criaturas Very Rare não aparecem nas tasks. " +
        "Marque mais de uma opção no mesmo grupo para somar. Clique no cabeçalho da tabela para ordenar (de novo para inverter); " +
        "em Fraquezas, clique num elemento para ordenar pelo dano que a criatura recebe dele (TibiaWiki). " +
        "Marque ✓ quando completar o bestiário da criatura e anote na coluna Kills quantas você já tem (ao chegar no total, ela é marcada como completa). " +
        "Clique nos ícones ao lado do nome para marcar o Echo Warden morto e o Soul Core feito (Soulpit, Animus Mastery). Tudo fica salvo neste navegador.</p>" +
      "</div>";
  }

  function tabelaResultados(lista, comp) {
    if (!lista.length) return '<p class="vazio-cel">Nenhuma criatura passa nesse filtro.</p>';
    var wardens = T.ler("bestiarioWardens", {}), cores = T.ler("bestiarioSoulCores", {});
    var corpo = lista.slice(0, mostrar).map(function (c, i) {
      var feito = !!comp[c.nome], hp = T.hp(c), xp = T.xp(c);
      return '<tr class="' + (i % 2 ? "Even" : "Odd") + (feito ? " feito" : "") + '">' +
        '<td class="col-check"><input type="checkbox" class="marca" data-tipo="completo" data-nome="' + esc(c.nome) + '"' + (feito ? " checked" : "") +
          ' title="Bestiário completo" aria-label="Completo: ' + esc(T.nome(c)) + '"></td>' +
        '<td class="col-pos">' + (NUM_JOGO[c.nome] || "") + "</td>" +
        '<td class="col-nome"><div class="nome-cel">' + T.sprite(c, 36) + '<div class="nome-txt"><a href="' + esc(T.wiki(c.nome)) + '" target="_blank" rel="noopener"><b>' +
          esc(T.nome(c)) + "</b></a>" + extras(c, wardens, cores) +
          '<div class="sub-f">' + esc(c.classe || "Outras") + " · " + esc(T.RARIDADE_PT[c.raridade] || c.raridade) + "</div></div></div></td>" +
        '<td class="dif dif-' + c.dificuldade.toLowerCase() + '">' + (c.dificuldade !== "Unknown" ? '<img class="pixel estrelas" src="img/bestiario-icones/bestiary-level-' +
          c.dificuldade.toLowerCase() + '.gif" alt="">' : "") + "<div>" + esc(T.DIF_PT[c.dificuldade]) + "</div></td>" +
        '<td class="col-tarefas">' + (T.tarefas(c).map(function (t) { return T.badgeTarefa(t); }).join(" ") || '<span class="sem-dano">—</span>') + "</td>" +
        '<td class="col-num">' + (hp != null ? milhar(hp) : "?") + "</td>" +
        '<td class="col-num">' + (xp != null ? milhar(xp) : "?") + "</td>" +
        '<td class="col-num col-faltam">' + celulaKills(c, comp) + "</td>" +
        '<td class="col-num col-charm">' + (c.pontos ? (feito ? '<span class="sem-dano" title="Já ganhos">' + c.pontos + "</span>" : "<b>" + c.pontos + "</b>") : "?") + "</td>" +
        '<td class="col-fraq">' + celulaFraquezas(c) + "</td>" +
        '<td class="col-respawn">' + (c.respawn ? esc(c.respawn) : '<span class="sem-dano">—</span>') +
          '<div><a class="bt-mapa" href="mapa.html#c=' + encodeURIComponent(c.nome) + '" title="Ver os spawns no mapa">Mapa</a></div></td>' +
        "</tr>";
    }).join("");
    return '<div class="tabela-rolagem"><table class="tabela-outfits tabela-filtro"><thead><tr>' +
      '<th class="col-check" title="Bestiário completo">✓</th>' +
      cab("jogo", "#", "Número no bestiário do jogo (clique para ordenar pela ordem do jogo)", "col-pos") + cab("nome", "Criatura" + icoCab("img/icones/st-bestiary-16.png", 16)) + cab("dif", "Dif." + icoCab("img/icones/estrela.png", 10), "Dificuldade") +
      "<th title=\"Delivery Task\">Del. Task</th>" + cab("hp", "HP" + icoCab("img/icones/hp.png", 13)) + cab("xp", "XP" + icoCab("img/icones/xp.png", 9)) +
      cab("faltam", "Kills" + icoCab("img/icones/bestiario-completo.png", 16), "Anote quantas kills você já tem; ordena pelas que faltam para completar o bestiário") +
      cab("pontos", "Charm" + icoCab(ICO_CHARM, 12) + "<br>Points", "Charm points que o bestiário completo dá") +
      cabFraquezas() + "<th>Respawn sugerido</th></tr></thead><tbody>" + corpo + "</tbody></table></div>" +
      (lista.length > mostrar ? '<p class="mais-f"><button type="button" class="botao-sec bt-mais-f">Mostrar mais ' +
        Math.min(POR_PAGINA, lista.length - mostrar) + " (de " + (lista.length - mostrar) + " restantes)</button></p>" : "");
  }

  // ícone depois do texto do cabeçalho, no tamanho original (pixel art sem borrar)
  function icoCab(src, alt) { return ' <img class="pixel ico-cab" src="' + src + '" alt="" style="height:' + alt + 'px">'; }
  function seta(col) { return '<span class="seta">' + (f.col === col ? (f.dir > 0 ? " ▲" : " ▼") : "") + "</span>"; }
  function cab(col, rotulo, titulo, classe) {
    return '<th class="ordenavel' + (f.col === col ? " ativa" : "") + (classe ? " " + classe : "") + '" data-col="' + col + '"' + (titulo ? ' title="' + esc(titulo) + '"' : "") + ">" +
      rotulo + seta(col) + "</th>";
  }
  // o título "Fraquezas" não ordena; cada ícone ordena pelo dano daquele elemento
  function cabFraquezas() {
    var porEl = f.col.indexOf("fraq-") === 0;
    return '<th class="th-fraq' + (porEl ? " ativa" : "") + '">Fraquezas' +
      '<span class="th-els">' + T.ELEMENTOS.map(function (e) {
        var col = "fraq-" + e.id;
        return '<span class="th-el' + (f.col === col ? " ativo" : "") + '" data-col="' + col + '" title="Ordenar pelo dano de ' + e.nome + '">' +
          '<img class="pixel" src="' + e.ico + '" alt="' + e.nome + '">' + (f.col === col ? (f.dir > 0 ? "▲" : "▼") : "") + "</span>";
      }).join("") + "</span></th>";
  }

  // kills: completa mostra só o total; senão, campo para anotar as que você já tem (o bestiario.js salva),
  // a barra de progresso e quantas faltam
  function celulaKills(c, comp) {
    if (!c.kills) return "?";
    if (comp[c.nome]) return '<span class="sem-dano" title="Bestiário completo">' + milhar(c.kills) + "</span>";
    var tem = Math.min(T.ler("bestiarioKills", {})[c.nome] || 0, c.kills);
    return '<div class="kills-ed"><input type="number" class="kills-in" min="0" max="' + c.kills + '" step="1" inputmode="numeric" value="' + (tem || "") +
        '" data-nome="' + esc(c.nome) + '" placeholder="0" title="Quantas kills você já tem" aria-label="Kills que você já tem de ' + esc(T.nome(c)) + '">' +
        '<span class="kills-tot">/ ' + milhar(c.kills) + "</span></div>" + barraKills(c, tem) +
      '<div class="kills-faltam">' + (tem ? "faltam " + milhar(c.kills - tem) : "") + "</div>";
  }
  function barraKills(c, tem) {
    var p = Math.round(tem / c.kills * 100);
    return '<div class="barra-f" title="' + milhar(tem) + " de " + milhar(c.kills) + " kills (" + p + '%)"><span style="width:' + p + '%"></span></div>';
  }

  // Echo Warden e Soul Core: clique no ícone para marcar (aceso = feito; o Soul Core só aparece se a criatura tem).
  // Cada ícone é uma caixa de marcar escondida: o bestiario.js salva a marcação, como fazia na tabela antiga.
  // Os dois ficam num bloco só: se não couberem ao lado do nome, descem juntos para a linha de baixo.
  function extras(c, wardens, cores) {
    function marca(tipo, feito, ico, titulo) {
      return '<label class="extra-f' + (feito ? " marcado" : "") + '" title="' + esc(titulo) + '"><input type="checkbox" class="marca" data-tipo="' + tipo +
        '" data-nome="' + esc(c.nome) + '"' + (feito ? " checked" : "") + ' aria-label="' + esc(titulo) + '"><img class="pixel ico-extra" src="' + ico + '" alt=""></label>';
    }
    var w = !!wardens[c.nome], k = !!cores[c.nome];
    return ' <span class="extras-f">' +
      marca("warden", w, ICO_WARDEN, (w ? "Echo Warden morto" : "Echo Warden: clique quando matar") + (c.pontosWarden ? " (+" + c.pontosWarden + " charm points)" : "")) +
      (c.soulCore ? marca("core", k, ICO_CORE, k ? "Soul Core feito (Soulpit)" : "Soul Core: clique quando fizer o Soulpit") : "") + "</span>";
  }

  // ordenando por um elemento: ele vem primeiro e em destaque (mesmo sem ser fraqueza); depois as outras fraquezas
  function celulaFraquezas(c) {
    if (f.col.indexOf("fraq-") !== 0) return T.chipsElementos(c);
    var e = T.elementos(c), i = idxElemento(f.col.slice(5));
    if (!e || i < 0 || e[i] == null) return T.chipsElementos(c);
    var el = T.ELEMENTOS[i], v = e[i];
    var resto = T.ELEMENTOS.map(function (x, j) { return { x: x, v: e[j] }; })
      .filter(function (o, j) { return j !== i && o.v > 100; }).sort(function (a, b) { return b.v - a.v; });
    return '<span class="el-mod destaque' + (v > 100 ? " fraco" : v < 100 ? " forte" : "") + '" title="' + el.nome + ": recebe " + v + '% do dano">' +
        '<img class="pixel" src="' + el.ico + '" alt="">' + v + "%</span>" +
      resto.map(function (o) {
        return ' <span class="el-mod fraco" title="' + o.x.nome + ": recebe " + o.v + '% do dano"><img class="pixel" src="' + o.x.ico + '" alt="">' + o.v + "%</span>";
      }).join("");
  }

  // resumo da lista filtrada: kills que faltam e charm points que ainda dá para ganhar
  function resumoExtra(lista) {
    var comp = completos(), k = 0, pts = 0, abertas = 0;
    lista.forEach(function (c) {
      if (comp[c.nome]) return;
      abertas++;
      var v = faltam(c, comp);
      if (v) k += v;
      pts += c.pontos || 0;
    });
    if (!abertas) return " · todas completas";
    return " · faltam <b>" + milhar(k) + "</b> kills · <b>" + milhar(pts) + '</b> <img class="pixel ico-inline" src="' + ICO_CHARM + '" alt=""> charm points a ganhar';
  }

  function textoLista(lista) {
    var comp = completos();
    return lista.map(function (c, i) {
      var hp = T.hp(c), xp = T.xp(c), v = faltam(c, comp);
      return (i + 1) + ". " + T.nome(c) + " — HP " + (hp != null ? milhar(hp) : "?") + " · XP " + (xp != null ? milhar(xp) : "?") +
        (v ? " · faltam " + milhar(v) + " kills" : "") + (c.pontos && !comp[c.nome] ? " · " + c.pontos + " charm points" : "") +
        (c.respawn ? " · " + c.respawn : "");
    }).join("\n");
  }

  var ultimaLista = [];
  function render() {
    var comp = completos();
    var lista = ordenar(T.lista.filter(function (c) { return passa(c, comp); }));
    ultimaLista = lista;
    var ativos = f.tarefas.length + f.difs.length + f.raridades.length + (f.classe ? 1 : 0) + (f.situacao ? 1 : 0) + (f.busca ? 1 : 0);
    f.aberto = true;
    var botao = "";
    var corpo = f.aberto ? controles() +
      '<div class="resumo-f"><b class="n-f">' + milhar(lista.length) + "</b> criaturas" + (ativos ? " com " + ativos + (ativos > 1 ? " filtros" : " filtro") : " (sem filtro)") +
        '<span class="resumo-extra">' + resumoExtra(lista) + "</span>" +
        ' <button type="button" class="botao-sec bt-copiar-f">Copiar lista</button><span class="copiado-f" hidden>Copiado!</span></div>' +
      '<div class="resultados-f">' + tabelaResultados(lista, comp) + "</div>" : "";
    el.innerHTML = '<div class="Corner-tl"></div><div class="Corner-tr"></div><div class="Border_1"></div>' +
      '<div class="BorderTitleText"><div class="Title">Criaturas</div>' + botao + "</div>" +
      (f.aberto ? '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' + corpo + "</div></div></div>" : "") +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div><div class="CornerWrapper-b"><div class="Corner-br"></div></div>';
  }

  // só os resultados (para não perder o foco do campo enquanto digita)
  function renderResultados() {
    var r = el.querySelector(".resultados-f"), s = el.querySelector(".resumo-f .n-f"), x = el.querySelector(".resumo-extra");
    if (!r) { render(); return; }
    var comp = completos();
    ultimaLista = ordenar(T.lista.filter(function (c) { return passa(c, comp); }));
    r.innerHTML = tabelaResultados(ultimaLista, comp);
    if (s) s.textContent = milhar(ultimaLista.length);
    if (x) x.innerHTML = resumoExtra(ultimaLista);
  }

  el.addEventListener("click", function (e) {
    var th = e.target.closest("thead [data-col]");
    if (th) {
      e.stopPropagation();   // não deixa o clique chegar na tabela de Criaturas do bestiario.js (ela também ordena por th.ordenavel)
      var col = th.getAttribute("data-col");
      if (f.col === col) f.dir = -f.dir;
      else { f.col = col; f.dir = DIR_INICIAL[col] || -1; }
      salvar(); renderResultados(); return;
    }
    var b = e.target.closest("button");
    if (!b) return;
    if (b.classList.contains("chip-f")) {
      var g = b.getAttribute("data-grupo"), v = b.getAttribute("data-valor"), i = f[g].indexOf(v);
      if (i === -1) f[g].push(v); else f[g].splice(i, 1);
    } else if (b.classList.contains("bt-limpar-f")) {
      f = Object.assign(padrao(), { aberto: true, col: f.col, dir: f.dir });   // limpa o filtro, mantém a ordem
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
    f[campo] = e.target.value.trim();
    mostrar = POR_PAGINA;
    salvar();
    if (e.type === "input") renderResultados(); else render();
  }
  el.addEventListener("input", function (e) {
    if (e.target.matches("input[type=search]")) mudou(e);
    else if (e.target.classList.contains("kills-in")) {
      var inp = e.target;
      setTimeout(function () {   // depois do bestiario.js salvar
        var c = T.achar ? T.achar(inp.getAttribute("data-nome")) : null, b = inp.closest("td") && inp.closest("td").querySelector(".barra-f");
        if (c && b) b.outerHTML = barraKills(c, Math.min(T.ler("bestiarioKills", {})[c.nome] || 0, c.kills));
        var x = el.querySelector(".resumo-extra");
        if (x) x.innerHTML = resumoExtra(ultimaLista);
      }, 0);
    }
  });
  el.addEventListener("change", function (e) { if (!e.target.matches("input[type=search], .kills-in, .marca")) mudou(e); });

  render();
  window.TCFiltro = {
    // o bestiario.js chama depois de redesenhar a página: recoloca o bloco no lugar e atualiza os ✓
    montar: function () {
      var slot = document.getElementById("filtro-slot");
      if (slot && el.parentNode !== slot) slot.appendChild(el);
      renderResultados();
    },
    // a busca do menu lateral ("Buscar criatura") também filtra esta tabela
    buscar: function (texto) {
      f.busca = texto; mostrar = POR_PAGINA; salvar();
      var inp = el.querySelector('[data-campo="busca"]');
      if (inp) inp.value = texto;
      renderResultados();
    }
  };
})();
