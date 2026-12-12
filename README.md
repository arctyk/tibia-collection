# Tibia Collection

Painel para acompanhar as coleções do Tibia (Bosstiary, Bestiary, Outfits e Mounts), com dados da TibiaWiki e do TibiaPal.
Para abrir, dê duplo clique em `index.html` (página inicial). Não precisa de servidor nem de internet.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html`, `novidades.html`, `news.js` | Seção News: página inicial e lista de modificações |
| `bosstiary.html`, `style.css`, `app.js` | A página do Bosstiary (HTML/CSS/JS puros) |
| `bosses.js` | Os dados: `window.BOSSES = [...]` |
| `img/bosses/`, `img/itens/`, `img/criaturas/`, `img/icones/` | Sprites e ícones baixados pela coleta |
| `fontes/martel.ttf` | Fonte dos títulos do tibia.com (do template "tibiacom" do MyAAC) |
| `fontes/uncial-antiqua.woff2` | Completa a Martel com "ç", números e pontuação (Google Fonts, licença OFL) |
| `tema/` | Imagens do visual do tibia.com (bordas, cantos, menu, botões, arte do topo) |

## Tema do tibia.com

O visual segue o CSS do site oficial (`../Site Oficial/`): caixas com cantos e bordas, barra de título
verde, menu lateral expansível com correntes, manchetes vermelhas, tabelas com legenda marrom e botões
azuis. Textos em Verdana/Arial, como no site; títulos na fonte Martel.

As imagens de `tema/` e a `martel.ttf` vêm do template `tibiacom` do MyAAC
(https://github.com/slawkens/myaac, pasta `templates/tibiacom/`), que reproduz o tibia.com.
Os ícones de notícia e o logo vieram da página salva em `../Site Oficial/`.
Se alguma imagem de `tema/` faltar, o painel usa cores parecidas no lugar.
| `coletar.py` | Script que busca os dados na wiki e atualiza `bosses.js` |
| `servidor.py` | Servidor local sem cache (`python servidor.py` → http://127.0.0.1:8765), para ver as mudanças na hora |
| `menu.js` | Menu lateral compartilhado (Bosses / Outfits / Bestiário / Montarias) |
| `stats.js` | Quadro "Estatísticas" na coluna da direita de todas as páginas (outfits, montarias e bestiário marcados) e, em cima dele, os pedestais da criatura e do boss boostados do dia (TibiaData `/v4/creatures` e `/v4/boostablebosses`, guardados até o server save das 10:00 de Berlim) |
| `personagens.js` | Personagens (marcações separadas por personagem) e o pedestal do personagem ativo na coluna da esquerda: visual do Outfitter parado, nome, Trocar e + Novo |
| `busca.js` | Barra de busca de cada página (`#BuscaBarra` no HTML, com `data-dentro`/`data-antes` dizendo onde ela fica); recoloca a barra quando a página redesenha o conteúdo, sem perder o foco |
| `gerar_pedestais.py` | Gera os pedestais (`tema/collection/pedestal-*.png`) |
| `outfits.html`, `outfits.js`, `outfits-dados.js` | Página de outfits: todos os outfits (quest, básicos, premium e especiais), Store Outfits com preço em Tibia Coins e itens de drop; marcação de Outfit/Addon 1/Addon 2 já obtidos (salva no navegador) |
| `coletar_outfits.py` | Gera `outfits-dados.js` a partir da TibiaWiki em inglês |
| `outfits-extra.js` | Editado à mão: como conseguir cada parte (outfit/addon) que não pede itens |
| `montarias.html`, `montarias.js`, `montarias-dados.js` | Página de montarias (na ordem do jogo), Store Mounts com preço e marcação de "tenho" |
| `coletar_montarias.py` | Gera `montarias-dados.js` (TibiaWiki EN para lista/IDs/preços/imagens, TibiaWiki BR para o texto em português) |
| `rotacoes.py` | Gera a rotação de ataque de cada vocação (usado pelo `coletar.py`) |
| `img/magias/` | Ícones das magias (da tibia.fandom.com) |

## Atualizar os dados (ex.: depois de um update do jogo)

Requer Python 3 (só biblioteca padrão).

```
python coletar.py                 # atualiza todos os bosses
python coletar.py "Duke Krule"    # atualiza só um boss
python coletar.py --forcar-img    # baixa de novo todas as imagens
```

O script usa a API do MediaWiki (`api.php`), com User-Agent identificado e 1 segundo de pausa
entre requisições. Imagens que já existem em `img/` não são baixadas de novo.
No final ele lista as pendências (HP ausente, raridade de loot indisponível, sprite não encontrado etc.).

## Adicionar um boss

1. Abra `bosses.js` e acrescente um registro no array:

   ```json
   {
     "nome": "Nome Exato Do Boss",
     "local": "Cidade ou área",
     "grupo": "Grave Danger",
     "subgrupo": "Diários",
     "ordem": 7,
     "quest": "Grave Danger Quest",
     "mecanica": [
       "Primeira linha, citando [[Soul Scourge]] ou [[Frozen Soul|Frozen Souls]].",
       "Os minibosses:",
       "- Subtópico da linha anterior.",
       "- Outro subtópico."
     ]
   }
   ```

   - `nome`: o título da página na wiki. Se o nome exibido for diferente, use `"pagina": "Título Na Wiki"`.
   - `local`: aparece embaixo do nome, no card e no popup.
   - `quest`: página da quest na wiki. O level mínimo e o recomendado vêm do infobox dela.
     Sem `quest`, o level não aparece e a coleta avisa nas pendências.
   - Na `mecanica`, nomes entre `[[ ]]` ganham o sprite da wiki ao lado. `[[Página|texto]]` mostra
     "texto" e usa o sprite da página. Linhas começando com `- ` viram subtópicos da linha anterior.
   - `grupo`: a seção onde o card aparece (e o item do menu lateral). Grupos novos vão para o fim da
     página. Para mudar a ordem das seções, edite `ORDEM_GRUPOS` no topo de `app.js`.
   - `subgrupo` (opcional): faixa vermelha dentro da seção, como "Diários" ou "Last GD". Os subgrupos
     aparecem na ordem do primeiro boss de cada um.
   - `ordem`: a posição dentro da seção.
   - `mecanica`: lista de linhas (3 a 6), escrita à mão. O script nunca sobrescreve esse campo.
   - Opcional, `tabela`: quadro extra no popup (veja o Grand Master Oberon como exemplo).

2. Rode `python coletar.py "Nome Exato Do Boss"`.

O conteúdo de `bosses.js` precisa continuar sendo JSON válido depois de `window.BOSSES =`:
aspas duplas e sem comentários dentro do array. Uma vírgula sobrando no fim é tolerada.

## Mudar a ordem dos bosses

Basta trocar o número de `ordem` em `bosses.js`. Não precisa rodar a coleta.

## De onde vem cada campo

- **Level recomendado**: campos `lvl` (mínimo) e `lvlreq` (recomendado) do infobox da quest indicada em `quest`.
- **HP, XP e nível de boss** (bane, archfoe, nemesis): campos `hp`, `exp` e `bosstype` do infobox.
  A XP "com bônus" é calculada no painel (×1,5, como na wiki).
- **Resistências**: campos `*DmgMod`. Imunidades, "pode ser puxado", "passa por" e "empurra objetos"
  vêm de `immunities`, `pushable`, `ignoresfields` e `pushobjects`. Os ícones ficam em `img/icones/`.
- **Tokens**: Gold Token e Silver Token encontrados nos campos de loot do infobox, com a quantidade e a raridade.
- **Loot**: tokens primeiro e depois os campos `lootcomum` a `lootmuitoraro` do infobox (a TibiaWiki BR não tem
  página separada de estatísticas de loot). Os tokens ficam de fora dessa grade porque já aparecem no bloco de tokens.
  Quando a página só tem a lista geral de loot, sem raridade, o popup mostra "Pendente".
- **Sprites**: `Arquivo:<Nome>.gif` (ou `.png`) via `prop=imageinfo`.
- **Mecânica**: resumo manual baseado no texto da wiki (páginas das quests e dos bosses).

## Rotação de ataque

O quadro "Rotação de ataque" é gerado por `rotacoes.py` a cada coleta, a partir das resistências do boss
e dos dados das magias depois do update "Vocation Adjustments 2026" (16/06/2026) e dos ajustes do monk
(01/09/2026), tirados da TibiaWiki em inglês. Magias e runas de ataque dividem a recarga de 2s, então a
rotação é a ordem de prioridade: a mais forte disponível primeiro (dano = força base × resistência do boss).
O SD (força 150) entra na posição certa, e o que for mais fraco que ele aparece como "economia".

Ajustes por boss ficam em `bosses.js`, no campo `rotacaoAjustes`:

```json
"rotacaoAjustes": {
  "sdPrincipal": true,
  "semMorte": true, "semTerra": true, "semEnergia": true,
  "nota": "observação geral",
  "notas": {"knight": "observação só do knight"}
}
```

Se a CipSoft mudar força ou recarga de magias, atualize a tabela `MAGIAS` no topo de `rotacoes.py` e rode a coleta.

## Fases e alvos

Cada boss pode ter o campo `fases` em `bosses.js` (formas, minibosses e criaturas que importam na luta):

```json
"fases": [
  {"nome": "Hunger Worm", "dica": "Mate: abre um buraco por ~10s."},
  {"nome": "The Hunger", "dica": "...", "elementosAjuste": {"fogo": "110%"}, "hpAjuste": "130000"}
]
```

A coleta busca HP, resistências e sprite de cada fase na wiki BR e calcula o melhor ataque de cada
vocação contra ela (as 2 primeiras magias da rotação). `elementosAjuste` e `hpAjuste` corrigem dados que a
wiki BR não tem (vários vieram da wiki em inglês). O boss também aceita `elementosAjuste`.

Os Avulsos aparecem em ordem de level recomendado (`ORDENAR_POR_LEVEL` no topo de `app.js`).

## Ataque e defesa por elemento

- **Ataque**: `rotacoes.elementos_ataque` escolhe o elemento de cada vocação para a luta inteira. Cada alvo tem
  peso: o boss vale 1; cada fase usa o campo `peso` (1 = forma/miniboss, 0,5 = summon que precisa morrer,
  0 = imune/evitar). Para cada opção (ex.: sorcerer "energia + SD") soma-se o melhor elemento da opção em cada
  alvo. Empates: sorcerer prefere energia, druid prefere gelo (magias de área mais fortes). Para forçar uma
  escolha: `"rotacaoAjustes": {"ataque": {"sorcerer": ["fogo"]}}`.
- **Defesa**: campo manual `defesa` no boss: `{"elementos": ["energia"], "melee": true, "nota": "..."}`.
  Com `melee`, knight e monk também recebem proteção física.

## Página de Outfits

`python coletar_outfits.py` lê as seções "Required Equipment" das páginas "<Outfit> Outfits Quest/Spoiler"
da TibiaWiki em inglês, aplica as correções da lista `CORRECOES` (no topo do script), descobre quem dropa
cada item e baixa os sprites (outfit completo masculino/feminino e itens).

A ordem da tabela é a da janela de outfits do jogo: o ID de aparência (`male_id`/`female_id` da wiki).
Outfits do tipo Basic (vêm com a conta) e Premium (vêm com a Premium) já contam como "tenho" no outfit base.
O texto de como conseguir as partes sem itens fica em `outfits-extra.js` (editado à mão).

## Montarias (`montarias.html`)

`python coletar_montarias.py` lê `Category:Mounts` da TibiaWiki em inglês (ID da montaria = ordem do jogo,
preço na Store, imagens) e o campo "method" da TibiaWiki BR (texto em português). O Rented Horse fica de fora
(é alugado por 24h). O ícone do menu sai de `novo-tema/*ontaria*.png` ao rodar `python gerar_tema.py`.

## Bestiário (`bestiario.html`)

Tabela com todas as criaturas do bestiário (833): nome, classe, dificuldade, pontos, kills necessárias,
tempo estimado e respawn sugerido, com uma caixa para marcar as já completas (fica salvo no navegador,
`localStorage`). Dá para ordenar pelo cabeçalho, buscar e filtrar por classe, dificuldade e situação.

- Dados: `python coletar_bestiario.py` gera `bestiario-dados.js` e baixa as imagens em `img/bestiario/`.
- Pontos e kills seguem a tabela oficial (TibiaWiki, página Cyclopedia); criaturas "Very Rare" pedem 5 kills.
- A lista é dividida por classe (seções que abrem e fecham); as completas vão para o fim da própria classe.
- Também dá para marcar, por criatura, o **Echo Warden** morto (Echo Raids, Summer Update 2026: a primeira morte do
  Warden dá charm points: 1/2/5/10/15/30 conforme a dificuldade, somados nas estatísticas) e o **Soul Core** feito no
  Soulpit (Animus Mastery). Criaturas novas sem dificuldade na wiki aparecem como "A confirmar".
- **Extrair lista em texto**: gera uma lista simples (não completas, completas, Wardens, Soul Cores feitos ou que faltam)
  para copiar e mandar no WhatsApp/Discord, e compara com uma lista colada de outra pessoa (o que você já tem e o que falta).
- No fim da página, **Bestiários completos** repete as criaturas completas numa lista só (sem divisão por classe), com coluna de classe e ordenação própria (Ordem do jogo, Nome ou clique no cabeçalho).
- **Ordenar por: Ordem do jogo** deixa cada classe na mesma ordem do bestiário do Tibia (pelo `race_id` da TibiaWiki). Quando a wiki ainda não tem o `race_id`, ele é estimado pela versão em que a criatura foi implementada.
- Cada respawn sugerido tem uma badge com o tipo recomendado pelo TibiaPal: **1x** (respawn normal), **Rapid** (melhor no rapid respawn) ou **Evento** (só em raids/eventos/quests).
- Respawn e tempo vêm do TibiaPal (tibiapal.com/bestiary). Quando o TibiaPal não tem a criatura, aparecem
  os primeiros locais citados na TibiaWiki, marcados com "wiki".

## Filtro avançado do Bestiary (`filtro-criaturas.js`)

Bloco "Filtro avançado" no topo da página do Bestiary (recolhido por padrão). Filtra por Delivery Task, dificuldade,
ocorrência, classe, faixa de HP e XP, fraqueza a um elemento, situação no bestiário e Soul Core, e ordena por HP, XP,
XP/HP, charm points, kills ou fraqueza. Tem atalhos (ex.: "Master por HP") e "Copiar lista".

- **Delivery Task**: a criatura pedida em cada nível do Task Board segue a dificuldade do bestiário
  (Beginner: Easy · Adept: Easy e Medium · Expert: Medium e Hard · Master: Hard e Challenging). A regra fica em `criaturas-util.js`.
- `criaturas-util.js`: funções comuns ao filtro, ao mapa e às calculadoras (tiers, elementos, sprites).

## Dados extras (`coletar_extras.py` → `criaturas-extra.js`)

`python coletar_extras.py` (depois do `coletar_bestiario.py`) lê na TibiaWiki em inglês as resistências (`*DmgMod`),
armadura, mitigação e velocidade de cada criatura do bestiário, e a página "Delivery Task" (itens, quantidade mínima e
máxima, preço no NPC) com quem dropa cada item (`droppedby`). Imagens dos itens em `img/task-itens/`; as que a wiki recusar
são carregadas direto da TibiaWiki pelo navegador.

## Map (`mapa.html`, `mapa.js`)

- **Mapa**: `python gerar_mapa.py` baixa as 16 imagens de andar do projeto tibiamaps
  (https://github.com/tibiamaps/tibia-map-data; 1 pixel = 1 sqm) para `img/mapa/`. Exibido com o Leaflet 1.9.4 (`lib/leaflet/`).
- **Spawns**: o mesmo script lê a lista do Task Delivery Map do TibiaRoute (https://tibiaroute.com/api/delivery-task-spots,
  cópia em `img/mapa/tibiaroute-spots.json`, fora do git): cada local com nome da área, free ou premium (cristal vermelho ou
  verde) e spawns por andar. As criaturas do bestiário que o TibiaRoute não tem vêm do mapa do servidor aberto Canary
  (https://github.com/opentibiabr/canary, `otservbr-monster.xml`), agrupadas pela distância. HP e XP continuam os do
  bestiário (TibiaWiki), que estão mais atualizados. `--forcar` baixa tudo de novo.
- **Agrupamento**: com o mapa afastado, os spawns de cada criatura que ficam perto na tela viram um ícone com o número de
  monstros; aproximando, os grupos se desfazem até cada spawn ter o seu ícone (zoom máximo). Clicar num grupo aproxima.
- **Locais**: a aba Locais da criatura lista as áreas da maior para a menor, com o cristal, os andares e os mobs; clicando,
  o mapa vai até lá e abre a contagem por andar (cada andar também é clicável) e o botão "Copiar link deste spawn". Cada local
  mostra o **Depot** mais perto (cidade com depot, em linha reta; lista `COM_DEPOT` em `mapa.js`).
- **Criaturas juntas**: "+ Ver junto com outra criatura" mostra até 4 criaturas ao mesmo tempo, cada uma com um anel de uma
  cor, e lista os lugares onde duas ou mais têm spawns a até 50 sqm um do outro, em andares que se cruzam.
- Abas: **Monstros** (filtros de Delivery Task, conta free/premium, dificuldade, classe e bestiário)
  e **Minhas** (criaturas e itens marcados com estrela, salvo por personagem na chave `mapaMinhas`). Os itens das Delivery
  Tasks ficam em Bounty Talisman > Itens de Task.
- **Sem spawn no mapa**: no fim da lista, as criaturas do bestiário que nem o TibiaRoute nem o Canary têm (áreas novas, quests,
  raids, eventos). `gerar_mapa.py` grava em `window.SEM_SPAWN` o local aproximado pela TibiaWiki ({{Mapper Coords}} da criatura
  ou, se o texto citar no máximo dois lugares, da página da área; cache em `img/mapa/wiki-locais.json`). O mapa mostra um ícone
  tracejado nesses pontos.
- `mapa.html#c=Dragon` abre direto na criatura (`#c=Dragon&spot=3` já no 3º local da lista); `mapa.html#g=Dragon,Wyrm`
  com várias criaturas juntas; `mapa.html#i=Compound Eye` no item; `mapa.html#s=Radiant Acolyte` numa criatura
  sem spawn. Andar: botões ▲▼ ou PageUp/PageDown. Voltar para a lista recentraliza o mapa em Thais.

## Bounty Talisman (`talisma.html`, `talisma.js`)

- **Progresso** (`#progresso`): os quatro bônus do talismã (dano, life leech, loot: 2,5% a 50%; Bestiary em dobro: 5% a 100%).
  Até 10% (20% no Bestiary) o passo é 0,5% e o upgrade n custa 12n − 7 Bounty Points (TibiaWiki, tibia.gg). Depois, segundo
  jogadores (TibiaQA), o passo cai para 0,25% até 20% e 0,1% até 30%, e o custo sobe +2 por upgrade; acima de 20% o custo é
  estimativa e acima de 30% a página não calcula. Também: Bounty Points disponíveis, slots de criaturas preferidas
  (300/600/900/1.200), a Permanent Weekly Task Expansion (chave `expansoes`, a mesma da página Charms), compras com Elite
  Bounty Points e a tabela das Bounty Tasks. Salvo por personagem em `bountyTalisma`.
- Ícones do jogo em `img/talisma/`: talismã, Reroll Token e Bounty Tasks da TibiaWiki EN; Bounty Points do Anniversary
  Calendar da TibiaWiki BR (`bounty-points.png`, 32px, no título; `bounty-points-24.png` recortado, mostrado em 12px junto
  dos números e no quadro de estatísticas; o antigo `pontos.png`, 9px, não é mais usado); os quatro bônus,
  talismã semanal, reroll, Silver/Gold/Platinum e Elite da TibiaWiki BR (salvos pelo navegador: o site recusa download por script).
- Ícones do Anniversary Calendar (30 anos, dez/2026) em `img/calendario/`, da TibiaWiki BR ("Anniversary_Calendar"), salvos
  pelo navegador para uso futuro: os 15 bônus diários (32px), o emblema de 30 anos e as montarias Anniversary Horse/Spider
  nas 5 cores (GIF 64px). O de Bounty Points
  virou o ícone de Bounty Points do site (cópia em `img/talisma/`); Onslaught, Ruse, Momentum, Transcendence e Amplification
  são usados na caixa Exaltation Forge da página Equipamentos.
- Indicador de tier dos itens em `img/tier/`: `tiers.png` é o "Equipment Tier Icons.png" da TibiaWiki EN (90x8, a arte do
  cliente), salvo pelo navegador (`?format=original`, senão a wiki entrega webp ou uma imagem genérica); `tier-1.png` a
  `tier-10.png` são os recortes de 9x8, mostrados no canto de cima à esquerda do sprite, como no jogo.
- **Itens de Task** (`#itens`): `TASK_ITENS` de `coletar_extras.py` (página "Delivery Task" da TibiaWiki; quem dropa vem do
  item ou, se faltar, da tabela de loot das criaturas). A Delivery Task do item é a das criaturas que o dropam; o filtro de
  level esconde as que só caem em tasks acima do level (Adept 30, Expert 150, Master 400). A estrela usa `mapaMinhas.itens`
  (aparece em Minhas, no mapa).
- Tasks por dificuldade (`criaturas-util.js`): Beginner = fáceis Common/Uncommon; Adept = fáceis e médias; Expert = médias e
  difíceis; Master = difíceis e desafiadoras; Very Rare nunca.

## My Character (`personagem.html`, `outfits.html`, `montarias.html`, `expansoes.html`)

- Seção **My Character** do menu, logo depois de News (`menu.js`, `paginas: [...]` reúne várias páginas numa seção):
  Stats, Outfits, Mounts e Expansões (Charms fica na seção Bestiary, `paginas: ["charms"]`). Outfits e Mounts têm o destaque forte (4º campo "secao" no submenu, com ícone).
  Ícone da seção: `tema/collection/icone-personagem.png` (gerar_tema.py, a partir de `novo-tema/*Chapéu*.png`).
- **Stats** (`personagem.js`): ficha completa do personagem ativo pela API do TibiaData (`/v4/character/NOME`): dados do
  tibia.com, conta (`account_information`, `other_characters` com online/offline), mortes e achievements exibidos. Ranking:
  percorre `/v4/highscores/MUNDO/experience/all/N` (até 20 páginas = top 1.000) e para quando os levels ficam abaixo do dele;
  dele vem a experiência exata, e o % do level usa a fórmula 50/3 × (L³ − 6L² + 17L − 12). Guardado por personagem em
  `personagemFicha` (ficha + ranking, renova após 15 min / 1 h) e `personagemExp` (um registro [level, exp] por dia, que
  monta o gráfico de experiência por dia). Se o TibiaData cair, mostra os últimos dados guardados.
- **Outfits**: outfits e Store Outfits na mesma página; clicar num item dentro do outfit aberto mostra quem dropa e onde é usado.
- **Mounts**: coluna Item com o sprite do item de domar (`montarias-itens.js`, do campo `taming_method` da TibiaWiki;
  sprites em `img/montarias/itens/`).
- Charms: os 14 Major Charms (Charm Points) e os 11 Minor Charms (Minor Charm Echoes) da categoria
  "Charms" da TibiaWiki, com efeito por nível e custo de cada nível (desbloquear / II / III). Marque o nível de cada um:
  a página soma os gastos e compara com os Charm Points ganhos pelo que está marcado no Bestiary (completos + Echo Wardens).
- Bounty Talisman > Hunting Task Shop (`talisma.js`, `#loja`): Bonus Promotion Points (`promoHunt`/`promoElite` em `bountyTalisma`, 0 a 50; custo do n-ésimo = 100 + 50·n·(n−1), igual nos dois), Weekly Upgrade e Reroll Token Limit. O quadro de estatísticas mostra essas compras no grupo Bounty Talisman (as expansões da Store ficam no grupo Expansões).
- Expansões (`expansoes.html`, mesmo `charms.js`): Charm Expansion, Permanent Prey Slot e Permanent Weekly Task Expansion (Store).
- Salvo por personagem em `charms` ({ nome: nível }) e `expansoes`. Ícones em `img/charms/` (TibiaWiki EN).
- `window.TCCharms` (dados e `resumo()`) é usado pelo quadro de estatísticas, que carrega `charms.js` sozinho nas outras páginas.

## Calculators (`calculadoras.html`, `calculadoras.js`)

Uma calculadora por página (`calculadoras.html#id`), com uma barra no topo para trocar. Fórmulas da TibiaWiki.

- **Loot Split** (`#loot-split`): lê o Party Hunt Analyzer, divide o lucro (balance menos gastos extras) em partes iguais e
  gera os comandos `transfer X to Nome` do banco.
- **Exercise Weapons** (`#exercise`): pontos para passar do skill s = A × b^(s − c) (A: ML 1600, melee/fist 50, distance 30,
  shielding 100; c: 0 no ML e 10 nos outros; b pela vocação). Por carga: 7,2 (melee/wraps), 4,32 (bow), 14,4 (shield) ou
  600 de mana; dummy da casa +10%; double skill ×2. Preços do NPC desde 01/10/2026: 434.028 / 1.562.500 / 12.500.000 gp (25 / 90 / 720 TC). Dois modos: skill desejado ou armas usadas.
- **Imbuements** (`#imbue`): só Vampirism, Void e Strike, cujos pacotes de material o NPC troca por 2 gold tokens cada.
  Compara, pacote a pacote, o preço no Market com 2 tokens e diz a melhor mistura em cada nível (com a taxa 7.500 / 60.000 / 250.000).
- **Exp Share** (`#exp-share`): o menor level precisa ser ≥ 2/3 do maior, arredondado para baixo (level 100 divide com 66 a 151, como na TibiaWiki e no TibiaPal); bônus 20/35/70/100% por vocações diferentes.
- **Stamina** (`#stamina`): offline, 1 min a cada 3 até 39:00 e a cada 6 acima disso, começando após 10 min.
- **Blessings** (`#bless`): regular 200 × (level − 20) entre 30 e 120, depois 20.000 + 75/level; enhanced +30% até 120,
  depois 26.000 + 100/level; Twist of Fate até 50.000; Henricus +10%.
- **Charm Finder** (`#charm-finder`): lê "Killed Monsters" do Hunt Analyzer e distribui os charms (1 por criatura,
  1 criatura por charm, até o limite de charms ativos) maximizando kills × vida × dano do charm.

## Ícones de Map e Calculators

A arte fica em `novo-tema/` (arquivos com "Mapa", "Ábaco"/"Calculadora" e "Talisman"/"Bounty"/"Medalhão" no nome). Para trocar, salve a nova lá e rode `python gerar_tema.py`: ele gera `tema/collection/icone-mapa.png`,
`icone-calculadoras.png` e `icone-talisma.png` (64×64).

## Imagens da TibiaWiki carregadas direto (`gerar_imagens_wiki.py`)

A wiki recusa o download das imagens por script, mas o navegador carrega o endereço da CDN (static.wikia.nocookie.net)
quando a página não manda o Referer. `python gerar_imagens_wiki.py` pergunta à API da wiki esses endereços e grava
`imagens-wiki.js` (itens de Delivery Task sem imagem local, materiais de imbuement e ícones das blessings). As páginas que usam
(`mapa.html`, `calculadoras.html`) têm `<meta name="referrer" content="no-referrer">`.

## Mounts de frente (`gerar_montarias_frente.py`)

Os GIFs da wiki giram pelas 4 direções. `python gerar_montarias_frente.py` (depois de `coletar_montarias.py`) grava
`img/montarias-frente/` só com a animação de frente e `montarias-frente.js` com o recorte de cada uma.

## Menu lateral

Como no tibia.com: ao abrir uma página só a seção dela fica aberta; clicar no título de uma seção abre ou fecha (sem sair
da página) e a setinha marca o item atual (`PADRAO` em `menu.js` diz qual item marcar quando a página abre sem `#`).
