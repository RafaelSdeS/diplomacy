# Passo 107 · O menu, o botão "Conta" e a Agora da secretaria

**Parte de:** pedido de 26/12/2026.
**Depende de:** 51, 73, 79, 84, 99
**Esforço:** P
**Situação:** feito em 27/12/2026. Só telas, sem migração.
**Objetivo:** o que se usa na sessão fica à mão, e o que se usa uma vez por dia sai da frente.

## Antes

- No notebook, o cabeçalho tem sete botões com o mesmo peso: busca, avisos, caderno, tema, idioma, Perfil e Sair.
- O menu tem até nove itens iguais, numa lista só. Para a mesa, Crise é o último e não diz quantas notas esperam; Mensagens diz.
- A Agora da secretaria repete o menu em quatro botões. O estado do evento está só na Sala de controle.

## Decidido pelo usuário (26/12/2026)

Tema, idioma, Perfil e Sair se juntam num botão "Conta". Substitui a decisão de 24/11/2026 (Perfil e Sair só com ícone, no cabeçalho).

## Como fica

1. **O cabeçalho do notebook tem quatro botões:** busca, avisos, caderno e Conta. "Conta" abre um menu com o nome e o papel da pessoa, Perfil, tema, idioma e, separado, Sair, que continua pedindo confirmação.
2. **O idioma se reconhece sem saber português:** a linha diz "English" (ou "Português").
3. **No celular, nada muda:** os quatro continuam em "Mais". Sem conta (`/conheca`, `/entrar`), tema e idioma continuam à vista.
4. **O menu tem dois grupos**, com uma linha entre eles: o comitê (Sessão ou Painel, Documentos, Mensagens, Crise, Comitê) e o evento (Press, Cronograma, Avisos).
5. **Crise mostra quantas notas esperam**, como Mensagens. Fica entre Mensagens e Comitê: assim, os quatro primeiros itens, que formam a barra do celular, não mudam. No celular, a contagem aparece em "Mais".
6. **A Agora da secretaria mostra o evento:** quantos comitês precisam de ajuda (com o nome e o motivo), quantos estão em sessão, crises em curso e check-ins de hoje. Dois botões: "Abrir a Sala de controle" e "Check-in", que não está no menu.

## Como fazer

- `src/routes/+layout.svelte`: o menu com o atributo nativo `popover`, que já fecha com Esc e com um clique fora. Perfil, tema, idioma e Sair mudam de lugar, com o mesmo código. O arquivo é grande: vira `src/lib/ui/MenuDaConta.svelte`.
- `src/lib/menu.ts`: cada tela diz o seu `grupo`; a Crise entra depois de Mensagens. O comitê é o da tela (passo 99).
- A contagem de notas: o mesmo caminho das mensagens novas, pelo canal `mesa:<comitê>`, que já transmite `nota_crise`. Só para a mesa de comitê com crise ligada.
- `src/routes/+page.ts` e `+page.svelte`: para a secretaria, a RPC `sala_de_controle` e a função `agrupar`, que a Sala já usa, com o canal `secretaria:<evento>` (um só). Quem também é mesa continua com a versão compacta.

## Como ficou

- Sem menu (`/sem-acesso`), tema, idioma e Sair continuam à vista no cabeçalho.
- "Conta" abre embaixo do botão, com a posição medida na hora de abrir (`onbeforetoggle`). As dicas (`dica.ts`) passam a nascer dentro do menu ou do modal aberto: fora dele, ficariam atrás.
- A Agora da secretaria lista até três comitês que precisam de ajuda, com o motivo e "Abrir"; os outros ficam na Sala de controle. Sem o código do autenticador (passo 74), a lista não aparece, porque o banco recusa a consulta.
- "Participantes" e "Avisos" saíram do cartão da secretaria: estão no menu, ao lado.
- A contagem de Crise só conta as notas `pendente`: ao assumir uma nota, a mesa já cuida dela, e o número cai.

## Testes

- `menu.test.ts`: a ordem e os grupos por papel; a barra do celular da mesa continua Agora, Painel, Documentos e Mensagens.
- `tests/47-cabecalho.spec.ts`: Conta abre, Esc fecha e devolve o foco; tema e idioma trocam por lá; axe no menu aberto.
- `pedirSaida`, em `tests/ajuda.ts`, passa a abrir Conta; `tests/04-agora.spec.ts` procura Perfil lá.
- `tests/70-mesa-conduz-a-crise.spec.ts`: uma nota nova aumenta a contagem no menu, e a resposta diminui.
- `tests/73-sala-de-controle.spec.ts`: a Agora da secretaria mostra o comitê parado e leva a ele.
