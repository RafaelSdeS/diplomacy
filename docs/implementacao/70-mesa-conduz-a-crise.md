# Passo 70 · A mesa conduz a crise

**Parte de:** pedido de 02/12/2026: "a mesa deve ser capaz de por exemplo criar as crises de forma fácil e intuitiva a qualquer momento" e "Não seria a mesa a própria equipe de crise? A própria mesa é a responsável por criar e manejar a crise."
**Depende de:** 08, 13, 17, 35, 59, 69
**Esforço:** M–G (pouco código novo, mas muitos testes e scripts usam o papel `crise`)
**Objetivo:** no UFRGSMUN, quem cria e conduz a crise é a mesa. O papel separado "crise" sai do app. A mesa lança, responde e encerra a crise do próprio comitê e pode deixar crises prontas para lançar com um toque.

## Antes

- O papel `crise` (passo 08) é uma equipe à parte, como a "sala de crise" de outros MUNs:
  - lança a crise (`lancar_incidente`, passo 35);
  - assume e responde notas e diretivas;
  - publica atualizações e encerra a crise.
- O banco confere isso com `exigir_crise`, que só aceita `{crise}`. Nem a secretaria passa nessa regra, porque `tem_papel` só a aceita quando `secretaria` está na lista.
- Só a crise lê as notas de crise: a mesa e a secretaria não leem. Um teste confere isso (`08-crise.test.sql:66`).
- O tópico de tempo real `crise:<comitê>` leva as mudanças de `nota_crise`, `nota_coautora`, `incidente_comite`, `incidente_efeito` e das mensagens `interno`, a conversa da mesa com a crise.
- A crise sai na hora, com o que se digita no modal. Não dá para deixá-la pronta antes do evento.

## Decidido pelo usuário (02/12/2026)

1. **A mesa é a equipe de crise.** Ela cria e conduz a crise do próprio comitê. Não existe mais uma equipe separada.

## Como fica

- **A mesa do comitê** faz tudo o que a equipe de crise fazia: lança, lê a fila, assume e responde notas e diretivas, publica atualizações, encerra e escreve o desfecho.
- **A secretaria** passa a poder tudo isso em qualquer comitê do evento, inclusive a **crise conjunta** (vários comitês). Também pode lançá-la quem é mesa de todos os comitês escolhidos.
- **Crises preparadas:**
  - a mesa escreve a crise antes (título, texto, prazo e delegações atingidas) e a lança com um toque durante a sessão;
  - "Lançar agora" pede `Confirmar`, porque não tem volta;
  - a preparada é só da mesa do comitê e da secretaria.
- **A conversa "Equipe de crise"** sai da tela de mensagens, porque não há mais com quem conversar.

## Como fazer

### 1. Migração `20270107090000_mesa_conduz_a_crise.sql`

- **Dados:**
  - apagar a participação e o convite de `crise` de quem já é `mesa` do mesmo comitê (senão a chave única recusa a troca), e trocar o resto de `crise` para `mesa`;
  - o apagar dispara `encerrar_sessoes`, que tira a pessoa do app em todos os aparelhos. Hoje ninguém tem os dois papéis: nem no seed nem na produção.
  - `pesquisa_resposta.papel` fica como está, porque é histórico.
- **Trava:** `check (papel <> 'crise')` em `participacao` e em `convite`. O valor fica no enum, porque o Postgres não remove valor de enum sem recriar o tipo.
- **Regras:**
  - `exigir_crise` passa a pedir `{mesa,secretaria}`, com a mensagem "Só a mesa do comitê pode fazer isso.";
  - com isso, `assumir_nota`, `responder_notas`, `publicar_atualizacao`, `lancar_incidente` e `encerrar_incidente` mudam sozinhos, porque todos passam por ela;
  - `posso_ler_nota`, `posicao_na_fila` e a política de `nota_crise` passam a pedir `{mesa,secretaria}`. `nota_coautora` acompanha, porque usa `posso_ler_nota`.
- **Tempo real:**
  - os gatilhos de `nota_crise` e `nota_coautora` trocam o tópico `crise` por `mesa`;
  - os de `incidente_comite` e `incidente_efeito` deixam só o `comite`, que a mesa já ouve;
  - sai o caso `crise` de `pode_ouvir`.
- **A conversa `interno`:** fica no banco sem uso (`{mesa,crise}` já inclui a mesa). As mensagens antigas continuam legíveis, e nenhuma tela cria novas.
- **Crises preparadas:**
  - tabela `crise_preparada`: `id`, `comite_id` (apaga com o comitê), `titulo` (1–120), `texto` (1–3000), `minutos` (1–240), `efeitos jsonb default '[]'` no formato de `lancar_incidente` (`[{delegacao_id, texto, minutos?}]`), `autor_id` e `criado_em`;
  - RLS de leitura e escrita: `tem_papel(comite_id, '{mesa,secretaria}')`. A tela escreve direto na tabela;
  - `lancar_crise_preparada(p_id) returns uuid` (`security definer`): trava a linha, chama `lancar_incidente(array[comite], …)`, apaga a preparada e devolve o incidente. A permissão vem de `exigir_crise`, dentro de `lancar_incidente`.
- **Visão `minhas_participacoes`:** ganha `crise_ligada`, para o menu.
- Depois: `npm run db:resetar`, `npm run seed` e `npm run db:tipos`.

### 2. Telas

- **`src/lib/ui/LancarCrise.svelte`**, novo: o formulário que hoje está em `crise/[sigla]/+page.svelte:418-463`, com dois botões, "Lançar agora" e "Guardar para depois". Acima do formulário, a lista das preparadas, com "Lançar" (`Confirmar`), editar (o mesmo formulário preenchido) e apagar (`Confirmar`). Serve ao console e à presidência.
- **Console `/crise/[sigla]`:**
  - `ehCrise` vira `ehMesa` (mesa do comitê ou secretaria);
  - a crise conjunta lista os comitês em que a pessoa é mesa;
  - o `AcaoEmModal` "Lançar uma crise" usa `LancarCrise`;
  - sai o link "Canal interno com a mesa";
  - o `AoVivo` troca o canal `crise:` por `mesa:`;
  - o `+page.ts` passa a carregar `crise_preparada` e a recusar (403) quem não é mesa nem secretaria. Hoje não há essa trava no carregamento.
- **Presidência** (`sessao/presidencia/+page.svelte`, barra `.acoes`, :270-371):
  - com `data.comite.crise_ligada` e `ehMesa`, entra o `AcaoEmModal` "Lançar crise" com `LancarCrise`;
  - com uma crise em curso, uma etiqueta "N notas esperando" leva a `/crise/<sigla>`. O número vem de `resumoDaFila` (`crise.ts:67`), com as notas carregadas no `+page.ts`.
- **Menu** (`menu.ts:32,52,61-62`): "Crise" aparece para a mesa de comitê com `crise_ligada` e sai o ramo `principal === 'crise'`.
- **Agora** (`+page.ts:98-104` e `+page.svelte:302-308`): o cartão "Crise · sigla" passa a ser da mesa.
- **Mensagens** (`comite/[sigla]/mensagens/+page.svelte:40,44,57-58,101,217,490`): saem `ehCrise`, o canal `crise:` e a conversa `interno`.
- **Papéis:**
  - `papeis.ts` tira `crise` de `PAPEIS` e de `PRIORIDADE`, e o seletor de convite fica sem "Crise";
  - `importar.ts:74` deixa de reconhecer "crise";
  - a pesquisa passa as perguntas de `POR_PAPEL.crise` para a mesa.
- **Textos:**
  - "equipe de crise" vira "a mesa" em `como-funciona`, `privacidade`, `comite/[sigla]/+page.svelte:54` e `sessao/+page.svelte:275`;
  - `i18n-en.ts` acompanha e perde as chaves que ninguém usa (linhas 127, 151, 359 e 465).
- O rótulo "Equipe de crise" dos certificados fica, para quem já teve o papel.

### 3. Scripts

- **`seed.ts:211,222`:** `crise01` e `crise-treino` saem. Os testes usam a mesa que já existe em cada comitê.
- **`demonstracao.ts:84,426-434`:** quem publica e responde é a `mesa` do comitê.
- **`carga.ts:34,104,190-231`:** quem responde e lança é a `mesa`, e o tópico `crise:` vira `mesa:`.
- **`supabase/consultas/planos.sql`:** os usuários `plano-crise-N` viram mesa.

### 4. Testes

- [x] pgTAP novo, `70-mesa-conduz-a-crise`:
  - a mesa lança, assume, responde e encerra;
  - a secretaria lê a fila de qualquer comitê do evento;
  - a mesa de outro comitê não lê a fila;
  - a delegação continua lendo só as próprias notas;
  - a preparada: a mesa e a secretaria leem, o delegado não;
  - `lancar_crise_preparada` lança e apaga;
  - quem não é mesa recebe 42501;
  - a trava recusa o papel `crise`;
  - `nota_crise` vai para `mesa:` e `delegacao:` (conferido no `13`, que já testa os tópicos de cada tabela).
- [x] pgTAP ajustados:
  - `08`: a mesa passa a ler e responder; quem não lê nem responde é a mesa de outro comitê;
  - `13`: o tópico vira `mesa:`;
  - `17`, `35` e `69`: as contas de crise viram mesa.
- [x] Unidade: `papeis.test` (sem o papel `crise`), `menu.test` (a Crise para a mesa com crise ligada) e `i18n.test`.
- [x] Ponta a ponta novo, `70-mesa-conduz-a-crise` (cópia isolada da TREINO):
  - a mesa guarda uma preparada no console;
  - a mesa abre a sessão e lança a preparada pela presidência;
  - a delegação manda uma nota (pela API, com um título único a cada execução);
  - a etiqueta "1 nota esperando" leva à fila, e a mesa responde;
  - axe nos dois temas.
- [x] Ponta a ponta ajustados:
  - `03`: sai a ordem do menu da crise;
  - `04`, `08`, `13`, `15`, `32`, `35`, `44`, `51` e `69`: trocar `CONTAS.crise` e `crise-treino` pela mesa;
  - `13`: o canal `mesa:` no lugar do `crise:`, que passa a recusar todo mundo;
  - capturas: só a `fila-notebook.png` do `08` mudou (o rótulo "Crise", a mesa no cabeçalho, "Crise" no menu e sem o canal interno).

### 5. Documentos e produção

- `docs/piloto.md`: o roteiro diz "a mesa lança a crise", e a tabela de pessoas perde a linha "Crise".
- `docs/contas-online.local.md`: `crise-csnu@exemplo.test` passa a ser mesa do CSNU-T. A migração faz a troca na produção. Confira o documento para a diretora, que cita as contas.
- Ordem: migração e pgTAP → telas → testes da tela → documentos → suíte completa. O commit, a migração na produção (antes do push) e o push só com o seu OK.

## Feito em 03/12/2026

Como planejado, com estes ajustes:

- **A etiqueta "N notas esperando"** aparece na presidência sempre que há nota esperando, com ou sem crise em curso. A nota pode chegar entre uma crise e outra, e a mesa precisa vê-la do mesmo jeito. Ela fica vermelha quando a mais antiga passa de `ESPERA_MAXIMA_MIN`.
- **"Guardar para depois"** deixa o modal aberto, com a preparada já na lista e a mensagem "Crise guardada para depois.", para a mesa preparar outra em seguida. Se a mesa abre uma preparada para editar e a lança com "Lançar agora", a preparada sai da lista.
- **"Guardar para depois" com mais de um comitê marcado** fica indisponível, e a dica diz por quê: a preparada é de um comitê só.
- **`assumir_nota`** diz "Outra pessoa da mesa já assumiu esta nota."
- **A preparada transmite** no canal `mesa:<comitê>`: a outra pessoa da mesa a vê aparecer sem recarregar.
- **O carregamento da presidência** só lê as preparadas e as notas esperando quando a pessoa é mesa (ou secretaria) de um comitê com crise ligada.
- **`scripts/carga.ts`:** a conta de crise de cada comitê virou uma segunda conta da mesa (`carga-c<N>-mesa2`), para o número de clientes não mudar.
- **`i18n-en.ts`:** perdeu 18 chaves sem uso, entre elas as do canal interno e da equipe de crise. As mensagens antigas do banco continuam traduzidas, porque ainda estão nas migrações anteriores.
- **`docs/contas-online.local.md`** ainda não foi conferido: ele só existe no computador principal. Lá, a conta `crise-csnu` deve passar a constar como mesa do CSNU-T, que é o que a migração faz na produção.

## Fora

- Agendar a crise para um horário: com a preparada, um toque basta.
- Crise conjunta lançada pela mesa de um comitê só.
- Conferir `crise_ligada` dentro de `lancar_incidente`: a tela só oferece a ação em comitê com a crise ligada.

## Pronto quando

- [x] A mesa do TREINO prepara uma crise, lança pela presidência, responde as notas e encerra, sem nenhuma conta de crise.
- [x] Nenhuma tela oferece o papel "Crise".
- [x] Os testes passam, junto com os de todos os passos anteriores (03/12/2026: 671 pgTAP, 144 Vitest e a suíte de ponta a ponta). O `47-cabecalho` falhou uma vez por tempo e passou ao repetir. O `15-notificacoes` precisa das chaves de push em `supabase/functions/.env`, que o CI gera; num computador novo, gere-as com `node scripts/chaves-push.ts supabase/functions/.env`.
