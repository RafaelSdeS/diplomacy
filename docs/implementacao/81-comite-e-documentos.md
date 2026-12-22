# Passo 81 · Comitê, Documentos, DPO e Blocos

**Parte de:** pedido de 22/12/2026.
**Depende de:** 56, 61, 62, 69 e 79
**Esforço:** M
**Situação:** feito em 22/12/2026. Só telas, sem migração.

**Pedido de 22/12/2026:** a mesma clareza da Sessão nas outras telas. No celular, o Comitê tinha mais de quatro telas de altura, e o DPO, mais de cinco. Os mesmos atalhos apareciam no menu, no Comitê e em Documentos.

## Como fica

**Comitê**

- Os tópicos vêm primeiro, cada um com a trilha, que leva à agenda, aos working papers e ao projeto.
- Logo abaixo, os atalhos do que não está em outro lugar: Como funciona, Votações, Regras, Notas de crise, Telão, Atas e Guia. Os que repetiam o menu ou a aba Documentos saíram.
- Depois, as delegações (duas por linha no celular), a mesa e os documentos dela.

**Documentos**

- "Para você" vem primeiro; depois os tópicos, com o que está em debate na frente.
- Os atalhos (DPO, Blocos, Cartas e Caderno) trazem a conta dentro. No celular, ficam em duas colunas, sem a descrição.
- As linhas "DPOs" e "Cartas" saíram, porque repetiam os atalhos.

**DPO**

- Uma linha por delegação, com um botão por tópico que abre o PDF.
- A mesa comenta na linha. Retirar o DPO fica dentro do mesmo modal, que também diz quando ele foi enviado.

**Blocos**

- O bloco da delegação vem primeiro, com os membros lado a lado e "Conversa do bloco" como ação principal.
- Redatores, passar a redação e sair ficam em "Opções do bloco".
- A lista "Documentos do comitê" saiu: é a aba Documentos.

## Defeitos corrigidos

- A conta de DPOs em Documentos podia passar do total ("16 de 15"), porque comparava DPOs com delegações. Agora o total é delegações × tópicos.
- Depois do clique, a dica de um botão ficava na frente do menu que ele abria. Agora ela some (`src/lib/dica.ts`).

## Testes

- `tests/81-documentos.spec.ts` (comitê isolado): "Para você" na primeira tela do celular, a conta de DPOs, os atalhos do Comitê e o bloco da delegação na frente.
- Adaptados: `10`, `43`, `47-fichas`, `58` e `61`.
