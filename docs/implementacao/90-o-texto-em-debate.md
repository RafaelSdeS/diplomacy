# Passo 90 · O texto em debate e o que espera cada um, iguais em todas as telas

**Parte de:** pedido de 23/12/2026 ("algumas partes deste projeto não estão muito intuitivas. Por exemplo, a dos documentos").
**Depende de:** 63, 69 e 81
**Esforço:** P
**Situação:** feito em 23/12/2026. Só telas, sem migração.

É o primeiro de cinco passos (90 a 94). A aba Documentos ficou pela metade quando o app passou de "cada bloco escreve" para "a sala escreve junto": nomes e telas ainda falavam do jeito antigo. Este passo tira os defeitos e os textos errados; o desenho novo da aba vem no 91.

## O que estava errado

- O nome de um documento em "Seus documentos" e na etapa "Resolução" abria uma prévia que nunca carregava os textos da sala.
- Trilha, Agora e painel abriam **o primeiro** working paper do tópico, mesmo com o debate em outro.
- "Para você" (Documentos) e "Precisa de você" (Agora) faziam contas diferentes, e nenhuma pedia a assinatura do projeto nem a posição nas propostas.
- A sala e os documentos da mesa não tinham o caminho de volta a Documentos.
- As telas falavam em "emendas", "avaliar" e "escrever documentos" no bloco, que não existem mais. "Aprovado" era o working paper que virou projeto e também a resolução.

## Como fica

- **O texto em debate** é uma regra só (`textoEmDebate`, em `src/lib/ordem.ts`): o projeto do tópico; antes dele, o working paper com a cláusula em foco ou o do item "Em debate" na agenda (o mais adiante, porque o foco antigo não se apaga sozinho); sem sinal, o primeiro da agenda. O subitem conta para o item grande dele.
- **O que espera cada um** também (`src/lib/pendencias.ts`), com as mesmas linhas nas duas telas:

  | Quem | O que aparece |
  |---|---|
  | Delegação | Propostas sem a sua posição; projeto ou resposta à crise sem a sua assinatura; DPO por enviar |
  | Mesa | O projeto recolhendo assinaturas (3 de 5) e, com o mínimo, pronto para a fase de ação; a resposta à crise, quando já tem o mínimo |

  A observadora não vê o pedido de assinar o projeto, nem a delegação num comitê de tecnologia restrita com a sessão aberta: o banco recusaria.
- **A situação do documento** diz o que acontece com ele (`situacaoDoDocumento`): "Aberto a propostas", "Virou projeto", "Recolhendo assinaturas", "Na fase de ação", "Resolução aprovada", "Rejeitado na votação". Os documentos antigos dos blocos mantêm os nomes deles.
- **O nome abre o documento**, e a prévia de documento saiu do código (a do DPO, da carta e da matéria continua).
- **Agora:** o título "Precisa de você" fica ao lado das linhas, para a tela continuar sem rolar em 1366×768.

## Testes

- `tests/90-texto-em-debate.spec.ts`: três working papers com o debate no segundo, aberto de Documentos e da Agora; a proposta sem posição e a assinatura do projeto nas duas telas; o documento aberto por "Seus documentos"; o caminho de volta.
- `src/lib/pendencias.test.ts`, `ordem.test.ts`, `formatacao.test.ts` e `trilha.test.ts`: as regras, com a observadora, a crise encerrada e o documento antigo de bloco.

## Próximos

91 (aba Documentos em duas colunas), 92 (sala e agenda com o mesmo desenho e as mesmas palavras), 93 (Sessão e painel ligados ao texto em debate) e 94 (nomes no resto do app: em português, sempre "mesa"; "bureau" só em inglês).
