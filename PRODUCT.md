# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Site estático já existente: HTML, CSS e JavaScript sem framework. O 3D usa three.js 0.160.0 carregado por importmap via CDN. Publicado em GitHub Pages (`gg0185465-create.github.io/essencia-pizzaria`). O trabalho desta rodada expande `espaco-3d.html` / `espaco3d.js` / `espaco3d.css`; não há decisão de stack em aberto.

## Users

Usuário primário: **a banca avaliadora do TCC**. Situação: o aluno apresenta ao vivo, em projetor ou TV, conduzindo a narração; depois a banca recebe o link e explora sozinha, sem narração. A planta precisa funcionar nos dois modos — legível a distância durante a defesa, autoexplicativa no link.

Audiência secundária declarada no DESIGN.md existente (não confirmada nesta rodada como usuário desta superfície): famílias com pessoas com deficiência, autismo, TDAH e seletividade alimentar.

## Product Purpose

Uma planta 3D interativa da Pizzaria Essência que serve de peça de defesa do TCC. Sucesso é a banca sair sem nenhuma das quatro dúvidas abaixo.

## Positioning

Prova espacial navegável: em vez de afirmar que o estabelecimento é acessível, a planta deixa a banca verificar a acessibilidade por conta própria, medida por medida, dentro do modelo.

## Operating Context

- Defesa ao vivo em projetor ou TV, operada pelo aluno.
- Depois, acesso por link em computador pessoal da banca, sem narração.
- Referência visual vinculante: prancha "MAQUETE – ESSÊNCIA PIZZARIA / PLANTA HUMANIZADA", fornecida pelo usuário.
- Já existe no site uma página 3D com a cozinha da Fase 1, a loja da Fase 2, a caixa e a pizza, com alternâncias de vista de cima, medidas, fluxo da cozinha e pessoas para comparar.

## Capabilities and Constraints

- **Prazo: menos de uma semana até a defesa.** É a restrição dominante: o escopo é priorizado por impacto percebido por hora de trabalho.
- Pedido explícito do usuário: melhorar **imagem, profundidade, cores e o modelo inteiro** do 3D até o nível da prancha de referência — ou seja, o trabalho é sobre a qualidade do render, não apenas sobre a interface em volta.
- Limite técnico declarado e aceito: WebGL em tempo real não iguala um render offline. Reflexos perfeitos, sombra de vidro e iluminação global calculada ficam fora. Materiais PBR, luz quente com sombras suaves, oclusão de contato, tone mapping e densidade de objetos ficam dentro.
- A planta precisa responder a **quatro** dúvidas da banca, confirmadas pelo usuário como todas obrigatórias:
  1. "Isso cabe mesmo nesse espaço?" — viabilidade física verificável.
  2. "Vocês pensaram em quem de verdade?" — profundidade da inclusão, percursos de pessoas diferentes.
  3. "Isso segue a NBR 9050?" — rigor normativo, norma citada por elemento.
  4. "Isso é só bonito ou é um negócio?" — ligação com o plano de negócios.
- **Decisão do usuário (fase 3): a planta da loja segue o desenho do caderno do grupo**, não a disposição da prancha de referência. A referência vale para a linguagem visual (maquete, materiais, luz, ambientação), não para o layout.
- Risco de projeto registrado: as quatro provas numa só tela foi o que produziu a densidade da prancha de referência. Precisam ser camadas acionáveis, não painéis simultâneos. Resolução pendente para a fase de arquitetura.

## Brand Commitments

Sistema visual já documentado e vinculante em `DESIGN.md`: paleta verde/creme/amarelo/roxo com valores de contraste verificados, fonte única Atkinson Hyperlegible, modo de alto contraste, alvo de toque de 44 px, movimento contido. Princípio declarado: **"contenção vence enfeite"**. Nome e assinatura: "Essência — Pizzaria Inclusiva / Feita com cuidado, servida com propósito."

## Evidence on Hand

- Repositório clonado e servido localmente em `http://localhost:8777`.
- `DESIGN.md` no repositório.
- Página 3D em funcionamento (`espaco-3d.html`, 838 linhas em `espaco3d.js`).
- Medidas já publicadas na página, com origem declarada: cozinha 4,00 × 3,50 m (≈ 14 m², lados são proposta do grupo), circulação 2,20 m, portas 0,90 m livres, forno 45 × 60 cm, freezer 299 L, bancadas 0,60–0,70 m de fundo e 0,90 m de altura.
- Medidas da prancha de referência: corredores ≥ 1,20 m, balcão a 0,75 m e 0,90 m, banheiro PCD 2,20 × 2,20 m com manobra de 1,50 m.
- Não há fotos do espaço real, orçamento fechado nem laudo técnico. Nada disso pode ser inventado.

## Product Principles

1. A banca decide a nota; toda escolha de design é medida pela dúvida que ela derruba.
2. Verificável vence afirmado: medida na tela vale mais que adjetivo no texto.
3. Uma camada por vez — a densidade é o inimigo, mesmo quando todo o conteúdo é obrigatório.
4. Duas vidas, uma página: roteiro de defesa no projetor, autoexplicação no link.
5. Contenção vence enfeite, herdado do DESIGN.md e não renegociado.

## Accessibility & Inclusion

A acessibilidade é simultaneamente o tema e o requisito: uma planta sobre inclusão que exclua alguém perde a própria tese. Requisitos herdados do sistema existente: Atkinson Hyperlegible, modo de alto contraste, texto maior, alvos de 44 px, foco de teclado visível. Requisitos específicos desta superfície, a detalhar na auditoria: alternativa sem WebGL, equivalente textual navegável por teclado e leitor de tela para tudo que o 3D mostra, e respeito a `prefers-reduced-motion`.
