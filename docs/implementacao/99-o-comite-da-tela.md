# Passo 99 · O comitê da tela, para quem está em mais de um

**Parte de:** pedido de 26/12/2026: "caso alguém da organização esteja em mais de um comitê, como essa pessoa consegue acessar os diferentes comitês?".
**Depende de:** 43, 54, 61, 79
**Esforço:** M
**Situação:** feito em 27/12/2026. Só telas, sem migração.
**Objetivo:** quem está em mais de um comitê troca de um para o outro em dois toques, e tudo na tela fala do comitê aberto.

## Antes

O banco aceita uma pessoa em vários comitês (`participacao` é única por pessoa, evento, papel e comitê). A interface escolhe um só, em `noComite` (`src/lib/papeis.ts`), e a consulta não tem ordem: nem sempre é o mesmo.

- O outro comitê só abre pelo endereço ou pelo "Ir para…", numa página sem botão para Painel, Sessão, Documentos ou Mensagens.
- **Defeito:** no caderno (`Anotar.svelte`), a anotação feita numa tela do comitê B vai para o caderno do A, que a mesa do A lê. Sobre uma delegação do B, o banco recusa.
- O item Crise do menu pode ser de um comitê, e o resto do menu, de outro (`menu.ts`).
- As entrevistas só atualizam ao vivo no primeiro comitê, e a credencial do Perfil só mostra a primeira participação.
- Nenhuma conta do seed está em dois comitês: nenhum teste passa por aqui.

## Decidido pelo usuário (26/12/2026)

Quase ninguém fica em mais de um comitê, mas a opção ajuda os organizadores a se arrumarem. Por isso:

- com um comitê só, nada muda na tela;
- não há aviso ao vivo do que acontece no outro comitê; a Agora mostra o estado dele.

## Como fica

1. **O comitê atual** é o da tela aberta. Fora das telas de comitê (Agora, Avisos, Perfil), é o último aberto neste aparelho; sem ele, o de hoje (mesa antes de delegado), agora sempre na mesma ordem.
2. **Menu, cabeçalho, "Preside", aviso da vez, mensagens novas, caderno e "Ir para…"** seguem o comitê atual.
3. **No cabeçalho, "Trocar de comitê"**, só para quem tem mais de um. Fica ao lado de quem a pessoa é, fora do menu "Conta" (passo 107). Abre um modal com uma linha por comitê: a sigla, o papel ou o país e se há sessão aberta. O toque leva à tela principal do papel: Painel (mesa), Sessão (delegação) ou Comitê (press).
4. **Na Agora, "Seus outros comitês"**, também só para quem tem mais de um: uma linha por comitê, com a fase e um botão para abrir.
5. **O caderno diz de qual comitê é** ("Caderno · CSNU"). Aberto pela ficha de uma delegação, é o do comitê dela.

## Como fazer

- `src/lib/papeis.ts`: `noComite(participacoes, sigla?)` prefere a participação daquela sigla. `menu(participacoes, sigla?)` repassa, e a Crise sai do mesmo comitê.
- `src/lib/preferencias.svelte.ts`: `comiteAtual`, guardado no aparelho como o menu recolhido. O layout grava quando a pessoa abre uma tela de um comitê **dela** (`siglaDaTela` já existe), e `limparAparelho` apaga ao sair.
- `src/lib/conta.ts`: `.order('comite_sigla')`.
- `src/routes/+layout.svelte`: `eu`, `itens` e `naConversa` usam o comitê atual. A Agora (`+page.ts`) também.
- `src/lib/ficha.svelte.ts`: `abrirAnotacao(sobre, sigla)`. O rascunho da anotação passa a ser um por comitê.
- `src/routes/press/entrevistas`: os outros comitês entram em `canais`.
- `src/routes/perfil`: a credencial lista todas as participações.

## Como ficou

- Ler o jornal de outro comitê (`/press/<sigla>`) não troca o comitê atual.
- O botão da troca é um ícone (duas setas) ao lado do crachá. No celular, quem tem esse botão não vê "Preside" no cabeçalho: está na Sessão e no Painel.
- O rascunho da anotação é guardado a cada tecla, não num `$effect`: ao trocar de comitê, o texto de um iria para o rascunho do outro.
- As leituras guardadas da Agora (`lerAoVivo`) levam o comitê na chave.
- **Defeito achado pelo axe, que já estava no ar:** os modais abertos do cabeçalho ("Sair da conta?", "Não enviados") herdavam as cores da faixa marinho, e parte do texto sumia. Agora usam as cores da página (`--pagina-*`, em `base.css`).

## Testes

- `papeis.test.ts` e `menu.test.ts`: a sigla da tela vence; sem ela, a ordem é fixa; a Crise é do mesmo comitê.
- `tests/99-dois-comites.spec.ts`, com dois comitês isolados (`99` e `99a`) e uma conta que é mesa nos dois:
  - trocar pelo cabeçalho muda o menu, e a Agora lembra do último;
  - a anotação feita no B não aparece no caderno do A;
  - com um comitê só, o botão de trocar não existe.
- Em 360 × 740, o cabeçalho continua numa linha.

## Fora deste passo

- Contar as pendências do outro comitê ao vivo.
- Ficar na mesma tela ao trocar (de Documentos do A para Documentos do B).
