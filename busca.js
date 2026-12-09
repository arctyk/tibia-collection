/* Barra de busca de cada página (Bosstiary, Bestiary, Outfits, Mounts, Charms, Itens de Task e Map).
   O HTML da página traz a barra (#BuscaBarra, com o <input id="busca"> que o script da página já usa) e diz onde ela
   fica: data-dentro="seletor" (primeira coisa dentro desse elemento) ou data-antes="seletor" (logo antes dele).
   As páginas desenham o conteúdo pelo JavaScript e às vezes redesenham tudo: a barra é recolocada no lugar sempre
   que some, sempre o mesmo elemento (o texto digitado, o foco e os eventos continuam). Se o lugar não existe na
   página (ex.: Bounty Talisman na aba Progresso), a barra fica escondida. */
(function () {
  "use strict";

  var barra = document.getElementById("BuscaBarra");
  if (!barra) return;
  var dentro = barra.getAttribute("data-dentro"), antes = barra.getAttribute("data-antes");
  var input = barra.querySelector("input");
  var perdeuEm = -1e9;

  // lembra o foco e o cursor: se a página redesenhar o lugar da barra enquanto a pessoa digita, volta tudo como estava.
  // Quando a página apaga a barra (innerHTML), o navegador tira o foco dela sem mandar para outro lugar
  // (relatedTarget vazio); um clique em outro botão ou campo manda o foco para ele, e aí a barra não pega de volta.
  input.addEventListener("blur", function (e) { perdeuEm = e.relatedTarget ? -1e9 : performance.now(); });

  function colocar(registros) {
    var alvo = document.querySelector(dentro || antes);
    if (!alvo) {
      if (!barra.hidden) barra.hidden = true;
      return;
    }
    var cursor = [input.value.length, input.value.length];
    try { if (input.selectionStart != null) cursor = [input.selectionStart, input.selectionEnd]; } catch (e) { /* tipo sem seleção */ }
    // a página tirou a barra (ou um quadro que a contém) do lugar: apagou e redesenhou, ou só mudou de lugar
    var saiu = (registros || []).some(function (r) {
      return Array.prototype.some.call(r.removedNodes, function (n) { return n === barra || (n.contains && n.contains(barra)); });
    });
    var noLugar = dentro ? alvo.firstElementChild === barra : alvo.previousElementSibling === barra;
    if (!noLugar) {
      if (dentro) alvo.insertBefore(barra, alvo.firstChild);
      else alvo.parentNode.insertBefore(barra, alvo);
      saiu = true;
    }
    var ativo = document.activeElement;
    if (saiu && performance.now() - perdeuEm < 150 && (!ativo || ativo === document.body)) {
      input.focus();
      try { input.setSelectionRange(cursor[0], cursor[1]); } catch (e) { /* tipo sem seleção */ }
    }
    if (barra.hidden) barra.hidden = false;
  }

  var raiz = document.getElementById("ContentColumn") || document.body;
  new MutationObserver(colocar).observe(raiz, { childList: true, subtree: true });
  colocar();
})();
