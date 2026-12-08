# Passo 74 · Crachá e secretaria protegidos

**Parte de:** evento (segurança; continua o [passo 44](44-seguranca-dos-dados.md))
**Depende de:** 14, 19, 44 e 71
**Esforço:** M–G (lote A: M; lote B: P; lote C: M)
**Quando:** antes de imprimir os crachás do evento real. Não muda o roteiro do piloto, que usa dados fictícios.
**Situação:** planejado em 08/12/2026, ainda não começado. Quando for feito, entra também na [ordem de prioridade](../ordem-de-prioridade.md) (o `.md` e o `.html`).
**Objetivo:** uma foto do crachá, uma conta da secretaria ou uma senha vazada não bastam para entrar na conta de outra pessoa nem para apagar o evento.

## O que a investigação de 08/12/2026 achou

O banco está bem fechado: RLS em todas as tabelas, funções `security definer` com `search_path` fixo e conferindo quem chama, o anônimo só com `verificar_certificado`, o Storage privado e os canais do tempo real passando por `pode_ouvir`. Os riscos estão no crachá e nos poderes da secretaria:

1. **O crachá é uma senha permanente impressa.** O QR leva o código inteiro, que não vence (`credencial.expira_em` é nulo no crachá). Quem escaneia a foto de um crachá entra como a delegação: vota, manda bilhetes e notas de crise. E revogar o crachá não derruba quem já entrou: `revogar_credenciais` só marca a credencial, e as sessões só caem quando a participação sai (`encerrar_sessoes_da_participacao`, passo 44).
2. **A secretaria entra na conta de qualquer pessoa.** Basta um convite para o e-mail e um crachá emitido para ele: a Edge Function `entrar-com-cracha` gera o link de login de quem tem aquele e-mail. Assim a secretaria lê os bilhetes e as notas de crise que a RLS esconde dela e vota pela delegação, e a secretaria de um evento entra na conta do administrador de outro. Nada fica registrado: `emitir_crachas` e `emitir_codigo` não escrevem no `registro`. E a folha de crachás (`emitir_crachas(evento, null)`) traz o QR das contas da própria secretaria, com poder total.
3. **Uma chamada apaga o evento.** `apagar_dados_pessoais(evento)` apaga os bilhetes, as notas, as cartas e as contas do evento e só confere se quem chama é da secretaria, em qualquer data. Basta uma senha vazada ou o QR do item 2. A secretaria entra sem segundo fator.

Os outros achados ficam para depois (veja "Fora deste passo").

## Decisões antes de começar

- **A produção deixa apagar `auth.sessions`?** O passo 44 já previu que talvez não (o `exception when insufficient_privilege`). No computador principal: `npx supabase db query --remote --read-only "select has_table_privilege('postgres', 'auth.sessions', 'delete')"`. No local dá verdadeiro. Se der falso, o item 1 do lote A não derruba ninguém, e o plano B é as funções de papel conferirem a sessão do token (`auth.jwt() ->> 'session_id'` em `auth.sessions`), mais caro a cada leitura: decidir com o teste de carga do passo 13.
- **O token já emitido vale até vencer.** Apagar a sessão impede renovar, mas o token que está no aparelho vale até 1 hora (`jwt_expiry`). Aceitar a hora, ou baixar a validade no painel durante o evento (15 minutos, por exemplo). Com o evento inteiro no mesmo Wi-Fi, todos saem pelo mesmo IP: conferir o limite de renovações por IP (`token_refresh`, 150 a cada 5 minutos no padrão) contra o número de aparelhos.
- **Como a secretaria entra depois deste passo:** por e-mail (link ou código de 6 dígitos), senha ou Google, nunca pelo crachá. Com o lote C, sempre com o código do aplicativo autenticador.
- **Um evento por instalação.** A secretaria de um evento ainda pode entrar na conta de um delegado de outro evento da mesma instalação (o item 4 protege só as contas da secretaria). Hoje só existe o UFRGSMUN, e o registro do item 3 mostra quem fez. Se um dia houver organizações diferentes na mesma instalação, isso volta.

## O que construir

### Lote A · Banco (migração nova, depois de `20270110090000`)

1. **Revogar o crachá derruba as sessões.**
   - `public.encerrar_sessoes(p_pessoa uuid)`, fora do alcance do app (`revoke` de `public`, `anon` e `authenticated`), com o mesmo tratamento de `insufficient_privilege` de `encerrar_sessoes_da_participacao`, que passa a chamá-la.
   - Gatilho `after update of revogada on credencial`, quando um crachá passa a revogado (`not old.revogada and new.revogada and new.tipo = 'cracha'`): encerra as sessões da conta com aquele e-mail (`auth.users`). Num lugar só, vale para `revogar_credenciais` e para a reemissão em `emitir_crachas`, que revoga o crachá anterior.
   - Consequência: reemitir os crachás de um comitê desconecta essas pessoas. A tela de crachás diz isso e passa por `Confirmar` quando alguém da lista já tem crachá.
2. **O crachá vence no fim do evento.**
   - `evento.termina_em date`, preenchida na tela de montar a edição (passo 71) com o último dia do evento. Hoje nenhuma tela altera o `evento`.
   - Depois de definida, a data só pode ser adiada (gatilho em `evento`): uma sessão roubada no meio do evento não antecipa o fim para liberar o item 5. Antecipar, só pelo SQL do painel.
   - `entrar_com_codigo` recusa o crachá depois do fim do dia `termina_em` (horário de São Paulo), com a mesma resposta de código inválido. A conta é feita no login, não na emissão: mudar a data vale para os crachás já impressos. Sem data, o crachá continua sem validade.
3. **Tudo o que mexe em crachá e código fica no `registro`.**
   - `emitir_crachas`, `emitir_codigo` e `revogar_credenciais` gravam uma linha por pessoa (`emitir_cracha`, `emitir_codigo`, `revogar_credencial`), com quem fez (`pessoa_id`) e o e-mail (`detalhe`).
   - `entrar_com_codigo` grava cada entrada (`entrar_cracha`, `entrar_codigo`), com o e-mail.
   - O `registro` não tem política de escrita: nem a secretaria apaga o rastro (conferir num teste).
   - LGPD: `apagar_dados_pessoais` e `apagar_pessoa` tiram os e-mails dessas linhas, como já apagam as credenciais.
   - Tela: hoje nenhuma tela mostra o `registro`. Em `/secretaria/dados`, a seção "Crachás e códigos" lista as emissões e as revogações (quem, para quem e quando), e um campo de e-mail mostra o histórico de uma pessoa, entradas incluídas.
4. **O crachá e o código não entram em conta da secretaria.**
   - `entrar_com_codigo` recusa, com a mesma resposta de código inválido, o e-mail que tem convite de secretaria em qualquer evento ou cuja conta tem participação de secretaria.
   - `emitir_crachas` devolve essas pessoas sem código, e a folha imprime o crachá delas sem QR ("Secretaria: entre com e-mail"). `emitir_codigo` recusa, dizendo como a secretaria entra.
   - Com o lote C, vira a segunda barreira. Fica porque é pequeno e já vale antes de todos ativarem as duas etapas.
5. **Apagar o evento só depois do fim.**
   - `apagar_dados_pessoais` recusa sem `termina_em` ("Defina o último dia do evento na tela da edição.") e até o fim desse dia ("O evento termina em dd/mm.").
   - Em `/secretaria/dados`, o botão fica desativado com o motivo, como as outras ações indisponíveis.
   - `apagar_pessoa` (o pedido de uma pessoa só) continua a qualquer hora.

### Lote B · Crachá dobrável (só interface)

6. `/imprimir/crachas` monta cada crachá numa tira que dobra ao meio: na frente, o nome, o comitê e a bandeira; no verso, o QR, de cabeça para baixo na folha para ficar em pé depois de dobrado. No porta-crachá, o QR fica virado para o peito, e uma foto da pessoa não mostra o QR. A folha passa de 8 para 4 crachás por A4 (conferir o tamanho do porta-crachá do evento). O check-in pelo crachá continua: a pessoa vira o crachá para a leitura.
7. A tela de crachás e o [piloto.md](../piloto.md) avisam: dobrar na linha e não postar foto do verso.

### Lote C · Duas etapas para a secretaria

8. **Banco:** os poderes da secretaria pedem a sessão confirmada com o código do aplicativo (`auth.jwt() ->> 'aal' = 'aal2'`). A condição entra no ramo da secretaria das funções de papel (`eh_secretaria`, `tem_papel`, `secretaria_da_pessoa`, `pode_ver_pessoa`, `eh_diretoria_press` e `copiar_evento`), e as cerca de 35 políticas que passam por elas seguem sozinhas, o tempo real incluído (`pode_ouvir`). Mesa, delegação e press não mudam: o administrador, que é mesa e secretaria, continua mesa sem o código.
9. **Interface:**
   - Ativar: `supabase.auth.mfa.enroll({ factorType: 'totp' })` devolve o QR em SVG (sem dependência nova) e o segredo em texto; a pessoa confirma com o código de 6 dígitos.
   - Pedir: um `src/routes/secretaria/+layout.svelte` novo confere a sessão (`supabase.auth.mfa.getAuthenticatorAssuranceLevel()`). Quem tem participação de secretaria e está em `aal1` vê o pedido do código (ou a ativação, se ainda não tem) antes da tela. O menu e a Agora da secretaria levam a ele.
   - Celular perdido: outra pessoa da organização remove o fator no painel do Supabase (Authentication → Users → a pessoa). Como o Supabase não tem códigos de recuperação, recomendar ativar em dois aparelhos.
10. **Configuração:** `[auth.mfa.totp]` com `enroll_enabled` e `verify_enabled` em `true` no `supabase/config.toml` (hoje em `false`); na produção, ligar o TOTP no painel (Authentication → Multi-Factor), gratuito em qualquer plano.

### Documentação

11. [publicar.md](../publicar.md): durante o evento, um `npx supabase db dump --remote` antes do primeiro dia e no fim de cada dia (o Pro tem backup diário, mas restaurar volta o projeto inteiro); a validade do token escolhida; como a secretaria entra; o que fazer com o celular perdido.

## Fora deste passo

Da mesma investigação, para depois:

- As contas de teste do CSNU-T e as do TREINO estão no evento real, com os e-mails no README público: tirá-las do evento, ou levar os comitês de teste para outro evento, antes do evento real.
- A CSP continua só em relatório desde o passo 44: conferir o console no app publicado e torná-la obrigatória (`static/_headers`).
- `dar_palavra`, `focar_clausula` e `adicionar_clausula` não conferem se a delegação ou a cláusula é do mesmo comitê ou documento (o efeito é só visual; a RLS segura a leitura).
- O freio de tentativas do login por código usa o primeiro IP do `x-forwarded-for`, que o cliente pode inventar (com 31⁸ combinações e 30 minutos de validade, adivinhar continua impraticável).

## Testes

- [ ] pgTAP: revogar o crachá e reemitir apagam as sessões da conta; revogar um código não apaga.
- [ ] pgTAP: o crachá entra até o fim do dia `termina_em` e não depois; `termina_em` não pode ser antecipada; sem data, o crachá entra.
- [ ] pgTAP: emitir, revogar e entrar gravam no `registro`; ninguém apaga linhas do `registro` pela API; `apagar_dados_pessoais` e `apagar_pessoa` tiram os e-mails dessas linhas.
- [ ] pgTAP: `entrar_com_codigo` não devolve conta da secretaria (por convite ou participação); `emitir_crachas` devolve a secretaria sem código; `emitir_codigo` recusa.
- [ ] pgTAP: `apagar_dados_pessoais` recusa sem `termina_em` e antes do fim; funciona depois.
- [ ] pgTAP: a mesma conta da secretaria em `aal1` não passa por `eh_secretaria`, `tem_papel`, `pode_ver_pessoa` nem pelas RPCs da secretaria, e em `aal2` passa; a mesa do administrador funciona em `aal1`. Os testes que entram como secretaria passam a mandar `'aal': 'aal2'` em `request.jwt.claims`.
- [ ] Ponta a ponta: a folha imprime o crachá dobrável, e o da secretaria sem QR; o botão de apagar o evento fica desativado com o motivo; a secretaria em `aal1` vê o pedido do código e, depois dele, a tela.
- [ ] Ponta a ponta: os 15 arquivos que entram como secretaria continuam passando. Proposta: o seed (`scripts/seed.ts`, que no CI roda pela API) apaga os fatores das contas da secretaria (`auth.admin.mfa.deleteFactor`), ativa um novo (entra com a senha, `mfa.enroll` e `mfa.challengeAndVerify`) e grava o segredo num arquivo fora do git que o `entrar()` de `tests/ajuda.ts` lê para digitar o código, calculado com `node:crypto` (RFC 6238, umas 15 linhas). Rodar o seed duas vezes, como o CI faz, continua dando certo. Conferir no CI que o arquivo chega ao contêiner do Playwright.
- [ ] Manual, na produção: revogar o crachá de uma conta de teste derruba o outro aparelho em até uma hora (ou na validade escolhida).
