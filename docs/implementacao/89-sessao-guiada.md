# Passo 89 · Uma sessão guiada, do início ao fim, sem conta

**Parte de:** pedidos de 23/12/2026.
**Depende de:** 87 e 88
**Esforço:** M
**Situação:** feito em 23/12/2026. Só telas, sem migração.

**Pedidos de 23/12/2026:** "faça uma sessão guiada de verdade, do início ao fim, para qualquer um ver como fica" e "O globo traçado está escondido por trás, deixe-o mais visível".

## Como fica

- **`/conheca/sessao`**, aberta sem conta: nove etapas, com o aparelho de quem age à esquerda e o telão da sala à direita. Quem visita troca de papel a cada etapa.

  | Etapa | Papel | O que faz |
  |---|---|---|
  | A chamada | Mesa | Marca quem entrou, até todas presentes |
  | A placa | Moçambique | Levanta a placa |
  | A palavra | Noruega, que preside | Dá a palavra a uma das placas |
  | A moção | Noruega | Leva à votação ou diz que está fora de ordem |
  | A crise | Mesa | Lança a crise pronta |
  | A nota | Moçambique | Escolhe o que faz e manda à mesa, que responde |
  | O texto | Moçambique | Marca a posição; com ela contra, a proposta não é aceita |
  | A votação | Moçambique | Vota o projeto |
  | A ata | Mesa | Lê a ata, com o que a pessoa fez |

- **Pular** uma etapa faz o que a sala faria, então dá para ir direto a qualquer uma, e a ata sai completa.
- **Tudo no navegador:** o estado fica em `sessao/guia.svelte.ts`, sem banco. Os textos, as dicas e as peças (votos, cronômetro, chamada, ata) são os do app. O app inteiro, com contas, continua no [passo 48](48-demonstracao-online.md).
- **Como se chega:** pelo resultado do teste de 1 minuto e por "Como testar", na `/conheca`. O telão em miniatura virou um componente só (`conheca/Telao.svelte`), usado nos dois.
- **Globo:** atrás do título, e também no celular. Na abertura, ele sai pela esquerda da página, com 70% à vista (pedido de 23/12/2026, depois de publicado inteiro). Um contorno da cor do fundo em volta das letras, como nos nomes de um mapa, afasta as linhas do texto.
- **Corrigido no app:** as respostas prontas da mesa às notas de crise saíam em português nos comitês em inglês. Elas não passavam por `t('…')` com o texto escrito, e por isso o `i18n.test.ts` não cobrava a tradução.

## Testes

- `tests/89-sessao-guiada.spec.ts`: a sessão inteira só com o teclado, com o efeito de cada ação no telão e na ata, sem erro de acessibilidade em nenhuma etapa e sem nenhum pedido ao Supabase; ir direto à ata, voltar e recomeçar.
- `tests/01-fundacao.spec.ts`: a página nos dois temas e em 320 px.
