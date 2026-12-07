(function () {
  "use strict";

  var CRIATURAS = window.BESTIARIO || [];
  var raiz = document.getElementById("conteudo-bestiario");
  var buscaEl = document.getElementById("busca");

  var DIFS = ["Harmless", "Trivial", "Easy", "Medium", "Hard", "Challenging", "Unknown"];
  var DIF_PT = { Harmless: "Inofensivo", Trivial: "Trivial", Easy: "Fácil", Medium: "Médio", Hard: "Difícil", Challenging: "Desafiador", Unknown: "A confirmar" };
  var TEMPO_PT = { Easy: "Fácil (< 2h)", Medium: "Médio (2-5h)", Hard: "Difícil (> 5h)" };
  var TEMPO_ORDEM = { Easy: 1, Medium: 2, Hard: 3 };
  var RARIDADE_PT = { Common: "Comum", Uncommon: "Incomum", Rare: "Rara", "Very Rare": "Muito rara" };
  var ICONES = "img/bestiario-icones/";
  var ICO_WARDEN = ICONES + "echo-warden.png", ICO_ANIMUS = ICONES + "animus-mastery.png", ICO_CHARM = ICONES + "charm-icon.gif";
  var COLUNAS = 9;

  // marcações salvas neste navegador
  var completos = ler("bestiarioCompletos", {});
  var wardens = ler("bestiarioWardens", {});
  var cores = ler("bestiarioSoulCores", {});
  var killsFeitas = ler("bestiarioKills", {});   // kills que o jogador já tem de cada criatura (para o rapid respawn)
  var abertos = ler("bestiarioGruposAbertos", {});
  var listaCompletasAberta = ler("bestiarioListaCompletasAberta", false);   // vem recolhida por padrão   // "criaturas:Classe" -> true

  var estado = {
    busca: "",
    dificuldade: "",
    soTibiapal: ler("bestiarioSoTibiapal", false),
    // a página sempre abre na ordem do jogo; o usuário muda depois (a escolha vale só até sair da página)
    ordem: { col: "jogo", dir: 1 },
    ordemCompletas: { col: "jogo", dir: 1 }
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function milhar(n) { return Number(n).toLocaleString("pt-BR"); }
  function ler(k, padrao) { try { var v = localStorage.getItem(k); return v == null ? padrao : JSON.parse(v); } catch (e) { return padrao; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } }
  function wiki(p) { return "https://tibia.fandom.com/wiki/" + encodeURIComponent(p.replace(/ /g, "_")); }
  function icone(arq) { return ICONES + arq.toLowerCase().replace(/ /g, "-") + ".gif"; }
  function nome(c) { return c.exibir || c.nome; }
  // kills que já tem (limitadas ao total) e as que ainda faltam (0 se já está completa)
  function tenho(c) { return Math.min(killsFeitas[c.nome] || 0, c.kills || 0); }
  function faltamKills(c) { return completos[c.nome] ? 0 : Math.max((c.kills || 0) - tenho(c), 0); }
  function soma(lista, f) { return lista.reduce(function (s, c) { return s + f(c); }, 0); }

  // sprite recortado (sem borda transparente) e centralizado numa caixa quadrada
  function sprite(c, lado) {
    lado = lado || 44;
    if (!c.sprite) return '<div class="spr"></div>';
    var r = c.recorte;
    if (!r) return '<div class="spr"><img loading="lazy" src="' + esc(c.sprite) + '" alt=""></div>';
    var k = Math.min(1, lado / Math.max(r[2], r[3]));
    var px = function (n) { return Math.round(n * k) + "px"; };
    return '<div class="spr" style="flex-basis:' + (lado + 2) + "px;height:" + (lado + 2) + 'px"><div class="spr-corte" style="width:' + px(r[2]) + ";height:" + px(r[3]) + '">' +
      '<img loading="lazy" src="' + esc(c.sprite) + '" alt="" style="width:' + px(r[4]) + ";height:" + px(r[5]) +
      ";margin-left:-" + px(r[0]) + ";margin-top:-" + px(r[1]) + '"></div></div>';
  }

  function caixa(id, titulo, conteudo, classe, extraTitulo, recolhida) {
    return '<div class="Box' + (classe ? " " + classe : "") + '" id="' + id + '"><div class="Corner-tl"></div><div class="Corner-tr"></div>' +
      '<div class="Border_1"></div><div class="BorderTitleText"><div class="Title">' + titulo + "</div>" + (extraTitulo || "") + "</div>" +
      (recolhida ? "" : '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' + conteudo + "</div></div></div>") +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
  }

  var CLASSES = Array.from(new Set(CRIATURAS.map(function (c) { return c.classe || "Outras"; }))).sort();

  function passaFiltro(c) {
    var t = estado.busca;
    if (t && (nome(c) + " " + (c.respawn || "")).toLowerCase().indexOf(t) === -1) return false;
    if (estado.dificuldade && c.dificuldade !== estado.dificuldade) return false;
    if (estado.soTibiapal && c.fonteRespawn !== "tibiapal") return false;
    return true;
  }

  function ordenar(lista, o) {
    o = o || estado.ordem;
    var val = {
      // ordem em que aparecem no bestiário do jogo (na lista sem divisão por classe: classe e depois race_id)
      jogo: function (c) { return o.porClasse ? CLASSES.indexOf(c.classe || "Outras") * 1e6 + (c.raceId || 9e5) : (c.raceId || 1e9); },
      classe: function (c) { return c.classe || "Outras"; },
      nome: function (c) { return nome(c); },
      dificuldade: function (c) { return DIFS.indexOf(c.dificuldade); },
      pontos: function (c) { return c.pontos; },
      kills: function (c) { return c.kills ? faltamKills(c) : 1e9; },   // pelas kills que faltam
      tempo: function (c) { return TEMPO_ORDEM[c.tempo] || 9; },
      respawn: function (c) { return c.respawn || "~"; },
      warden: function (c) { return wardens[c.nome] ? 1 : 0; },
      core: function (c) { return cores[c.nome] ? 1 : 0; }
    }[o.col];
    if (!val) { o.col = "nome"; o.dir = 1; val = function (c) { return nome(c); }; }   // ordem salva inválida: volta ao nome
    return lista.slice().sort(function (a, b) {
      var x = val(a), y = val(b);
      var r = typeof x === "number" ? x - y : String(x).localeCompare(String(y));
      return r * o.dir || nome(a).localeCompare(nome(b));
    });
  }

  /* ---------------- estatísticas ---------------- */
  function barra() {
    var feitas = CRIATURAS.filter(function (c) { return completos[c.nome]; });
    var ptsTotal = soma(CRIATURAS, function (c) { return c.pontos; });
    var ptsFeitos = soma(feitas, function (c) { return c.pontos; });
    var wTotal = soma(CRIATURAS, function (c) { return c.pontosWarden || 0; });
    var wFeitos = CRIATURAS.filter(function (c) { return wardens[c.nome]; });
    var wPts = soma(wFeitos, function (c) { return c.pontosWarden || 0; });
    var comCore = CRIATURAS.filter(function (c) { return c.soulCore; });
    var coresFeitos = comCore.filter(function (c) { return cores[c.nome]; }).length;
    function pct(a, b) { return b ? String(Math.round(a * 1000 / b) / 10).replace(".", ",") + "%" : "0%"; }
    var charm = '<img class="pixel ico-inline" src="' + ICO_CHARM + '" alt="">';
    return '<div class="Box"><div class="Corner-tl"></div><div class="Corner-tr"></div><div class="Border_1"></div>' +
      '<div class="BorderTitleText InfoTitle"><div class="InfoBar stats-bestiario">' +
      "<span>Bestiary: <b>" + feitas.length + "</b>/" + CRIATURAS.length + " · <b>" + milhar(ptsFeitos) + "</b>/" + milhar(ptsTotal) + " " + charm + " (" + pct(ptsFeitos, ptsTotal) + ")</span>" +
      '<span><img class="pixel ico-inline" src="' + ICO_WARDEN + '" alt=""> Echo Wardens: <b>' + wFeitos.length + "</b>/" + CRIATURAS.length +
        " · <b>" + milhar(wPts) + "</b>/" + milhar(wTotal) + " " + charm + "</span>" +
      '<span><img class="pixel ico-inline" src="' + ICO_ANIMUS + '" alt=""> Soul Cores: <b>' + coresFeitos + "</b>/" + comCore.length + "</span>" +
      "<span>Total de charm points: <b>" + milhar(ptsFeitos + wPts) + "</b> " + charm + "</span>" +
      "</div></div>" +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
  }

  /* ---------------- tabela agrupada por classe ---------------- */
  function cab(col, rotulo, classe, tab) {
    var o = tab === "completas" ? estado.ordemCompletas : estado.ordem;
    return '<th class="ordenavel' + (o.col === col ? " ativa" : "") + (classe ? " " + classe : "") + '" data-col="' + col + '"' +
      (tab ? ' data-tab="' + tab + '"' : "") + ">" +
      rotulo + '<span class="seta">' + (o.col === col ? (o.dir > 0 ? " ▲" : " ▼") : "") + "</span></th>";
  }

  // em que tipo de respawn o TibiaPal recomenda completar a criatura
  var MODOS = {
    "1x": ["1x", "Dá para completar em respawn normal (1x). O rapid respawn ajuda, mas não é necessário."],
    rapid: ["Rapid", "Melhor completar durante o rapid respawn; fora dele demora bem mais."],
    evento: ["Evento", "Só dá para completar durante raids, eventos ou quests (ex.: Midnight Panther, Cake Golem, Yeti)."]
  };
  function badgesModo(c) {
    return (c.modo || []).map(function (m) {
      var d = MODOS[m];
      return d ? '<span class="modo modo-' + m + '" title="' + esc(d[1]) + '">' + d[0] + "</span>" : "";
    }).join("");
  }

  // completa: só o total; senão, caixa com as kills que já tem / total e quantas faltam
  function celulaKills(c) {
    if (!c.kills) return "?";
    if (completos[c.nome]) return milhar(c.kills);
    var t = killsFeitas[c.nome] || "";
    return '<div class="kills-ed"><input type="number" class="kills-in" min="0" max="' + c.kills + '" step="1" inputmode="numeric" value="' + t +
      '" data-nome="' + esc(c.nome) + '" placeholder="0" title="Quantas kills você já tem" aria-label="Kills que você já tem de ' + esc(nome(c)) + '">' +
      '<span class="kills-tot">/ ' + milhar(c.kills) + "</span></div>" + textoFaltam(c);
  }
  function textoFaltam(c) {
    var t = tenho(c);
    return '<div class="kills-faltam">' + (t ? "faltam " + milhar(faltamKills(c)) : "") + "</div>";
  }

  function linha(c, i, comClasse) {
    var feito = !!completos[c.nome], conhecida = c.dificuldade !== "Unknown";
    var respawn = c.respawn
      ? badgesModo(c) + esc(c.respawn) + (c.fonteRespawn === "wiki" ? ' <span class="fonte" title="Locais citados na TibiaWiki (não é uma sugestão do TibiaPal)">wiki</span>' : "")
      : '<span class="sem-dano">—</span>';
    return '<tr class="' + (i % 2 ? "Even" : "Odd") + (feito ? " feito" : "") + '">' +
      '<td class="col-check"><input type="checkbox" class="marca" data-tipo="completo" data-nome="' + esc(c.nome) + '"' + (feito ? " checked" : "") +
        ' title="Bestiário completo" aria-label="Completo: ' + esc(nome(c)) + '"></td>' +
      '<td class="col-nome"><div class="nome-cel">' + sprite(c) +
        '<div class="nome-txt"><a href="' + esc(wiki(c.nome)) + '" target="_blank" rel="noopener"><b>' + esc(nome(c)) + "</b></a>" +
        '<div class="ocorr"><div class="ocorr-lin"><img class="pixel" src="' + icone("Bestiary Occurrence " + c.raridade) + '" alt="" title="Ocorrência: ' +
          esc(RARIDADE_PT[c.raridade] || c.raridade) + '">' +
          (feito ? '<img class="pixel bc-ico" src="img/icones/bestiario-completo.png" width="20" height="16" alt="Bestiário completo" title="Bestiário completo">' : "") + "</div>" +
          (c.raridade === "Very Rare" ? '<span class="rara">Muito rara (5 kills)</span>' : "") + "</div></div></div></td>" +
      (comClasse === true ? '<td class="col-classe">' + esc(c.classe || "Outras") + "</td>" : "") +
      '<td class="dif dif-' + c.dificuldade.toLowerCase() + '">' +
        (conhecida ? '<img class="pixel estrelas" src="' + icone("Bestiary Level " + c.dificuldade) + '" alt="">' : "") +
        "<div>" + esc(DIF_PT[c.dificuldade]) + "</div></td>" +
      '<td class="col-num total"><span class="pts">' + (conhecida ? c.pontos : "?") + '<img class="pixel" src="' + ICO_CHARM + '" alt="" title="Charm points"></span></td>' +
      '<td class="col-num col-kills">' + celulaKills(c) + "</td>" +
      '<td class="col-num tempo">' + (c.tempo ? esc(TEMPO_PT[c.tempo] || c.tempo).replace(" (", "<br>(") : '<span class="sem-dano">—</span>') + "</td>" +
      '<td class="col-respawn">' + respawn + "</td>" +
      '<td class="col-extra"><label class="extra' + (wardens[c.nome] ? " marcado" : "") + '" title="Echo Warden morto (+' + (c.pontosWarden || "?") + ' charm points)">' +
        '<input type="checkbox" class="marca" data-tipo="warden" data-nome="' + esc(c.nome) + '"' + (wardens[c.nome] ? " checked" : "") + ">" +
        '<span class="bonus">+' + (c.pontosWarden || "?") + "</span></label></td>" +
      '<td class="col-extra">' + (c.soulCore
        ? '<label class="extra' + (cores[c.nome] ? " marcado" : "") + '" title="Soulpit feito com o Soul Core (Animus Mastery)">' +
          '<input type="checkbox" class="marca" data-tipo="core" data-nome="' + esc(c.nome) + '"' + (cores[c.nome] ? " checked" : "") + "></label>"
        : '<span class="sem-dano" title="Sem Soul Core">—</span>') + "</td></tr>";
  }

  // charm points já conquistados na classe: bestiário das completas + Echo Wardens mortos (de qualquer criatura da classe)
  function ptsDivisao(feitas, doGrupo) {
    var b = soma(feitas, function (c) { return c.pontos; });
    var w = soma(doGrupo.filter(function (c) { return wardens[c.nome]; }), function (c) { return c.pontosWarden || 0; });
    var charm = ' <img class="pixel ico-inline" src="' + ICO_CHARM + '" alt="">';
    return milhar(b) + " pontos do bestiário" +
      (w ? ' + <img class="pixel ico-inline" src="' + ICO_WARDEN + '" alt=""> ' + milhar(w) + " pontos de Echo Warden" : "") +
      " = <b>" + milhar(b + w) + " pontos</b>" + charm;
  }

  function tabela(secao, lista, buscando) {
    var corpo = "";
    CLASSES.forEach(function (classe) {
      var doGrupo = lista.filter(function (c) { return (c.classe || "Outras") === classe; });
      if (!doGrupo.length) return;
      var chave = secao + ":" + classe;
      var aberto = buscando || !!abertos[chave];
      var pts = soma(doGrupo, function (c) { return c.pontos; });
      var feitas = doGrupo.filter(function (c) { return completos[c.nome]; });
      var faltam = doGrupo.filter(function (c) { return !completos[c.nome]; });
      var w = doGrupo.filter(function (c) { return wardens[c.nome]; }).length;
      var sc = doGrupo.filter(function (c) { return cores[c.nome]; }).length;
      // completas vão para o fim da classe, depois de uma divisória
      var linhas = ordenar(faltam).map(linha).join("") + (feitas.length
        ? '<tr class="divisao"><td colspan="' + COLUNAS + '">✓ Completas (' + feitas.length + ") · " + ptsDivisao(feitas, doGrupo) + "</td></tr>" +
          ordenar(feitas).map(function (c, i) { return linha(c, i + faltam.length); }).join("")
        : "");
      corpo += '<tbody class="grupo' + (aberto ? " aberto" : "") + '" data-chave="' + esc(chave) + '">' +
        '<tr class="grupo-cab" tabindex="0" role="button" aria-expanded="' + aberto + '"><td colspan="' + COLUNAS + '">' +
        '<span class="grupo-seta">' + (aberto ? "▾" : "▸") + "</span> <b>" + esc(classe) + "</b>" +
        '<span class="grupo-info">✓ ' + feitas.length + "/" + doGrupo.length + " · " + milhar(soma(feitas, function (c) { return c.pontos; })) + "/" + milhar(pts) + " pontos" +
        ' · <img class="pixel ico-inline" src="' + ICO_WARDEN + '" alt="">' + w + "/" + doGrupo.length +
        ' · <img class="pixel ico-inline" src="' + ICO_ANIMUS + '" alt="">' + sc + "/" + doGrupo.length + "</span></td></tr>" +
        (aberto ? linhas : "") + "</tbody>";
    });
    return '<div class="tabela-rolagem"><table class="tabela-outfits tabela-bestiario"><thead><tr>' +
      '<th class="col-check" title="Bestiário completo">✓</th>' + cab("nome", "Criatura") + cab("dificuldade", "Dificuldade") +
      cab("pontos", "Pontos") + cab("kills", "Kills") + cab("tempo", "Tempo") + cab("respawn", "Respawn sugerido") +
      cab("warden", '<img class="pixel" src="' + ICO_WARDEN + '" alt=""> Warden', "col-extra") +
      cab("core", '<img class="pixel" src="' + ICO_ANIMUS + '" alt=""> Soul Core', "col-extra") +
      "</tr></thead>" + (corpo || '<tbody><tr><td colspan="' + COLUNAS + '" class="vazio-cel">Nada encontrado.</td></tr></tbody>') +
      "</table></div>";
  }

  function seletorOrdem(id, ordem) {
    var fixa = ordem.col === "jogo" || ordem.col === "nome";
    return '<label class="ctrl"><span class="ctrl-rotulo">Ordenar por:</span><select id="' + id + '">' +
      [["jogo", "Ordem do jogo"], ["nome", "Nome (A-Z)"]].concat(fixa ? [] : [["", "Coluna clicada"]]).map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === (fixa ? ordem.col : "") ? " selected" : "") + ">" + o[1] + "</option>";
      }).join("") + "</select></label>";
  }

  // lista simples (sem divisão por classe) das criaturas com bestiário completo
  function tabelaCompletas(lista) {
    var o = estado.ordemCompletas;
    o.porClasse = true;
    var corpo = ordenar(lista, o).map(function (c, i) { return linha(c, i, true); }).join("");
    var t = "completas";
    return '<div class="controles">' + seletorOrdem("f-ordem-c", o) +
      '<span class="ctrl-dica">Mesmas criaturas que aparecem no fim de cada classe acima, aqui numa lista só. ' +
      'Desmarcar ✓ aqui também tira a criatura das completas.</span></div>' +
      '<p class="intro-itens">' + lista.length + " criaturas completas · " + milhar(soma(lista, function (c) { return c.pontos; })) + " pontos do bestiário</p>" +
      '<div class="tabela-rolagem"><table class="tabela-outfits tabela-bestiario lista-completas"><thead><tr>' +
      '<th class="col-check" title="Bestiário completo">✓</th>' + cab("nome", "Criatura", "", t) + cab("classe", "Classe", "col-classe", t) +
      cab("dificuldade", "Dificuldade", "", t) + cab("pontos", "Pontos", "", t) + cab("kills", "Kills", "", t) +
      cab("tempo", "Tempo", "", t) + cab("respawn", "Respawn sugerido", "", t) +
      cab("warden", '<img class="pixel" src="' + ICO_WARDEN + '" alt=""> Warden', "col-extra", t) +
      cab("core", '<img class="pixel" src="' + ICO_ANIMUS + '" alt=""> Soul Core', "col-extra", t) +
      "</tr></thead><tbody>" + (corpo || '<tr><td colspan="' + (COLUNAS + 1) + '" class="vazio-cel">Nenhuma criatura completa ainda.</td></tr>') +
      "</tbody></table></div>";
  }

  function controles() {
    return '<div class="controles">' +
      seletorOrdem("f-ordem", estado.ordem) +
      '<label class="ctrl"><span class="ctrl-rotulo">Dificuldade:</span><select id="f-dif">' +
        [["", "Todas"]].concat(DIFS.map(function (d) { return [d, DIF_PT[d]]; })).map(function (o) {
          return '<option value="' + o[0] + '"' + (o[0] === estado.dificuldade ? " selected" : "") + ">" + esc(o[1]) + "</option>";
        }).join("") + "</select></label>" +
      '<label class="ctrl"><input type="checkbox" id="f-tibiapal"' + (estado.soTibiapal ? " checked" : "") + "> Só com respawn sugerido (TibiaPal)</label>" +
      '<a class="BigButton bt-extrair" href="#" role="button"><span class="BigButtonText">Extrair Lista</span></a>' +
      '<button type="button" class="bt-grupos" data-acao="abrir">Expandir todas</button>' +
      '<button type="button" class="bt-grupos" data-acao="fechar">Recolher todas</button>' +
      '<span class="ctrl-dica">Clique numa classe para abrir ou fechar. Marque ✓ quando completar o bestiário da criatura; ' +
      '<img class="pixel ico-inline" src="' + ICO_WARDEN + '" alt=""> quando matar o Echo Warden dela (dá charm points extras) e ' +
      '<img class="pixel ico-inline" src="' + ICO_ANIMUS + '" alt=""> quando fizer o Soulpit com o Soul Core (Animus Mastery). ' +
      'Tudo fica salvo neste navegador. O "tempo" é a estimativa do TibiaPal para completar a criatura.</span>' +
      "</div>";
  }

  /* ---------------- listas de Echo Wardens e Soul Cores ---------------- */
  function chips(marcados, bonus) {
    var lista = CRIATURAS.filter(function (c) { return marcados[c.nome] && passaFiltro(c); })
      .sort(function (a, b) { return nome(a).localeCompare(nome(b)); });
    if (!lista.length) return '<p class="vazio-cel">Nenhuma criatura marcada ainda.</p>';
    return '<div class="chips-best">' + lista.map(function (c) {
      return '<div class="chip-best">' + sprite(c, 32) + "<span>" + esc(nome(c)) +
        (bonus ? ' <b class="bonus">+' + (c.pontosWarden || "?") + "</b>" : "") + "</span>" +
        '<button type="button" class="tirar" data-tipo="' + (bonus ? "warden" : "core") + '" data-nome="' + esc(c.nome) + '" title="Desmarcar">×</button></div>';
    }).join("") + "</div>";
  }

  function render() {
    var y = window.scrollY;
    var filtradas = CRIATURAS.filter(passaFiltro);
    var buscando = !!estado.busca;
    var pendentes = filtradas.filter(function (c) { return !completos[c.nome]; });
    var nW = CRIATURAS.filter(function (c) { return wardens[c.nome]; }).length;
    var nC = CRIATURAS.filter(function (c) { return cores[c.nome]; }).length;
    var feitasTodas = CRIATURAS.filter(function (c) { return completos[c.nome]; });

    var nav = '<div class="calc-nav pag-nav"><a class="seg' + (modoFiltro ? "" : " ativo") + '" href="#criaturas">Criaturas</a>' +
      '<a class="seg' + (modoFiltro ? " ativo" : "") + '" href="#filtro">Filtro avançado</a></div>';
    if (modoFiltro) {
      raiz.innerHTML = barra() + nav + '<div id="filtro-slot"></div>';
      if (window.TCFiltro) window.TCFiltro.montar();
      window.scrollTo(0, y);
      if (window.TCStats) window.TCStats.atualizar();
      return;
    }
    raiz.innerHTML = barra() + nav +
      caixa("criaturas", "Criaturas", controles() +
        '<p class="intro-itens">' + filtradas.length + " criaturas · " + pendentes.length + " faltando (" +
        milhar(soma(pendentes, function (c) { return c.pontos; })) + " pontos). As completas ficam no fim de cada classe.</p>" +
        tabela("criaturas", filtradas, buscando)) +
      caixa("echo-warden", "Echo Wardens mortos (" + nW + ")",
        '<p class="intro-itens">Matar o Echo Warden de uma criatura pela primeira vez dá charm points: ' +
        "Inofensivo 1, Trivial 2, Fácil 5, Médio 10, Difícil 15, Desafiador 30. O Warden aparece nas Echo Raids " +
        "(10% de chance por raid, 20% se o bestiário da criatura estiver completo).</p>" + chips(wardens, true), "secao-separada") +
      caixa("soul-core", "Soul Cores completos (" + nC + ")",
        '<p class="intro-itens">Criaturas cujo Soul Core você já usou no Soulpit (Animus Mastery: +2% de XP base nelas, ' +
        "mais 0,1% a cada 10 masteries, até +2% extras).</p>" + chips(cores, false), "secao-separada") +
      caixa("bestiarios-completos", "Bestiários completos (" + feitasTodas.length + ")",
        listaCompletasAberta ? tabelaCompletas(filtradas.filter(function (c) { return completos[c.nome]; })) : "", "secao-separada",
        '<button type="button" class="bt-recolher" aria-expanded="' + listaCompletasAberta + '">' +
          (listaCompletasAberta ? '<span class="seta-bt aberta"></span>Recolher' : '<span class="seta-bt"></span>Expandir') + "</button>",
        !listaCompletasAberta);
    window.scrollTo(0, y);
    if (window.TCStats) window.TCStats.atualizar();
  }

  /* ---------------- eventos ---------------- */
  var MAPA = { completo: ["bestiarioCompletos", completos], warden: ["bestiarioWardens", wardens], core: ["bestiarioSoulCores", cores] };
  function marcar(tipo, nomeC, valor) {
    var m = MAPA[tipo];
    if (valor) m[1][nomeC] = 1; else delete m[1][nomeC];
    guardar(m[0], m[1]);
    render();
  }
  function alternarGrupo(tb) {
    var chave = tb.getAttribute("data-chave");
    if (abertos[chave]) delete abertos[chave]; else abertos[chave] = true;
    guardar("bestiarioGruposAbertos", abertos);
    render();
  }

  raiz.addEventListener("click", function (e) {
    // os cabeçalhos do Filtro avançado (que mora dentro desta página) têm a ordem deles: o filtro-criaturas.js cuida
    var th = e.target.closest("th.ordenavel");
    if (th && th.closest(".tabela-filtro")) th = null;
    if (th) {
      var col = th.getAttribute("data-col");
      var daLista = th.getAttribute("data-tab") === "completas";
      var o = daLista ? estado.ordemCompletas : estado.ordem;
      if (o.col === col) o.dir = -o.dir;
      else { o.col = col; o.dir = (col === "nome" || col === "kills" || col === "respawn" || col === "tempo" || col === "dificuldade" || col === "classe") ? 1 : -1; }
      render();
      return;
    }
    var cabG = e.target.closest("tr.grupo-cab");
    if (cabG && !estado.busca) { alternarGrupo(cabG.parentNode); return; }
    if (e.target.closest(".bt-extrair")) { e.preventDefault(); abrirExtrair(); return; }
    var bt = e.target.closest(".bt-grupos");
    if (bt) {
      var abrir = bt.getAttribute("data-acao") === "abrir";
      CLASSES.forEach(function (cl) {
        ["criaturas"].forEach(function (s) {
          if (abrir) abertos[s + ":" + cl] = true; else delete abertos[s + ":" + cl];
        });
      });
      guardar("bestiarioGruposAbertos", abertos);
      render();
      return;
    }
    if (e.target.closest(".bt-recolher")) {
      listaCompletasAberta = !listaCompletasAberta;
      guardar("bestiarioListaCompletasAberta", listaCompletasAberta);
      render();
      return;
    }
    var tirar = e.target.closest(".tirar");
    if (tirar) marcar(tirar.getAttribute("data-tipo"), tirar.getAttribute("data-nome"), false);
  });
  raiz.addEventListener("keydown", function (e) {
    var cabG = e.target.closest("tr.grupo-cab");
    if (cabG && (e.key === "Enter" || e.key === " ") && !estado.busca) { e.preventDefault(); alternarGrupo(cabG.parentNode); }
  });
  // digitar as kills não redesenha a tabela (para não perder o foco); ao confirmar com o total, marca como completa
  function salvarKills(inp, final) {
    var nomeC = inp.getAttribute("data-nome"), c = CRIATURAS.filter(function (x) { return x.nome === nomeC; })[0];
    var v = parseInt(inp.value, 10);
    if (isNaN(v) || v <= 0) delete killsFeitas[nomeC]; else killsFeitas[nomeC] = Math.min(v, c.kills);
    guardar("bestiarioKills", killsFeitas);
    var f = inp.closest("td").querySelector(".kills-faltam");
    if (f) f.outerHTML = textoFaltam(c);
    if (final && (killsFeitas[nomeC] || 0) >= c.kills) marcar("completo", nomeC, true);
  }
  raiz.addEventListener("input", function (e) { if (e.target.classList.contains("kills-in")) salvarKills(e.target, false); });
  raiz.addEventListener("change", function (e) {
    var t = e.target;
    if (t.classList.contains("kills-in")) { salvarKills(t, true); return; }
    if (t.classList.contains("marca")) { marcar(t.getAttribute("data-tipo"), t.getAttribute("data-nome"), t.checked); return; }
    if (t.id === "f-dif") estado.dificuldade = t.value;
    if (t.id === "f-ordem" && t.value) estado.ordem = { col: t.value, dir: 1 };
    if (t.id === "f-ordem-c" && t.value) estado.ordemCompletas = { col: t.value, dir: 1, porClasse: true };
    if (t.id === "f-tibiapal") { estado.soTibiapal = t.checked; guardar("bestiarioSoTibiapal", t.checked); }
    render();
  });
  buscaEl.addEventListener("input", function () { estado.busca = buscaEl.value.trim().toLowerCase(); render(); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!modalEl.hidden) fecharExtrair();
    else if (buscaEl.value) { buscaEl.value = ""; estado.busca = ""; render(); }
  });

  /* ---------------- extrair lista em texto (popup) ---------------- */
  var modalEl = document.getElementById("modal");
  var modalCaixaEl = document.getElementById("modal-caixa");
  var ultimoFoco = null;
  // [id, título, filtro, charm points de cada criatura nessa lista (null = não dá pontos), tipo para comparar]
  var LISTAS = [
    ["completas", "Bestiário completo", function (c) { return completos[c.nome]; }, function (c) { return c.pontos; }, "completo"],
    ["warden", "Echo Warden morto", function (c) { return wardens[c.nome]; }, function (c) { return c.pontosWarden || 0; }, "warden"],
    ["core", "Soul Core feito", function (c) { return cores[c.nome]; }, null, "core"],
    ["faltando", "Bestiário não completo", function (c) { return !completos[c.nome]; }, function (c) { return c.pontos; }, "completo"],
    ["sem-warden", "Echo Warden que falta", function (c) { return !wardens[c.nome]; }, function (c) { return c.pontosWarden || 0; }, "warden"],
    ["sem-core", "Soul Core que falta", function (c) { return c.soulCore && !cores[c.nome]; }, null, "core"],
    // rapid respawn: as que faltam menos kills primeiro (empate: mais charm points)
    ["prioridade", "Prioridade de kills (menos kills faltando primeiro)",
      function (c) { return !completos[c.nome] && c.kills && (!ext.soComecadas || tenho(c) > 0) && (!ext.semRaras || c.raridade !== "Very Rare"); }, function (c) { return c.pontos; }, "completo",
      function (a, b) { return faltamKills(a) - faltamKills(b) || b.pontos - a.pontos || nome(a).localeCompare(nome(b)); },
      function (c) { return "faltam " + milhar(faltamKills(c)) + " kills (" + milhar(tenho(c)) + "/" + milhar(c.kills) + ")"; }]
  ];
  var CONQUISTADOS = { completas: 1, warden: 1 };   // listas que somam no total de charm points conquistados
  var salvo = ler("bestiarioExtrairListas", null);
  var ext = {
    listas: Array.isArray(salvo) ? salvo : [ler("bestiarioExtrairLista", "core")],
    formato: ler("bestiarioExtrairFormato", "linhas"),
    classe: ler("bestiarioExtrairClasse", false),
    pontos: ler("bestiarioExtrairPontos", true),
    soComecadas: ler("bestiarioExtrairSoComecadas", false),
    semRaras: ler("bestiarioExtrairSemRaras", true)
  };
  function listasMarcadas() { return LISTAS.filter(function (l) { return ext.listas.indexOf(l[0]) !== -1; }); }

  function textoLista() {
    var defs = listasMarcadas(), total = 0, n = 0;
    if (!defs.length) return { texto: "", n: 0 };
    var secoes = defs.map(function (def) {
      var sel = CRIATURAS.filter(def[2]).sort(def[5] || function (a, b) { return nome(a).localeCompare(nome(b)); });
      var comPts = ext.pontos && def[3];
      if (CONQUISTADOS[def[0]]) total += soma(sel, def[3]);
      n += sel.length;
      function item(c) {
        if (def[6]) return nome(c) + " — " + def[6](c) + (comPts ? " · " + def[3](c) + " charm points" : "");
        return nome(c) + (comPts ? " (" + def[3](c) + ")" : "");
      }
      function junta(lista) {
        if (ext.formato === "virgula") return lista.map(item).join(", ");
        return lista.map(function (c, i) { return (def[5] ? (i + 1) + ". " : "- ") + item(c); }).join("\n");
      }
      var cab = def[1] + " (" + sel.length + (comPts ? " · " + milhar(soma(sel, def[3])) + " charm points" : "") +
        (def[0] === "prioridade" ? " · " + milhar(soma(sel, faltamKills)) + " kills no total" : "") + "):";
      if (!ext.classe) return cab + "\n" + junta(sel);
      return cab + "\n\n" + CLASSES.map(function (cl) {
        var g = sel.filter(function (c) { return (c.classe || "Outras") === cl; });
        return g.length ? cl + " (" + g.length + (comPts ? " · " + milhar(soma(g, def[3])) + " pts" : "") + "):\n" + junta(g) : "";
      }).filter(Boolean).join("\n\n");
    });
    var texto = secoes.join("\n\n\n");
    if (ext.pontos && defs.filter(function (d) { return CONQUISTADOS[d[0]]; }).length > 1)
      texto += "\n\nTotal de charm points conquistados: " + milhar(total);
    return { texto: texto, n: n };
  }

  // compara uma lista colada (de outra pessoa) com as suas marcações
  function normaliza(t) {
    return t.toLowerCase().replace(/soul ?cores?|echo wardens?/g, "").replace(/\(creature\)/g, "")
      .replace(/[^a-z0-9'()\- ]+/g, " ").replace(/\s+/g, " ").trim();
  }
  var INDICE = {};
  CRIATURAS.forEach(function (c) { INDICE[normaliza(nome(c))] = c; INDICE[normaliza(c.nome)] = c; });
  function comparar(texto) {
    var tipos = [];
    listasMarcadas().forEach(function (d) { if (tipos.indexOf(d[4]) === -1) tipos.push(d[4]); });
    if (!tipos.length) tipos = ["core"];
    var achadas = [], desconhecidos = [], vistos = {};
    texto.split(/[\n,;]+/).forEach(function (bruto) {
      var limpo = bruto.trim();
      if (!limpo || /:$/.test(limpo)) return;                    // linhas de título ("Soul cores à venda:")
      var n = normaliza(limpo.replace(/^(?:[-*•>]+|\d+\s*[.)x-]?)\s*/, "").replace(/\s*\(\d+\)\s*$/, ""));
      if (n.length < 3) return;
      var c = INDICE[n] || INDICE[n.replace(/s$/, "")] || INDICE[n.replace(/es$/, "")];
      if (!c) { desconhecidos.push(limpo); return; }
      if (vistos[c.nome]) return;
      vistos[c.nome] = 1;
      achadas.push(c);
    });
    function bloco(cls, titulo, itens) {
      return itens.length ? '<div class="cmp-bloco ' + cls + '"><b>' + titulo + " (" + itens.length + ")</b><div>" + itens.map(esc).join(", ") + "</div></div>" : "";
    }
    return tipos.map(function (tipo) {
      var marcado = { warden: wardens, core: cores, completo: completos }[tipo];
      var rotulo = { warden: "Echo Warden", core: "Soul Core", completo: "Bestiário completo" }[tipo];
      return bloco("cmp-ja", rotulo + ": você já tem", achadas.filter(function (c) { return marcado[c.nome]; }).map(nome)) +
        bloco("cmp-falta", rotulo + ": você ainda não tem", achadas.filter(function (c) { return !marcado[c.nome]; }).map(nome));
    }).join("") + bloco("cmp-nao", "Não reconhecidos (confira a grafia)", desconhecidos.filter(function (d) { return d.length < 60; }));
  }

  function atualizaExtrair() {
    var r = textoLista();
    document.getElementById("ext-texto").value = r.texto;
    document.getElementById("ext-info").textContent = r.n + " criaturas · " + r.texto.length + " caracteres";
    var cmp = document.getElementById("ext-comparar");
    document.getElementById("ext-resultado").innerHTML = cmp.value.trim() ? comparar(cmp.value) : "";
  }

  function abrirExtrair() {
    var radios = LISTAS.map(function (l) {
      return '<label class="ext-op"><input type="checkbox" name="ext-lista" value="' + l[0] + '"' + (ext.listas.indexOf(l[0]) !== -1 ? " checked" : "") + "> " + l[1] + "</label>";
    }).join("");
    var corpo =
      '<div class="ext-grade">' +
        '<div class="ext-ops"><b>Quais listas?</b><span class="ext-dica">Pode marcar mais de uma.</span>' + radios +
          '<b class="ext-sub">Formato</b>' +
          '<label class="ext-op"><input type="radio" name="ext-formato" value="linhas"' + (ext.formato === "linhas" ? " checked" : "") + "> Uma por linha</label>" +
          '<label class="ext-op"><input type="radio" name="ext-formato" value="virgula"' + (ext.formato === "virgula" ? " checked" : "") + "> Separadas por vírgula</label>" +
          '<label class="ext-op"><input type="checkbox" id="ext-classe"' + (ext.classe ? " checked" : "") + "> Agrupar por classe</label>" +
          '<label class="ext-op"><input type="checkbox" id="ext-pontos"' + (ext.pontos ? " checked" : "") + "> Mostrar charm points</label>" +
          '<label class="ext-op" title="Na lista de prioridade, só as criaturas em que você já anotou kills"><input type="checkbox" id="ext-comecadas"' +
            (ext.soComecadas ? " checked" : "") + "> Prioridade: só as que já comecei</label>" +
          '<label class="ext-op" title="Criaturas de ocorrência muito rara pedem só 5 kills, mas são difíceis de achar"><input type="checkbox" id="ext-sem-raras"' +
            (ext.semRaras ? " checked" : "") + "> Prioridade: sem as muito raras (5 kills)</label>" +
        "</div>" +
        '<div class="ext-saida"><textarea id="ext-texto" readonly spellcheck="false"></textarea>' +
          '<div class="ext-acoes"><span id="ext-info"></span><button type="button" class="BigButton" id="ext-copiar"><span class="BigButtonText">Copiar texto</span></button></div></div>' +
      "</div>" +
      '<div class="ext-cmp"><b>Comparar com a lista de outra pessoa</b>' +
        '<p class="intro-itens">Cole aqui a lista que recebeu (ex.: os Soul Cores que alguém está vendendo). ' +
        "Ela é comparada com os tipos marcados acima (Bestiário, Echo Warden e/ou Soul Core).</p>" +
        '<textarea id="ext-comparar" placeholder="Dragon Lord&#10;Frost Dragon&#10;Hydra..." spellcheck="false"></textarea>' +
        '<div id="ext-resultado"></div></div>' +
      '<div class="botoes"><a class="botao-sec grande" href="#" data-fechar="1">Fechar</a></div>';
    modalCaixaEl.innerHTML = '<div class="Box"><div class="Corner-tl"></div><div class="Corner-tr"></div><div class="Border_1"></div>' +
      '<div class="BorderTitleText"><div class="Title"><span id="m-nome">Extrair lista</span></div>' +
      '<button class="fechar-x" type="button" data-fechar="1" aria-label="Fechar">X</button></div>' +
      '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' + corpo + "</div></div></div>" +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
    ultimoFoco = document.activeElement;
    modalEl.hidden = false;
    modalEl.scrollTop = 0;
    document.body.style.overflow = "hidden";
    atualizaExtrair();
    modalCaixaEl.querySelector(".fechar-x").focus();
  }
  function fecharExtrair() {
    if (modalEl.hidden) return;
    modalEl.hidden = true;
    document.body.style.overflow = "";
    if (ultimoFoco) ultimoFoco.focus();
  }
  function copiar() {
    var ta = document.getElementById("ext-texto"), bt = document.querySelector("#ext-copiar .BigButtonText");
    function ok() { bt.textContent = "Copiado!"; setTimeout(function () { bt.textContent = "Copiar texto"; }, 1500); }
    function antigo() { ta.focus(); ta.select(); try { if (document.execCommand("copy")) ok(); } catch (e) { /* fica selecionado para Ctrl+C */ } }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(ta.value).then(ok, antigo);
    else antigo();
  }

  modalEl.addEventListener("click", function (e) {
    if (e.target === modalEl || e.target.closest("[data-fechar]")) { e.preventDefault(); fecharExtrair(); return; }
    if (e.target.closest("#ext-copiar")) copiar();
  });
  modalEl.addEventListener("change", function (e) {
    var t = e.target;
    if (t.name === "ext-lista") {
      ext.listas = [].map.call(modalEl.querySelectorAll('input[name="ext-lista"]:checked'), function (i) { return i.value; });
      guardar("bestiarioExtrairListas", ext.listas);
    }
    if (t.id === "ext-pontos") { ext.pontos = t.checked; guardar("bestiarioExtrairPontos", t.checked); }
    if (t.name === "ext-formato") { ext.formato = t.value; guardar("bestiarioExtrairFormato", t.value); }
    if (t.id === "ext-classe") { ext.classe = t.checked; guardar("bestiarioExtrairClasse", t.checked); }
    if (t.id === "ext-comecadas") { ext.soComecadas = t.checked; guardar("bestiarioExtrairSoComecadas", t.checked); }
    if (t.id === "ext-sem-raras") { ext.semRaras = t.checked; guardar("bestiarioExtrairSemRaras", t.checked); }
    atualizaExtrair();
  });
  modalEl.addEventListener("input", function (e) { if (e.target.id === "ext-comparar") atualizaExtrair(); });

  // o link "Bestiary Completed" do menu abre o quadro (que vem recolhido) e rola até ele
  function abrirPeloLink() {
    if (location.hash !== "#bestiarios-completos" || listaCompletasAberta) return;
    listaCompletasAberta = true;
    guardar("bestiarioListaCompletasAberta", true);
    render();
    document.getElementById("bestiarios-completos").scrollIntoView();
  }
  window.addEventListener("hashchange", abrirPeloLink);

  // o filtro avançado fica sozinho (bestiario.html#filtro); o resto da página fica junto, como antes
  var modoFiltro = location.hash === "#filtro";
  window.addEventListener("hashchange", function () {
    var novo = location.hash === "#filtro";
    if (novo === modoFiltro) {
      var el = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      if (el && !novo) el.scrollIntoView();
      return;
    }
    modoFiltro = novo;
    render();
    var alvo = !novo && location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (alvo && location.hash !== "#criaturas") alvo.scrollIntoView(); else window.scrollTo(0, 0);
  });

  render();
  abrirPeloLink();
})();
