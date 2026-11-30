/* Menu lateral (estilo tibia.com) compartilhado pelas páginas do painel.
   Cada página diz quem ela é em <body data-pagina="news|bosses|outfits|bestiario|montarias">. */
(function () {
  "use strict";

  var ICONE_NEWS = "tema/collection/icone-news.png";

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
      id: "bosses", rotulo: "Bosstiary", pagina: "bosstiary.html", icone: "tema/collection/icone-bosses.png",
      sub: [
        // 3º campo: ícone de destaque (item diferente dos demais)
        ["Rotações", "rotacoes.html", "tema/collection/sub-diarios.png"],
        ["Grave Danger", "bosstiary.html#g-grave-danger"],
        ["Heart of Destruction", "bosstiary.html#g-heart-of-destruction"],
        ["Dream Courts", "bosstiary.html#g-dream-courts"],
        ["Forgotten Knowledge", "bosstiary.html#g-forgotten-knowledge"],
        ["Feaster of Souls", "bosstiary.html#g-feaster-of-souls"],
        ["The Secret Library", "bosstiary.html#g-the-secret-library"],
        ["20 Years a Cook", "bosstiary.html#g-20-years-a-cook"],
        ["The First Dragon", "bosstiary.html#g-the-first-dragon"],
        ["Warzones", "bosstiary.html#g-warzones"],
        ["Mad Mage e Raging Mage", "bosstiary.html#g-mad-mage-e-raging-mage"],
        ["Bosses Team", "bosstiary.html#g-bosses-team"],
        ["Bosses Solo", "bosstiary.html#g-bosses-solo"],
        ["Cooldown Longo", "bosstiary.html#g-cooldown-longo"],
        ["Evento", "bosstiary.html#g-evento"],
        ["Outros bosses do Bosstiary", "bosstiary.html#g-outros-bosses-do-bosstiary"]
      ]
    },
    {
      id: "bestiario", rotulo: "Bestiary", pagina: "bestiario.html", icone: "tema/collection/icone-bestiario.png",
      sub: [
        ["Criaturas", "bestiario.html#criaturas"],
        ["Echo Warden Killed", "bestiario.html#echo-warden"],
        ["Soul Core Completed", "bestiario.html#soul-core"],
        ["Bestiary Completed", "bestiario.html#bestiarios-completos"]
      ]
    },
    {
      id: "outfits", rotulo: "Outfits", pagina: "outfits.html", icone: "tema/collection/icone-outfits.png",
      sub: [
        ["Outfits e addons", "outfits.html#por-outfit"],
        ["Store Outfits", "outfits.html#store"],
        ["Itens", "outfits.html#por-item"]
      ]
    },
    {
      id: "montarias", rotulo: "Mounts", pagina: "montarias.html", icone: "tema/collection/icone-montarias.png",
      sub: [
        ["Mounts", "montarias.html#montarias"],
        ["Store Mounts", "montarias.html#store"]
      ]
    }
  ];

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function ler() { try { return JSON.parse(localStorage.getItem("menuAbertos2")); } catch (e) { return null; } }
  function guardar(v) { try { localStorage.setItem("menuAbertos2", JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } }

  function arquivo() { return location.pathname.split("/").pop() || "index.html"; }

  function render() {
    var el = document.getElementById("MenuItens");
    if (!el) return;
    var atual = document.body.getAttribute("data-pagina");
    var abertos = ler() || [atual];
    if (abertos.indexOf(atual) === -1) abertos.push(atual);
    el.innerHTML = MENU.map(function (m) {
      var aberto = abertos.indexOf(m.id) !== -1;
      var mesma = m.id === atual;
      return '<div class="menuitem' + (aberto ? " aberto" : "") + (mesma ? " atual" : "") + '" data-id="' + m.id + '">' +
        '<div class="MenuButton" role="button" tabindex="0" aria-expanded="' + aberto + '" data-pagina="' + m.pagina + '">' +
          '<div class="Button"></div>' +
          '<span class="Lights"><div class="light_lu"></div><div class="light_ld"></div><div class="light_ru"></div></span>' +
          '<div class="Icon"><img class="icone-menu" src="' + esc(m.icone) + '" alt=""></div>' +
          '<div class="Label">' + esc(m.rotulo) + "</div>" +
          '<div class="Extend"></div>' +
        "</div>" +
        '<div class="Submenu">' + m.sub.map(function (s) {
          // na própria página o link vira só "#âncora" (rola sem recarregar)
          var arq = s[1].split("#")[0], aqui = arq === arquivo();
          var href = aqui && s[1].indexOf("#") !== -1 ? s[1].slice(s[1].indexOf("#")) : s[1];
          return '<a class="Submenuitem' + (aqui && s[1].indexOf("#") === -1 ? " ativo" : "") + (s[2] ? " destaque" : "") + '" href="' + esc(href) + '">' +
            '<div class="LeftChain"></div><div class="ActiveSubmenuItemIcon"></div>' +
            '<div class="SubmenuitemLabel">' + (s[2] ? '<img class="sub-destaque-ico" src="' + esc(s[2]) + '" alt="" width="16" height="16">' : "") +
              esc(s[0]) + "</div>" +
            '<div class="RightChain"></div></a>';
        }).join("") + "</div></div>";
    }).join("");

    el.addEventListener("click", function (e) {
      var bt = e.target.closest(".MenuButton");
      if (!bt) return;
      var item = bt.parentNode;
      if (!item.classList.contains("atual")) {           // outra página: navega
        window.location.href = bt.getAttribute("data-pagina");
        return;
      }
      var aberto = !item.classList.contains("aberto");   // página atual: abre/fecha
      item.classList.toggle("aberto", aberto);
      bt.setAttribute("aria-expanded", aberto);
      guardar([].map.call(el.querySelectorAll(".menuitem.aberto"), function (m) { return m.getAttribute("data-id"); }));
    });
    el.addEventListener("keydown", function (e) {
      var bt = e.target.closest(".MenuButton");
      if (bt && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); bt.click(); }
    });
    // destaca o item do submenu da seção atual
    function marcar() {
      var h = location.hash;
      el.querySelectorAll(".Submenuitem").forEach(function (a) {
        var hr = a.getAttribute("href");
        if (hr.indexOf("#") === -1) return;                // link de página inteira: marcado no render
        a.classList.toggle("ativo", !!h && hr.slice(hr.indexOf("#")) === h);
      });
    }
    window.addEventListener("hashchange", marcar);
    marcar();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
  else render();
})();
