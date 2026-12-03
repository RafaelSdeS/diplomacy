# Passo 71 · Montar a edição pela tela

**Parte de:** pedido de 02/12/2026: facilidades de administração para quem organiza o evento ("são basicamente os admins").
**Depende de:** 14, 19, 20, 26, 55
**Esforço:** M
**Objetivo:** a secretaria cria e ajusta os comitês, os tópicos e os países da edição, inclusive os países em dupla, sem mexer em código nem no banco.

## Antes

- Os comitês, as delegações e os veículos vêm do `seed` ou de `copiar_evento` (passo 19), que copia a edição anterior inteira.
- No banco, a secretaria só pode alterar o comitê (`regras.sql:110`). Ela não cria nem apaga comitês, e não mexe em nenhuma delegação.
- Não há tela para:
  - criar um comitê;
  - escrever os tópicos;
  - mudar a lista de países;
  - marcar os países em dupla.
- **Duas pessoas na mesma delegação já funcionam** (passo 26; a demonstração e o seed usam). Elas dividem o voto, o limite de notas e o DPO, que é um por delegação. Falta só dizer quantas vagas cada país tem.
- **Apagar um comitê** hoje apaga em cascata quase tudo dele. Os working papers e os projetos da sala ficam órfãos, porque `documento` não tem chave direta para `comite`. Apagar uma delegação que já presidiu ou falou falha, por chaves sem `on delete`.
- **Tópicos:** tudo aponta para um tópico pela posição, contando de 1 (agenda, documentos, DPOs, moções, caderno e `ordem_topicos`), e várias telas usam o título como chave do `{#each}`. Reordenar ou remover depois do uso quebra essas referências em silêncio. Um título repetido derruba a página.
- **Depois de `copiar_evento`**, a secretaria passa a ser de dois eventos, e `eventoDaSecretaria` (`src/lib/secretaria.ts:5`) pega qualquer um deles.

## Decidido pelo usuário (02/12/2026)

1. **Há delegações em dupla**, em alguns comitês. Cada pessoa se inscreve sozinha, e a organização junta duas no mesmo país.

## Como fica

### `/secretaria/comites`

- **Lista dos comitês do evento.** Cada um mostra a sigla, o nome, quantos países e vagas tem, a mesa e quantos inscritos.
- **"Novo comitê"** abre um modal com:
  - sigla, nome e nome oficial (a linha das resoluções);
  - idioma;
  - crise ligada;
  - tecnologia restrita.
- **Editar** abre o mesmo modal, mais os tópicos:
  - renomear e acrescentar no fim, sempre;
  - reordenar e remover, só enquanto nada usa os tópicos.
- **Apagar** pede `Confirmar` e só aparece em comitê sem participantes, convites nem sessões.

### Os países de um comitê

Um painel lateral (`<Modal lateral>`) com os países do comitê.

- **Cada país** mostra a bandeira, o nome, a situação (membro ou observadora) e a caixa "Dupla".
- **Remover** só aparece para o país sem ninguém, num comitê que ainda não teve sessão. Depois disso, o caminho é a situação "suspensa", que já existe.
- **"Adicionar países"** abre o catálogo:
  - os 193 Estados-membros da ONU e os 2 observadores;
  - busca sem acentos e marcação de vários de uma vez;
  - a caixa "Adicionar em dupla" vale para todos os marcados;
  - os que já estão no comitê vêm desabilitados.
- **"Outra delegação"** aceita nome e nome oficial livres, sem bandeira, para organizações, personagens e casos parecidos.
- **"Convidar para a mesa":** e-mail e nome, que viram um convite com o papel e o comitê preenchidos.

## Como fazer

### 1. Migração `20270108090000_montar_a_edicao.sql`

- **Vagas:** `delegacao.vagas smallint not null default 1 check (vagas between 1 and 2)`. `copiar_evento` passa a copiar `vagas`.
- **Políticas:**
  - `insert` em `comite`: `eh_secretaria(evento_id)`;
  - `insert` e `update` em `delegacao`: `eh_secretaria(evento_do_comite(comite_id))`.
- **Apagar:** pelas funções `apagar_comite(id)` e `remover_delegacao(id)`, com a mensagem que diz o motivo, e não por política, que só apagaria zero linhas em silêncio:
  - o comitê só sai sem `participacao`, `convite` nem `sessao`;
  - a delegação só sai sem `participacao` nem `convite`, num comitê sem `sessao`.
- **Tópicos:**
  - a função imutável `topicos_validos(text[])` recusa título em branco e título repetido, usada num `check` em `comite`;
  - um gatilho `before update of topicos` recusa encolher a lista quando o comitê tem sessão, DPO, documento ou proposta de agenda.
  - Limite conhecido: o gatilho não percebe uma reordenação feita como renomeação. A tela só oferece reordenar enquanto nada usa os tópicos.
- **Visão `minhas_participacoes`:** ganha o `ano` do evento, se ainda não tiver.
- Depois: `npm run db:resetar`, `npm run seed` e `npm run db:tipos`.

### 2. Código

- **`src/lib/paises.ts`:** a lista estática `[código, nome oficial em inglês]` dos 195. O nome em português vem do navegador (`Intl.DisplayNames(['pt-BR'], { type: 'region' })`), e a secretaria pode editá-lo depois. A bandeira usa os SVGs do `flag-icons`, que já está instalado, pelo `Bandeira.svelte`.
- **`src/routes/secretaria/comites/+page.ts|svelte`:**
  - o carregamento usa a trava `eventoDaSecretaria` e lê os comitês com as delegações, as participações e os convites do evento;
  - modais com `AcaoEmModal`, o catálogo com `Escolha.svelte` (filtro sem acentos), confirmações com `Confirmar`;
  - o insert e o update vão direto às tabelas, e o apagar passa pelas funções.
- **`secretaria.ts`:** `eventoDaSecretaria` escolhe o evento mais recente (maior `ano`).
- **Menu e trilha:** "Comitês" no menu da secretaria. `trilha.ts:31` deixa de mandar todo `/secretaria/*` para Participantes.

### 3. Testes

- [x] pgTAP `71-montar-a-edicao`:
  - a secretaria cria comitê e país, edita e marca a dupla;
  - a mesa e o delegado não;
  - `apagar_comite` recusa com participante, convite ou sessão;
  - `remover_delegacao` recusa com gente, ou com o comitê já tendo sessão;
  - `vagas` só aceita 1 ou 2;
  - os tópicos recusam título em branco e repetido, e não encolhem depois do uso;
  - `copiar_evento` copia as vagas.
- [x] Unidade:
  - `paises.test`: 195 códigos sem repetição, cada um com o SVG no `flag-icons` e com nome no `Intl`;
  - `secretaria.test`: o evento mais recente;
  - `menu.test` e `trilha.test`.
- [x] Ponta a ponta `71-comites`:
  - a secretaria cria um comitê com uma sigla de teste;
  - escreve dois tópicos;
  - adiciona três países pelo catálogo, um em dupla;
  - adiciona uma "outra delegação";
  - convida a mesa;
  - apaga o comitê no fim;
  - axe nos dois temas.

## Fora

- Ajustar as regras de cada comitê: ficam as do evento, como hoje.
- Veículos da press e o guia do comitê.
- Bandeira enviada como imagem: o `Bandeira.svelte` não lê caminho do Storage.
- Edição ao vivo: `comite` e `delegacao` não transmitem mudanças, e quem já está com a tela aberta vê a mudança ao recarregar. Basta, porque a montagem é antes do evento.

## Pronto quando

- [x] A secretaria monta um comitê novo, com tópicos, países (alguns em dupla) e a mesa, sem o `seed`, e ele aparece para a mesa convidada.

## Feito em 03/12/2026

Diferenças em relação ao plano:

- **`resumo_dos_comites(evento)`:** uma função de leitura nova devolve, por comitê:
  - se ele já teve sessão;
  - se os tópicos estão em uso;
  - os convites de mesa de quem ainda não tem conta.

  A tela decide com ela o que oferecer (apagar, remover, reordenar) sem esbarrar nas regras de leitura de `dpo` e `documento`. A mesa aparece pela participação, e o convite só enquanto a pessoa não tem conta, sem repetir quem já aceitou. `comite_em_uso` ficou interna, usada pelo gatilho e por essa função.
- **A regra dos tópicos entra `not valid`:** vale para o que se grava daqui em diante, sem barrar a migração por um dado antigo.
- **Tópicos:** aparecem também no "Novo comitê", e não só ao editar. Reordenar é só "Subir", que basta para chegar a qualquer ordem. Um campo novo deixado em branco no fim não conta; um em branco no meio, o banco recusa.
- **Catálogo:** fica num modal próprio, com a caixa "Adicionar em dupla" e o botão de adicionar, e cada abertura começa sem filtro. O `Escolha.svelte` passou a respeitar `desabilitada` também nas caixas de marcar, e não só nos rádios.
- **Nomes em português:** cinco nomes não vêm do navegador, porque o dele não é o usado na ONU: Santa Sé, Estado da Palestina, as duas Repúblicas do Congo e Mianmar.
- **"Convidar para a mesa":** é uma ação de cada comitê na lista, ao lado de "Países" e "Editar".
- **Participantes:** passa a usar `eventoDaSecretaria`, que agora escolhe o evento mais recente.
- **README:** a linha "Equipe de crise" da tabela, que sobrou do passo 70, foi juntada à da mesa. A secretaria ganhou a montagem da edição.
- **Teste de ponta a ponta:** cria a conta `mesa-71@exemplo.test` pelo cliente admin, como o `ajuda.ts` já faz, porque o cadastro livre está desligado. Para apagar o comitê no fim, tira o acesso e o convite pela tela de Participantes.
