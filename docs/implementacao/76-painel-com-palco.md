# Passo 76 · O painel da presidência com um palco no centro

**Parte de:** pedido de 22/12/2026: o painel estava confuso; o gavelling.com serviu de referência de limpeza, sem o lado de jogo.
**Depende de:** 30, 51, 59 e 66
**Esforço:** M
**Situação:** feito em 22/12/2026. Só telas: não muda o banco.
**Objetivo:** uma tela com um assunto só, quem fala e o tempo, e os botões sempre no mesmo lugar.

## Como ficou

1. **Palco:** bandeira, país e relógio grandes. Três botões fixos: Pausar, Encerrar fala e Dar a palavra a X. O destaque fica em "Encerrar fala" enquanto alguém fala e em "Dar a palavra" quando ninguém fala.
2. **Delegações à esquerda:** as placas levantadas em cima, as demais embaixo. Um clique numa placa põe a delegação entre os próximos (até quatro) e já salva; outro clique tira. Quem não levantou a placa aparece só para consulta, porque a presidência escolhe entre as placas. A exceção é a delegação que preside, que pode dar a palavra a si mesma.
3. **Maiorias à vista:** presentes, maioria simples e dois terços, para as votações procedimentais.
4. **"Para decidir"** é uma faixa acima do palco, com os mesmos modais.
5. **Barra curta:** Chamada, Agenda e Lançar crise. O que se usa pouco fica num só menu, "Mais opções".
6. **Tempo de fala com um toque:** 30, 60, 90 e 120 segundos no palco. O resto segue em "Ajustes".

Dar a palavra a uma placa passou de um clique para dois (escolher e dar). É o preço de um botão só, e evita dar a palavra por engano.

## No código

- `presidencia/ColunaFila.svelte` é a coluna das delegações, e `ColunaPalavra.svelte`, o palco.
- `quemFalaASeguir` (`src/lib/sessao.ts`) decide quem o botão e o Enter chamam: primeiro a lista em uso; no debate por lista, a primeira placa; senão, o primeiro dos próximos.
- `maiorias` (`src/lib/votacao.ts`) repete as contas do banco.
- Os cliques seguidos nos próximos vão ao banco em fila, para o segundo não apagar o primeiro.

## Fora deste passo

A mesma ideia na Sessão da delegação e na Agora, se o uso pedir.
