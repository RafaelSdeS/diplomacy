# Passo 94 · Um nome para cada coisa

**Parte de:** pedido de 23/12/2026 (partes do app não estavam intuitivas).
**Depende de:** 90 a 93
**Esforço:** P
**Situação:** feito em 23/12/2026. Só textos, sem migração.

## O que estava errado

A mesma coisa tinha mais de um nome, e o mesmo nome valia para coisas diferentes. A mesa era "mesa" e "bureau". O painel era "Painel" no menu, "Presidência" no título e "Painel da presidência" no botão. "Nota" era a nota de crise, a anotação do caderno e a da coletiva.

## Como fica

| Antes | Agora |
|---|---|
| bureau, mesa | **mesa**, em português; **bureau**, em inglês (era "dais" quase sempre) |
| Painel, Presidência, Painel da presidência | **Painel**. "Presidência" é só o papel de quem preside |
| Nota (caderno, sessão e coletiva) | **Anotação**. "Nota" é só a nota de crise |
| Respostas da crise; "Enviar à crise" e "A crise está analisando" | **Respostas da mesa às suas notas**; "Enviar à mesa" e "A mesa está analisando": quem responde é a mesa (passo 70) |
| Escrever à crise | **Escrever nota ou diretiva** |
| "Penholder" e "drafter", em inglês | **drafter** |

As regras de procedimento (`docs/regras-de-procedimento.md`) e as Regras do comitê, no app, também dizem "mesa".

Uma mensagem que vem do banco ainda diz "bureau" ("O bureau ainda não aprovou este pedido."), e outras duas o app não deixa aparecer. Trocá-las pede uma migração: entram na próxima que mexer nessas funções.

No caminho, um acerto de largura: na apresentação e na sessão guiada, com a tela em 320 px, a página ficava 2 px mais larga enquanto a fonte não chegava. O conteúdo agora não alarga a página (`.app`, em `src/estilos/layout.css`).

## Testes

- `src/lib/i18n.test.ts`: nenhum texto de tela em português diz "bureau", e nenhum em inglês diz "dais".
- Os testes de ponta a ponta usam os nomes novos.
