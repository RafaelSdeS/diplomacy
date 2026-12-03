# Passo 73 · A sala de controle da secretaria

**Parte de:** pedido de 02/12/2026: facilidades de administração para quem organiza o evento.
**Depende de:** 14, 21, 35, 39, 59, 70
**Esforço:** M
**Objetivo:** a secretaria vê todos os comitês ao vivo numa tela só e sabe onde precisa ajudar sem entrar em cada um.

## Antes

- A secretaria entra num comitê de cada vez.
- Na Agora, os comitês ao vivo vêm das participações da pessoa por comitê. A secretaria não tem comitê, então a lista dela sai vazia.
- Até o passo 70, a secretaria não lê as notas de crise.

## Como fica

### `/secretaria`

Passa a ser a primeira tela da secretaria no menu.

- **No topo, o evento:**
  - comitês em sessão;
  - crises em curso;
  - check-ins do dia;
  - o próximo item do cronograma;
  - "Novo aviso", um atalho para Avisos.
- **Um cartão por comitê, ao vivo:**
  - **sessão:** aberta ou fechada, número, tópico, fase e etapa, quem preside (`QuemPreside.svelte`) e quem está com a palavra;
  - **votação** em andamento;
  - **crise:** em curso, o prazo que resta, as notas esperando resposta e há quanto tempo espera a mais antiga;
  - **presença:** delegações presentes na sessão aberta, ou na última, sobre o total;
  - **documentos:** um projeto enviado à mesa esperando decisão.
- **Destaque:** o cartão com algo parado fica marcado e diz o quê:
  - nota esperando há mais de `ESPERA_MAXIMA_MIN` (10 minutos, `crise.ts:26`);
  - crise com o prazo esgotado;
  - a delegação que preside não está presente. É a regra `daVezAusente` da presidência. Presidência vazia quer dizer que a mesa preside, então não é sinal de problema.
- **Toque no cartão** abre a Sessão do comitê. O selo da crise abre `/crise/<sigla>`. Para agir, a secretaria entra no comitê, como hoje.

## Como fazer

### 1. Migração `20270109090000_sala_de_controle.sql`

- **`sala_de_controle(p_evento) returns jsonb`**, `security definer`. Recusa com 42501 quem não passa em `eh_secretaria(p_evento)`.
- **Devolve `{ evento, comites }`:**
  - `evento`: check-ins de hoje, contados em `checkin.dia` no fuso de São Paulo, como em `secretaria/checkin/+page.ts:8`;
  - `comites`, uma linha por comitê, numa consulta só:
    - `estado_sessao`: `sessao_id`, `fase`, `etapa_plenaria`, `topico_atual` (com o título de `comite.topicos`), `orador_delegacao_id`, `mesa_assumiu`. Sem linha, a fase é `plenaria`;
    - `sessao`: `numero` e `presidencia_delegacao_id`;
    - a votação aberta, uma no máximo por comitê: o `objeto`;
    - a crise em curso (`incidente_comite.encerrado_em is null`): o título e o prazo;
    - `nota_crise` pendente: quantas e a mais antiga;
    - `presenca` da sessão aberta, ou da última pelo `numero`, sobre as delegações que não estão suspensas;
    - projetos com `status = 'enviado'`;
    - se a delegação que preside está presente.
- Não há tabela `chamada`: a presença é `presenca`. `sessao` não transmite mudanças; a abertura e o encerramento aparecem em `estado_sessao`.

### 2. Código

- **`src/lib/sala-de-controle.ts`:** a função pura `alertas(linha, agoraMs)`, que devolve os destaques. Ela reusa `ESPERA_MAXIMA_MIN`, `minutosDesde` e `prazoEsgotado` de `crise.ts`.
- **`src/routes/secretaria/+page.ts`:**
  - usa a trava `eventoDaSecretaria`;
  - lê `sala_de_controle` com `lerAoVivo('sala:<evento>', tabelas, …)`;
  - lê o cronograma uma vez e acha o próximo item com `proximoItem` (`cronograma.ts:42`).
- **`src/routes/secretaria/+page.svelte`:**
  - `AoVivo` com `comiteId` do primeiro comitê e, em `canais`, o `comite:` dos outros e o `mesa:` de todos. O `mesa:` leva `nota_crise` depois do passo 70;
  - as tabelas são `estado_sessao`, `presenca`, `votacao`, `documento`, `incidente_comite` e `nota_crise`;
  - `aoMudar` não diz qual comitê mudou, então a tela relê a função inteira, que é uma consulta só, com a espera de 300 ms que já existe.
  - Limite conhecido: dois canais por comitê. Na casa de 40 comitês, trocar por um tópico do evento.
  - Check-in e cronograma não transmitem mudanças: o número se atualiza a cada releitura.
  - Um relógio de 30 s refaz os alertas de tempo, sem reler o banco.
- **Menu, trilha e Agora:**
  - "Sala de controle" é a primeira entrada da secretaria no menu;
  - `trilha.ts:31` tem a raiz `/secretaria`;
  - o cartão da secretaria na Agora (`+page.svelte:331-339`) ganha o atalho para a sala.

### 3. Testes

- [x] pgTAP `73-sala-de-controle`:
  - a secretaria lê;
  - a mesa e o delegado recebem 42501;
  - num comitê montado no teste, com sessão aberta, uma votação, uma crise com nota pendente, presença parcial e um projeto enviado, os números batem;
  - a presidência ausente aparece.
- [x] Unidade `sala-de-controle.test`:
  - nota de 11 minutos alerta, e a de 9 não;
  - prazo esgotado alerta;
  - presidência vazia não alerta.
- [x] Unidade: `menu.test` e `trilha.test`.
- [x] Ponta a ponta `73-sala-de-controle` (cópia isolada da TREINO, nova entrada em `ISOLADOS`):
  - abrir a sessão pela API da mesa e ver o cartão mudar sem recarregar (`[data-ao-vivo="sim"]`);
  - uma nota com `criado_em` de 11 minutos atrás, gravada pelo `service role`, marca o cartão;
  - o toque abre a Sessão;
  - axe nos dois temas.
  - Os testes olham só o cartão da sigla isolada: a `secretaria01` vê todas as cópias.

## Fora

- **Agir de longe** (abrir sessão, responder nota): quem age é a mesa, dentro do comitê.
- **Histórico e gráficos** do evento.
- **Telão da organização.**

## Pronto quando

- [x] Com duas sessões abertas e uma crise em curso, a secretaria vê, sem recarregar e sem entrar em nenhum comitê, qual comitê está parado e por quê.

## Feito em 03/12/2026

Diferenças em relação ao plano:

- **Migração `20270110090000_sala_de_controle.sql`:** o plano usava a data do passo 72.
- **Um canal só, `secretaria:<evento>`,** no lugar de dois canais por comitê. O evento de teste do seed tem 41 comitês (as cópias isoladas), e seriam 82 canais, perto do limite de 100 por cliente do Realtime. Foi o caminho que o plano deixava para depois. `pode_ouvir` abre o tópico só para a secretaria do evento. Os gatilhos das seis tabelas da sala avisam também esse canal, e o `AoVivo` passou a aceitar só `canais`. O `13-canais` conta o aviso novo.
- **`sala_de_controle` devolve `{ checkins_hoje, comites }`**, sem o nível `evento`. Cada comitê traz também `presidencia_ausente`, a regra `daVezAusente`, calculada no banco.
- **Alertas:** a presidência ausente só alerta quando a delegação conduz a sessão (debate, sem a mesa assumir). Na plenária e na fase de ação, quem preside é a mesa, como no painel da presidência.
- **Documentos:** conta tudo o que foi enviado à mesa (projeto ou working paper), que é o que espera a decisão dela.
- **Ordem dos cartões:** os parados vêm primeiro, para a secretaria vê-los sem rolar; os outros seguem pela sigla.
- **O cartão inteiro** abre a Sessão, e o botão da crise e a ficha de quem preside ficam por cima dele. Na Agora, "Sala de controle" virou a primeira ação do cartão da secretaria.
- **Testes:** pgTAP `73-sala-de-controle` (15), unidade `sala-de-controle.test` (4), `menu.test` e `trilha.test`, ponta a ponta `73-sala-de-controle` (4: ao vivo e toque, menu, axe nos dois temas). Suíte completa antes do commit.
