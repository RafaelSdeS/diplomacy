# Passo 92 · As propostas à vista, com as mesmas palavras

**Parte de:** pedido de 23/12/2026 (a aba dos documentos não estava intuitiva).
**Depende de:** 63, 64 e 91
**Esforço:** M
**Situação:** feito em 23/12/2026. Só telas, sem migração.

## O que estava errado

Num working paper, a coluna ao lado contava as propostas e tinha um filtro, mas não as mostrava: era preciso abrir cláusula por cláusula. A agenda faz a mesma coisa com outras palavras ("alteração", "incluir", "recusar"). E a delegação que não é redatora do bloco só deixava de ver o botão de propor, sem saber por quê nem a quem levar a ideia.

## Como fica

- **Todas as propostas ao lado do texto**, na sala e na agenda: onde é, o que muda e "falta a sua posição" ou "consenso". A linha abre o painel do lugar dela. O filtro só aparece com mais de três propostas.
- **As mesmas palavras na agenda e nos textos:** a delegação faz uma *proposta*, a sala marca posição, e quem decide *aceita* ou *rejeita*. Na agenda, aceitar sem o sinal de consenso passou a pedir confirmação, como já era nos textos.
- **Quem não é redator** lê "Quem propõe pelo bloco Cone Sul: Chile." e tem o botão "Conversa do bloco".

A proposta (`src/lib/ui/Proposta.svelte`), a lista (`src/lib/ui/PropostasAbertas.svelte`) e o sinal de consenso (`src/lib/propostas.ts`) são os mesmos nas duas telas.

As mensagens de recusa do banco sobre a agenda ainda dizem "alteração". Trocá-las pede uma migração, e a tela não deixa chegar a elas.

## Testes

- `src/lib/propostas.test.ts`: quando há consenso.
- `tests/90-texto-em-debate.spec.ts`: a lista ao lado, "falta a sua posição" que some ao responder, o redator e a conversa do bloco.
- `tests/22-agenda.spec.ts` e `tests/56-ordem.spec.ts`: a proposta na agenda, do pedido à decisão.
