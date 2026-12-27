# Passo 108 · Mensagens e Documentos sem repetição

**Parte de:** pedido de 26/12/2026.
**Depende de:** 51, 81, 91, 106
**Esforço:** P
**Situação:** feito em 27/12/2026. Só telas, sem migração.
**Objetivo:** cada selo e cada aviso na tela informa alguma coisa.

## Antes

- **Mensagens:** a regra de quem lê os bilhetes ocupa uma faixa inteira, em letra de telegrama, acima da conversa. "Denunciar" se repete em cada mensagem recebida. A conversa é cinza sobre cinza, sem o papel branco das outras telas, e sobra espaço vazio embaixo.
- **Documentos:** todo working paper em aberto traz o selo "Aberto a propostas". Como são todos, o selo não distingue nenhum. Os cartões pequenos têm alturas diferentes ("DPO 16 de 30" quebra em duas linhas).

## Como fica

1. **A regra dos bilhetes vai para onde se escreve:** uma linha discreta acima do campo, na conversa de bilhetes e no "Novo bilhete". Quando a mesa pode ler, ou bloqueou os bilhetes, a linha tem ícone e cor de alerta. Ninguém escreve sem ver a regra.
2. **"Denunciar" vira um ícone pequeno** ao lado da hora, com nome para o leitor de tela e dica. O caminho continua em dois toques, e a área de toque tem 44 px no celular.
3. **A conversa fica sobre o papel branco** e usa a altura da tela no notebook.
4. **Em Documentos, o selo só aparece quando distingue:** "em debate", "2 propostas", "Só para leitura", "Em votação", "Aprovado". O estado normal fica na frase que já existe acima da lista.
5. **Os cartões pequenos têm a mesma altura**, com a contagem na mesma linha.

## Como fazer

- `src/routes/comite/[sigla]/mensagens/+page.svelte`: a linha da regra vira um trecho reaproveitado nos dois lugares; `<summary>` de "Denunciar" com ícone. "Moderação dos bilhetes" (mesa) e "Bloqueios" (delegação) sobem para a linha do título.
- `src/routes/comite/[sigla]/documentos/+page.svelte`: o trecho `situacao` não desenha o selo do working paper em rascunho. `situacaoDoDocumento` não muda, porque outras telas a usam.
- `src/estilos/conversas.css` e `documentos.css`.

## Como ficou

- A linha da regra é o componente `src/lib/ui/RegraDosBilhetes.svelte`. Além da conversa e do "Novo bilhete", ela aparece no "Mandar bilhete" da ficha da delegação, que também escreve um bilhete. Com os bilhetes bloqueados, ela ocupa o lugar do botão "Novo bilhete" e do campo da conversa.
- No notebook, a página não rola e a conversa vai até o pé (`.colunas-que-rolam`, a mesma regra da Crise e dos Participantes). Com muitos pedidos de entrevista em cima, a conversa para em 22rem e o conteúdo rola.
- No celular, o campo e o botão "Enviar" passavam 32 px da borda do quadro. O defeito era antigo, e foi corrigido aqui.
- O working paper de um bloco continua com o selo: ali, a situação distingue.
- A altura igual dos cartões pequenos ficou em `src/estilos/agora.css`, junto da `.grade-atalhos`.

## Testes

- `tests/108-mensagens.spec.ts` (comitê próprio): a regra aparece ao escrever, nos três casos (só quem envia e recebe, a mesa lê, bloqueados); "Denunciar" em dois toques, com 44 px no celular; a altura da conversa, também com muita coisa em cima; axe nos dois temas.
- `tests/90-texto-em-debate.spec.ts` achava os textos pelo selo "Aberto a propostas": passa a achar pelo nome.
- `tests/47-fichas.spec.ts`: a regra também aparece no bilhete da ficha.
