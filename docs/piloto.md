# Sessão de teste do piloto

Roteiro para testar o app com um grupo pequeno (passo 12), no formato do **mock** do primeiro dia do UFRGSMUN: uma simulação de treino com um cenário fictício, que é também o momento de ensinar o app a todo mundo. Duração: de 1h30 a 2h.

## Antes do dia

1. **Comitê de treino na nuvem.** Rode uma vez (pode repetir sem duplicar nada):

   ```sh
   npx supabase db query --remote --file supabase/treino.sql
   ```

   Ele cria o comitê TREINO no evento UFRGSMUN 2027, com seis delegações (Argentina, Bolívia, Brasil, Chile, Paraguai e Uruguai), a crise ligada, o veículo da press e dois tópicos fictícios:
   - A crise do Rio Aurora: seca, barragens e fronteiras;
   - Refugiados climáticos na fronteira norte.

2. **Contas.** Uma por pessoa, fictícias e entregues na hora. (O CSNU-T online já tem contas de teste para experimentar o app antes do dia; veja o README. O TREINO ainda não tem nenhuma.)
   - Crie cada conta no painel do Supabase: **Authentication → Users → Add user**, com **Auto Confirm User**. Use variações do seu e-mail, como `voce+brasil@gmail.com`, e uma senha simples por pessoa.
   - Entre como secretaria e convide cada conta em **Participantes**, com o papel, o comitê TREINO e, para delegados, a delegação.

   | Papel | Quantas |
   |---|---|
   | Delegado | uma por delegação (até 6) |
   | Mesa | 1 ou 2 (a mesa também conduz a crise: passo 70) |
   | Press | 1 |
   | Diretoria da Press | a sua conta da secretaria (vale como Diretoria da Press; o papel `diretoria_press` próprio existe desde o passo 17, e a sua conta pode ter os dois) |

   Escreva cada e-mail e senha num papelzinho, com o endereço do app (<https://diplomacy.rafesilvadesouza.workers.dev>), para entregar na hora.

   A sua conta da secretaria pede o código de um aplicativo autenticador nas telas da secretaria (passo 74): ative as duas etapas antes do dia, na primeira vez que abrir Participantes. O piloto usa contas com senha; se imprimir crachás, dobre cada um na linha tracejada, com o QR para dentro, e peça que ninguém poste foto do verso.

3. **Telão.** Um notebook ligado ao projetor, com a conta da mesa aberta em <https://diplomacy.rafesilvadesouza.workers.dev/telao/TREINO> em tela cheia. Teste o projetor antes: a tela tem que caber em 1920 × 1080 sem rolar.

4. **Plano B em papel** (veja abaixo), impresso e na mesa.

5. **Cenário.** Mande o guia de estudos fictício (uma página: o rio, as barragens, quem depende da água) para as delegações um dia antes.

## Roteiro (1h30 a 2h)

| Tempo | Momento | O que testar no app |
|---|---|---|
| 10 min | Entrada | Login no celular de cada um; cada delegação vê o próprio comitê na Agora |
| 10 min | Chamada | No Painel, a mesa toca em **Preparar a sessão** e segue os três passos: pergunta quem quer presidir, marca quem levantou a placa e sorteia a ordem; abre a sessão; e marca as presenças, com o quórum à vista |
| 20 min | Plenária de abertura | Briefing; discursos de abertura pela lista de oradores; moção do tópico no topo votada no celular; a agenda informal com as propostas lado a lado, e a mesa adota uma (sem agenda adotada, o working paper não abre: passo 56) |
| 20 min | Debate formal-informal | Assume a primeira delegação da ordem sorteada, que já tinha recebido o aviso (o cabeçalho mostra quem preside); placas levantadas no celular; cronômetro no telão; pontos e moções pelo modal de cartões, incluindo uma moção de debate por lista (aprovada, a palavra segue a ordem das placas: passo 66) |
| 10 min | Crise | Antes da sessão, a mesa deixa uma crise pronta em **Crise → Lançar uma crise → Guardar para depois**; na sessão, lança com um toque em **Lançar crise**, no painel da presidência (passo 70); publica uma atualização (plantão no telão); as delegações mandam notas; a etiqueta "N notas esperando" leva à fila, e a mesa responde |
| 20 min | Working paper e projeto | No working paper do item em debate (um por grande item da agenda, de toda a sala), os redatores dos blocos (criados na tela do comitê) propõem mudanças; a sala lê só o que muda e marca a posição na lista ao lado, e quem preside aceita ou rejeita; alguém retira a própria proposta (passos 97 e 98); a mesa ouve a sala e transforma os working papers em projeto, que já traz as assinaturas (mínimo 5) (passo 63) |
| 10 min | Fase de ação | A mesa assume a presidência, um signatário lê o projeto e a mesa pergunta se alguém se opõe; com objeção, abre a votação no centro do painel (**Fase de ação**); as delegações votam no celular; o telão mostra o resultado |
| o tempo todo | Press | A press publica do celular; uma nota urgente vira plantão no telão; a delegação citada vê na Agora |
| 5 min | Ata | A mesa abre **Comitê → Atas das sessões** e confere presença, pontos e moções, votações e propostas decididas da sessão (passo 65) |
| 5 min | Troca de conta (passo 44) | Num celular: sair, entrar com outra conta, ficar sem rede (modo avião) e conferir que nada da conta anterior aparece; sair com uma nota ainda na caixa de saída mostra o aviso |
| 10 min | Fim | Questionário (abaixo) |

**A coletiva fica de fora desta sessão.** Na ordem de execução ([ordem-de-prioridade.md](ordem-de-prioridade.md)), o piloto vem depois dos passos 44, 45 parte A (texto da pergunta protegido) e 46 (sessão unificada), e antes da parte B do 45 (fluxo oral). O que a imprensa precisa será visto na segunda sessão de teste, depois da parte B: o bloco de coletiva abaixo ("Para a sessão depois do passo 45 parte B") já está pronto. A press continua publicando matérias normalmente.

### Para a sessão depois do passo 45 parte B

Acrescente 10 minutos ao roteiro: a Diretoria abre a coletiva; a press envia 2 perguntas; a Diretoria chama uma delegação; o celular da delegação mostra só o aviso; a pergunta aparece no `/telao/coletiva` quando começa `Respondendo`; a delegação responde em voz alta; a Diretoria conclui. Use as perguntas marcadas "(coletiva)" do questionário.

## Plano B em papel

O combinado: **se o app parar para mais da metade da sala por mais de 2 minutos**, a mesa anuncia o plano B e segue no papel até o fim da etapa. Quem decide é a mesa.

- Placas de papel com o nome de cada delegação.
- Lista de oradores e cronômetro no caderno e no celular da mesa (cronômetro do próprio celular).
- Notas de crise em papel, recolhidas por um mensageiro.
- Votação por placa, com contagem pela mesa.
- O working paper segue no papel; a mesa passa para o app depois, se ele voltar.

Anote o horário, o que parou e em quantos aparelhos: isso entra no relatório.

## Depois da sessão

### Métricas

As consultas ficam em `supabase/consultas/` (veja o README de lá):

- tempo de resposta da crise e notas sem resposta no fim da sessão;
- tempo de "Transformar em projeto" até o resultado da fase de ação;
- matérias publicadas por veículo.

### Questionário (5 minutos, por função)

Para todos:
1. De 1 a 5, o app ajudou ou atrapalhou a sessão?
2. Em algum momento você não soube o que fazer na tela? Qual?
3. O app travou ou ficou sem atualizar no seu aparelho? Quando?
4. Qual aparelho e navegador você usou?

Delegado:
5. Levantar a placa, votar e mandar nota de crise pelo celular foi mais fácil ou mais difícil do que no papel?
6. Você leu as matérias da press no app?
7. Durante o debate, você anotou algo no app? O que faltou para preparar a sua fala sem sair da sessão?
8. Se o seu bloco propôs mudanças no working paper: propor, marcar posição e esperar a decisão de quem preside deu conta? O que travou (entender o que a proposta muda, achar a cláusula, propostas que se contradizem, discussão que não acabava)?
9. A ordem do tópico (agenda, working paper, projeto, resolução) ficou clara na tela? Você soube em que etapa o comitê estava?
10. (coletiva, só depois do passo 45 parte B) Se a sua delegação foi chamada na coletiva: Ficou claro quando falar, sem ver a pergunta antes?

Mesa:
5. O painel da presidência deu conta do ritmo da sessão? O que faltou?
6. A fila de notas da crise deu conta? Alguma nota se perdeu ou chegou duplicada? Lançar a crise preparada pela presidência foi fácil?
7. **Você usaria o app no evento?** Por quê?
8. Ficou claro quando os working papers estavam prontos para virar projeto? Faltou ver o que mudou ou de qual item veio cada cláusula?

Press:
5. Publicar do celular foi rápido o bastante para cobrir a sessão?
6. O aviso de palavrão atrapalhou ou ajudou?
7. (coletiva, só depois do passo 45 parte B) Enviar as perguntas e acompanhar a chamada deu conta? Faltou saber algo da fila ou da hora de falar?

Diretoria da Press (coletiva, só depois do passo 45 parte B):
1. A ordem da pauta, a chamada e a conclusão foram claras? Você precisou de alguma ação que não existia?
2. O telão da coletiva mostrou o que devia, na hora certa?

### O que as respostas decidem

As perguntas 7 e 8 do delegado e 7 da mesa decidem se os passos 49 (edição por cláusula) e 50 (preparação da fala) entram, e quais partes. Sem dor registrada nelas, os dois ficam para depois do evento. Veja [ordem-de-prioridade.md](ordem-de-prioridade.md).

## Critérios de aceite do piloto

- Uma sessão inteira sem papel, do debate da agenda à resolução votada.
- Nenhuma nota de crise perdida.
- Tudo funciona num celular de 360 px, num notebook de 1366 × 768 e no projetor.
- Custo zero.
- A mesa diz que usaria o app no evento, inclusive para conduzir a crise.
