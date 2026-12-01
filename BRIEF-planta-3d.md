# Brief — Planta 3D humanizada da Essência (Fase 2 / shape)

Status: proposta aguardando confirmação. Nenhum código escrito.

## 1. Trabalho e público

A banca do TCC chega por duas portas: projetada numa parede, com o aluno narrando, e depois por link, sozinha e em silêncio. Modo de visita: **Persuadir** — a banca precisa decidir que o projeto é viável, pensado e defensável.

## 2. Resultado e prova

Sucesso é a banca sair sem nenhuma das quatro dúvidas: cabe, pensaram em quem, segue a norma, é um negócio. A prova é verificável na tela, não afirmada no texto.

## 3. Tese estrutural: um palco e quatro lentes

As quatro provas não viram quatro painéis. Viram **quatro lentes sobre o mesmo modelo** — uma ativa por vez. A lente troca ao mesmo tempo o que o 3D desenha e o que o painel diz.

| Lente | Pergunta que derruba | O 3D passa a mostrar | O painel passa a dizer |
|---|---|---|---|
| **Cabe** | "Isso cabe nesse espaço?" | Cotas no piso, discos de manobra de 1,50 m, vãos de porta medidos, corredor de 1,20 m destacado | Tabela de medidas com a origem de cada número |
| **Para quem** | "Pensaram em quem de verdade?" | Percurso animado de três pessoas: cadeirante, pessoa autista, pessoa com baixa visão. O piso tátil acende no percurso | O que cada pessoa encontra, em primeira pessoa |
| **A norma** | "Segue a NBR 9050?" | Cada elemento normatizado ganha um pino; o resto apaga | Lista de verificação: exigido × projetado |
| **O negócio** | "É só bonito ou é um negócio?" | Fluxo de produção da cozinha até a entrega, lugares contados | Capacidade, giro, ligação com o plano |

A vista inicial não tem lente ativa: é só o espaço bonito, habitado e girando devagar. A primeira impressão é emocional; a prova vem quando a banca (ou você) pede.

## 4. Layout

**Desktop / projetor**
- Topo: navegação do site, como já é. Não muda.
- **Palco**: o canvas ocupa a maior parte da largura e cerca de 70% da altura da janela. Hoje ele divide espaço com o painel desde o primeiro pixel; passa a mandar.
- **Trilho de lentes**: quatro botões grandes logo abaixo do palco, rotulados pela pergunta, não pelo recurso. É o único controle legível de longe e é o que você aciona na defesa.
- **Painel**: à direita do palco, uma coluna só. Conteúdo trocado pela lente ativa, com transição curta. Nunca duas lentes ao mesmo tempo.
- **Controles de câmera** (ver de cima, girar, voltar à vista inicial): ícones pequenos num canto do próprio canvas, onde pertencem. Saem da frente das lentes.
- **Controles de acessibilidade** (alto contraste, texto maior, reduzir movimento, descrever em texto): junto do botão "Acessibilidade" que o site já tem no topo, não espalhados pela página.
- **Pinos numerados** no 3D, como na maquete de referência. Clicar abre a ficha daquele item no painel.

**Notebook e celular**
- O palco vira 16:9 no topo, o trilho de lentes rola na horizontal, o painel desce para baixo do canvas. Alvos de 44 px, como o DESIGN.md exige.

**Modo defesa**
- Setas do teclado avançam por uma sequência fixa de câmeras e lentes. Teclas 1 a 4 saltam para cada lente. Você apresenta sem procurar botão, e a banca que abre o link sozinha nunca descobre que existe — não atrapalha ninguém.

## 5. O que muda no render, em ordem de impacto por hora

Diagnóstico do `espaco3d.js` atual: o renderizador já está certo (ACES, sRGB, sombra suave PCF). O que falta não é configuração, é **luz e material**.

1. **Mapa de ambiente (PMREM / RoomEnvironment)** — materiais `MeshStandardMaterial` sem ambiente ficam mortos. É a troca que mais muda a imagem e custa menos tempo.
2. **Oclusão de contato** — escurecer onde as coisas se encontram. É o que o olho lê como profundidade.
3. **Temperatura e exposição** — a cena atual é cinza-bege; a referência é madeira quente sobre creme. Luz quente de teto e exposição ajustada aproximam muito.
4. **Texturas procedurais** — veio de madeira, junta de piso, trama de tecido. O código já gera texturas por canvas, então segue o padrão que existe.
5. **Densidade** — plantas, cadeiras, pratos, placas, pessoas. A referência convence porque está habitada.
6. **Enquadramento** — a câmera está longe e o objeto fica pequeno no quadro. Aproximar e baixar o horizonte.

Com menos de uma semana, os itens 1 a 3 entram primeiro e são o que a banca vai sentir. Os itens 4 a 6 entram na ordem em que o tempo permitir.

## 6. Limites e anti-objetivos

- O sistema visual do `DESIGN.md` não se discute: Atkinson Hyperlegible, paleta, alto contraste, contenção.
- Não recriar a densidade da prancha de referência. Ela é a fonte do conteúdo, não do layout.
- Não prometer fotorrealismo. Reflexo perfeito, sombra de vidro e iluminação global ficam fora.
- Nada de medida inventada: todo número na tela diz de onde veio, como já acontece hoje.
- O resto do site não é tocado nesta rodada.

## 7. Estados e acessibilidade

- Sem WebGL: a página inteira continua válida como documento — pinos viram lista, lentes viram seções, medidas viram tabela.
- Carregando: o palco mostra a planta baixa em 2D antes do 3D chegar.
- Teclado: cada pino é um botão; o painel recebe o foco quando abre.
- `prefers-reduced-motion`: o giro automático e os percursos param; a informação continua.
- Equivalente textual de tudo que o 3D mostra. A planta é sobre inclusão: excluir alguém aqui derruba a própria tese.
