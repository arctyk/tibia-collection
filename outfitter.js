/* Outfitter: monta o personagem com outfit, addons, cores, montaria, direção e animação, a partir das folhas de
   sprites do Outfiter da TibiaWiki em inglês (baixadas por coletar_outfitter.py para img/outfitter/).

   Organização de uma folha de outfit (quadros de 64x64):
     colunas: direção * 2 = desenho, direção * 2 + 1 = máscara de cor (amarelo/vermelho/verde/azul = cabeça/tronco/
              pernas/pés); direções 0 = norte, 1 = leste, 2 = sul, 3 = oeste
     linhas:  para cada quadro da animação (primeiro os parados, depois os andando): corpo, addon 1, addon 2, e o
              mesmo montado. Outfits sem addons ou que não montam têm menos linhas.
   Fundo magenta (255, 0, 255) = transparente.

   Uso:  TCOutfitter.abrir({ personagem, visual, aoAplicar })   janela de edição
         TCOutfitter.animar(canvas, visual)                     desenha (e anima) num canvas; devolve função p/ parar
   visual = { genero: "m"|"f", outfit, a1, a2, cores: [cabeça, tronco, pernas, pés], montaria, mcores: [4],
              direcao, animar, nome, vida } */
(function () {
  "use strict";

  var L = window.OUTFITTER_LISTA || { male: {}, female: {}, mount: {} };
  var META = window.OUTFITTER_META || { cores: [] };
  var CORES = META.cores;
  var T = 64;                 // tamanho de um quadro
  var PASSO = 110;            // ms por quadro andando
  var PASSO_PARADO = 220;     // ms por quadro das animações paradas

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function meta(tabela, nome) {
    var t = META[tabela] || {};
    return t[nome] || t[nome + " Outfit"] || t[nome + " (Mount)"] || t["The " + nome] || 0;
  }
  function arqOutfit(v) { return (L[v.genero === "f" ? "female" : "male"] || {})[v.outfit] || null; }
  function arqMontaria(nome) { return (L.mount || {})[nome] || null; }

  // ---------- folhas: carregadas uma vez, guardadas como pixels ----------
  var folhas = {};
  function folha(src) {
    if (!src) return Promise.resolve(null);
    if (!folhas[src]) {
      folhas[src] = new Promise(function (ok) {
        var img = new Image();
        img.onload = function () {
          var c = document.createElement("canvas");
          c.width = img.naturalWidth; c.height = img.naturalHeight;
          var ctx = c.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0);
          ok({ ctx: ctx, w: c.width, h: c.height });
        };
        img.onerror = function () { ok(null); };
        img.src = src;
      });
    }
    return folhas[src];
  }

  // ---------- pixels ----------
  function pedaco(f, x, y, quebrada) {
    // folhas altas demais vêm quebradas em blocos de 64 linhas, um ao lado do outro
    if (quebrada && y >= 64) { x = Math.floor(y / 64) * 8 + x; y = y - 64 * Math.floor(y / 64); }
    if ((x + 1) * T > f.w || (y + 1) * T > f.h) return null;
    var d = f.ctx.getImageData(x * T, y * T, T, T), p = d.data;
    for (var i = 0; i < p.length; i += 4) if (p[i] === 255 && p[i + 1] === 0 && p[i + 2] === 255) p[i + 3] = 0;
    return d;
  }
  // a máscara diz qual parte é de qual cor; a cor escolhida multiplica o desenho (que vem em tons de cinza)
  function colorir(img, mascara, cores) {
    if (!mascara) return img;
    var m = mascara.data, p = img.data;
    for (var i = 0; i < m.length; i += 4) {
      var r = m[i], g = m[i + 1], b = m[i + 2], c = null;
      if (r === 255 && g === 255 && b === 0) c = CORES[cores[0]];
      else if (r === 255 && g === 0 && b === 0) c = CORES[cores[1]];
      else if (r === 0 && g === 255 && b === 0) c = CORES[cores[2]];
      else if (r === 0 && g === 0 && b === 255) c = CORES[cores[3]];
      if (c) { p[i] = c[0] * p[i] / 255; p[i + 1] = c[1] * p[i + 1] / 255; p[i + 2] = c[2] * p[i + 2] / 255; }
    }
    return img;
  }
  function sobrepor(base, topo) {
    if (!base) return topo;
    if (!topo) return base;
    var b = base.data, t = topo.data;
    for (var i = 0; i < t.length; i += 4) if (t[i + 3]) { b[i] = t[i]; b[i + 1] = t[i + 1]; b[i + 2] = t[i + 2]; b[i + 3] = t[i + 3]; }
    return base;
  }

  // quantos quadros parados e andando tem cada folha
  function infoOutfit(v, f) {
    var semAddons = !!meta("semAddons", v.outfit), naoMonta = !!meta("naoMonta", v.outfit);
    var porQuadro = (semAddons ? 1 : 3) * (naoMonta ? 1 : 2);
    var quebrada = !!meta("altura4096", v.outfit);
    var linhas = quebrada ? (f.w / (8 * T)) * 64 : f.h / T;
    var parado = meta("parado", v.outfit) || 1;
    return { semAddons: semAddons, naoMonta: naoMonta, porQuadro: porQuadro, quebrada: quebrada,
      parado: parado, andando: Math.max(1, Math.floor(linhas / porQuadro) - parado) };
  }
  function infoMontaria(nome, f) {
    var cor = !!meta("montariaCor", nome), parado = meta("montariaParado", nome) || 1;
    return { cor: cor, parado: parado, andando: Math.max(1, f.h / T - parado) };
  }

  // um quadro do personagem (montaria por baixo, outfit e addons por cima)
  function quadro(v, fo, fm, n) {
    var dir = v.direcao == null ? 2 : v.direcao, res = null;
    if (fm) {
      var im = infoMontaria(v.montaria, fm), qm = v.animar ? im.parado + n % im.andando : n % im.parado;
      var mult = im.cor ? 2 : 1, base = pedaco(fm, dir * mult, qm, false);
      res = im.cor ? colorir(base, pedaco(fm, dir * mult + 1, qm, false), v.mcores || [0, 0, 0, 0]) : base;
    }
    if (fo) {
      var io = infoOutfit(v, fo), q = v.animar ? io.parado + n % io.andando : n % io.parado;
      if (meta("vaiVolta", v.outfit) && v.animar) { var k = n % (2 * io.andando - 2 || 1); q = io.parado + (k < io.andando ? k : 2 * io.andando - 2 - k); }
      var y0 = (fm && !io.naoMonta ? (io.semAddons ? 1 : 3) : 0) + q * io.porQuadro;
      var camadas = [true, !io.semAddons && v.a1, !io.semAddons && v.a2];
      camadas.forEach(function (usar, i) {
        if (!usar) return;
        var d = pedaco(fo, dir * 2, y0 + i, io.quebrada);
        if (d) res = sobrepor(res, colorir(d, pedaco(fo, dir * 2 + 1, y0 + i, io.quebrada), v.cores || [0, 0, 0, 0]));
      });
    }
    return res;
  }
  function totalQuadros(v, fo, fm) {
    var a = 1, b = 1;
    if (fo) { var io = infoOutfit(v, fo); a = v.animar ? io.andando : io.parado; }
    if (fm) { var im = infoMontaria(v.montaria, fm); b = v.animar ? im.andando : im.parado; }
    var m = a, n = b;                       // mínimo múltiplo comum: a animação fecha certinho
    while (n) { var t = m % n; m = n; n = t; }
    return Math.min(a * b / m, 64);
  }

  // ---------- nome e barra de vida (como em cima do personagem no jogo) ----------
  // Como no cliente do Tibia: a posição é fixa em relação ao quadrado do personagem (o de baixo à direita do quadro
  // de 64), não ao desenho. A barra começa 2px acima dele (y = 30 no quadro) e fica centrada nele (x = 48);
  // o nome fica logo acima da barra, no mesmo centro.
  var ALTURA_TOPO = 0;
  var BARRA_Y = 30;
  function desenharTopo(ctx, v, cx, topo) {
    if (v.vida) {
      ctx.fillStyle = "#000";
      ctx.fillRect(cx - 14, topo + BARRA_Y, 28, 4);
      ctx.fillStyle = "#00c000";
      ctx.fillRect(cx - 13, topo + BARRA_Y + 1, 26, 2);
    }
    if (v.nome) {
      ctx.font = "bold 10px Verdana, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#000";
      ctx.strokeText(v.nome, cx, topo + BARRA_Y - 2);
      ctx.fillStyle = "#00c000";
      ctx.fillText(v.nome, cx, topo + BARRA_Y - 2);
    }
  }
  var CENTRO = 48;            // centro do quadrado do personagem dentro do quadro de 64 (o de baixo à direita)
  function medidas(v) {
    var meio = 0;               // metade da largura do nome (ou da barra de vida)
    if (v.vida) meio = 15;
    if (v.nome) {
      var c = document.createElement("canvas").getContext("2d");
      c.font = "bold 10px Verdana, Arial, sans-serif";
      meio = Math.max(meio, Math.ceil(c.measureText(v.nome).width / 2) + 3);
    }
    // o nome fica centrado no personagem: o canvas cresce para os dois lados quando o nome é longo
    var cx = Math.max(CENTRO, meio), dx = cx - CENTRO;
    return { largura: Math.max(dx + T, cx + meio), altura: T + (v.nome || v.vida ? ALTURA_TOPO : 0), dx: dx, cx: cx };
  }
  // quadro completo num canvas próprio (personagem centrado + nome e vida em cima)
  function quadroCompleto(v, fo, fm, n) {
    var md = medidas(v), c = document.createElement("canvas");
    c.width = md.largura; c.height = md.altura;
    var ctx = c.getContext("2d"), topo = md.altura - T;
    var d = quadro(v, fo, fm, n);
    if (d) ctx.putImageData(d, md.dx, topo);
    if (v.nome || v.vida) desenharTopo(ctx, v, md.cx, topo);
    return c;
  }

  // desenha e anima num canvas da página; devolve uma função que para a animação
  // op.recortar: desenha só a área com desenho (somando todos os quadros), para o personagem ficar centrado
  function areaDesenho(qs) {
    var x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    qs.forEach(function (q) {
      var d = q.getContext("2d").getImageData(0, 0, q.width, q.height).data;
      for (var i = 3, j = 0; i < d.length; i += 4, j++) {
        if (!d[i]) continue;
        var x = j % q.width, y = (j - x) / q.width;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    });
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  function animar(canvas, v, op) {
    var parar = false, timer = null;
    op = op || {};
    Promise.all([folha(arqOutfit(v)), folha(v.montaria ? arqMontaria(v.montaria) : null)]).then(function (fs) {
      if (parar) return;
      // op.parado: só o primeiro quadro, sem animação
      var fo = fs[0], fm = fs[1], total = op.parado ? 1 : totalQuadros(v, fo, fm), n = 0, area = null, prontos = null;
      // op.info(area, quadro): onde fica o desenho dentro do primeiro quadro, e o próprio quadro (canvas)
      // (ex.: para achar os pés e pôr o nome logo acima da cabeça)
      if (op.info) { var q0 = quadroCompleto(v, fo, fm, 0); op.info(areaDesenho([q0]), q0); }
      if (op.recortar) {
        prontos = [];
        for (var i = 0; i < total; i++) prontos.push(quadroCompleto(v, fo, fm, i));
        area = areaDesenho(prontos);
      }
      function passo() {
        if (parar || !canvas.isConnected) return;
        var q = prontos ? prontos[n++ % total] : quadroCompleto(v, fo, fm, n++);
        if (area) {
          var r = document.createElement("canvas");
          r.width = area.w; r.height = area.h;
          r.getContext("2d").drawImage(q, -area.x, -area.y);
          q = r;
        }
        if (canvas.width !== q.width || canvas.height !== q.height) {
          canvas.width = q.width; canvas.height = q.height;
          if (canvas.onresize) canvas.onresize();
        }
        var ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(q, 0, 0);
        if (total > 1) timer = setTimeout(passo, v.animar ? PASSO : PASSO_PARADO);
      }
      passo();
    });
    return function () { parar = true; clearTimeout(timer); };
  }

  // ---------- GIF animado (codificador simples: paleta de até 255 cores + transparência) ----------
  function gif(quadros, atraso) {
    var w = quadros[0].width, h = quadros[0].height, paleta = [[0, 0, 0]], indice = {}, idx = [];
    quadros.forEach(function (c) {
      var p = c.getContext("2d").getImageData(0, 0, w, h).data, a = new Uint8Array(w * h);
      for (var i = 0, j = 0; i < p.length; i += 4, j++) {
        if (p[i + 3] < 128) { a[j] = 0; continue; }
        var r = p[i], g = p[i + 1], b = p[i + 2];
        if (paleta.length >= 256) { r &= 0xF0; g &= 0xF0; b &= 0xF0; }
        var k = (r << 16) | (g << 8) | b;
        if (indice[k] == null) {
          if (paleta.length < 256) { indice[k] = paleta.length; paleta.push([r, g, b]); }
          else { // paleta cheia: a cor mais próxima
            var melhor = 1, dist = 1e9;
            for (var q = 1; q < paleta.length; q++) {
              var dr = paleta[q][0] - r, dg = paleta[q][1] - g, db = paleta[q][2] - b, d = dr * dr + dg * dg + db * db;
              if (d < dist) { dist = d; melhor = q; }
            }
            indice[k] = melhor;
          }
        }
        a[j] = indice[k];
      }
      idx.push(a);
    });
    var out = [];
    function b1(x) { out.push(x & 255); }
    function b2(x) { b1(x); b1(x >> 8); }
    function texto(s) { for (var i = 0; i < s.length; i++) b1(s.charCodeAt(i)); }
    texto("GIF89a"); b2(w); b2(h); b1(0xF7); b1(0); b1(0);
    for (var i = 0; i < 256; i++) { var c = paleta[i] || [0, 0, 0]; b1(c[0]); b1(c[1]); b1(c[2]); }
    b1(0x21); b1(0xFF); b1(11); texto("NETSCAPE2.0"); b1(3); b1(1); b2(0); b1(0);
    idx.forEach(function (a) {
      b1(0x21); b1(0xF9); b1(4); b1(0x09); b2(Math.round(atraso / 10)); b1(0); b1(0);
      b1(0x2C); b2(0); b2(0); b2(w); b2(h); b1(0);
      lzw(a, 8).forEach(b1);
    });
    b1(0x3B);
    return new Blob([new Uint8Array(out)], { type: "image/gif" });
  }
  function lzw(dados, minimo) {
    var limpar = 1 << minimo, fim = limpar + 1, bits = minimo + 1, prox = fim + 1, dic = new Map();
    var saida = [], acc = 0, nAcc = 0;
    function emite(cod) {
      acc |= cod << nAcc; nAcc += bits;
      while (nAcc >= 8) { saida.push(acc & 255); acc >>= 8; nAcc -= 8; }
    }
    emite(limpar);
    var atual = dados[0];
    for (var i = 1; i < dados.length; i++) {
      var k = dados[i], chave = atual * 4096 + k;
      if (dic.has(chave)) { atual = dic.get(chave); continue; }
      emite(atual);
      if (prox < 4096) { dic.set(chave, prox++); if (prox > (1 << bits) && bits < 12) bits++; }
      else { emite(limpar); dic.clear(); bits = minimo + 1; prox = fim + 1; }
      atual = k;
    }
    emite(atual); emite(fim);
    if (nAcc > 0) saida.push(acc & 255);
    var blocos = [minimo];
    for (var j = 0; j < saida.length; j += 255) {
      var parte = saida.slice(j, j + 255);
      blocos.push(parte.length);
      for (var t = 0; t < parte.length; t++) blocos.push(parte[t]);
    }
    blocos.push(0);
    return blocos;
  }

  // ---------- janela do Outfitter ----------
  var PARTES = [["Head", 0], ["Primary", 1], ["Secondary", 2], ["Detail", 3]];
  var janela = null, estado = null, pararPrevia = null;

  function lerTenho(chave) { try { return JSON.parse(localStorage.getItem(chave)) || {}; } catch (e) { return {}; } }
  function carregarScript(src, global, cb) {
    if (window[global]) return cb();
    var s = document.createElement("script");
    s.src = src; s.onload = cb; s.onerror = cb;
    document.head.appendChild(s);
  }
  // imagem pronta (coletar_outfitter.py): de frente e parada, só com os addons que o personagem tem
  function imgPrevia(tipo, arq, v) {
    var slug = String(arq || "").split("/").pop().replace(/\.png$/, "");
    return "img/outfitter/previa/" + tipo + "/" + slug + (tipo === "mount" ? "" : "-" + (v || 0)) + ".png";
  }
  // outfits, addons e montarias que o personagem tem (marcados nas páginas de Outfits e Mounts)
  function disponiveis(genero) {
    var tenho = lerTenho("outfitsTenho"), monts = lerTenho("montariasTenho"), g = genero === "f" ? "female" : "male";
    var outfits = (window.OUTFITS || []).filter(function (o) {
      var base = o.tipo === "Basic" || o.tipo === "Premium" || (tenho[o.nome] && tenho[o.nome].o);
      return base && L[g][o.nome];
    }).map(function (o) {
      var t = tenho[o.nome] || {}, comAddons = o.comoAddons !== "sem addons";
      return { nome: o.nome, a1: comAddons && !!t.a1, a2: comAddons && !!t.a2,
        img: imgPrevia(g, L[g][o.nome], (comAddons && t.a1 ? 1 : 0) + (comAddons && t.a2 ? 2 : 0)) };
    }).sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    var montarias = (window.MONTARIAS || []).filter(function (m) { return monts[m.nome] && L.mount[m.nome]; })
      .map(function (m) { return { nome: m.nome, img: imgPrevia("mount", L.mount[m.nome]) }; })
      .sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    return { outfits: outfits, montarias: montarias };
  }

  function abrir(op) {
    carregarScript("outfits-dados.js", "OUTFITS", function () {
      carregarScript("montarias-dados.js", "MONTARIAS", function () { montarJanela(op); });
    });
  }
  function montarJanela(op) {
    var p = op.personagem, genero = p && p.info && p.info.sexo === "female" ? "f" : "m";
    var disp = disponiveis(genero);
    var v = JSON.parse(JSON.stringify(op.visual || {}));
    v.genero = genero;
    if (!v.outfit || !disp.outfits.some(function (o) { return o.nome === v.outfit; })) v.outfit = (disp.outfits.filter(function (o) { return o.nome === "Citizen"; })[0] || disp.outfits[0] || {}).nome;
    if (v.montaria && !disp.montarias.some(function (m) { return m.nome === v.montaria; })) v.montaria = "";
    v.cores = v.cores || [78, 69, 58, 76];
    v.mcores = v.mcores || [0, 0, 0, 0];
    if (v.direcao == null) v.direcao = 2;
    if (v.nome == null) v.nome = p ? p.nome : "";
    estado = { v: v, disp: disp, aba: "outfit", parte: 0, alvoCor: "outfit", aa: false, quadros: false, aoAplicar: op.aoAplicar };
    fechar();
    janela = document.createElement("div");
    janela.className = "pg-modal of-modal";
    document.body.appendChild(janela);
    desenhar();
  }

  function itemLista(x, ativo, tipo) {
    return '<button type="button" class="of-it' + (ativo ? " ativo" : "") + '" data-tipo="' + tipo + '" data-nome="' + esc(x.nome) + '" title="' + esc(x.nome) + '">' +
      (x.img ? '<span class="of-it-img"><img src="' + esc(x.img) + '" alt="" loading="lazy"></span>' : '<span class="of-it-img of-nenhuma">—</span>') +
      "<small>" + esc(x.nome) + "</small></button>";
  }
  function desenhar() {
    if (!janela) return;
    var s = estado, v = s.v, o = s.disp.outfits.filter(function (x) { return x.nome === v.outfit; })[0] || {};
    var montCor = v.montaria && !!meta("montariaCor", v.montaria);
    var semAddons = !!meta("semAddons", v.outfit);
    var yala = v.outfit === "Yalaharian";    // um lado só: addon 1 (bom) ou addon 2 (mau)
    if (s.alvoCor === "montaria" && !montCor) s.alvoCor = "outfit";
    var cores = s.alvoCor === "montaria" ? v.mcores : v.cores;
    var paleta = CORES.map(function (c, i) {
      return '<button type="button" class="of-cor' + (cores[s.parte] === i ? " ativa" : "") + '" data-cor="' + i + '" style="background:rgb(' + c.join(",") + ')" aria-label="Cor ' + i + '"></button>';
    }).join("");
    var lista = s.aba === "outfit"
      ? (s.disp.outfits.length ? s.disp.outfits.map(function (x) { return itemLista(x, x.nome === v.outfit, "outfit"); }).join("")
        : '<p class="of-vazio">Nenhum outfit marcado. Marque os seus na <a href="outfits.html">página de Outfits</a>.</p>')
      : itemLista({ nome: "Nenhuma" }, !v.montaria, "montaria") + s.disp.montarias.map(function (x) { return itemLista(x, x.nome === v.montaria, "montaria"); }).join("") +
        (s.disp.montarias.length ? "" : '<p class="of-vazio">Nenhuma montaria marcada. Marque as suas na <a href="montarias.html">página de Mounts</a>.</p>');
    function caixa(id, rotulo, marcado, desabilitado, dica) {
      return '<label class="of-op' + (desabilitado ? " off" : "") + '"' + (dica ? ' title="' + esc(dica) + '"' : "") + '><input type="checkbox" id="' + id + '"' +
        (marcado ? " checked" : "") + (desabilitado ? " disabled" : "") + "> " + rotulo + "</label>";
    }
    janela.innerHTML = '<div class="pg-janela of-janela" role="dialog" aria-modal="true" aria-label="Outfitter">' +
      '<div class="pg-janela-topo"><b>Outfitter</b><span class="of-sub">' + esc(v.outfit || "") + (v.montaria ? " · " + esc(v.montaria) : "") + "</span>" +
        '<button type="button" class="botao-sec pg-fechar of-fechar" aria-label="Fechar">×</button></div>' +
      '<div class="of-corpo">' +
        '<div class="of-esq">' +
          '<div class="of-palco"><canvas id="of-previa" width="64" height="64"></canvas></div>' +
          '<div class="of-giro"><button type="button" class="botao-sec of-seta of-seta-esq" data-giro="1" title="Girar" aria-label="Girar para a esquerda"></button>' +
            '<button type="button" class="botao-sec of-seta of-seta-dir" data-giro="-1" title="Girar" aria-label="Girar para a direita"></button></div>' +
          '<div class="of-ops">' +
            caixa("of-a1", "Addon 1", v.a1 && o.a1, semAddons || !o.a1 || (yala && v.a2),
              semAddons ? "Este outfit não tem addons" : yala && v.a2 ? "Só um lado por personagem: desmarque o Addon 2" : o.a1 ? "" : "Marque o Addon 1 na página de Outfits") +
            caixa("of-a2", "Addon 2", v.a2 && o.a2, semAddons || !o.a2 || (yala && v.a1),
              semAddons ? "Este outfit não tem addons" : yala && v.a1 ? "Só um lado por personagem: desmarque o Addon 1" : o.a2 ? "" : "Marque o Addon 2 na página de Outfits") +
            caixa("of-animar", "Animar", v.animar) + caixa("of-vida", "Barra de vida", v.vida) +

          "</div>" +
          '<label class="of-nome">Nome: <input id="of-nome" maxlength="30" value="' + esc(v.nome) + '"></label>' +
        "</div>" +
        '<div class="of-dir">' +
          '<div class="of-abas"><button type="button" class="of-aba' + (s.aba === "outfit" ? " ativa" : "") + '" data-aba="outfit">Outfits</button>' +
            '<button type="button" class="of-aba' + (s.aba === "montaria" ? " ativa" : "") + '" data-aba="montaria">Montarias</button>' +
            '<input id="of-busca" placeholder="Buscar..." autocomplete="off" aria-label="Buscar"></div>' +
          '<div class="of-lista">' + lista + "</div>" +
          '<div class="of-cores">' +
            '<div class="of-partes">' + (montCor ? '<span class="of-alvo"><button type="button" class="of-alvo-bt' + (s.alvoCor === "outfit" ? " ativa" : "") + '" data-alvo="outfit">Outfit</button>' +
              '<button type="button" class="of-alvo-bt' + (s.alvoCor === "montaria" ? " ativa" : "") + '" data-alvo="montaria">Montaria</button></span>' : "") +
              PARTES.map(function (pt) {
                var c = CORES[cores[pt[1]]] || [0, 0, 0];
                return '<button type="button" class="of-parte' + (s.parte === pt[1] ? " ativa" : "") + '" data-parte="' + pt[1] + '">' +
                  '<i style="background:rgb(' + c.join(",") + ')"></i>' + pt[0] + "</button>";
              }).join("") + "</div>" +
            '<div class="of-paleta">' + paleta + "</div>" +
          "</div>" +
        "</div>" +
      "</div>" +
      '<div class="of-rodape"><button type="button" class="botao-sec" id="of-gif">Baixar GIF</button><span></span>' +
        '<button type="button" class="botao-sec" id="of-cancelar">Cancelar</button>' +
        '<button type="button" class="botao-sec of-aplicar" id="of-aplicar">Aplicar</button></div>' +
    "</div>";
    previa();
    var at = janela.querySelector(".of-it.ativo");
    if (at) at.scrollIntoView({ block: "nearest" });
  }
  function previa() {
    if (pararPrevia) pararPrevia();
    var c = document.getElementById("of-previa");
    if (!c) return;
    c.onresize = function () { escalar(c, 1); };
    escalar(c, 1);
    pararPrevia = animar(c, estado.v);

  }
  // tamanho em px do CSS: o mesmo em qualquer escala de tela (o canvas usa image-rendering: pixelated, então não borra)
  function escalar(c, vezes) {
    c.style.width = c.width * vezes + "px";
    c.style.height = c.height * vezes + "px";
  }
  function baixarGif() {
    var v = estado.v;
    Promise.all([folha(arqOutfit(v)), folha(v.montaria ? arqMontaria(v.montaria) : null)]).then(function (fs) {
      var n = totalQuadros(v, fs[0], fs[1]), qs = [];
      for (var i = 0; i < n; i++) qs.push(quadroCompleto(v, fs[0], fs[1], i));
      var url = URL.createObjectURL(gif(qs, v.animar ? PASSO : PASSO_PARADO)), a = document.createElement("a");
      a.href = url;
      a.download = (v.nome || v.outfit || "outfit").replace(/[^\w\- ]+/g, "") + ".gif";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    });
  }
  function fechar() {
    if (pararPrevia) { pararPrevia(); pararPrevia = null; }
    if (janela) { janela.remove(); janela = null; }
  }

  document.addEventListener("click", function (e) {
    if (!janela || !janela.contains(e.target)) return;
    var t = e.target, s = estado, v = s.v, b;
    if (t === janela || t.closest(".of-fechar") || t.closest("#of-cancelar")) return fechar();
    if (t.closest("#of-aplicar")) { var cb = s.aoAplicar, final = JSON.parse(JSON.stringify(v)); fechar(); if (cb) cb(final); return; }
    if (t.closest("#of-gif")) return baixarGif();
    if ((b = t.closest("[data-giro]"))) { v.direcao = (v.direcao + Number(b.getAttribute("data-giro")) + 4) % 4; return desenhar(); }
    if ((b = t.closest(".of-aba"))) { s.aba = b.getAttribute("data-aba"); return desenhar(); }
    if ((b = t.closest(".of-it"))) {
      var nome = b.getAttribute("data-nome");
      if (b.getAttribute("data-tipo") === "outfit") {
        v.outfit = nome;
        var o = s.disp.outfits.filter(function (x) { return x.nome === nome; })[0] || {};
        v.a1 = v.a1 && o.a1; v.a2 = v.a2 && o.a2;
      } else v.montaria = nome === "Nenhuma" ? "" : nome;
      return desenhar();
    }
    if ((b = t.closest(".of-alvo-bt"))) { s.alvoCor = b.getAttribute("data-alvo"); return desenhar(); }
    if ((b = t.closest(".of-parte"))) { s.parte = Number(b.getAttribute("data-parte")); return desenhar(); }
    if ((b = t.closest(".of-cor"))) { (s.alvoCor === "montaria" ? v.mcores : v.cores)[s.parte] = Number(b.getAttribute("data-cor")); return desenhar(); }
  });
  document.addEventListener("change", function (e) {
    if (!janela || !janela.contains(e.target)) return;
    var v = estado.v, id = e.target.id, c = e.target.checked;
    // Yalaharian: só um dos addons (o do lado escolhido na quest)
    if (id === "of-a1") { v.a1 = c; if (c && v.outfit === "Yalaharian") v.a2 = false; }
    else if (id === "of-a2") { v.a2 = c; if (c && v.outfit === "Yalaharian") v.a1 = false; }
    else if (id === "of-animar") v.animar = c;
    else if (id === "of-vida") v.vida = c;

    else return;
    desenhar();
  });
  document.addEventListener("input", function (e) {
    if (!janela || !janela.contains(e.target)) return;
    if (e.target.id === "of-nome") { estado.v.nome = e.target.value; previa(); }
    if (e.target.id === "of-busca") {
      var t = e.target.value.trim().toLowerCase();
      janela.querySelectorAll(".of-it").forEach(function (x) { x.hidden = !!t && x.getAttribute("data-nome").toLowerCase().indexOf(t) === -1; });
    }
  });
  document.addEventListener("keydown", function (e) { if (janela && e.key === "Escape") fechar(); });

  window.TCOutfitter = { abrir: abrir, animar: animar, escalar: escalar, imgPrevia: imgPrevia, CENTRO: CENTRO };
})();
