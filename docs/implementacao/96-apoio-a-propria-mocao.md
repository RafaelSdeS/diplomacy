# Passo 96 · Quem pede uma moção já vota a favor

**Parte de:** pedido de 23/12/2026 ("tudo o que o delegado propõe deve ter o voto de apoio dele").
**Depende de:** 66, 16
**Esforço:** P
**Situação:** feito em 23/12/2026. Com migração.

## O que estava errado

Nos documentos e na agenda, quem propõe já apoia desde o passo 66. Nas moções, não: a delegação pedia o informal-informal e, com a votação aberta, tinha de votar no próprio pedido. Quem pedia a não-confiança ainda precisava assinar o pedido que acabou de fazer.

## Como fica

- **A votação de uma moção abre com o voto a favor de quem a pediu**, também quando a mesa registrou o pedido no lugar da delegação. A Sessão explica: "A moção é sua: o voto a favor entrou sozinho."
- **O pedido de não-confiança nasce assinado** por quem pede.
- O voto automático segue as regras de qualquer voto. Só entra para quem pode votar: presente na chamada, sem suspensão e sem impedimento da crise. A delegação não o troca sozinha, e a mesa o corrige no painel.
- **Não mudou:** assinar um documento continua uma decisão à parte. Quem propõe uma cláusula apoia aquela mudança, não o texto inteiro. A votação de um projeto também começa vazia.

As três mensagens do banco que ainda diziam "bureau" passaram a dizer "mesa" (passo 94).

## Banco

`20270114090000_apoio_a_propria_mocao.sql`: dois gatilhos (`votar_a_propria_mocao`, em `votacao`, e `assinar_a_propria_mocao`, em `ponto_mocao`) e a troca das três mensagens.

## Testes

- pgTAP: `96-apoio-a-propria-mocao.test.sql` (o voto entra, a mesa corrige, quem está fora da chamada não vota, a votação livre começa vazia, a assinatura) e `07`.
- `tests/95-onde-estou.spec.ts`: a delegação que pediu vê o voto registrado quando a votação abre.
