# Passo 104 · A Coletiva começa pelo que está em andamento

**Parte de:** pedido de 26/12/2026.
**Depende de:** 17, 45
**Esforço:** P
**Situação:** feito em 27/12/2026. Só telas, sem migração.
**Objetivo:** a Diretoria da Press conduz a coletiva sem passar por um formulário que já usou.

## Antes

- O formulário "Abrir coletiva" fica sempre no topo, mesmo com uma coletiva em andamento, e "Encerrar a coletiva" vem antes da pauta.
- "(encerrada)" está fixo em português, fora do `t()`.

## Como fica

1. **Sem coletiva aberta:** um botão "Abrir coletiva", que abre um modal com o título.
2. **Com uma aberta:** primeiro "Conduzir a coletiva" (quem responde e a próxima), depois a pauta. "Encerrar a coletiva" fica no fim da condução, com a confirmação que já tem.
3. A situação "encerrada" vira um selo, traduzido.

## Como fazer

`src/routes/press/coletiva/+page.svelte`: `AcaoEmModal` no lugar do formulário, e a ordem dos blocos.

## Como ficou

- O botão "Abrir coletiva" só existe sem coletiva aberta: abrir uma segunda fecharia a primeira no meio.
- "Nova pergunta" desceu para junto da pauta, depois da condução.
- "Encerrar a coletiva" fica no fim da condução, ao lado do telão.

## Testes

`tests/45-coletiva-oral.spec.ts` e `tests/17-comunicacao.spec.ts` abrem a coletiva pelo modal; com ela aberta, o botão de abrir não aparece.
