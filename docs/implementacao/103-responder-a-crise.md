# Passo 103 · Responder às notas de crise em sequência

**Parte de:** pedido de 26/12/2026.
**Depende de:** 08, 35, 70
**Esforço:** P
**Situação:** feito em 27/12/2026. Só telas, sem migração.
**Objetivo:** esvaziar a fila de notas sem procurar a próxima.

## Antes

- Depois de responder, a nota continua aberta, e a mesa procura a próxima na fila.
- Ao entrar, nenhuma nota está aberta, mesmo com dez esperando.
- Acima da fila há até cinco botões, e o principal é sempre "Lançar uma crise". "Encerrar" aparece duas vezes quando o prazo esgota.

## Como fica

1. **No notebook, a tela abre na nota que espera há mais tempo.** No celular, a fila continua primeiro.
2. **Respondida uma nota, a próxima que espera abre sozinha**, com o foco na resposta. Sem mais nenhuma: "Nenhuma nota espera a mesa".
3. **O filtro vale para a sequência:** com uma delegação escolhida, a próxima é dela.
4. **À vista, dois botões:** "Lançar uma crise" e "Nova atualização". O primeiro só é o principal quando nenhuma nota espera. "Encerrar" e "Atualizações publicadas" vão para "Mais opções"; com o prazo esgotado, "Encerrar" fica só no aviso.

## Como fazer

- `src/lib/crise.ts`: `proximaQueEspera(notas, filtro)`, sobre `ordenarFila`.
- `src/routes/crise/[sigla]/+page.svelte`: `responder` abre a próxima. A resposta escrita e ainda não enviada não se perde se uma nota nova chega.

## Como ficou

- `proximaQueEspera` (em `crise.ts`) usa a ordem da fila e o filtro de delegação. A tela só guarda qual nota está aberta: uma nota que chega não troca a aberta, e o que se escreve fica.
- Ao entrar no notebook, ou quando não há nota aberta, abre a que espera há mais tempo. No celular, a fila vem primeiro; depois de responder, a próxima abre e a tela rola até ela.
- O foco vai para a resposta só no notebook: no celular, o teclado cobriria a nota. O título da nota descreve o campo para o leitor de tela.
- Sem próxima, a coluna diz por quê: "Nenhuma nota espera a mesa" ou, com o filtro, "Nenhuma nota desta delegação espera a mesa".
- "Encerrar" e "Atualizações publicadas" ficam em "Mais opções", que só aparece quando tem o que mostrar.
- Responder é a ação principal: a 1366 × 768, "Aprovar", "Pedir ajuste" e "Rejeitar" ficam presos ao pé da coluna, sempre à vista. A contagem subiu para a linha dos botões, e "Assumir esta nota", para a linha de quem a mandou.

## Testes

- `crise.test.ts`: a próxima pela espera e pelo filtro.
- `tests/08-crise.spec.ts`: responder duas notas seguidas sem tocar na fila. A captura `fila-notebook.png` muda.
