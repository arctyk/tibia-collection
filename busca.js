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
  var perdeuEm = -1e9, focada = false;
  var cursor = [0, 0];

  // lembra o foco e o cursor: se a página redesenhar o lugar da barra enquanto a pessoa digita, volta tudo como estava.
  // Quando a página apaga a barra (innerHTML), o navegador tira o foco dela sem mandar para outro lugar.
  // Alguns navegadores avisam com um "blur" de relatedTarget vazio; outros não avisam nada:
  // por isso "focada" só vira false num blur de verdade, e a barra pega o foco de volta nos dois casos.
  // Um clique em outro botão ou campo manda o foco para ele, e aí a barra não pega de volta.
  function lembrarCursor() {
    try { if (input.selectionStart != null) cursor = [input.selectionStart, input.selectionEnd]; } catch (e) { /* tipo sem seleção */ }
  }
  input.addEventListener("focus", function () { focada = true; });
  input.addEventListener("blur", function (e) {
    if (!input.isConnected) return;   // saiu porque a página tirou a barra do lugar: continua "focada"
    focada = false;
    perdeuEm = e.relatedTarget ? -1e9 : performance.now();
  });
  // na fase de captura do document: roda antes do script da página redesenhar (e tirar a barra do lugar)
  ["input", "keyup", "click", "select"].forEach(function (t) {
    document.addEventListener(t, function (e) { if (e.target === input) lembrarCursor(); }, true);
  });

  function colocar(registros) {
    var alvo = document.querySelector(dentro || antes);
    if (!alvo) {
      if (!barra.hidden) barra.hidden = true;
      return;
    }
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
    if (saiu && (focada || performance.now() - perdeuEm < 150) && (!ativo || ativo === document.body) && input.isConnected) {
      input.focus({ preventScroll: true });
      try { input.setSelectionRange(cursor[0], cursor[1]); } catch (e) { /* tipo sem seleção */ }
    }
    if (barra.hidden) barra.hidden = false;
  }

  var raiz = document.getElementById("ContentColumn") || document.body;
  new MutationObserver(colocar).observe(raiz, { childList: true, subtree: true });
  colocar();
})();
