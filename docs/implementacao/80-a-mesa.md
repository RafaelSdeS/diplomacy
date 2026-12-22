# Passo 80 · A mesa

**Parte de:** pedido de 22/12/2026.
**Depende de:** 59, 61, 78 e 79
**Esforço:** M
**Situação:** feito em 22/12/2026. Só telas, sem migração.

**Pedido de 22/12/2026:** a mesma clareza da Sessão nas outras telas. Quando uma delegação preside, o painel da mesa era um cartão de texto, com o que esperava por ela atrás de botões e modais.

## Como fica

**Painel, quando uma delegação preside**

- **À esquerda, a sessão ao vivo:** quem fala, o tempo e quem vem a seguir, no mesmo palco da delegação (`MinhaSessao`). Com uma votação aberta, fica só a votação.
- **À direita, o que espera a mesa, já aberto:** os pedidos com "Em ordem" e "Fora de ordem", e as chegadas com "Confirmar presença". As notas de crise e o documento do tópico são linhas com um botão. Sem nada, uma frase: "Nada espera a mesa agora."
- No celular, a sessão vem primeiro e as pendências logo abaixo.
- Quem preside pelo painel (a delegação da vez, ou a mesa que assumiu) não vê mudança.

**Agora da mesa**

- Uma ação principal, "Abrir o painel". Chegadas, pedidos, notas de crise e documentos só aparecem quando há algum.
- O cartão da crise saiu: as notas esperando viraram um desses botões.

**Chamada**

- A contagem, o quórum e "Concluir chamada" ficam no alto da lista. No celular, ficam presos ao pé da tela (`.presa-ao-pe`).
- A seção "Concluir a chamada", no fim da página, saiu.

## Testes

- `tests/80-mesa.spec.ts` (comitê isolado): a mesa vê quem fala e julga um pedido sem abrir nada; na Agora, o pedido só aparece quando existe; na chamada, "Concluir" fica à vista ao abrir e no fim.
- `abrirPainel` (`tests/ajuda.ts`) aceita a lista já aberta na tela.
