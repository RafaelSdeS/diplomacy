# Passo 95 · Onde estou, o que a proposta muda e os blocos à vista

**Parte de:** pedido de 23/12/2026, depois de ver os passos 90 a 94 na tela.
**Depende de:** 91, 92
**Esforço:** M
**Situação:** feito em 23/12/2026. Só telas, sem migração.

## O que estava errado

- Na trilha do tópico (Agenda, Working papers, Projeto, Fase de ação, Resolução), a única etapa marcada era a do trabalho atual. Ao abrir a Agenda com o debate já nos working papers, a marca ficava em outra etapa, e nada dizia qual página estava aberta.
- Os blocos eram uma tela sem lugar no menu, a que se chegava por um atalho de Documentos ou pelo fim da Sessão.
- A lista de propostas dizia "Operativa 4", e a pessoa procurava a cláusula 4 no texto.

## Como fica

- **A trilha responde a duas perguntas.** A página aberta tem o **contorno**. A etapa em que a sala trabalha tem o **preenchimento** e diz "em curso". As duas podem ser a mesma. Só o tópico em debate tem uma etapa "em curso": no outro, a etapa em que ele parou fica em negrito.
- **Os blocos moram no Comitê**, logo depois dos tópicos: ver, criar ("Novo bloco", sem rolar), entrar, sair e mudar os redatores. O atalho de Documentos e o botão da Sessão levam até lá, e o endereço antigo (`/comite/<sigla>/blocos`) também.
- **A proposta aponta a cláusula.** Com o mouse em cima de uma proposta, ou no foco do teclado, a cláusula ganha o destaque dourado no texto. Se ela estiver fora da tela, a página rola até ela. Vale para as propostas abertas e as decididas, no texto da sala e na agenda. Com o painel da cláusula aberto, o destaque continua.
- **A lista diz a posição já marcada** ("Sua posição: Apoio"), e não só a que falta. O apoio automático de quem propõe (passo 66) já existia, mas não aparecia ali. O aviso depois de propor também o diz.

## Como é feito

- `TrilhaDoTopico.svelte` recebe `aqui`, a etapa da página, e `emDebate`. Cada tela já sabe o tópico em debate; lê-lo em `carregarOrdem` faria a Agora buscar um dado a mais a cada mudança da sessão (o `15-offline` cobra).
- `src/lib/realce.ts`: `realcar` lê o `data-lugar` da linha apontada, e `aVista` rola até a cláusula. A escuta é por `mousemove`: a rolagem muda o que está sob o mouse parado, e com `mouseenter` o destaque pularia de uma proposta para outra.
- `src/routes/comite/[sigla]/Blocos.svelte` é a tela antiga, agora uma seção do Comitê.

## Testes

- `tests/95-onde-estou.spec.ts`: o contorno e o preenchimento, o destaque pelo mouse e pelo teclado, a rolagem até a cláusula, o item da agenda e os caminhos até os blocos.
