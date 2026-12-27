# Diplomacy: guia para o Claude Code

App tudo em um para simulações da ONU (piloto: UFRGSMUN). SvelteKit com Svelte 5 (runes), Supabase (Postgres com RLS, RPCs e tempo real) e Cloudflare Workers. O README explica o produto e a arquitetura; `docs/implementacao/` tem cada passo.

## Idioma e textos

- Código, comentários, telas e docs em português.
- Todo texto de tela passa por `t('…')`, e o inglês fica em `src/lib/i18n-en/<área>.ts` (o `i18n-en.ts` só junta as áreas; a chave usada em mais de uma vai para `comum.ts`, e a que só o banco usa, para `banco.ts`); `src/lib/i18n.test.ts` cobra a tradução de cada texto novo e de cada mensagem de erro do banco. `npm run textos` (roda no CI) recusa texto fixo nas telas.
- Exceção: as telas da secretaria (`src/routes/secretaria/`) ficam só em português, sem `t()`. O menu e a Agora da secretaria passam por `t()`.

## Comandos

- Node 24: o padrão da máquina é o 20. Use `source ~/.nvm/nvm.sh && nvm use 24` ou ponha `~/.nvm/versions/node/v24.22.3/bin` no `PATH`.
- `npm run check` (tipos), `npx vitest run <arquivo>` (unidade), `npx playwright test <spec>` (ponta a ponta) e `npm run capturas` (capturas de referência no contêiner do CI).
- O projeto não tem Prettier nem ESLint. Não rode `npx prettier`: ele baixa um sem configuração e reformata o arquivo inteiro.
- Migração nova: a data no nome vem depois da última em `supabase/migrations/` (um plano pode repetir a de outro passo). Depois, `npm run db:resetar`, `npm run seed` e `npm run db:tipos`.
- Para parar um preview: `pkill -f "[v]ite preview"`. Com `pkill -f "vite preview"`, o próprio shell entra no padrão e morre.

## Testes

- Por mudança, rode só os testes da tela mexida, e a suíte completa uma vez antes do commit. Testes longos vão em segundo plano.
- Teste de ponta a ponta que muda o estado de um comitê usa uma cópia isolada (`isolado('NN')` em `scripts/delegacoes.ts`) e acrescenta a entrada em `ISOLADOS`. A exceção é o `tests/22-agenda.spec.ts`, que usa o CE-T de verdade.
- Antes da suíte, confira `docker ps -a | grep edge_runtime` (a função do crachá precisa dele; parado, `docker start supabase_edge_runtime_diplomacy`) e `free -h`: a máquina tem 15 GiB, e o config usa 4 processos.
- Depois de mudar o app, derrube o preview antes do Playwright: ele reaproveita um preview aberto, com a build antiga.
- O `13-canais` conta os avisos de cada canal: um par novo num gatilho `transmitir` muda a conta.
- No CI, os testes rodam no contêiner do Playwright, sem Docker. O workflow passa as chaves do Supabase local pelo ambiente (`SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`), e o `scripts/admin.ts` lê essas chaves de lá. Não dependa de `npx supabase` dentro de um teste.
- Contas locais do seed: `@exemplo.test`, com a senha `senha-de-teste`. A secretaria entra em duas etapas (passo 74): `node scripts/totp.ts secretaria01@exemplo.test` dá o código, e o seed grava os segredos em `tests/segredos-totp.local.json`. Nos testes, `entrar()` e `clienteComo()` já confirmam o código, e eles e o `sair()` usam a secretaria uma vez de cada vez (`comATrava`): cada confirmação derruba as outras sessões sem código da mesma conta, e o "Sair" do app (signOut global) derruba todas.

## Interface

- Nada com cara de padrão do navegador (passo 67): campos, caixas de marcar, rádios e setas de `<details>` têm estilo base global em `src/estilos/formularios.css` (seletores `:where`, então uma tela pode sobrescrever). Grupo de rádio é `fieldset.opcoes` (vira botões de escolha; `.opcoes--cartoes` para cartões com descrição). Nos modais, a última `.acoes` do formulário fica presa ao pé.
- CSS: um arquivo por área em `src/estilos/`, e o `src/app.css` só importa, do geral ao específico. Regra nova vai no arquivo da área dela, nunca no fim do `app.css`. Uma regra nova que contradiz uma antiga de mesma especificidade perde se vier antes (no arquivo, ou num arquivo importado antes). Dê a ela especificidade maior (ex.: `.blocos-da-sessao .lista li` contra `.lista li`). Para regra de largura de modal, use `dialog.modal-acao.x`. Dentro de `.cartao`, listas e parágrafos não têm limite de leitura: o cartão é o limite.
- Ação no banco a partir de uma tela: `const tela = new Acoes('app:…')` de `#lib/acoes.svelte.ts` (limpa os avisos, mostra o erro ou a confirmação em `tela.erro` e `tela.mensagem` e recarrega a tela). `mensagemDeErro` mora lá também.
- Arquivo que cresce demais (perto de 1000 linhas) se divide por área ou em componentes na pasta da tela (ex.: `sessao/presidencia/`).
- Três aparências, três sentidos (passo 106): azul cheio é a ação principal, uma por área; `botao--opcao` com `aria-pressed` ou `aria-current` é a opção escolhida; secundário com `selo--alerta` é a pendência.
- Cada verbo tem sempre o mesmo ícone, o da tabela de `src/routes/estilo/verbos.ts` (`verbos.test.ts` cobra). Tamanho de letra sai das sete variáveis `--letra-*` de `base.css`.
- Toda ação é um botão com fundo e ícone, nunca com cara de link. Criar algo abre um modal no centro (`src/lib/ui/Modal.svelte`). Ação sem volta passa por `Confirmar`.
- Na agenda, no working paper e no projeto, o texto fica limpo, o resumo fica ao lado, e cada item abre o painel à direita (`<Modal lateral>`), com os verbos e as propostas (passo 64). Quem propõe já apoia a própria proposta, vota a favor da própria moção e assina a própria não-confiança (no banco, passos 66 e 96). A linha de uma proposta leva `data-lugar`, e o texto destaca a cláusula ou o item apontado (`src/lib/realce.ts`, passo 95).
- O texto em debate vem sempre de `textoEmDebate`/`doTopico` (`src/lib/ordem.ts`), o que espera cada um nos documentos, de `src/lib/pendencias.ts`, e a situação de um documento, de `situacaoDoDocumento` (passo 90). Uma tela não faz a própria conta. Em português é sempre "mesa"; "bureau" só na versão em inglês. Os nomes são um só em todo o app (passo 94): "Painel" (a "presidência" é quem preside), "nota" só para a nota de crise e "anotação" para o caderno, a sessão e a coletiva. Uma proposta, na sala e na agenda, usa `Proposta.svelte`, `PropostasAbertas.svelte` e `src/lib/propostas.ts`, com as palavras proposta, aceitar e rejeitar (passo 92). Uma mudança de texto mostra só o que muda (`mudanca` e `encurtar` de `src/lib/diferenca.ts`, desenhadas por `Diferenca.svelte`), a posição se marca na própria lista (`MarcarPosicao.svelte`), e o formulário guarda o rascunho no aparelho (passo 97). Quem propôs retira a própria proposta: o status `retirada` não é uma decisão, e `decidida_em` fica vazia (passo 98). Na `TrilhaDoTopico`, o contorno é a página aberta (`aqui`) e o preenchimento, a etapa em curso do tópico em debate; os blocos são uma seção do Comitê (`/comite/<sigla>#blocos`, passo 95).
- O centro do Painel muda com o momento (`src/lib/momento-do-painel.ts`, passo 101). Nada que chega ao vivo no meio de uma fala pode empurrar os três botões do palco, e o Enter só dá a palavra: nunca vota nem encerra.
- O cabeçalho mostra primeiro o país e o comitê, e quem preside, ao vivo. O menu lateral pode ficar recolhido (`definirAparencia('menu', 'recolhido')`, restaurado no `app.html`) e abre no hover ou no foco do teclado (`:has(:focus-visible)`, nunca `:focus-within`, que segura aberto depois de um clique). A `.folha` é sempre branca e redeclara as cores do tema claro (passo 66).
- Quem age como mesa é `ehDaMesa(participacoes, comite)`; quem só vê o que é da mesa (crise, atas, telão), `acompanha` (a mesa ou a secretaria), as duas em `src/lib/papeis.ts` (passo 100). Nenhuma tela trata a secretaria como mesa: o banco recusa.
- Tempo real: a `secretaria01` do seed vê uns 40 comitês, e um canal por comitê numa tela chega perto do limite de 100 canais por cliente do Realtime. Para o evento inteiro, um canal só (`secretaria:<evento>`, passo 73).
- Toda ação tem dica (`src/lib/dica.ts`): com o mouse e no foco do teclado (`:focus-visible`), não no foco por clique. A ação indisponível diz por quê, e o que o banco recusaria nem aparece como ação (ex.: andamento sem sessão). A ação principal de cada tela fica visível sem rolar, e deve ser fácil achar as coisas e voltar de onde se veio.

## Passos e documentação

Cada mudança é um passo `NN`, com:

- `docs/implementacao/NN-*.md`, mais a linha no índice `docs/implementacao/README.md` (o README da raiz não lista os passos: fala do produto, da proposta de valor e de como rodar);
- a linha em `docs/ordem-de-prioridade.md` e no `.html` (escrito à mão);
- o PDF gerado de novo com `chromium-browser --headless --no-sandbox --no-pdf-header-footer --print-to-pdf=docs/ordem-de-prioridade.pdf docs/ordem-de-prioridade.html`.

## Produção

- Cada push na `main` publica o app no Cloudflare (<https://diplomacy.rafesilvadesouza.workers.dev>). As migrações vão para a nuvem à mão, **antes** do push (`docs/publicar.md`).
- No Supabase de produção, um comando que escreve pede `--yes`; para só ler, `npx supabase db query --remote --read-only "…"`. O seed e a demonstração recusam a produção de propósito.
- Trabalho feito numa máquina sem o Supabase chega por uma branch: antes da migração na nuvem, rode aqui `db:resetar`, `seed`, `db:tipos`, o pgTAP e a suíte completa.
- As contas de teste online e a senha delas ficam em `docs/contas-online.local.md`, que só existe neste computador (`*.local.md` fica fora do git, e o repositório é público).
