/* Personagens: cada personagem tem as próprias marcações (Bosstiary, Bestiary, Outfits, Mounts, Rotações).
   As marcações do personagem ativo ficam nas chaves de sempre do localStorage, então as páginas não precisam
   saber de personagens. Os outros ficam guardados em "personagemDados:<id>". Trocar de personagem guarda as
   chaves do atual, carrega as do escolhido e recarrega a página.
   O personagem ativo aparece num pedestal na coluna da esquerda (logo abaixo da logo), com os botões para trocar e
   adicionar; a ficha completa fica em My Character. Dados do tibia.com pela API pública do TibiaData (api.tibiadata.com). */
(function () {
  "use strict";

  var CHAVE = "personagens", PREFIXO = "personagemDados:";
  // chaves que pertencem ao personagem (as demais, como ordem de listas e menus abertos, valem para todos)
  var DO_PERSONAGEM = /^(bestiarioCompletos|bestiarioKills|bestiarioSoulCores|bestiarioWardens|bosstiaryKills|bosstiaryNiveis|outfitsTenho|outfitGenero|montariasTenho|rotacaoListas|rotacaoLista|rotacaoHistorico|rotacaoCronometro|rotacaoEscolhida|mapaMinhas|calcPersonagem|bountyTalisma|charms|expansoes|personagemFicha|personagemExp|personagemEventos|equipTenho|equipCopias|equipStash|equipVestido|equipSelecao|equipPrecos|equipTC)$/;
  var API = "https://api.tibiadata.com/v4/character/";
  var VALIDADE = 30 * 60 * 1000;   // busca de novo os dados do personagem depois de 30 minutos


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

  // ---------- painel da coluna da esquerda: o personagem no pedestal ----------
  // Fica no lugar onde era a caixa de busca (logo abaixo da logo, antes do menu): o visual montado no Outfitter,
  // parado e de frente, com o nome em cima como no jogo. Embaixo, os botões para trocar de personagem e adicionar um novo.
  var adicionando = false, carregando = false, mensagem = "", menuAberto = false;
  var box = document.createElement("div");
  box.className = "SmallMenuBox";
  box.id = "PersonagemBox";

  function colocarCaixa() {
    var col = document.getElementById("MenuColumn"), logo = document.getElementById("LeftArtwork");
    if (!col || box.parentNode) return;
    if (logo && logo.parentNode === col) col.insertBefore(box, logo.nextSibling);
    else col.insertBefore(box, col.firstChild);
  }
  function formulario(primeiro) {
    return '<div class="pd-form"><input id="pg-nome" maxlength="30" placeholder="Nome do personagem" autocomplete="off" aria-label="Nome do personagem">' +
      '<div class="pd-botoes"><button type="button" class="botao-sec" id="pg-ok"' + (carregando ? " disabled" : "") + ">" + (carregando ? "Buscando…" : "Adicionar") + "</button>" +
      (primeiro ? "" : '<button type="button" class="botao-sec" id="pg-cancelar">Cancelar</button>') + "</div></div>";
  }
  function listaPersonagens(e) {
    return '<ul class="pd-lista" role="menu">' + e.lista.map(function (p) {
      var at = p.id === e.ativo;
      return '<li><button type="button" role="menuitem" class="pg-menu-it' + (at ? " ativo" : "") + '" data-id="' + esc(p.id) + '">' +
        '<span class="pg-menu-ck">' + (at ? "✓" : "") + "</span><span class=\"pd-lista-txt\"><b>" + esc(p.nome) + "</b>" +
        (p.info ? "<small>" + esc(p.info.level + " · " + p.info.vocacao) + "</small>" : "") + "</span></button></li>";
    }).join("") + "</ul>";
  }
  // outfit do personagem: o visual montado no Outfitter; sem visual, o Citizen do sexo dele
  function generoDe(p) { return p && p.info && p.info.sexo === "female" ? "f" : "m"; }
  function visualDe(p) {
    var v = p.visual ? JSON.parse(JSON.stringify(p.visual)) : { genero: generoDe(p), outfit: "Citizen", a1: false, a2: false, cores: [78, 69, 58, 76], montaria: "", mcores: [0, 0, 0, 0] };
    v.nome = ""; v.vida = false;   // o nome fica em HTML em cima do sprite (nítido em qualquer escala de tela)
    v.direcao = 2;                 // de frente
    v.animar = false;              // parado
    return v;
  }
  function desenhar() {
    colocarCaixa();
    var e = estado(), ativo = e.lista.filter(function (x) { return x.id === e.ativo; })[0];
    var palco = (ativo ? "" : '<p class="pd-sem">Nenhum personagem</p>') + '<div class="pd-palco">' +
      (ativo ? '<button type="button" class="pd-personagem" id="pg-outfit" title="' + esc(ativo.nome) + ': clique para montar o visual no Outfitter">' +
        '<canvas class="pd-canvas" width="64" height="64"></canvas><span class="pd-nome">' + esc(ativo.nome) + "</span></button>" : "") +
      '<div class="pd-pedestal" aria-hidden="true"></div></div>';
    var baixo;
    if (!e.lista.length) baixo = formulario(true);
    else if (adicionando) baixo = formulario(false);
    else baixo = "";   // Trocar, + Novo e Remover ficam na barra vermelha da página My Character
    // só o pedestal e os botões, sem moldura (barras douradas e correntes) em volta
    box.innerHTML = '<div class="SmallBoxButtonContainer pd-caixa">' + palco + baixo +
        (mensagem ? '<p class="pd-msg">' + esc(mensagem) + "</p>" : "") + "</div>";
    desenharPersonagem(ativo);
  }

  // ---------- Outfitter (outfitter.js): monta o visual do personagem ----------
  function carregar_(src, global, cb) {
    if (window[global]) return cb();
    var s = document.createElement("script");
    s.src = src; s.onload = cb;
    s.onerror = function () { /* sem Outfitter: o pedestal fica sem o sprite */ };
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
  // o sprite no pedestal: um quadro só (sem animação), em dobro (2 é escala inteira tanto em 100% quanto em 150%:
  // os pixels ficam todos do mesmo tamanho). Os pés ficam no centro da frente do bloco, para qualquer outfit ou
  // montaria: a linha dos pés é a parte de baixo do desenho e o centro deles é o meio das linhas mais baixas
  // (os sprites do Tibia são inclinados, com a cabeça para a esquerda, então o meio do desenho não serve).
  // O nome fica onde o jogo põe: centrado no quadrado do personagem (TCOutfitter.CENTRO) e logo acima da linha
  // y = 30 do quadro (onde começaria a barra de vida), na mesma escala do sprite, com o texto no tamanho normal.
  var PE_X = 64, PE_Y = 70;     // centro da frente do bloco e a linha dos pés, em px dentro de pedestal-personagem.png
  var ESCALA = 2;
  var pararSprite = null;
  // meio (x, no quadro) dos pixels das 5 linhas mais baixas do desenho
  function centroDosPes(q, a) {
    try {
      var y0 = Math.max(a.y, a.y + a.h - 5), d = q.getContext("2d").getImageData(0, y0, q.width, a.y + a.h - y0).data;
      var min = 1e9, max = -1;
      for (var i = 3, j = 0; i < d.length; i += 4, j++) {
        if (d[i] < 128) continue;
        var x = j % q.width;
        if (x < min) min = x;
        if (x > max) max = x;
      }
      if (max >= 0) return (min + max + 1) / 2;
    } catch (e) { /* sem acesso aos pixels */ }
    return (window.TCOutfitter && window.TCOutfitter.CENTRO) || 48;
  }
  function desenharPersonagem(p) {
    if (pararSprite) { pararSprite(); pararSprite = null; }
    var c = box.querySelector(".pd-canvas");
    if (!c || !p) return;
    var palco = box.querySelector(".pd-palco"), nome = box.querySelector(".pd-nome");
    comOutfitter(function () {
      var T = window.TCOutfitter;
      c.onresize = function () { c.style.width = c.width * ESCALA + "px"; c.style.height = c.height * ESCALA + "px"; };
      pararSprite = T.animar(c, visualDe(p), { parado: true, info: function (a, q) {
        if (!a) a = { x: 0, y: 0, w: 64, h: 64 };
        var meioPes = centroDosPes(q, a);
        var pes = (a.y + a.h) * ESCALA, topoCanvas = PE_Y - pes, esq = PE_X - Math.round(meioPes * ESCALA);
        var topoNome = topoCanvas + 30 * ESCALA - 15;          // em relação ao topo do pedestal
        var folga = Math.max(4, -topoNome);                   // espaço em cima do pedestal para o personagem e o nome
        palco.style.paddingTop = folga + "px";
        c.style.left = esq + "px";
        c.style.top = folga + topoCanvas + "px";
        nome.style.left = esq + (T.CENTRO || 48) * ESCALA + "px";
        nome.style.top = folga + topoNome + "px";
      } });
    });
  }
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && menuAberto) { menuAberto = false; desenhar(); }
  });

  // ---------- ações ----------
  // busca o nome no tibia.com e cadastra; aoFim(msg) só é chamado quando não deu (a página recarrega quando dá)
  function adicionarNome(nome, aoFim) {
    nome = (nome || "").trim();
    if (!nome) return aoFim("");
    var e = estado();
    if (e.lista.some(function (p) { return p.nome.toLowerCase() === nome.toLowerCase(); })) return aoFim(nome + " já está na lista.");
    buscar(nome).then(function (info) { return { info: info }; }, function (err) { return { erro: err.message }; }).then(function (r) {
      if (r.erro === "nao-encontrado") return aoFim("Não encontrei \"" + nome + "\" no tibia.com. Confira o nome.");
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
        if (document.body.getAttribute("data-pagina") === "personagem") location.reload();
        aoFim(null);
      } else {
        salvarEstado(e2);
        trocar(id);                   // personagem novo começa sem marcações
      }
    });
  }
  // formulário embaixo do pedestal (só quando ainda não há personagem)
  function adicionar() {
    var inp = document.getElementById("pg-nome"), nome = inp ? inp.value.trim() : "";
    if (!nome) { if (inp) inp.focus(); return; }
    mensagem = ""; carregando = true; desenhar();
    var i2 = document.getElementById("pg-nome");
    if (i2) i2.value = nome;
    adicionarNome(nome, function (msg) {
      carregando = false;
      if (msg !== null) { mensagem = msg || ""; desenhar(); }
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
    if (t.closest("#pg-cancelar")) { adicionando = false; mensagem = ""; desenhar(); return; }
    if (t.closest("#pg-ok")) return adicionar();
    if (t.closest("#pg-outfit")) return abrirOutfitter();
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

  // a página My Character usa: atualizar os dados, remover o personagem e abrir o Outfitter
  // + Novo (da barra vermelha): abre o campo de nome embaixo do pedestal
  function novo() {
    adicionando = true; mensagem = ""; desenhar();
    var i = document.getElementById("pg-nome");
    if (i) { i.focus(); box.scrollIntoView({ block: "nearest" }); }
  }
  window.TCPersonagens = { estado: estado, trocar: trocar, remover: remover, abrirOutfitter: abrirOutfitter, novo: novo, adicionarNome: adicionarNome,
    atualizar: function () { atualizarInfo(estado().ativo, true); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", desenhar);
  else desenhar();
  if (ativoInicial) atualizarInfo(ativoInicial, false);
})();
