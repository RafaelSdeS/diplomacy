# Passo 75 · Organização do código

**Parte de:** pedido de 20/12/2026: o projeto modular, fácil de ler e sem arquivos enormes.
**Depende de:** nenhum (muda só onde o código mora)
**Esforço:** M
**Situação:** feito em 20/12/2026, em cinco partes (um commit cada).
**Objetivo:** cada área do app num arquivo próprio, nenhum arquivo escrito à mão perto de 1000 linhas, nada repetido nem morto, e a mesma tela para quem usa.

## O que a revisão de 20/12/2026 achou

O TypeScript já estava bem dividido: `src/lib` em módulos pequenos com o teste ao lado, os dados no `+page.ts` e os imports por `#lib`. Os problemas eram quatro arquivos grandes demais e duas repetições:

- `src/app.css` tinha 5009 linhas, em ordem de passo e não de tela. As regras da presidência, por exemplo, estavam em cinco lugares do arquivo.
- `src/lib/i18n-en.ts` tinha 2805 linhas, e 238 traduções não eram usadas em lugar nenhum.
- A tela da presidência tinha 1170 linhas, o dobro da segunda maior.
- A mesma função `executar()` estava copiada em 12 telas.
- `mensagemDeErro`, usada no app inteiro, morava em `sessao.ts`. Por isso cada mudança na sessão levava o `testar:mudou` a rodar os testes de umas 30 telas.

Sem teste de limite de linhas, a pedido: a regra fica no `CLAUDE.md`.

## Como ficou

### 1. O que ninguém usava

- No CSS, 22 regras mortas saíram, quase todas restos do editor do passo 09. As classes `cronometro--*` e `voto--*` parecem sem uso, mas a tela as monta (`cronometro--{estado}`), então ficaram.
- No inglês, saíram 238 chaves que não aparecem nem no código nem nas migrações.
- O `i18n.test.ts` ganhou o caso contrário ao que já tinha: toda tradução tem de aparecer em `src/` ou em `supabase/migrations/`. Assim, uma tela que perde um texto não deixa a tradução para trás.

### 2. Uma ação no banco, um lugar só

O arquivo novo é `src/lib/acoes.svelte.ts`:

```ts
const tela = new Acoes('app:sessao');
const { executar } = tela;
await executar(supabase.rpc('…', { … }), t('Feito.'));
await tela.rpc('abrir_sessao', { … }); // o mesmo, com o nome e os argumentos tipados
```

A ação limpa os avisos, roda, mostra o erro (`tela.erro`) ou a confirmação (`tela.mensagem`) e recarrega a tela pela dependência do `load`. Ela devolve `true` quando deu certo. As 12 telas que tinham a própria cópia passaram a usar a classe.

`mensagemDeErro` saiu de `sessao.ts` e foi para o mesmo arquivo. Os 33 arquivos que a usam importam de `#lib/acoes.svelte.ts`.

### 3. A presidência em componentes

Os componentes ficam na pasta da tela, `src/routes/comite/[sigla]/sessao/presidencia/`. A marcação e as classes são as mesmas de antes.

| Arquivo | O que leva | Linhas |
|---|---|---|
| `+page.svelte` | o topo, o relógio, abrir a sessão, as colunas, os atalhos do teclado | 244 |
| `BarraDaMesa.svelte` | presentes, Chamada, Agenda, crise, notas esperando, Mais opções, Assumir delegação, Encerrar | 187 |
| `ColunaFila.svelte` | a lista de oradores, os próximos, as placas, registrar pedido de fala | 161 |
| `ColunaPalavra.svelte` | a pausa para pontos, a plenária, Com a palavra, os cronômetros e os ajustes | 234 |
| `Votacao.svelte` | a votação aberta ou a última, os controles e a chamada nominal | 171 |
| `ParaDecidir.svelte` | a lista "Para decidir", os quatro modais e as fichas dos pontos | 341 |

A página guarda o que o teclado usa (dar a palavra, pausar, baixar as placas) e passa às colunas por props. As colunas chamam `tela.rpc(…)` direto: desestruturar uma prop faz o Svelte avisar (`state_referenced_locally`).

### 4. As traduções por área

Cada área tem um arquivo em `src/lib/i18n-en/`, em ordem alfabética:

| Arquivo | O que leva | Chaves |
|---|---|---|
| `comum.ts` | o que aparece em mais de uma área | 500 |
| `sessao.ts` | sessão, presidência, chamada, agenda, votações e regras | 389 |
| `documentos.ts` | documentos, DPO, blocos e sala | 249 |
| `conversas.ts` | mensagens, cartas, caderno e delegação | 115 |
| `crise.ts` | crise | 64 |
| `press.ts` | press, coletiva e entrevistas | 117 |
| `telas.ts` | Agora, menu, perfil, entrar, impressão, telão e secretaria | 386 |
| `banco.ts` | as mensagens que só o banco manda, e os padrões (`EN_PADROES`) | 244 |

O `i18n-en.ts` só junta as áreas, e quem o importa não mudou. O `npm run textos` pula a pasta.

### 5. O CSS por área

O `src/app.css` agora só importa os arquivos de `src/estilos/`, do geral ao específico, na ordem em que cada área aparecia no arquivo antigo. O Vite junta tudo num CSS só, então o que a página baixa não mudou.

| Arquivo | O que leva | Linhas |
|---|---|---|
| `base.css` | o tema (cores, fontes, claro e escuro), a base dos elementos, o timbre e o rótulo | 139 |
| `layout.css` | o cabeçalho, o menu (embaixo no celular, na lateral no notebook), a trilha, o "Voltar" e o que chegou | 524 |
| `componentes.css` | botões, selos, cartões, listas, bandeira, placa, carimbo, cronômetro, contagem, o "Ir para", os esqueletos e a dica | 494 |
| `formularios.css` | campos, seletores, caixas de marcar, rádios, opções em cartões e as setas dos recolhíveis | 349 |
| `sessao.css` | a palavra, os pontos e moções, os blocos, a placa e quem preside | 285 |
| `conversas.css` | as mensagens, o caderno e o "Anotar" | 360 |
| `modais.css` | os modais no centro, as larguras e as fichas na lateral | 214 |
| `agora.css` | a Agora, o cronograma e as telas de partida | 255 |
| `press.css` | a capa do veículo, as matérias e a escrita | 128 |
| `presidencia.css` | o painel da presidência e a chamada | 281 |
| `telao.css` | o telão: a sessão, o documento da mesa, a votação e a coletiva | 227 |
| `votacao.css` | a grade de votos, quem votou como e o histórico | 104 |
| `agenda.css` | a agenda e a ordem de cada tópico, as propostas e o momento do comitê | 242 |
| `crise.css` | a fila da mesa, as notas, o telegrama e a faixa do incidente | 254 |
| `secretaria.css` | as telas da secretaria | 63 |
| `documentos.css` | o editor, a folha, o documento vivo, a prévia e o esqueleto da agenda e da sala | 362 |
| `impressao.css` | a folha A4, os documentos, as cartas, os crachás, os certificados e a edição | 251 |
| `delegacao.css` | a página da delegação, a credencial, a foto e as delegações em cartões | 173 |
| `entrar.css` | a folha de acesso, a marca e as abas | 150 |
| `preferencias.css` | o tamanho do texto e a densidade escolhidos no Perfil | 27 |

Cada bloco (um comentário com as regras que ele explica, ou um `@media` inteiro) foi para o arquivo da área sem mudar uma vírgula. Dentro de cada arquivo, a ordem antiga se mantém. As preferências do Perfil (tamanho do texto e densidade) vêm por último, para que a escolha da pessoa vença o padrão de cada tela.

O risco era a ordem: entre duas regras de mesma especificidade, vence a que vem depois, e um arquivo importado antes perde. Para conferir, um script descartável gravou o estilo calculado (`getComputedStyle`) de cada elemento, antes e depois da divisão:

- em 9 contas (anônimo, delegado, mesa, press, secretaria e as contas do CE-T e do UNOCT-T);
- em cerca de 120 visitas a telas, somando as contas;
- no celular e no notebook, com os temas claro e escuro, e no telão;
- nas `/imprimir/*`, também com a mídia de impressão.

A primeira rodada achou quatro trocas de verdade, todas de regras que foram para um arquivo importado antes do que deviam:

- os botões só com ícone do cabeçalho, que no celular ganharam padding;
- o título do "Para decidir";
- os filtros da secretaria;
- a largura da folha na sala.

Um segundo script listou todo par de regras que trocou de ordem e que pode valer no mesmo elemento, com a mesma especificidade e a mesma propriedade. Ele usa os elementos das capturas e as classes dos `.svelte`, para pegar também hover, foco e modal aberto. Cada troca real se resolveu mudando a seção de arquivo, sem mudar uma regra:

- o "Ir para" e os botões só com ícone foram para os componentes;
- o título e o destaque de todo cartão também;
- as listas da secretaria foram para a secretaria;
- o esqueleto da agenda e da sala foi para os documentos.

Na segunda rodada, o estilo calculado ficou igual em tudo, menos a altura de uma linha que mostra há quanto tempo a nota chegou, um texto que muda com o relógio.

O `testes-da-mudanca.ts` trata a pasta `src/estilos/` como o `app.css`: uma mudança nela roda a suíte inteira.

## Para quem mexe daqui em diante

- Uma regra de CSS nova vai no arquivo da área dela em `src/estilos/`, nunca no fim do `app.css`.
- Uma tradução nova vai no arquivo da área em `src/lib/i18n-en/`. Se o texto aparece em mais de uma área, vai em `comum.ts`.
- Uma ação no banco a partir de uma tela usa o `Acoes`.
- Um arquivo que cresce demais se divide por área ou em componentes na pasta da tela.

## Fora deste passo

- `database.types.ts`, que o `db:tipos` gera.
- As migrações, que já foram aplicadas.
- Os nomes dos testes por passo, porque o `isolado('NN')` depende deles.
- Os comentários "Passo NN", que ligam o código aos documentos.
