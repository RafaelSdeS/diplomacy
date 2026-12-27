# Passo 106 · Uma linguagem visual

**Parte de:** pedido de 26/12/2026.
**Depende de:** 51, 67, 79, 95
**Esforço:** M
**Situação:** feito em 27/12/2026. Só telas, sem migração.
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

## Como ficou

- **Sentidos.** A classe é `botao--opcao`, e a escolhida sai do próprio `aria-pressed="true"` ou `aria-current`: não há uma segunda classe para esquecer. As notas de crise esperando são um botão secundário com a contagem em amarelo (em vermelho, se alguma passou do tempo de resposta). No Comitê, "Novo bloco" e "Entrar no bloco" só são cheios enquanto a delegação não tem bloco.
- **Ícones.** A tabela está em `src/routes/estilo/verbos.ts` e aparece em `/estilo`. `src/routes/estilo/verbos.test.ts` lê as telas e recusa um botão de ação sem ícone ou com o ícone de outro verbo; um botão de dois verbos ("Pausar" e "Retomar") tem os dois ícones. A apresentação (`/conheca`) fica fora do teste.
- **Topo.** Nas telas com caminho, o rótulo com o comitê saiu; na sala do documento, ficou "Working paper · Tópico 1". No Painel, a fase e a forma do debate já estão na barra da direita. "Conectando…" só aparece depois de 2 segundos sem conexão.
- **Etapas.** No celular, a linha abre e fecha as cinco. No notebook, elas têm letra e recuo menores; com a letra maior das preferências, a quebra continua permitida.
- **Tamanhos.** `--letra-pp` a `--letra-xxg`, em `base.css`. O mesmo teste recusa um tamanho fixo novo fora do telão, dos cronômetros, da apresentação e da impressão.

## Fora deste passo

- Cores, fontes e cantos novos: o estilo "chancelaria" do passo 42 fica.
- O telão.
