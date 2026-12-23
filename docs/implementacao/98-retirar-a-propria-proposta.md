# Passo 98 · Quem propôs retira a própria proposta

**Parte de:** pedido de 23/12/2026, junto com o passo 97.
**Depende de:** 63, 60, 97
**Esforço:** P
**Situação:** feito em 23/12/2026. Com migração.

## O que estava errado

Quem propunha com um engano não tinha como voltar atrás: a proposta ficava em debate até a presidência rejeitá-la. Pontos e moções já se retiravam.

## Como fica

- No painel, quem propôs vê **"Retirar a proposta"**, com confirmação, porque as posições já marcadas saem junto do debate.
- Vale na sala e na agenda, enquanto a proposta está aberta. Na agenda, a mesa também retira a que ela mesma fez. A mesa não retira a de uma delegação: ela rejeita.
- A proposta retirada fica no histórico do texto, em "Decididas", com o selo "retirada". Não é uma decisão, e a ata não a lista.

## Banco

`20270115090000_retirar_a_propria_proposta.sql`: o status `retirada` em `proposta_alteracao` e `alteracao_agenda`, e as funções `retirar_proposta` e `retirar_alteracao_agenda`.

## Testes

- pgTAP: `98-retirar-a-propria-proposta.test.sql` (só quem propôs, só aberta, as posições ficam, sem hora de decisão).
- `tests/97-propostas-num-toque.spec.ts`: retirar na sala e na agenda, e a lista de quem está com a tela aberta.
