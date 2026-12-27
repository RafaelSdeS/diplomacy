# Passo 102 · Abrir a sessão em três passos

**Parte de:** pedido de 26/12/2026.
**Depende de:** 21, 77, 80, 101
**Esforço:** P
**Situação:** feito em 27/12/2026. Só telas, sem migração.
**Objetivo:** a mesa abre a sessão numa tela só, na ordem em que as coisas acontecem na sala.

## Antes

- "Abrir sessão" existe no Painel e na Chamada.
- O sorteio da presidência fica recolhido em "Preparação", acima da sessão. O aviso de que a lista acabou aparece solto, e fazer o sorteio **depois** de abrir é tarde: a sessão de debate já abriu com quem estava na vez.

## Como fica

A Chamada mostra três passos numerados, e só o atual fica aberto:

1. **Quem preside.** Com a lista em dia, uma linha: "Preside a França, a 3ª da lista", com "Ver a lista". Sem lista, ou com ela no fim, a pergunta à sala e o sorteio. Dá para pular: a mesa pode sortear depois, como hoje.
2. **Abrir a sessão.** Um botão.
3. **Presença.** A lista e "Concluir chamada", como hoje, que leva ao Painel.

- Com a sessão aberta, a tela abre direto na presença; os outros passos ficam em uma linha cada.
- No Painel sem sessão, o botão passa a "Preparar a sessão N" e leva à Chamada. "Abrir sessão" fica num lugar só.

## Como fazer

- `sessao/chamada/+page.svelte`: os três passos com `<details>`; o sorteio e a presença que já existem mudam de lugar. O arquivo tem 249 linhas: o sorteio vai para `chamada/Sorteio.svelte`.
- `sessao/presidencia/+page.svelte`: sai `abrirSessao`, entra o link.

## Como ficou

- **Um passo de cada vez:** `atual` sai da sessão e da lista. Sem sessão e sem lista (ou com ela no fim), o 1; sem sessão e com a lista em dia, o 2; com a sessão aberta, o 3. Abrir outro passo à mão continua possível.
- **"Sortear depois"** segue para o passo 2. Na fase de ação a pergunta não se abre sozinha, porque quem preside é a mesa.
- **A linha do passo 1 diz quem preside a próxima sessão** com a mesma conta do banco (`proximaNaPresidencia`, em `votacao.ts`): quem ainda não presidiu, pela ordem; com a lista no fim, quem presidiu há mais tempo, de novo. Com a sessão aberta e nenhum sorteio, um selo lembra: "Falta o sorteio".
- **O Painel sem sessão** tem um link só, "Preparar a sessão N".
- De passagem, no celular: a contagem do menu (notas de crise, mensagens) empilhava embaixo do nome e empurrava o ícone; agora fica sobre o canto do ícone.

## Testes

- `tests/21-chamada.spec.ts`: o caminho do Painel sem sessão até a chamada concluída; com a lista no fim, o passo 1 abre sozinho.
- Ajustar `06`, `18`, `43` e `80`, e o texto de `piloto.md`.
