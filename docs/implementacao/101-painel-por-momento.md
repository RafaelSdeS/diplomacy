# Passo 101 · O Painel muda com o momento da sessão

**Parte de:** pedido de 26/12/2026: melhorar o fluxo do painel.
**Depende de:** 29, 59, 61, 76, 80, 93, 106
**Esforço:** G
**Situação:** feito em 27/12/2026. Só telas, sem migração.
**Objetivo:** quem preside olha um lugar só: o que fazer agora, com a ação principal sempre à vista.

## Antes

O painel é organizado por tipo de coisa (placas, pontos, projetos, votação), e quem preside junta as partes de cabeça:

- **Não diz o que fazer agora.** A Sessão e a Agora têm "Agora" e "Depois" (`LinhaDoComite`); o painel mostra só o nome da fase.
- **Na pausa, a pergunta e os pedidos ficam separados.** O palco pergunta "Há pontos ou moções?" e conta os segundos; os pedidos estão num modal. A mesa que só acompanha já os vê abertos (passo 80).
- **Uma moção com lista especial pede o modal duas vezes:** uma para abrir a lista e outra para votar. O palco diz "Lista especial", sem dizer de qual moção.
- **Na fase de ação, o centro continua em "Dar a palavra".** O projeto, o consenso e a votação ficam em outro modal.
- **"Encerrar sessão"** acontece em toda sessão e está no menu do que "se usa pouco".
- **No celular, a ação principal fica fora da tela.** Em 360 × 740, "Dar a palavra" começa perto dos 910 px: antes dela vêm a presença, cinco botões e "Para decidir" (visto em 26/12/2026).

## Decidido pelo usuário (26/12/2026)

Dar a palavra continua em dois cliques: escolher entre as placas e confirmar no palco (passo 76).

## Como fica

A estrutura do passo 76 fica: delegações à esquerda, palco no centro, três botões fixos. Mudam o alto do centro e o que aparece em cada momento.

1. **Uma linha "Agora" e "Depois"** acima do palco, com os textos que já existem (`momentoDoComite`). Clicada, abre o caminho inteiro do comitê.
2. **O centro, por momento:**

| Momento | O que fica no centro | Ação principal |
|---|---|---|
| Plenária | A etapa, na própria linha "Agora", e o palco com a lista de oradores | Dar a palavra; no fim da lista, passar à próxima etapa |
| Debate | O palco, como hoje | Dar a palavra a X / Encerrar fala |
| Pausa | "Há pontos ou moções?", a contagem e os pedidos, com as ações | Aceitar, votar ou recusar; sem pedidos, encerrar a pausa |
| Moção em discussão | "Em discussão: Adiamento do debate, França" e a lista especial | Dar a palavra; quando todos falaram, "Votar a moção" |
| Votação | Como hoje: só a votação | Encerrar a votação |
| Fase de ação | O projeto, com o link do texto e a pergunta à sala, e o palco menor embaixo, para a leitura | Aprovar por consenso / Abrir votação |

3. **Os pedidos ficam abertos** acima do palco quando há algum: até dois na tela, e "Ver todos (n)" abre o modal de hoje. Sem pedido, a faixa some.
4. **"Encerrar sessão" vai para a barra**, com a confirmação que já tem. "Mais opções" fica com os casos excepcionais, a ordem da presidência e os atalhos.
5. **No celular, o palco vem primeiro**, e os botões da fala ficam presos ao pé (`.presa-ao-pe`, passo 79). A presença e os botões da barra descem.
6. **Os atalhos não mudam.** O Enter só dá a palavra: nunca vota nem encerra.

## Como fazer

- `src/lib/momento-do-painel.ts`: uma função pura que recebe fase, pausa, ponto em discussão, votação aberta e projetos e devolve o momento. É ela que o teste de unidade cobre.
- `presidencia/Pedidos.svelte`: sai de `ParaDecidir.svelte` com as ações de cada pedido, e serve ao painel, ao modal e à mesa que só acompanha.
- `presidencia/FaseDeAcao.svelte`: o conteúdo do modal "Projetos de resolução", com a divisão da questão. O modal continua para ver os projetos já decididos.
- `ColunaPalavra.svelte`: recebe a moção em discussão, e o cartão "Plenária de abertura" vira parte da linha "Agora".
- `LinhaDoComite` recolhida ganha a frase "Agora" no resumo, para o painel.
- `?projetos` (passo 64) continua levando ao projeto.

## Como ficou

- **O momento** sai de `momentoDoPainel`. A votação aberta vence tudo, e a moção em discussão vence a pausa: a fala da lista especial também abre uma pausa.
- **Os pedidos** ficam abertos quando ninguém fala. No meio de uma fala, só a contagem, que está sempre na faixa, mesmo com zero: se ela surgisse com o primeiro pedido, empurraria os botões do palco.
- **"Votar a moção"** ocupa o lugar de "Dar a palavra" quando todos os inscritos falaram; antes disso, fica ao lado do nome da moção. Uma lista vazia ainda espera inscrições.
- **Para caber em 1366 × 768**, com os pedidos ou o projeto no centro, o relógio parado e o cartão "Última votação" dão o lugar.
- **No celular**, a barra da sessão muda de lugar na página, não só na tela: a ordem do teclado acompanha.
- Os botões de um pedido moram em `AcoesDoPedido.svelte`, usado pela lista (`Pedidos.svelte`) e pela ficha.

## O que não pode quebrar

- Em 1366 × 768, a página não rola (`tests/43-fluxo.spec.ts`), mesmo com dois pedidos abertos.
- Os três botões do palco não saem do lugar no meio de uma fala. Um pedido que chega durante a fala aparece só como contagem, e a lista abre na pausa ou num clique.

## Testes

- `momento-do-painel.test.ts`: um caso por linha da tabela, e qual vence quando dois valem (a votação aberta sempre vence).
- `tests/101-painel.spec.ts` (comitê isolado):
  - uma moção com lista especial do pedido ao resultado, sem abrir modal;
  - na pausa, aceitar um ponto direto no centro;
  - na fase de ação, o consenso num clique;
  - em 360 × 740, "Dar a palavra" aparece sem rolar.
- Ajustar `06`, `12`, `16`, `21`, `29`, `43` e `80`: `abrirPainel` já aceita a lista aberta na tela.
- A captura de referência `presidencia-notebook.png` muda (`npm run capturas`).
