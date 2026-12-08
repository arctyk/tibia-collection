/* Personagens: cada personagem tem as próprias marcações (Bosstiary, Bestiary, Outfits, Mounts, Rotações).
   As marcações do personagem ativo ficam nas chaves de sempre do localStorage, então as páginas não precisam
   saber de personagens. Os outros ficam guardados em "personagemDados:<id>". Trocar de personagem guarda as
   chaves do atual, carrega as do escolhido e recarrega a página.
   O quadro fica no topo do conteúdo (logo abaixo da barra vermelha), com os dados do tibia.com pela API pública
   do TibiaData (api.tibiadata.com). */
(function () {
  "use strict";

  var CHAVE = "personagens", PREFIXO = "personagemDados:";
  // chaves que pertencem ao personagem (as demais, como ordem de listas e menus abertos, valem para todos)
  var DO_PERSONAGEM = /^(bestiarioCompletos|bestiarioKills|bestiarioSoulCores|bestiarioWardens|bosstiaryKills|bosstiaryNiveis|outfitsTenho|outfitGenero|montariasTenho|rotacaoListas|rotacaoLista|rotacaoHistorico|rotacaoCronometro|rotacaoEscolhida|mapaMinhas|calcPersonagem|bountyTalisma|charms|expansoes|personagemFicha|personagemExp)$/;
  var API = "https://api.tibiadata.com/v4/character/";
  var VALIDADE = 30 * 60 * 1000;   // busca de novo os dados do personagem depois de 30 minutos

  var coluna = document.getElementById("ContentColumn");
  if (!coluna) return;

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function dois(n) { return (n < 10 ? "0" : "") + n; }
  function dataHora(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "—";
    return dois(d.getDate()) + "/" + dois(d.getMonth() + 1) + "/" + d.getFullYear() + " " + dois(d.getHours()) + ":" + dois(d.getMinutes());
  }
  function haQuanto(ms) {
    var m = Math.round((Date.now() - ms) / 60000);
    if (m < 1) return "agora";
    if (m < 60) return "há " + m + " min";
    var h = Math.round(m / 60);
    return h < 24 ? "há " + h + "h" : "há " + Math.round(h / 24) + " dias";
  }

  // ---------- armazenamento ----------
  function estado() {
    try { var e = JSON.parse(localStorage.getItem(CHAVE)); if (e && Array.isArray(e.lista)) return e; } catch (x) { /* inválido */ }
    return { ativo: null, lista: [] };
  }
  function salvarEstado(e) { try { localStorage.setItem(CHAVE, JSON.stringify(e)); } catch (x) { /* sem armazenamento */ } }
  function chavesDoAtivo() {
    var l = [];
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (DO_PERSONAGEM.test(k)) l.push(k); }
    return l;
  }
  function guardarAtivo(e) {
    if (!e.ativo) return;
    var d = {};
    chavesDoAtivo().forEach(function (k) { d[k] = localStorage.getItem(k); });
    localStorage.setItem(PREFIXO + e.ativo, JSON.stringify(d));
  }
  function carregar(id) {
    chavesDoAtivo().forEach(function (k) { localStorage.removeItem(k); });
    var d = {};
    try { d = JSON.parse(localStorage.getItem(PREFIXO + id)) || {}; } catch (x) { /* vazio */ }
    Object.keys(d).forEach(function (k) { if (DO_PERSONAGEM.test(k) && typeof d[k] === "string") localStorage.setItem(k, d[k]); });
    localStorage.removeItem(PREFIXO + id);   // o ativo vive nas chaves normais
  }
  function trocar(id) {
    var e = estado();
    if (id === e.ativo) return;
    try {
      guardarAtivo(e);
      carregar(id);
      e.ativo = id;
      salvarEstado(e);
      var novo = e.lista.filter(function (x) { return x.id === id; })[0];
      if (novo && localStorage.getItem("outfitGenero") == null) generoPeloSexo(novo.info);
    } catch (x) {
      window.alert("Não foi possível trocar de personagem: o armazenamento do navegador recusou os dados.");
      return;
    }
    location.reload();
  }

  // ---------- dados do tibia.com (TibiaData) ----------
  function buscar(nome) {
    return fetch(API + encodeURIComponent(nome.trim())).then(function (r) {
      // 502/503: o TibiaData não conseguiu ler o tibia.com (manutenção, server save, atualização do jogo)
      if (!r.ok && r.status !== 404) throw new Error("http-" + r.status);
      return r.json();
    }).then(function (j) {
      var c = j && j.character && j.character.character;
      if (!c || !c.name) throw new Error("nao-encontrado");
      var info = {
        nome: c.name, level: c.level, vocacao: c.vocation, mundo: c.world, residencia: c.residence, sexo: c.sex,
        titulo: c.title && c.title !== "None" ? c.title : "", achievements: c.achievement_points,
        guild: c.guild && c.guild.name ? c.guild.name + (c.guild.rank ? " (" + c.guild.rank + ")" : "") : "",
        conta: c.account_status, ultimoLogin: c.last_login || "", casada: c.married_to || "",
        mortes: (j.character.deaths || []).length
      };
      return info;
    });
  }
  function textoErro(err) {
    var m = String(err && err.message || "");
    if (m === "nao-encontrado") return "Personagem não encontrado no tibia.com.";
    // tibia.com fora do ar (manutenção, server save, atualização), sem internet ou API bloqueada:
    // o site tenta de novo ao abrir a página, e o botão Atualizar tenta na hora
    return "Não foi possível atualizar.";
  }
  // a página de Outfits mostra o gênero do sexo do personagem
  function generoPeloSexo(info) {
    if (!info || !info.sexo) return;
    try { localStorage.setItem("outfitGenero", JSON.stringify(info.sexo === "female" ? "f" : "m")); } catch (x) { /* sem armazenamento */ }
  }
  // mensagens gravadas por versões antigas eram longas: mostra só a versão curta
  function erroCurto(t) { return /não encontrado/i.test(t || "") ? t : "Não foi possível atualizar."; }
  function atualizarInfo(id, forcar) {
    var e = estado(), p = e.lista.filter(function (x) { return x.id === id; })[0];
    if (!p || (!forcar && p.buscado && Date.now() - p.buscado < VALIDADE && !p.erro)) return;
    if (!forcar && p.erro && p.tentado && Date.now() - p.tentado < 2 * 60 * 1000) return;
    p.tentado = Date.now();
    salvarEstado(e);
    carregando = true;
    desenhar();
    buscar(p.nome).then(function (info) {
      var e2 = estado();
      e2.lista.forEach(function (x) { if (x.id === id) { x.info = info; x.nome = info.nome; x.buscado = Date.now(); x.erro = ""; } });
      salvarEstado(e2);
      if (id === e2.ativo) generoPeloSexo(info);
    }).catch(function (err) {
      var e2 = estado();
      e2.lista.forEach(function (x) {
        if (x.id === id) x.erro = textoErro(err);
      });
      salvarEstado(e2);
    }).then(function () { carregando = false; desenhar(); });
  }

  // ---------- quadro ----------
  var adicionando = false, carregando = false, mensagem = "", menuAberto = false;
  var box = document.createElement("div");
  box.className = "Box pg-box";
  box.id = "personagem";

  function caixa(extraTitulo, conteudo) {
    return '<div class="Corner-tl"></div><div class="Corner-tr"></div>' +
      '<div class="Border_1"></div><div class="BorderTitleText"><div class="Title">Personagem</div>' + extraTitulo + "</div>" +
      '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' + conteudo + "</div></div></div>" +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div>';
  }
  function formulario(primeiro) {
    return '<span class="pg-form"><input id="pg-nome" maxlength="30" placeholder="Nome do personagem" autocomplete="off" aria-label="Nome do personagem">' +
      '<button type="button" class="botao-sec" id="pg-ok">Adicionar</button>' +
      (primeiro ? "" : '<button type="button" class="botao-sec" id="pg-cancelar">Cancelar</button>') + "</span>";
  }
  // seleção de personagem na barra verde: a setinha abre a lista e, separado dela, o "+ Personagem"
  function seletor(e, ativo) {
    if (!e.lista.length) return "";
    return '<div class="pg-sel">' +
      '<button type="button" class="pg-sel-bt" id="pg-sel" aria-haspopup="true" aria-expanded="' + menuAberto + '" title="Trocar de personagem">' +
        '<span class="pg-sel-nome">' + esc(ativo ? ativo.nome : "Escolher") + '</span><span class="pg-sel-seta"></span></button>' +
      (menuAberto ? '<div class="pg-menu"><ul class="pg-menu-lista" role="menu">' + e.lista.map(function (p) {
          var at = p.id === e.ativo;
          return '<li><button type="button" role="menuitem" class="pg-menu-it' + (at ? " ativo" : "") + '" data-id="' + esc(p.id) + '">' +
            '<span class="pg-menu-ck">' + (at ? "✓" : "") + "</span><b>" + esc(p.nome) + "</b>" +
            (p.info ? "<small>" + esc(p.info.level + " · " + p.info.vocacao) + "</small>" : "") + "</button></li>";
        }).join("") + "</ul>" +
        '<button type="button" class="botao-sec pg-novo" id="pg-adicionar">+ Personagem</button></div>' : "") +
    "</div>";
  }
  // outfit do personagem: escolhido pelo usuário; sem escolha, o Citizen do sexo dele
  function generoDe(p) { return p && p.info && p.info.sexo === "female" ? "f" : "m"; }
  function imgOutfit(p) { return (p.outfit && p.outfit.img) || "img/outfits-frente/citizen-" + generoDe(p) + ".png"; }
  // sprites pequenos ficam em 2x (sempre em escala inteira, para não borrar)
  // tamanho original do sprite, sempre em pixels inteiros da tela (na escala 150% do Windows, 2 pixels por
  // pixel do sprite; sem isso o navegador estica 1,5x e o desenho borra)
  var ESCALA = "var d=window.devicePixelRatio||1,k=Math.max(1,Math.round(d))/d;" +
    "this.style.width=this.naturalWidth*k+'px';this.style.height=this.naturalHeight*k+'px'";
  function linha(rotulo, valor) {
    return "<li><b>" + rotulo + ":</b><span>" + (valor === "" || valor == null ? "—" : valor) + "</span></li>";
  }
  function cartao(p) {
    var i = p.info || {}, sexo = i.sexo === "female" ? "Feminino" : i.sexo === "male" ? "Masculino" : "";
    return '<div class="pg-cartao">' +
      '<button type="button" class="pg-outfit" id="pg-outfit" title="Montar o visual do personagem no Outfitter">' +
        (p.visual ? '<canvas class="pg-canvas" width="64" height="64" aria-label="' + esc(p.visual.outfit || "") + '"></canvas>'
          : '<img src="' + esc(imgOutfit(p)) + '" alt="' + esc(p.outfit ? p.outfit.nome : "Citizen") + '" onload="' + ESCALA + '">') +
        '<span class="pg-outfit-dica">Outfitter</span></button>' +
      '<div class="pg-dados"><div class="pg-nome">' + esc(p.nome) + (i.titulo ? " <small>" + esc(i.titulo) + "</small>" : "") + "</div>" +
        (p.info ? '<ul class="pg-linhas">' +
          linha("Vocação", esc(i.vocacao)) + linha("Level", esc(i.level)) + linha("Sexo", sexo) +
          linha("Mundo", esc(i.mundo)) + linha("Guild", esc(i.guild)) + linha("Achievement points", esc(i.achievements)) + "</ul>"
          : '<p class="pg-sem">' + (p.erro ? esc(erroCurto(p.erro)) : carregando ? "Buscando os dados no tibia.com…" : "Sem dados do tibia.com ainda.") + "</p>") +
      "</div></div>";
  }
  function desenhar() {
    var e = estado(), ativo = e.lista.filter(function (x) { return x.id === e.ativo; })[0];
    var html = "";
    if (!e.lista.length) {
      html = '<div class="pg-vazio"><p>Cadastre seus personagens para acompanhar as coleções de cada um separadamente. ' +
        "As marcações que já estão neste navegador ficam com o primeiro personagem que você cadastrar.</p>" + formulario(true) + "</div>";
    } else {
      if (adicionando) html += '<div class="pg-add"><b>Novo personagem:</b> ' + formulario(false) + "</div>";
      if (ativo) html += cartao(ativo) +
        '<div class="pg-rodape"><span>Dados do tibia.com pela API do TibiaData' +
          (ativo.buscado ? " · atualizados " + haQuanto(ativo.buscado) : "") +
          (ativo.info && ativo.erro ? '<br><b class="pg-erro">' + esc(erroCurto(ativo.erro)) + "</b>" : "") + "</span>" +
          '<button type="button" class="botao-sec" id="pg-atualizar"' + (carregando ? " disabled" : "") + ">" + (carregando ? "Buscando…" : "Atualizar") + "</button>" +
          '<button type="button" class="botao-sec" id="pg-remover">Remover personagem</button></div>';
    }
    if (mensagem) html += '<p class="pg-msg">' + esc(mensagem) + "</p>";
    box.innerHTML = caixa(seletor(e, ativo), html);
    posicionar();
    animarCartao(ativo);
  }

  // ---------- Outfitter (outfitter.js): monta o visual do personagem ----------
  function carregar_(src, global, cb) {
    if (window[global]) return cb();
    var s = document.createElement("script");
    s.src = src; s.onload = cb;
    s.onerror = function () { window.alert("Não foi possível carregar o Outfitter."); };
    document.head.appendChild(s);
  }
  function comOutfitter(cb) {
    carregar_("outfitter-lista.js", "OUTFITTER_LISTA", function () { carregar_("outfitter.js", "TCOutfitter", cb); });
  }
  function abrirOutfitter() {
    var e = estado(), p = e.lista.filter(function (x) { return x.id === e.ativo; })[0];
    if (!p) return;
    comOutfitter(function () {
      window.TCOutfitter.abrir({ personagem: p, visual: p.visual, aoAplicar: function (v) {
        var e2 = estado();
        e2.lista.forEach(function (x) { if (x.id === e2.ativo) x.visual = v; });
        salvarEstado(e2);
        desenhar();
      } });
    });
  }
  // quadrado do cartão: o visual montado no Outfitter, animado (sem nome e vida, que já estão no cartão)
  var pararCartao = null;
  function animarCartao(p) {
    if (pararCartao) { pararCartao(); pararCartao = null; }
    var c = box.querySelector(".pg-canvas");
    if (!c || !p || !p.visual) return;
    comOutfitter(function () {
      var v = JSON.parse(JSON.stringify(p.visual));
      v.nome = ""; v.vida = false;
      v.direcao = 2;              // fora do Outfitter o personagem fica sempre de frente; só a animação muda
      c.onresize = function () { window.TCOutfitter.escalar(c, 1); };
      c.onresize();
      pararCartao = window.TCOutfitter.animar(c, v, { recortar: true });
    });
  }
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && menuAberto) { menuAberto = false; desenhar(); }
  });

  // fica logo acima da barra vermelha; as páginas redesenham o conteúdo, então ele é recolocado quando some
  // (só mexe no DOM quando está fora do lugar, para o observador não entrar em laço)
  function posicionar() {
    var primeira = null, boxes = coluna.querySelectorAll(".Box");
    for (var i = 0; i < boxes.length; i++) { if (boxes[i] !== box && !box.contains(boxes[i])) { primeira = boxes[i]; break; } }
    if (primeira && primeira.querySelector(".InfoBar")) {
      if (box.nextElementSibling !== primeira) primeira.parentNode.insertBefore(box, primeira);
    } else if (coluna.firstElementChild !== box) {
      coluna.insertBefore(box, coluna.firstChild);
    }
  }
  new MutationObserver(posicionar).observe(coluna, { childList: true, subtree: true });

  // ---------- ações ----------
  function adicionar() {
    var inp = document.getElementById("pg-nome"), nome = inp ? inp.value.trim() : "";
    if (!nome) { if (inp) inp.focus(); return; }
    var e = estado();
    if (e.lista.some(function (p) { return p.nome.toLowerCase() === nome.toLowerCase(); })) { mensagem = nome + " já está na lista."; desenhar(); return; }
    mensagem = "";
    carregando = true;
    desenhar();
    buscar(nome).then(function (info) { return { info: info }; }, function (err) { return { erro: err.message }; }).then(function (r) {
      carregando = false;
      if (r.erro === "nao-encontrado") { mensagem = "Não encontrei \"" + nome + "\" no tibia.com. Confira o nome."; desenhar(); return; }
      var e2 = estado(), id = "p" + Date.now().toString(36);
      var p = { id: id, nome: r.info ? r.info.nome : nome, info: r.info || null, buscado: r.info ? Date.now() : 0,
        erro: r.info ? "" : textoErro({ message: r.erro }) };
      e2.lista.push(p);
      adicionando = false;
      if (!e2.ativo) {                // primeiro personagem: fica com as marcações que já existem
        e2.ativo = id;
        salvarEstado(e2);
        generoPeloSexo(r.info);
        mensagem = "As marcações que já existiam ficaram com " + p.nome + ".";
        desenhar();
        if (window.TCStats) window.TCStats.atualizar();
      } else {
        salvarEstado(e2);
        trocar(id);                   // personagem novo começa sem marcações
      }
    });
  }
  function remover() {
    var e = estado(), p = e.lista.filter(function (x) { return x.id === e.ativo; })[0];
    if (!p) return;
    if (!window.confirm("Remover " + p.nome + " e apagar todas as marcações dele neste navegador (Bosstiary, Bestiary, Outfits, Mounts e Rotações)?\n\nIsso não pode ser desfeito. Se quiser guardar, use Exportar antes.")) return;
    chavesDoAtivo().forEach(function (k) { localStorage.removeItem(k); });
    e.lista = e.lista.filter(function (x) { return x.id !== p.id; });
    var prox = e.lista[0];
    e.ativo = null;
    salvarEstado(e);
    if (prox) { carregar(prox.id); e.ativo = prox.id; salvarEstado(e); }
    location.reload();
  }

  box.addEventListener("click", function (ev) {
    var t = ev.target;
    if (t.closest("#pg-sel")) { menuAberto = !menuAberto; desenhar(); return; }
    var it = t.closest(".pg-menu-it");
    if (it) { menuAberto = false; if (!it.classList.contains("ativo")) return trocar(it.getAttribute("data-id")); desenhar(); return; }
    if (t.closest("#pg-adicionar")) { menuAberto = false; adicionando = true; mensagem = ""; desenhar(); var i = document.getElementById("pg-nome"); if (i) i.focus(); return; }
    if (t.closest("#pg-cancelar")) { adicionando = false; desenhar(); return; }
    if (t.closest("#pg-ok")) return adicionar();
    if (t.closest("#pg-outfit")) return abrirOutfitter();
    if (t.closest("#pg-atualizar")) return atualizarInfo(estado().ativo, true);
    if (t.closest("#pg-remover")) return remover();
  });
  // clique fora fecha a lista de personagens
  // (o clique que abre redesenha o quadro, então o alvo já saiu da página: esse não conta como "fora")
  document.addEventListener("click", function (ev) {
    if (menuAberto && ev.target.isConnected && !box.contains(ev.target)) { menuAberto = false; desenhar(); }
  });
  box.addEventListener("keydown", function (ev) {
    if (ev.target.id === "pg-nome" && ev.key === "Enter") { ev.preventDefault(); adicionar(); }
    if (ev.target.id === "pg-nome" && ev.key === "Escape" && estado().lista.length) { adicionando = false; desenhar(); }
  });
  // outra aba trocou de personagem: recarrega para não gravar as marcações no personagem errado
  var ativoInicial = estado().ativo;
  window.addEventListener("storage", function (ev) {
    if (ev.key === CHAVE || ev.key === null) {
      if (estado().ativo !== ativoInicial) location.reload(); else desenhar();
    }
  });

  window.TCPersonagens = { estado: estado, trocar: trocar };
  desenhar();
  if (ativoInicial) atualizarInfo(ativoInicial, false);
})();
