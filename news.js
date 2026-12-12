/* Seção News: página inicial (index.html) e lista de modificações (novidades.html).
   Para registrar uma modificação nova, acrescente um item no começo de NOVIDADES. */
(function () {
  "use strict";

  var ICONE = "tema/collection/icone-news.png";
  var ILUSTRACAO = "tema/collection/apresentacao.png";   // arte da apresentação (aparece quando o arquivo existir)

  // tipo: "novo" (função nova), "melhoria" (ajuste do que já existia), "dados" (revisão de informações)
  var NOVIDADES = [
    { data: "2026-12-11", tipo: "novo", titulo: "Equipamentos: tiers da Exaltation Forge e mais de uma cópia", itens: [
      "Ao lado do boneco agora fica a janela Inventário, como a Stash do jogo: barra de título com o ícone da Stash, busca, tipo de equipamento (Helmets, Armors, Legs...) e ordenação (minha ordem, nome A-Z e Z-A, tier ou valor). São 20 colunas e 5 fileiras; com mais itens aparece a barra de rolagem.",
      "Em Minha ordem, cada item fica na casa que você escolher: arraste para qualquer casa (se estiver ocupada, os dois trocam de lugar). A posição fica salva.",
      "Clicar num item da stash (ou no boneco) abre a janela dele: quantidade de cópias (+ e −) e, nas armas, armaduras, capacetes, calças e botas com classe, o tier de cada cópia (classe 1 até T1, 2 até T2, 3 até T3 e 4 até T10). Ali também dá para pôr o item no boneco ou tirar do inventário.",
      "O tier aparece no canto do sprite com a plaquinha laranja do cliente, e a quantidade aparece no canto de baixo, como nas pilhas do jogo. A janela de equipamento perdeu os dois botões do cliente que não faziam nada aqui.",
      "Caixa nova Exaltation Forge: a chance de Onslaught, Ruse, Momentum, Transcendence e Amplification pelo tier do que está no boneco (as botas aumentam a chance dos outros), as fusões que dá para fazer com as cópias que você tem (o botão Fundi junta as duas cópias numa de tier acima) e quanto custa chegar a um tier: cópias tier 0 que faltam, fusões, dust, gold e o total com o preço do Market.",
      "Na tabela, cada item que recebe tier mostra a classe e o tier máximo (ex.: C4 · T10), e os que você tem mostram quantas cópias e os tiers. Filtros novos: Só os que tenho e Só os que recebem tier.",
      "O valor estimado do inventário conta todas as cópias.",
      "Saíram da página Burial Shroud, Silver Mask, Sedge Hat, Gryphon Mask, Blue Spectacles, Spellbook of Vigilance, os cinco Enchanted Werewolf Helmets, Royal Star, Broken Iks Cuirass e Bridal Wreath. Entrou a Dwarven Legs.",
      "Na tabela, as armas aparecem separadas por tipo: Club, Axe e Sword (Knight), Bow e Crossbow (Paladin), Wand, Rod e Wand / Rod (as que servem a sorcerer e druid) e Fist (Monk).",
      "Ícones dos bônus da Forge e de Bounty Points: do Anniversary Calendar dos 30 anos do Tibia (TibiaWiki BR)."
    ] },
    { data: "2026-12-09", tipo: "novo", titulo: "Expansões: Gold Pouch, casa e Hirelings", itens: [
      "My Character > Expansões ganhou a Gold Pouch e duas seções novas: Casa (os 9 upgrades da Store: exercise dummies, imbuing e reward shrines e mailboxes, com a quantidade de cada um) e Hirelings (até 10 por personagem, com os serviços Banker, Trader, Steward e Cook, que valem para todos, e os 9 trajes, com a quantidade de cada um).",
      "Cada hireling tem a sua ficha, com nome, sexo (masculino ou feminino, com os trajes femininos) e o traje que está usando. Os trajes aparecem com a animação que o hireling faz parado, como no jogo. A ficha só oferece os trajes marcados como comprados, e cada unidade veste um hireling por vez: com 2 Cook Dresses, só 2 hirelings usam o Cook.",
      "A Weekly Task Expansion agora usa a imagem da Store em 64px, no mesmo estilo da Charm Expansion e do Prey Slot, em vez do ícone de 32px ampliado; o quadro Weekly Tasks do Bounty Talisman também passou a usar essa imagem.",
      "Todos os sprites dessas seções ficam no tamanho original, sem ampliar, e salvos no site (img/store).",
      "O quadro de estatísticas mostra Gold Pouch, quantos upgrades de casa e quantos hirelings o personagem tem, quantos dos 4 serviços de hireling e quantos trajes de hireling (passe o mouse para ver quais)."
    ] },
    { data: "2026-12-09", tipo: "novo", titulo: "Rankings do personagem", itens: [
      "My Character > Stats ganhou o quadro Rankings: valor e posição do personagem nos highscores do mundo (Experience, Magic Level, Achievements, Charm Points, Boss Points, Bounty Points, Goshnar's Taint, Drome Score, Loyalty e as skills da vocação).",
            "Achievements com as estrelas e o selo Secret do tibia.com; o main character da conta aparece com o ícone M do tibia.com.",
      "Novo quadro Histórico, depois dos Achievements: conta criada, levels de cada dia e mudanças de nome, venda no Char Bazaar, troca de mundo, casamento e exclusão, com a data em que o site percebeu cada uma.",
      "O quadro Conta mostra as account badges do personagem.",
      "Barra vermelha do My Character: Trocar, + Novo e Remover personagem à esquerda (saíram de baixo do pedestal, e o menu subiu); à direita, um cristal verde ou vermelho com o status da atualização e o botão Atualizar. O Outfitter abre clicando no boneco do pedestal.",
      "Barras vermelhas com os cantos ornamentais do mesmo tamanho dos quadros; o cristal de status tem uma versão desenhada para cada escala de tela (100%, 150% e 200%), sempre nítido; o menu ficou a 3px do pedestal, e o pedestal ficou centrado com a logo e o menu.",
      "O quadro superior agora se chama Personagem, sem repetir level, vocação e mundo ao lado do nome."
    ] },
    { data: "2026-12-09", tipo: "melhoria", titulo: "Personagem no pedestal, boostados do dia e busca em cada página", itens: [
      "Coluna da esquerda: o seu personagem aparece num pedestal de pedra em 3D com moldura dourada, com o visual montado no Outfitter (parado, de frente) e o nome em cima, como no jogo. Embaixo, Trocar (lista dos personagens) e + Novo. Clique no personagem para abrir o Outfitter.",
      "O quadro Personagem saiu do topo das páginas: a ficha fica em My Character > Stats, que ganhou os botões Outfitter e Remover personagem. A barra vermelha subiu.",
      "Coluna da direita: a criatura e o boss boostados do dia no pedestal do tibia.com, com as esmeraldas do Tibia Collection, em cima do quadro de estatísticas, que começa na altura da barra vermelha.",
      "Cada página tem a própria barra de busca, no topo do conteúdo: Bosstiary, Bestiary, Outfits, Mounts, Charms, Itens de Task e Map (em cima dos Filtros). Saíram os campos “Nome, local ou quest” e “Nome ou local”, que repetiam a busca.",
      "Sprites com o mesmo tamanho em qualquer tela: antes eles eram medidos em pixels físicos e ficavam maiores em telas com escala de 150% do que em 100%.",
      "Menu: Outfits e Mounts escritos assim, sem tudo maiúsculo."
    ] },
    { data: "2026-12-08", tipo: "novo", titulo: "Bounty Talisman e revisão do Map", itens: [
      "Nova seção Bounty Talisman: anote onde está cada bônus do talismã (dano, life leech, loot e Bestiary em dobro) e veja o custo do próximo upgrade, quanto falta para uma meta e quantas tasks isso dá.",
      "Bounty Talisman: Bounty Points (quantos upgrades dá para comprar), slots de criaturas preferidas/evitadas, compras com Elite Bounty Points e a tabela das Bounty Tasks (com Silver, Gold e Platinum).",
      "Itens de Task: os 493 itens das Delivery Tasks numa tabela, com filtro por Delivery Task e pelo seu level, tipo, preço NPC, criaturas que dropam e link para o mapa. Saíram do mapa.",
      "Delivery Task revisada: Beginner só tem criaturas Common e Uncommon, Very Rare não aparece em nenhuma, e cada dificuldade mostra o level mínimo (Adept 30, Expert 150, Master 400).",
      "Map: as 134 criaturas do bestiário sem spawn conhecido aparecem no fim da lista, com o local pela TibiaWiki e, quando há coordenadas, o ponto aproximado no mapa. Northern Pike e Sabretooth ganharam spawns.",
      "Filtros: “Limpar filtro” não guarda mais os chips marcados antes (Map, Bestiary e Bosstiary).",
      "Map: ver várias criaturas juntas (até 4, cada uma de uma cor) e a lista dos lugares onde dá para caçar duas ou mais na mesma caçada.",
      "Map: cada local mostra o depot mais perto e tem “Copiar link deste spawn”, que abre o mapa direto nele.",
      "Map: o mapa cabe na tela, quadrado, sem a página rolar; voltar para a lista recentraliza o mapa. Saíram os filtros de contagem de spawns e HP e o XP/HP.",
      "Estatísticas: novo quadro do Bounty Talisman, e o backup inclui o talismã e as marcações do mapa."
    ] },
    { data: "2026-12-08", tipo: "melhoria", titulo: "Sprites nítidos e quadro de estatísticas", itens: [
      "Ícones do jogo no Bounty Talisman, nos Charms e nas Expansões no tamanho original, sem esticar (nítidos também em telas com escala de 150%). Barras de título mais altas para os ícones.",
      "Quadro de estatísticas: ícones dos Charms, dos bônus do talismã e das expansões refeitos para cada escala de tela.",
      "Quadro de estatísticas: em telas mais baixas a parte de baixo (Outfits e Mounts) ficava escondida; agora o quadro rola junto com a página até o fim.",
      "Bosstiary: a seta de ordenação da coluna # não fica mais em cima da borda.",
      "Bounty Talisman: novo bloco Hunting Task Shop com as compras que ficam no personagem: Bonus Promotion Points (Hunting Task Points e Elite, até 50 de cada, com o custo do próximo e o que falta), Talisman Weekly Upgrade e Increased Reroll Token Limit.",
      "Estatísticas: novo grupo Expansões (Charm Expansion, Prey Slot e Weekly Task Expansion); as compras do Hunting Task Shop aparecem no grupo Bounty Talisman."
    ] },
    { data: "2026-12-08", tipo: "novo", titulo: "My Character: ficha completa do personagem", itens: [
      "Menu My Character logo depois de News, com Stats, Outfits, Mounts e Expansões. Outfits e Mounts ficam em destaque, com os ícones. Charms foi para a seção Bestiary.",
      "Nova página Stats: a ficha do tibia.com (nomes e mundos anteriores, título e títulos desbloqueados, houses, guild, último login, comentário), a conta (criação, idade tibiana, loyalty title, outros personagens online/offline), mortes recentes e achievements exibidos.",
      "Experiência: posição no ranking do mundo, experiência exata e quanto falta para o próximo level (para quem está no top 1.000), e um gráfico de experiência por dia, montado com os registros guardados ao abrir a página.",
      "Outfits: a store fica na mesma página e saiu a seção Itens. Clique num item dentro do outfit para ver quais criaturas o dropam e em quais outfits ele é usado.",
      "Mounts: nova coluna com o sprite do item usado para conseguir cada montaria (72 montarias)."
    ] },
    { data: "2026-12-08", tipo: "novo", titulo: "Charms, Expansões e ícones do jogo", itens: [
      "Nova página Charms (Bestiary > Charms): os 14 Major e os 11 Minor Charms com o efeito de cada nível. Marque até onde subiu e veja os Charm Points gastos e quantos sobram.",
      "Expansões (My Character > Expansões, página própria): marque se o personagem tem Charm Expansion, Permanent Prey Slot e Permanent Weekly Task Expansion. A de Weekly também aparece no Bounty Talisman.",
      "Estatísticas: novo quadro de Charms, com as expansões; os bônus do talismã ganharam os ícones do jogo.",
      "Bounty Talisman: sprites do jogo no talismã, nos bônus, nos Bounty Points e nas Bounty Tasks. Saíram as etiquetas de confirmado, relatado e estimado."
    ] },
    { data: "2026-12-02", tipo: "dados", titulo: "Map com spawns do TibiaRoute e calculadoras conferidas", itens: [
      "Map: spawns revisados com o TibiaRoute (709 criaturas). Cada local tem o nome da área e um cristal: vermelho = free account, verde = premium.",
      "Map: com o mapa afastado, as criaturas aparecem agrupadas com o número de monstros; aproximando, os grupos se desfazem.",
      "Map: na aba Locais, clique num local para ver quantos monstros há em cada andar. Novo filtro de conta (Free/Premium).",
      "Exercise Weapons: preços novos do NPC (434.028 / 1.562.500 / 12.500.000 gp). Exp Share: faixa de level arredondada como no jogo (100 divide com 66 a 151)."
    ] },
    { data: "2026-12-02", tipo: "melhoria", titulo: "Map revisado, menu lateral e calculadoras", itens: [
      "Map: os ícones das criaturas não mudam mais de lugar ao arrastar o mapa, e todos os itens de tarefa têm imagem.",
      "Map: ao abrir uma criatura, abas Locais (lugares com mais spawns, região e andares), Loot (itens de Delivery Task que ela dropa) e Status.",
      "Menu lateral como no tibia.com: só a seção da página atual vem aberta, a setinha mostra onde você está e clicar numa seção abre ou fecha.",
      "Bestiary: o Filtro avançado ganhou página própria, com botões no topo para trocar entre Criaturas e Filtro avançado.",
      "Imbuements: agora compara gold tokens e Market para Vampirism, Void e Strike, dizendo o que fazer em cada nível.",
      "Loot Split: transferências em tabela (quem paga, quem recebe, valor e comando). Blessings: caixa para o Twist of Fate e ícones.",
      "Mounts: sprite de frente, animado, sem girar. Texto dos botões centralizado em todo o site."
    ] },
    { data: "2026-12-02", tipo: "novo", titulo: "Map, Calculators e filtro avançado do Bestiary", itens: [
      "Nova seção Map: mapa interativo do Tibia com os 16 andares e os spawns de 678 criaturas do bestiário, com o sprite e a quantidade em cada spot.",
      "No mapa, filtros por quantidade de spawns, faixa de HP, Delivery Task (Beginner, Adept, Expert, Master), dificuldade, classe e bestiário completo ou não; ordene por spawns, HP ou XP/HP.",
      "Aba Itens de Tarefa: os 487 itens pedidos nas Delivery Tasks, com quem dropa cada um e onde ficam os spawns.",
      "Aba Minhas: marque com estrela as criaturas e itens das tasks da semana e o mapa mostra só eles (salvo por personagem).",
      "Nova seção Calculators, uma calculadora por página: Loot Split (cole o Party Hunt Analyzer e veja quem paga quem, com o comando transfer pronto), Exercise Weapons (pelo skill desejado ou pelas armas que você tem), Imbuements (materiais ou gold tokens), Exp Share, Stamina, Blessings e Charm Finder (cole o Hunt Analyzer e veja o melhor charm para cada criatura).",
      "Filtro avançado no Bestiary: monte o filtro como quiser (Delivery Task, dificuldade, ocorrência, classe, HP, XP, fraqueza a um elemento, situação) e ordene por HP, XP, XP/HP e mais. Ex.: Delivery Task Master do menor HP para o maior.",
      "Resistências de todas as criaturas do bestiário (TibiaWiki), usadas no filtro, no mapa e nas calculadoras."
    ] },
    { data: "2026-11-30", tipo: "novo", titulo: "Vários personagens", itens: [
      "Novo quadro Personagem no topo das páginas: cadastre seus personagens e troque entre eles com um clique.",
      "Cada personagem tem as próprias marcações de Bosstiary, Bestiary, Outfits, Mounts e Rotações.",
      "O quadro mostra vocação, level, sexo, mundo, guild e achievement points, direto do tibia.com, e a lista de personagens fica na barra verde.",
      "Outfitter no quadrado do personagem: outfit, addons, as 4 cores, montaria, direção, animação, nome e barra de vida, e um botão para baixar como GIF. Só aparecem os outfits, addons e montarias que você marcou.",
      "A página de Outfits já abre no gênero do personagem, e o sprite de cada outfit mostra só os addons que você marcou.",
      "Kills e nível do Bosstiary andam juntos: digitar as kills marca P, E e M sozinho, e os níveis que já estavam marcados ganharam as kills correspondentes.",
      "Exportar e Importar levam todos os personagens."
    ] },
    { data: "2026-11-30", tipo: "melhoria", titulo: "Bosstiary revisado e sprites na velocidade certa", itens: [
      "Coluna Bosstiary virou Nível; marcar P, E ou M já conta as kills daquele nível.",
      "Izcandar: no Bosstiary contam as formas Champion of Summer e Champion of Winter, que agora ficam no Dream Courts no lugar do Izcandar the Banished.",
      "Lista do Bosstiary conferida com a TibiaWiki: 320 entradas.",
      "Sprites de bosses e criaturas que animavam rápido demais voltaram à velocidade original.",
      "Na página Rotações, a lista do campo Adicionar boss abre logo abaixo do campo e filtra enquanto você digita."
    ] },
    { data: "2026-11-30", tipo: "novo", titulo: "Rotações de bosses e contador de kills", itens: [
      "Nova página Rotações, a primeira do Bosstiary: crie quantas rotações quiser, com nome, e mude a ordem arrastando os bosses.",
      "Cada rotação mostra o dano por vocação e a mecânica de cada boss, com o contador de kills e o botão +1.",
      "Cronômetro com Start e Stop: cada execução vai para o histórico com o nome da rotação, a data e o tempo, comparando com a anterior e com o melhor tempo dela.",
      "Coluna Kills no Bosstiary, com botão +1; ao chegar nas kills de Prowess, Expertise ou Mastery, o nível é marcado sozinho.",
      "Lista Rotação em cada boss do Bosstiary para adicionar ele a uma das suas rotações (ou criar uma nova)."
    ] },
    { data: "2026-11-30", tipo: "novo", titulo: "Seção News e ícones do jogo", itens: [
      "Nova seção News no menu, com esta página de modificações e uma página inicial de apresentação.",
      "Ícone \"Bestiary completed\" do Task Board nas criaturas completas e no quadro de estatísticas.",
      "Boss points com o ícone do Bosstiary Tracker; Prowess, Expertise e Mastery alinhados.",
      "Quadro de estatísticas alinhado com a barra vermelha, fixo como o menu e mais compacto.",
      "Novos ícones nas faixas do Bosstiary: ampulheta (diários), coroa na caveira (boss final) e mapa (quests e outros).",
      "O site agora abre nesta página inicial; o Bosstiary passou para bosstiary.html.",
      "Botões Exportar e Importar no quadro de estatísticas: backup de todas as marcações em um arquivo.",
      "Novas barras ornamentais no menu lateral e cantos ornamentais nos quatro lados da barra vermelha do topo."
    ] },
    { data: "2026-11-29", tipo: "melhoria", titulo: "Bosstiary: fases e dano por vocação", itens: [
      "Linha do knight sempre visível: físico mais os elementos em que o boss toma mais dano.",
      "Sorcerer e druid mostram a death (SD) e todos os elementos empatados no maior valor.",
      "Fases e alvos de mais 58 bosses, como os portais de Thais (Thorn Knight com 3 fases).",
      "Coluna Defesa saiu da tabela (continua nos detalhes) e as vocações viraram EK, MS e ED."
    ] },
    { data: "2026-11-29", tipo: "novo", titulo: "Bestiary: kills e prioridade para o rapid respawn", itens: [
      "Campo para anotar quantas kills você já tem de cada criatura.",
      "Nova lista em \"Extrair lista\": as criaturas que faltam menos kills primeiro."
    ] },
    { data: "2026-11-28", tipo: "dados", titulo: "Bosstiary completo", itens: [
      "206 bosses novos em \"Outros bosses do Bosstiary\", com a mecânica resumida em português.",
      "Level recomendado de cada boss na coluna Mecânica, e esses bosses ordenados por level.",
      "Marcação de Prowess, Expertise e Mastery, com pontos, bônus de loot e slots.",
      "Revisão de resistências, vida e defesas pela TibiaWiki em inglês."
    ] },
    { data: "2026-11-27", tipo: "novo", titulo: "Mounts e quadro de estatísticas", itens: [
      "Página de Mounts, com as montarias normais e as da Store.",
      "Quadro de estatísticas na direita, com o progresso de todas as coleções.",
      "Nova identidade visual Tibia Collection e página de Outfits refeita."
    ] },
    { data: "2026-11-26", tipo: "melhoria", titulo: "Bestiary: completas e ordem do jogo", itens: [
      "Lista única de bestiários completos, recolhida por padrão e com ordenação própria.",
      "Opção de ordenar as criaturas na mesma ordem do jogo.",
      "Selos 1x, Rapid e Evento no respawn sugerido."
    ] },
    { data: "2026-11-24", tipo: "novo", titulo: "Página do Bestiary", itens: [
      "Todas as criaturas por classe, com respawn sugerido do TibiaPal.",
      "Marcação de bestiários completos, Echo Wardens e Soul Cores.",
      "Extrair e comparar listas em texto."
    ] },
    { data: "2026-10-17", tipo: "melhoria", titulo: "Elementos e primeira página de Outfits", itens: [
      "Ataque e defesa por elemento em cada boss.",
      "Primeira versão da página de Outfits."
    ] },
    { data: "2026-10-10", tipo: "novo", titulo: "Primeira versão", itens: [
      "Painel de bosses: guia rápido com dano por vocação, mecânica e cooldown."
    ] }
  ];
  var TIPO = { novo: "Novidade", melhoria: "Melhoria", dados: "Dados" };

  var SECOES = [
    ["bosstiary.html", "tema/collection/icone-bosses.png", "Bosstiary",
      "Todos os bosses do Bosstiary com dano por vocação, mecânica, fases, level recomendado e cooldown. Marque Prowess, Expertise e Mastery."],
    ["bestiario.html", "tema/collection/icone-bestiario.png", "Bestiary",
      "As criaturas por classe com respawn sugerido, kills que faltam, Echo Wardens, Soul Cores e listas para o rapid respawn."],
    ["personagem.html", "tema/collection/icone-personagem.png", "My Character",
      "A ficha completa do seu personagem: dados do tibia.com, conta, mortes, ranking de experiência do mundo e o ganho de experiência por dia."],
    ["charms.html", "tema/collection/icone-bestiario.png", "Charms",
      "Os Major e Minor Charms com o efeito de cada nível. Marque os seus e as expansões da Store (Charm, Prey e Weekly)."],
    ["talisma.html", "tema/collection/icone-talisma.png", "Bounty Talisman",
      "O progresso do seu Bounty Talisman, custos dos upgrades e os itens das Delivery Tasks com quem dropa e onde."],
    ["outfits.html", "tema/collection/icone-outfits.png", "Outfits",
      "Outfits e addons, com o que cada um pede. Marque o que já tem e veja o que falta."],
    ["montarias.html", "tema/collection/icone-montarias.png", "Mounts",
      "As montarias do jogo e da Store, com como conseguir cada uma."],
    ["mapa.html", "tema/collection/icone-mapa.png", "Map",
      "Mapa do Tibia com os spawns das criaturas, filtros de Delivery Task e o local das criaturas sem spawn conhecido."],
    ["calculadoras.html", "tema/collection/icone-calculadoras.png", "Calculators",
      "Loot Split, Exercise Weapons, Imbuements, Exp Share, Stamina, Blessings e Charm Finder."]
  ];

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function dataBR(d) { var p = d.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }

  function caixa(titulo, conteudo, id) {
    return '<div class="Box"' + (id ? ' id="' + id + '"' : "") + '><div class="Corner-tl"></div><div class="Corner-tr"></div>' +
      '<div class="Border_1"></div><div class="BorderTitleText"><div class="Title">' + titulo + "</div></div>" +
      '<div class="Border_2"><div class="Border_3"><div class="BoxContent">' + conteudo + "</div></div></div>" +
      '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
  }
  function barra(itens) {
    return '<div class="Box"><div class="Corner-tl"></div><div class="Corner-tr"></div><div class="Border_1"></div>' +
      '<div class="BorderTitleText InfoTitle"><div class="InfoBar">' + itens.map(function (t) { return "<span>" + t + "</span>"; }).join("") +
      "</div></div>" + '<div class="Border_1"></div><div class="CornerWrapper-b"><div class="Corner-bl"></div></div>' +
      '<div class="CornerWrapper-b"><div class="Corner-br"></div></div></div>';
  }
  // uma modificação: manchete vermelha (como as notícias do tibia.com) e a lista do que mudou
  function noticia(n) {
    return '<div class="news-item"><div class="NewsHeadline"><div class="NewsHeadlineBackground"><div>' +
      '<img class="NewsHeadlineIcon news-ico" src="' + ICONE + '" alt="">' +
      '<div class="NewsHeadlineDate">' + dataBR(n.data) + " -</div></div>" +
      '<div class="NewsHeadlineText">' + esc(n.titulo) + ' <span class="news-tipo news-' + n.tipo + '">' + TIPO[n.tipo] + "</span></div></div></div>" +
      '<ul class="news-lista">' + n.itens.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></div>";
  }

  function paginaInicio() {
    var cards = SECOES.map(function (s) {
      return '<a class="news-card" href="' + s[0] + '"><img src="' + s[1] + '" alt="" width="40" height="40">' +
        "<span><b>" + s[2] + "</b><small>" + s[3] + "</small></span></a>";
    }).join("");
    var intro =
      '<div class="news-topo"><div class="news-esq">' +
      '<div class="news-intro">' +
        "<p>O <b>Tibia Collection</b> é um painel para acompanhar tudo o que você coleciona no Tibia: os bosses do " +
        "<b>Bosstiary</b>, as criaturas do <b>Bestiary</b>, os <b>Outfits</b> e as <b>Mounts</b>. E ainda um <b>Map</b> com os spawns e <b>Calculators</b> para loot, exercise weapons, imbuements, blessings e mais.</p>" +
        "<p>Marque o que já conseguiu e o painel mostra o que falta, com as informações para ir atrás de cada coisa: " +
        "como matar cada boss, onde caçar cada criatura e como conseguir cada outfit e montaria.</p>" +
        "<p>Tudo o que você marca fica salvo <b>neste navegador</b>, sem cadastro. O quadro de estatísticas na direita " +
        "mostra o seu progresso em todas as coleções.</p>" +
      "</div>" +
      '<div class="news-cards">' + cards + "</div></div>" +
      '<img class="news-arte" src="' + ILUSTRACAO + '" alt="Tibia Collection" onerror="this.remove()"></div>' +
      '<p class="news-fontes">Dados: TibiaWiki (tibia.fandom.com e tibiawiki.com.br) e TibiaPal. Fã-site sem vínculo com a CipSoft.</p>';
    var ultimas = NOVIDADES.slice(0, 3).map(noticia).join("") +
      '<p class="news-mais"><a href="novidades.html">Ver todas as modificações »</a></p>';
    return barra(["Bem-vindo ao <b>Tibia Collection</b>", "Última atualização: <b>" + dataBR(NOVIDADES[0].data) + "</b>"]) +
      caixa("Bem-vindo", intro, "inicio") + caixa("Últimas modificações", ultimas, "ultimas");
  }

  function paginaNovidades() {
    return barra(["<b>" + NOVIDADES.length + "</b> atualizações", "Última: <b>" + dataBR(NOVIDADES[0].data) + "</b>"]) +
      caixa("Modificações", NOVIDADES.map(noticia).join(""), "modificacoes");
  }

  var el = document.getElementById("conteudo-news");
  if (el) el.innerHTML = document.body.getAttribute("data-sub") === "novidades" ? paginaNovidades() : paginaInicio();
})();
