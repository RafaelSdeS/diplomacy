# Passo 69 · A crise no padrão da sala

**Parte de:** pedido de 01/12/2026: "eu gostaria que a Crise seguisse o mesmo padrão do resto do projeto: um único documento com vários blocos com alguns redatores que o alteram. E também, proponha algumas possíveis melhoras para o sistema da Crise no geral".
**Depende de:** 08, 35, 63, 66
**Esforço:** M–G
**Objetivo:** a resolução de crise passa a ser um documento de toda a sala, como o working paper. A crise ganha cinco melhorias escolhidas pelo usuário.

## Antes

- A resolução de crise era o último documento de um bloco:
  - o bloco a criava a partir de uma atualização de crise;
  - o redator escrevia no editor antigo (`/documento/[id]`);
  - com 5 assinaturas, a enviava à mesa e escolhia entre consenso e votação.
- Havia dois erros:
  - **Aprovar uma resolução de crise zerava a sessão.** Ela passava por `apos_resolucao`, que tira o orador, zera o cronômetro e pode encerrar o comitê.
  - **O tópico barrava a resolução de crise.** `exigir_topico_livre` a recusava quando o tópico dela já tinha resolução.

## Decidido pelo usuário (01/12/2026)

1. **Um documento por incidente.** Ele nasce sozinho, em branco, em cada comitê da crise, como os working papers nascem com a agenda.
2. **Direto à fase de ação**, com as 5 assinaturas do projeto. Não há a etapa de working paper para projeto, porque a crise pede rapidez.
3. **Melhorias que entram:**
   - o prazo esgotado avisa;
   - "pede ajuste" reabre a nota;
   - a diretiva pode ser conjunta;
   - a linha do tempo da crise;
   - o telão mostra a contagem junto com a cláusula em foco.

   Ficaram de fora o desfecho ligado à resolução e a atualização a partir das notas aprovadas.

## Como ficou

### A resposta à crise

- **Nasce com a crise.** Lançar um incidente cria, em cada comitê dele, a resposta: um `documento` da sala (`tipo = 'resolucao_crise'`, sem bloco), com `incidente_id` e o título da crise. Quem cria é o gatilho `resposta_a_crise`, em `incidente_comite`.
- **Funciona como o working paper:**
  - o redator do bloco, ou a delegação sem bloco, propõe;
  - todas as delegações marcam posição;
  - quem preside aceita ou rejeita.

  As funções são as do passo 63: `propor_no_documento`, `decidir_proposta` e `assinar`.
- **Qualquer delegação assina,** mas só as membros contam para as 5.
- **A mesa leva a resposta à fase de ação** com `aprovar_documento`, a partir do rascunho:
  - a resposta ganha o número, e a fase de ação começa;
  - as propostas ainda em debate ficam de fora.
- **Aprovada,** por consenso ou por votação, a sala volta ao debate do mesmo tópico (`fim_da_fase_de_acao`): o tópico, o orador e o cronômetro não mudam.
- **Rejeitada,** a resposta volta a rascunho e reabre para propostas (`status_rejeitado`). Isso vale também na divisão da questão.
- **Encerrada a crise,** a resposta não recebe mais propostas nem vai à fase de ação (`exigir_crise_aberta`).
- **O bloco não cria mais documento.** `criar_documento` saiu, e os documentos antigos dos blocos ficaram só para leitura (`exigir_editavel`).
  - O editor antigo virou uma página de leitura.
  - Os verbos sugeridos passaram ao painel de proposta da sala.

### As melhorias

- **O prazo esgotado avisa.**
  - Para a equipe de crise: "Prazo esgotado: <crise>. Registre o desfecho.", com o botão Encerrar.
  - No alerta e no telão, "Prazo esgotado" no lugar de 00:00.
  - Nada acontece sozinho; o desfecho continua sendo da equipe.
- **"Pede ajuste" reabre a nota.** A delegação usa "Corrigir e reenviar", com `reenviar_nota`:
  - a mesma nota volta à fila, no fim;
  - a resposta anterior fica como contexto;
  - o limite de notas esperando continua valendo;
  - se a diretiva for conjunta, as coautoras assinam de novo.
- **Diretiva conjunta.**
  - A autora escolhe as delegações coautoras; os convites ficam em `nota_coautora`.
  - A convidada lê a diretiva e assina com `assinar_diretiva`.
  - A resposta chega a todas as que assinaram, ao vivo e por notificação push.
  - O limite de notas esperando conta só para a autora.
- **Linha do tempo.** Na aba Crise do delegado, as crises lançadas e as atualizações ficam numa lista só, da mais nova para a mais antiga. Os desfechos já chegam como atualização.
- **Telão.**
  - A crise vira uma faixa: o título, a contagem e as atingidas.
  - Com uma cláusula da resposta em foco, ela aparece no lugar do briefing, que fica com três linhas.

### Telas

- **A resposta à crise** (`/documento/[id]/sala`): o alerta compacto no topo, com a contagem. A situação diz:
  - se a resposta está aberta;
  - se a crise terminou;
  - se a resposta foi aprovada;
  - se está na fase de ação.
- **O alerta da crise:** "Abrir a resposta do comitê" leva ao documento, a partir da Sessão, da Agora, do painel e da fila da crise.
- **Documentos:**
  - "Para você" cobra a assinatura da resposta aberta;
  - "Seus documentos" passa a ser o que a delegação assinou (e os antigos do bloco);
  - uma linha "Resposta à crise" leva às respostas.
- **Blocos:** sai "Nova resolução de crise".
- **"Como funciona"** e as `regras-de-procedimento.md` descrevem a crise nova.

## Banco

Migração `supabase/migrations/20270106090000_crise_da_sala.sql`.

## Testes

- [x] pgTAP `69-crise-da-sala` (34 testes):
  - a resposta nasce em cada comitê da crise, e o bloco não cria documento;
  - quem propõe e quem decide;
  - 4 membros e uma observadora não bastam, e 5 membros bastam;
  - a fase de ação começa;
  - aprovada por consenso, mesmo com o tópico já resolvido, a sessão volta ao debate do mesmo tópico, com o mesmo orador;
  - rejeitada, reabre;
  - encerrada a crise, fica só para leitura;
  - diretiva conjunta: a convidada lê e assina, uma terceira não lê, e o limite vale só para a autora;
  - `reenviar_nota`: vai para o fim da fila, só a autora reenvia, só a nota com pedido de ajuste volta, respeita o limite, e a coautora assina de novo.
- [x] pgTAP `09-editor` (o bloco e os documentos antigos, só para leitura) e `22-agenda` (sem `criar_documento`). O `57-escrita` saiu: testava a escrita no editor do bloco.
- [x] Ponta a ponta `69-crise-da-sala`:
  - o alerta abre a resposta;
  - a delegação sem bloco propõe, e a mesa, que preside, aceita;
  - a cláusula em foco vai ao telão, no lugar do briefing;
  - sem 5 assinaturas a mesa não leva à fase de ação; com elas, leva;
  - por consenso, a sala volta ao debate do mesmo tópico;
  - a diretiva conjunta com a assinatura do Chile;
  - "Corrigir e reenviar";
  - o prazo esgotado na fila e no telão;
  - axe nos dois temas.
- [x] Ponta a ponta ajustados:
  - `08` (a linha do tempo);
  - `09` (só o bloco);
  - `18`, `55` e `61` (a resposta à crise da sala, criada por `criseComResposta` em `tests/ajuda.ts`).

  O `57-escrita` saiu.
- [x] Vitest: `prazoEsgotado` e `linhaDoTempo` (`src/lib/crise.test.ts`).
- [x] Capturas do telão em modo crise (`telao-crise.png` e `telao-desfecho.png`) de novo, com `npm run capturas`. As do editor antigo (`documento-*.png`) saíram.
  - A primeira captura mostrou a contagem colada no título: o limite de leitura dos parágrafos (`p { max-width: 70ch }`) valia na faixa. No telão, a faixa é o limite (`.telao-crise p { max-width: none }`).
- [x] O script de carga lança uma crise, e a delegação 01 propõe na resposta.

## Pronto quando

- [x] A crise tem um documento de toda a sala, e os blocos só propõem por meio do redator.
- [x] Aprovar uma resolução de crise não mexe na sessão, e o tópico não a barra.
- [x] Os testes acima passam, junto com os de todos os passos anteriores (01/12/2026: 647 pgTAP, 142 Vitest e a suíte de ponta a ponta; o `47-cabecalho` falhou uma vez por tempo e passou ao repetir).
