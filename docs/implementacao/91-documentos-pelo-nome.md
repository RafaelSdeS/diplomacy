# Passo 91 · A aba Documentos mostra cada texto pelo nome

**Parte de:** pedido de 23/12/2026 (a aba dos documentos não estava intuitiva).
**Depende de:** 81 e 90
**Esforço:** M
**Situação:** feito em 23/12/2026. Só telas, sem migração.

## O que estava errado

A aba Documentos não dizia o nome de nenhum working paper. A trilha abria um só, e chegar ao segundo pedia três cliques. As etapas da trilha levavam a um lugar em Documentos e a outro nas demais telas, e as que ainda não existiam abriam uma lista vazia.

## Como fica

- **Duas colunas no notebook:** à esquerda, os tópicos e os textos; à direita, "Para você", o que é da mesa, o que a delegação assinou, a resposta à crise e os atalhos. No celular, "Para você" vem primeiro.
- **O tópico em que o comitê está vem aberto**, com cada texto numa linha: nome, propostas em aberto, situação e "em debate". A linha inteira abre o texto. Os outros tópicos ficam em uma linha, com a etapa, e abrem ali mesmo.
- **Com o projeto feito**, aparece só ele, com as assinaturas ("Recolhendo assinaturas (3 de 5)"). Os working papers que o formaram, os projetos rejeitados e os documentos antigos dos blocos ficam em "Textos anteriores".
- **Listas longas** mostram cinco textos, sempre com o que está em debate, e "Ver todos".
- **A trilha leva ao mesmo lugar em todas as telas.** A etapa que ainda não existe fica indisponível e diz por quê ("O projeto aparece quando a mesa junta os working papers do tópico."). Depois da resolução, "Fase de ação" abre os resultados das votações.
- Saíram a lista por etapa num modal e o desvio `onetapa` da trilha.

| Tarefa, a partir de Documentos | Antes | Agora |
|---|---|---|
| Abrir o segundo working paper | 3 cliques | 1 |
| Abrir a resolução aprovada | a prévia falhava | 1 |

## Testes

- `tests/90-texto-em-debate.spec.ts`: cada texto a um clique, o outro tópico em uma linha, a etapa indisponível com o motivo, os textos anteriores e a resolução pela trilha.
- `tests/56-ordem.spec.ts`: sem rolar em 1366×768 e sem erro de acessibilidade nos dois temas, num comitê com mais de vinte working papers.
