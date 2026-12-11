/* Menu lateral (estilo tibia.com) compartilhado pelas páginas do painel.
   Cada página diz quem ela é em <body data-pagina="news|bosses|outfits|bestiario|talisma|personagem|montarias|charms|expansoes|equipamentos|mapa|calculadoras">.
   Uma seção pode reunir várias páginas (paginas: [...]); no submenu, o 3º campo é o ícone de destaque e o 4º, "secao",
   dá um destaque mais forte (Outfits e Mounts dentro de My Character). */
(function () {
  "use strict";

  var ICONE_NEWS = "tema/collection/icone-news.png";
  // My Character: usa icone-personagem.png quando existir (gerar_tema.py); até lá, o de Outfits
  var ICONE_PERSONAGEM = "tema/collection/icone-personagem.png";

  var MENU = [
    {
      // ícone provisório: troque por tema/collection/icone-news.png quando a arte ficar pronta
      id: "news", rotulo: "News", pagina: "index.html", icone: ICONE_NEWS,
      sub: [
        ["Página inicial", "index.html"],
        ["Modificações", "novidades.html"]
      ]
    },
    {
      // ícone: novo-tema/Chapéu de Mago Carmesim com Esmeraldas.png -> gerar_tema.py -> icone-personagem.png
      id: "personagem", rotulo: "My Character", pagina: "personagem.html", icone: ICONE_PERSONAGEM,
      paginas: ["outfits", "montarias", "expansoes", "equipamentos"],
      sub: [
        ["Stats", "personagem.html"],
        // "secao": destaque mais forte que o de Rotações, com o ícone da coleção
        ["Outfits", "outfits.html", "tema/collection/icone-outfits.png", "secao"],
        ["Mounts", "montarias.html", "tema/collection/icone-montarias.png", "secao"],
        ["Equipamentos", "equipamentos.html"],
        ["Expansões", "expansoes.html"]
      ]
    },
    {
      id: "bosses", rotulo: "Bosstiary", pagina: "bosstiary.html", icone: "tema/collection/icone-bosses.png",
      sub: [
        // 3º campo: ícone de destaque (item diferente dos demais)
        ["Bosses", "bosstiary.html#bosses"],
        ["Rotações", "rotacoes.html", "tema/collection/sub-diarios.png"]
      ]
    },
    {
      id: "bestiario", rotulo: "Bestiary", pagina: "bestiario.html", icone: "tema/collection/icone-bestiario.png",
      paginas: ["charms"],
      sub: [
        ["Criaturas", "bestiario.html#criaturas"],
        ["Echo Warden Killed", "bestiario.html#echo-warden"],
        ["Soul Core Completed", "bestiario.html#soul-core"],
        ["Bestiary Completed", "bestiario.html#bestiarios-completos"],
        ["Charms", "charms.html"]
      ]
    },
    {
      // ícone: novo-tema/Medalhão Dourado das Quatro Gemas.png -> gerar_tema.py -> icone-talisma.png
      id: "talisma", rotulo: "Bounty Talisman", pagina: "talisma.html", icone: "tema/collection/icone-talisma.png",
      sub: [
        ["Progresso", "talisma.html#progresso"],
        ["Itens de Task", "talisma.html#itens"]
      ]
    },
    {
      // ícones provisórios até a arte nova ficar pronta (novo-tema/*Mapa*.png e *Calculadora*.png -> gerar_tema.py)
      id: "mapa", rotulo: "Map", pagina: "mapa.html", icone: "tema/collection/icone-mapa.png",
      sub: [
        ["Mapa e spawns", "mapa.html"]
      ]
    },
    {
      id: "calculadoras", rotulo: "Calculators", pagina: "calculadoras.html", icone: "tema/collection/icone-calculadoras.png",
      sub: [
        ["Loot Split", "calculadoras.html#loot-split"],
        ["Exercise Weapons", "calculadoras.html#exercise"],
        ["Imbuements", "calculadoras.html#imbue"],
        ["Exp Share", "calculadoras.html#exp-share"],
        ["Stamina", "calculadoras.html#stamina"],
        ["Blessings", "calculadoras.html#bless"],
        ["Charm Finder", "calculadoras.html#charm-finder"]
      ]
    }
  ];

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  // item do submenu marcado quando a página abre sem âncora (#) que diga onde a pessoa está
  var PADRAO = { bosses: "bosstiary.html#bosses", bestiario: "bestiario.html#criaturas", calculadoras: "calculadoras.html#loot-split", talisma: "talisma.html#progresso" };

  function arquivo() { return location.pathname.split("/").pop() || "index.html"; }

  function render() {
    var el = document.getElementById("MenuItens");
    if (!el) return;
    var atual = document.body.getAttribute("data-pagina");
    // como no tibia.com: ao abrir uma página, só a seção dela fica aberta; clicar numa seção abre ou fecha
    // a seção da página: a de mesmo id ou a que reúne essa página (Bestiary: charms; My Character: personagem, outfits, montarias, expansoes)
    var secao = MENU.filter(function (m) { return m.id === atual || (m.paginas || []).indexOf(atual) !== -1; })[0];
    var abertos = [secao ? secao.id : atual];
    el.innerHTML = MENU.map(function (m) {
      var aberto = abertos.indexOf(m.id) !== -1;
      var mesma = aberto;
      return '<div class="menuitem' + (aberto ? " aberto" : "") + (mesma ? " atual" : "") + '" data-id="' + m.id + '">' +
        '<div class="MenuButton" role="button" tabindex="0" aria-expanded="' + aberto + '" data-pagina="' + m.pagina + '">' +
          '<div class="Button"></div>' +
          '<span class="Lights"><div class="light_lu"></div><div class="light_ld"></div><div class="light_ru"></div></span>' +
          '<div class="Icon"><img class="icone-menu" src="' + esc(m.icone) + '" alt=""' +
            (m.id === "personagem" ? ' onerror="this.onerror=null;this.src=&quot;tema/collection/icone-outfits.png&quot;"' : "") + "></div>" +
          '<div class="Label">' + esc(m.rotulo) + "</div>" +
          '<div class="Extend"></div>' +
        "</div>" +
        '<div class="Submenu">' + m.sub.map(function (s) {
          // na própria página o link vira só "#âncora" (rola sem recarregar)
          var arq = s[1].split("#")[0], aqui = arq === arquivo(), secao = s[3] === "secao";
          // item em destaque forte ("secao"): leva para a página e fica aceso quando ela está aberta
          var href = aqui && !secao && s[1].indexOf("#") !== -1 ? s[1].slice(s[1].indexOf("#")) : s[1];
          return '<a class="Submenuitem' + (aqui && (secao || s[1].indexOf("#") === -1) ? " ativo" : "") + (s[2] ? " destaque" : "") + (secao ? " secao" : "") +
            '" href="' + esc(href) + '" data-alvo="' + esc(s[1]) + '">' +
            '<div class="LeftChain"></div><div class="ActiveSubmenuItemIcon"></div>' +
            '<div class="SubmenuitemLabel">' + (s[2] ? '<img class="sub-destaque-ico" src="' + esc(s[2]) + '" alt="" width="' + (secao ? 22 : 16) + '" height="' + (secao ? 22 : 16) + '">' : "") +
              esc(s[0]) + "</div>" +
            '<div class="RightChain"></div></a>';
        }).join("") + "</div></div>";
    }).join("");

    el.addEventListener("click", function (e) {
      var bt = e.target.closest(".MenuButton");
      if (!bt) return;
      var item = bt.parentNode;
      // abre ou fecha a seção, sem sair da página: a pessoa escolhe para onde ir no submenu
      var aberto = !item.classList.contains("aberto");
      item.classList.toggle("aberto", aberto);
      bt.setAttribute("aria-expanded", aberto);
    });
    el.addEventListener("keydown", function (e) {
      var bt = e.target.closest(".MenuButton");
      if (bt && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); bt.click(); }
    });
    // destaca o item do submenu da seção atual
    function marcar() {
      var h = location.hash, achou = false;
      el.querySelectorAll(".Submenuitem").forEach(function (a) {
        var hr = a.getAttribute("href");
        if (hr.indexOf("#") !== 0 || a.classList.contains("secao")) return;   // outra página, página inteira ou cabeçalho: marcado no render
        var on = !!h && hr === h;
        a.classList.toggle("ativo", on);
        if (on) achou = true;
      });
      // sem âncora conhecida: marca o item padrão da página (ex.: Bestiary abre em Criaturas)
      if (!achou && PADRAO[atual]) {
        var p = el.querySelector('.Submenuitem:not(.secao)[data-alvo="' + PADRAO[atual] + '"]');
        if (p) p.classList.add("ativo");
      }
    }
    window.addEventListener("hashchange", marcar);
    marcar();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
  else render();
})();
