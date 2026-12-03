# Passo 72 · A distribuição dos países

**Parte de:** pedido de 02/12/2026: "hoje uma pessoa que quer participar do UFRGSMUN preenche um Google Forms com o comitê e três países que gostaria de participar. Gostaria de poder automatizar a escolha dos países de cada participante".
**Depende de:** 14, 71
**Esforço:** M
**Objetivo:** a secretaria importa as inscrições do Forms, e o app distribui os países pelas três opções de cada pessoa, com uma prévia que dá para corrigir antes de criar os convites.

## Antes

- `/secretaria/importar` lê o CSV exportado do Forms e cria os convites.
- O país precisa vir decidido numa coluna, então a escolha é feita à mão numa planilha.
- A importação não confere se o país já está ocupado nem quantas vagas ele tem.
- **Um erro:** a pista de papel `/^mesa|diretor/` (`importar.ts:73`) reconhece "diretor" em qualquer lugar. "Diretoria da Press" vira mesa, e o papel `diretoria_press` nunca sai da importação.

## Decidido pelo usuário (02/12/2026)

1. **Os dois critérios**, escolhidos na tela:
   - **ordem de inscrição**, pelo carimbo de data e hora do Forms;
   - **sorteio**.
2. **Duplas:** cada pessoa se inscreve sozinha, e cada vaga de um país em dupla é preenchida como se fosse um país à parte. As vagas vêm do passo 71 (`delegacao.vagas`).
3. **Integração pelo CSV que o Forms exporta.** Ficam de fora:
   - a planilha publicada na web, que deixaria os e-mails públicos;
   - o Apps Script avisando o app a cada resposta.

## Como fica

### Colunas

- **Novas:** 1ª, 2ª e 3ª opção de país, e o carimbo de data e hora.
- **Cabeçalho:** o app adivinha as colunas, como já faz com as outras, e a secretaria confere.
- **Nome do país:** casa com o nome da delegação no comitê da pessoa, sem diferenciar acentos nem maiúsculas.
- **Opção que não casa:** a linha mostra um aviso e a opção é ignorada.

### Distribuir

- **"Distribuir"** pergunta o critério: ordem de inscrição ou sorteio.
- **Vagas livres:** cada país tem as vagas do passo 71, menos os delegados que já participam e os convites que já existem.
- **Para cada comitê, as pessoas entram na ordem do critério.** Cada uma recebe a primeira das três opções que ainda tem vaga.
- **Quem não conseguiu nenhuma das três** só é tratado depois de todos: recebe uma vaga que sobrou no comitê, sorteada, e a linha mostra "fora das opções". Assim, a sobra de uma pessoa nunca toma a opção de outra que vem depois.
- **Sem vaga no comitê**, a pessoa vai para a **lista de espera**, sem convite.
- **Reimportar a planilha atualizada** distribui só quem é novo: o e-mail já convidado é pulado, como hoje, e os países ocupados ficam de fora.
- **No sorteio**, "Sortear de novo" refaz a distribuição.

### Prévia

- **Tabela:** pessoa, comitê, as três opções, o país recebido e de onde ele veio (1ª, 2ª, 3ª, fora das opções ou espera).
- **Resumo no topo:** por exemplo, "31 de 40 com a 1ª opção, 6 com a 2ª, 2 com a 3ª, 1 fora das opções".
- **Trocar à mão:**
  - um menu com os países do comitê e as vagas livres de cada um;
  - escolher um país sem vaga, ocupado por alguém desta importação, troca as duas pessoas;
  - o país ocupado só por quem já participava vem desabilitado.
- **"Criar convites"** segue como hoje: as linhas com problema e a lista de espera ficam de fora.

## Como fazer

### 1. `src/lib/importar.ts`

- **`CAMPOS`** ganha `opcao1`, `opcao2`, `opcao3` e `inscricao`.
  - **Pistas:** `inscricao` reconhece `carimbo|data.?hora|timestamp`, e cada opção reconhece o número ("1", "primeira") junto com `opcao|pais`.
  - As opções são adivinhadas **antes** de `delegacao`, cuja pista `pais` pegaria "1ª opção de país".
- **Corrigir as pistas de papel:**
  - `mesa` só no começo;
  - `diretoria` vira `diretoria_press`;
  - "crise" sai, pelo passo 70.
- **Carimbo:**
  - o formato do Forms em português (`dd/mm/aaaa hh:mm:ss`) e o ISO;
  - sem a coluna, vale a ordem das linhas, que no CSV do Forms já é a ordem de chegada;
  - carimbo ilegível vira problema na linha.
- **Função pura `distribuir(pessoas, livres, criterio, aleatorio)`:**
  - `pessoas`: `{linha, email, nome, comite_id, opcoes: delegacao_id[], carimbo}`;
  - `livres`: `Map<delegacao_id, número>`;
  - `criterio`: `'ordem' | 'sorteio'`;
  - `aleatorio`: `() => number`, passado de fora para o teste ser determinístico. O sorteio embaralha com Fisher–Yates.
  - Devolve as linhas com `delegacao_id` e `origem` (`1 | 2 | 3 | 'sobra' | 'espera'`) e o resumo.
- **Função pura `trocar(resultado, i, delegacao_id, livres)`:** com vaga, só move; sem vaga, troca com a primeira pessoa desta importação naquele país.
- **`montarConvites`:**
  - a linha com país fixo na coluna `delegacao` ocupa a vaga e não entra na distribuição;
  - a linha de delegado com opções e sem país fixo entra;
  - as linhas dos outros papéis seguem como hoje.

### 2. Tela

- **`importar/+page.ts`** carrega também `delegacao.vagas` e os delegados já em `participacao` e em `convite`, para calcular as vagas livres.
- **`importar/+page.svelte`:**
  - quando as opções estão mapeadas, aparece o passo "Distribuir", entre "Colunas" e "Prévia";
  - o critério é um `fieldset.opcoes`, com "Ordem de inscrição" e "Sorteio";
  - os botões são "Distribuir" e "Sortear de novo";
  - a prévia ganha a coluna do país com o menu de troca (`Escolha`, com as vagas no `detalhe` e `desabilitada` para o país cheio) e o resumo no topo.
- **Participantes:** o seletor de país do "Novo convite" mostra as vagas ("1 de 2 livre") e desabilita o país cheio, pelo mesmo cálculo.

### 3. Testes

- [x] Unidade (`importar.test.ts`):
  - a ordem de inscrição respeita o carimbo, e sem carimbo vale a ordem das linhas;
  - o mesmo `aleatorio` dá o mesmo sorteio;
  - a 2ª opção entra quando a 1ª está cheia;
  - o país em dupla recebe duas pessoas, e a terceira vai para a próxima opção;
  - a sobra só depois de todos, e a sobra de um não toma a opção de outro;
  - sem vaga, vai para a espera;
  - o país já ocupado não é dado de novo;
  - a troca troca os dois;
  - a opção com acento ou maiúscula diferente casa;
  - as pistas de papel: "Diretoria da Press" e "Mesa".
- [x] Ponta a ponta `72-distribuicao` (cópia isolada da TREINO, com uma delegação em dupla):
  - envia um CSV de exemplo;
  - distribui pelos dois critérios;
  - confere o resumo;
  - troca uma linha;
  - cria os convites e confere quantos;
  - apaga os convites no fim;
  - axe nos dois temas.

## Fora

- **Avisar cada pessoa do país que recebeu:** a secretaria avisa por e-mail, como hoje. O convite já leva a pessoa ao país quando ela entra.
- **Trocar o país de quem já entrou:** é outra ideia (atualizar a `participacao`, sem apagar, porque apagar tira a pessoa do app).
- **Outros critérios**, como experiência ou carta de motivação.

## Pronto quando

- [x] A secretaria importa o CSV do Forms, distribui por ordem de inscrição ou por sorteio, respeitando as duplas, confere a prévia, troca o que quiser e cria os convites de uma vez.

## Feito em 03/12/2026

Diferenças em relação ao plano:

- **Migração `20270109090000_distribuicao_dos_paises.sql`**, que o plano não tinha:
  - `vagas_das_delegacoes(evento)` conta quem ocupa cada país uma vez só, por e-mail. O convite continua existindo depois que a pessoa entra, e somar convites e participações contaria a mesma pessoa duas vezes.
  - As delegações que já tinham duas pessoas passam a dupla. O seed (os EUA) e a demonstração (`COM_DOIS_DELEGADOS`) também gravam as vagas.
- **`distribuir(pessoas, vagas, criterio, aleatorio)`:** `vagas` é um `Map` com o comitê de cada país, porque a sobra é sorteada entre os países do comitê. `montarConvites` devolve essas vagas já descontados os países fixos da planilha. O país fixo que passa das vagas só gera um aviso, porque o país escrito na planilha é decisão da secretaria (o `14-login-e-secretaria` importa 150 pessoas assim).
- **A troca à mão** fica num modal só, aberto pela linha, e não num menu em cada linha.
- **Teste de ponta a ponta:** cria um comitê novo a cada execução, com o Brasil em dupla e sem ninguém nos países, em vez de usar uma cópia da TREINO: lá todos os países já têm delegado, e não haveria vaga para distribuir. O teste de acessibilidade reimporta a mesma planilha e confere que só a pessoa nova entra.
- **Testes deste passo:** feito num computador sem o Supabase local, a suíte completa não rodou junto. Rodou ao trazer os passos 70 a 72 para a `main`, em 03/12/2026: 719 pgTAP, 158 Vitest e 306 de ponta a ponta, sem falhas.
