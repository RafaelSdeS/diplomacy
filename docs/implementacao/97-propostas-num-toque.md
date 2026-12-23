# Passo 97 · Ler, comparar e se posicionar num toque

**Parte de:** pedido de 23/12/2026 (melhorias pequenas de uso, como o destaque do passo 95).
**Depende de:** 92, 95
**Esforço:** M
**Situação:** feito em 23/12/2026. Só telas, sem migração.

## O que estava errado

- A proposta de mudança trazia o texto novo inteiro, e a pessoa comparava de cabeça com o de hoje.
- Para marcar a posição, era preciso abrir o painel de cada proposta.
- Fechar o painel, voltar ou recarregar a página apagava o que estava escrito numa proposta.
- Num texto longo, quem entrava na sala procurava a cláusula em debate.
- Nada dizia o que chegou desde a última visita, nem quando.

## Como fica

Vale para o texto da sala (working paper e resposta à crise) e para a agenda.

- **Só o que muda.** O que sai aparece riscado, e o que entra, sublinhado. Na lista, o trecho igual fica abreviado, e a mudança aparece mesmo no fim de uma cláusula longa. Se a proposta reescreve tudo, o texto antigo sai inteiro, em vez de palavra sim, palavra não. Quem usa leitor de tela ouve a frase completa.
- **Apoio, Ressalva e Contra na própria linha** da lista, sem abrir o painel. No filtro "Sem a sua posição", a linha marcada fica até a próxima escolha do filtro: se saísse na hora, a de baixo subiria para o lugar do mouse.
- **"Próxima sem a sua posição"**, no painel, leva à próxima proposta que espera a delegação.
- **O rascunho não se perde.** O que foi escrito fica no aparelho até a proposta ser feita ou descartada ("Descartar o rascunho"). Sair da conta apaga.
- **O destaque nos dois sentidos.** O mouse na cláusula (ou o foco do teclado) destaca as propostas dela na lista. Só a coluna da lista rola, para a cláusula não sair de baixo do mouse.
- **O texto abre na cláusula em foco**, e rola só o necessário. Se o foco muda com a tela aberta, ela não pula: aparece "Ir para a cláusula em foco".
- **"Nova" e a hora.** A lista marca o que chegou desde a última visita e diz há quanto tempo cada proposta foi feita. As próprias não contam, e na primeira visita nada é novo.
- A dica de um botão no pé da tela abre para cima, em vez de sair cortada.

## Como é feito

- `src/lib/diferenca.ts`: a comparação que já existia nos documentos da mesa (passo 58) deixou de contar a pontuação como palavra trocada e junta as mudanças vizinhas. `mudanca` decide entre os pedaços e o texto inteiro, e `encurtar` abrevia para a lista.
- `PropostasAbertas.svelte` guarda a última proposta vista de cada texto em `nao-lidas.ts`, pela hora do servidor. Quem usa põe a lista num `{#key}` com o id do texto.
- `src/lib/realce.ts`: `aVistaNaColuna` (o sentido contrário) e `foraDaTela` (o botão do foco).
- `MarcarPosicao.svelte`, `Diferenca.svelte` e `ProximaProposta.svelte` são as peças comuns.

## Testes

- `tests/97-propostas-num-toque.spec.ts` (comitê isolado `97`), `diferenca.test.ts`.
