# Passo 100 · A secretaria acompanha e, se precisar, atua como mesa

**Parte de:** pedido de 26/12/2026: "a secretaria pode ter a opção de atuar como mesa, mas normalmente não são".
**Depende de:** 44, 73, 74, 99
**Esforço:** M
**Situação:** feito em 27/12/2026. Tem uma migração pequena.
**Objetivo:** a secretaria entra em qualquer comitê sem ver botão que não funciona e, quando falta alguém, assume a mesa em dois toques.

## Antes

- As telas tratam a secretaria como mesa (`ehMesa`), mas o banco só aceita a mesa (`exigir_mesa`, `pode_presidir`). Abrir sessão, marcar presença, julgar um pedido e encerrar aparecem e são recusados.
- No Painel, durante a plenária, ela lê que "quem conduz é a delegação da vez", quando é a mesa.
- O menu não mostra o comitê em que ela entrou pela Sala de controle.

## Como fica

1. **Normalmente, ela acompanha.** Dentro de um comitê, o menu ganha Sessão, Documentos e Comitê dele (e Crise, que o banco já permite à secretaria). Os botões da mesa somem.
2. **Uma faixa no alto das telas do comitê:** "Você acompanha o CSNU pela secretaria", com o botão **"Atuar como mesa"**.
3. **"Atuar como mesa" pede confirmação** e explica: ela passa a ter todos os botões da mesa, lê as mensagens à mesa e aparece como mesa no Comitê. Fica no registro do evento.
4. **"Deixar a mesa"** fica na mesma faixa, também com confirmação. Se ela estava no lugar de uma delegação (passo 31), sai desse lugar junto.
5. Quem é secretaria e mesa ao mesmo tempo vê o mesmo "Deixar a mesa".

## Como é feito

Não há permissão nova. **Atuar como mesa é a secretaria incluir a si mesma na mesa daquele comitê**, o que a RLS de `participacao` já permite (é o que ela faz por qualquer pessoa em Participantes). Tudo o que a mesa faz funciona sem mudar nenhuma função, e o gatilho `registrar_papel` já registra a entrada e a saída. O passo 99 cuida de quem fica em vários comitês.

**A migração** (`20270116090000_deixar_a_mesa.sql`) é por causa da saída: apagar uma participação encerra todas as sessões da pessoa (`encerrar_sessoes_da_participacao`, passo 44), e "Deixar a mesa" tiraria a secretaria do app.

- O gatilho deixa de encerrar as sessões só quando a própria pessoa sai da mesa e continua secretaria do evento: `old.pessoa_id = auth.uid() and old.papel = 'mesa' and eh_secretaria(old.evento_id)`. Nos outros casos, nada muda.
- O mesmo gatilho apaga a `representacao` da pessoa naquele comitê.

Nas telas:

- `src/lib/papeis.ts`: `ehDaMesa(participacoes, comite)` (age) e `acompanha(participacoes, comite)` (vê: mesa ou secretaria). Hoje a conta de `ehMesa` está copiada em cada tela.
- `ehDaMesa` em: sessão, painel, chamada, agenda, sala do documento e Documentos. `acompanha` em: crise, atas, telão e a agenda ainda não liberada.
- Depois de entrar ou sair: `esquecerConta()` e `invalidate('app:sessao')`.

## Como ficou

- A faixa é `src/lib/ui/FaixaDaSecretaria.svelte`, em todas as telas de `/comite`, `/crise` e `/documento`. Sem o código do autenticador (passo 74), no lugar dos botões há "Confirmar o código para mudar".
- O Painel é de quem conduz: a secretaria que só acompanha é levada à Sessão. Por isso, "Deixar a mesa" no Painel volta à Sessão.
- O menu do comitê acompanhado não tem Mensagens (o banco não mostra a conversa com a mesa à secretaria), e a Crise vem depois de Comitê. No celular, ela fica em "Mais", que guarda o comitê de onde a pessoa veio.
- Quem é da secretaria e já está no comitê (delegação, press) continua com o próprio menu.

## Testes

- `supabase/tests/100-deixar-a-mesa.test.sql`:
  - a secretaria entra e sai da mesa e continua com a sessão;
  - a mesa removida por outra pessoa perde a sessão, como hoje;
  - quem não é secretaria não entra na mesa;
  - sem a segunda etapa do login, a secretaria não entra na mesa;
  - a representação sai junto.
- `tests/100-secretaria-no-comite.spec.ts`, com uma conta de secretaria só deste arquivo (a `secretaria01` é usada por muitos testes ao mesmo tempo): acompanha sem os botões da mesa; atua, abre a sessão e marca presença; deixa a mesa e continua logada.

## Publicação

A migração vai para a nuvem antes do push, como sempre. O app antigo funciona com ela.
