# Passo 106 · Uma linguagem visual

**Parte de:** pedido de 26/12/2026.
**Depende de:** 51, 67, 79, 95
**Esforço:** M
**Situação:** planejado. Só telas, sem migração. Vem antes dos passos 101 a 104, para o Painel não ser desenhado duas vezes.
**Objetivo:** a mesma aparência quer dizer a mesma coisa em todas as telas.

## Antes

- **O azul cheio quer dizer três coisas:** a ação principal ("Dar a palavra"), a opção escolhida ("90 s", "Tópico 1", o apoio marcado) e a pendência ("2 notas esperando"). No Painel, as três aparecem juntas.
- **Cerca de 70% dos botões não têm ícone** (285 de 402, numa contagem aproximada no código), apesar da regra do passo 51.
- **O topo repete o comitê:** cabeçalho, caminho ("CSNU › Painel") e rótulo ("Comitê · CSNU"). O selo verde "Ao vivo" fica aceso o tempo todo, para dizer que está tudo normal.
- **No celular, as cinco etapas do tópico ocupam quatro linhas**, e o Comitê mostra duas trilhas. No notebook, em Documentos, "Resolução" cai sozinha na segunda linha.
- **Tamanhos soltos:** 28 tamanhos fixos de letra; botões de 44 e 36 px lado a lado; o botão com contagem fica 2 px mais alto.

## Como fica

1. **Três aparências, três sentidos:**

| Sentido | Aparência |
|---|---|
| Ação principal, uma por área da tela | Azul cheio |
| Opção escolhida | Fundo claro, contorno marinho e negrito, como os rádios do passo 67 |
| Pendência | Botão secundário com a contagem em amarelo, como na Agora da mesa |

2. **Toda ação tem ícone, e cada verbo tem sempre o mesmo.** Ficam só com texto: "Cancelar", "Fechar", "Voltar", "Ver tudo" e as opções de escolha.
3. **O topo diz cada coisa uma vez.** Com o caminho na tela, o rótulo só traz o que ele não diz ("Debate · Formal-informal", "Tópico 1"). "Ao vivo" some da vista quando está tudo bem e continua para o leitor de tela; "Conectando…" aparece quando a conexão cai.
4. **No celular, as etapas viram uma linha:** "2 de 5 · Working papers", que abre as cinco com os nomes. No notebook, as cinco continuam à vista, numa linha só.
5. **Uma escala de sete tamanhos de letra**, e uma altura de botão por linha. O telão e os cronômetros ficam de fora.

## Como fazer

Em quatro lotes, cada um conferido antes do seguinte:

- **A. Sentidos.** Uma classe `botao--escolhido` em `componentes.css`, usada em `ColunaPalavra`, nas abas da Agenda, em `MarcarPosicao` e em `PropostasAbertas`. As notas esperando, em `BarraDaMesa` e `ParaDecidir`, passam a secundário com `selo--alerta`. No Comitê, só uma ação cheia por cartão.
- **B. Ícones.** Uma tabela verbo → ícone em `/estilo`, e os botões de ação sem ícone, área por área, inclusive a Secretaria.
- **C. Topo e etapas.** `AoVivo.svelte` conectado vira `.so-leitor`: os testes que esperam `[data-ao-vivo="sim"]` devem continuar valendo, porque o elemento fica na página. Os rótulos mudam só nas telas com caminho. `TrilhaDoTopico.svelte` ganha a forma recolhida no celular.
- **D. Tamanhos.** Os sete tamanhos viram variáveis em `base.css`, e o selo dentro do botão deixa de aumentar a altura.

O `CLAUDE.md` ganha a tabela dos três sentidos.

## Testes

- `tests/95-onde-estou.spec.ts` e `tests/81-documentos.spec.ts`: no celular, a trilha em uma linha abre as cinco etapas; o contorno e o preenchimento do passo 95 não mudam.
- Em 1366 × 768, as etapas cabem numa linha em Documentos.
- Contraste da opção escolhida e da pendência nos dois temas (axe).
- Muitas capturas de referência mudam: `npm run capturas` uma vez, no fim.

## Fora deste passo

- Cores, fontes e cantos novos: o estilo "chancelaria" do passo 42 fica.
- O telão.
