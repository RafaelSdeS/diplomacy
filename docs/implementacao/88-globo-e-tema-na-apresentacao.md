# Passo 88 · O globo no fundo e o botão de tema na apresentação

**Parte de:** pedidos de 23/12/2026.
**Depende de:** 86 e 87
**Esforço:** XS
**Situação:** feito em 23/12/2026. Só telas, sem migração.

**Pedidos de 23/12/2026:** "O que acha de um globo tracejado meio azul, quase como a logo, no fundo?" e "cadê a versão dark da página?"

## Como fica

- **Globo:** o mesmo desenho da logo (passo 86), inteiro e tracejado em azul (`src/estilos/globo.svg`), na abertura e na faixa final. Nasceu atrás do telão, que o escondia; o [passo 89](89-sessao-guiada.md) o pôs atrás do título, também no celular. É uma máscara de CSS, vai junto do CSS e não faz outro pedido à rede.
- **Tema:** o modo escuro já existia, mas quem estava sem conta só o via se o aparelho estivesse no escuro. O botão do cabeçalho agora aparece também na `/conheca`, ao lado do idioma, e a escolha fica no aparelho.
- **No celular,** o cabeçalho da `/conheca` mostra só "Diplomacy", numa linha.

## Testes

- `tests/03-login.spec.ts`: sem conta, o tema troca e continua depois de recarregar.
