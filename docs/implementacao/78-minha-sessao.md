# Passo 78 · A sessão de quem não preside

**Parte de:** pedido de 22/12/2026.
**Depende de:** 30, 59, 61, 67 e 76
**Esforço:** M
**Situação:** feito em 22/12/2026. Só telas, sem migração.

**Pedido de 22/12/2026:** para a delegação que não preside, a tela da sessão deve ser mais clara e intuitiva. A tela mostrava muitos cartões de peso parecido, a placa mudava de lugar conforme o momento, e nada dizia, numa frase, o que se esperava da delegação.

## Como fica

A Sessão e a Agora usam o mesmo componente, `src/lib/ui/MinhaSessao.svelte`:

1. **O palco:** quem fala e o tempo, a pausa para pontos e moções ou o que está em votação, com quem fala a seguir.
2. **Uma frase sobre a delegação,** que muda sozinha: "Levante a placa para pedir a palavra", "Placa levantada", "Sua delegação é a 2ª a falar", "A palavra é sua", "Vote agora", "Sua delegação está ausente na chamada". Só uma aparece, a mais urgente. A ordem está em `src/lib/situacao.ts`.
3. **Duas ações sempre no mesmo lugar:** a placa e "Fazer um ponto ou moção". Numa votação, os votos tomam o lugar delas; fora da chamada, "Cheguei". No celular, a frase e as ações ficam presas ao pé da tela, acima do menu.
4. **O caminho do comitê em uma linha** ("Tópico 1 · **Agenda**"), que abre inteiro num clique. A mesa continua com a linha completa.
5. **O resto recolhido, com o mais recente no resumo:** "Seus pontos e moções" traz o último pedido e a resposta, e "Votações desta sessão", o último resultado. Um pedido à espera abre a lista. Os blocos ficam abertos no notebook (passo 67) e recolhidos no celular.

O modal de ponto ou moção não fecha mais quando uma votação abre: o texto continua ali.

## Defeito corrigido

A frase da linha do comitê ("Agora… Depois…") contava os documentos de todos os tópicos: uma resolução aprovada no tópico 2 fazia o tópico 1 parecer encerrado. A trilha das etapas já filtrava. `doTopico` (`src/lib/ordem.ts`) agora conta só os do próprio tópico.

## Testes

- `src/lib/situacao.test.ts`: qual frase vence em cada caso. `src/lib/ordem.test.ts`: os documentos de cada tópico.
- `tests/78-minha-sessao.spec.ts`: a 360 × 740, as ações à vista ao abrir e no fim da tela, sem cobrir nada; a frase igual na Sessão e na Agora, do pedido da palavra ao voto; acessibilidade nos dois temas e nas duas telas.
