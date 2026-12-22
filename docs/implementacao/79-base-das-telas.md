# Passo 79 · O que vale para todas as telas

**Parte de:** pedido de 22/12/2026.
**Depende de:** 43, 47, 66 e 78
**Esforço:** M
**Situação:** feito em 22/12/2026. Só telas, sem migração.

**Pedido de 22/12/2026:** levar às outras telas a clareza que o passo 78 deu à Sessão. As 55 telas foram fotografadas no celular e no notebook, com os cinco papéis. Este passo resolve o que se repetia em quase todas; os passos 80 a 83 tratam de cada área.

## Como fica

- **O cabeçalho do celular cabe numa linha.** Perfil e Sair ficam em "Mais", junto do tema e do idioma. O nome do app fica para o leitor de tela, e o do evento está no alto da Agora.
- **O caminho de volta e o rótulo da tela dividem uma linha** ("‹ Documentos · Comitê · CSNU").
- **As listas e as fichas usam a largura da tela.** O texto corrido continua limitado a 70 caracteres.
- **Uma linha só entre o título da seção e a lista.** Antes eram duas.
- **As ações presas ao pé do celular viram uma peça comum:** `.presa-ao-pe`, em `src/estilos/layout.css`, com o espaço do fim da tela, o foco e o aviso que chega já resolvidos. Uma barra mais alta muda só a `--altura-pe`.

## Defeitos corrigidos

- O menu marcava "Comitê" em Blocos, DPO, Cartas e Caderno, "Sala de controle" no check-in e em outras telas de Participantes, e nada na sala do documento. A escolha do item agora está em `telaMarcada` (`src/lib/menu.ts`), e `abrange` aceita várias pastas.
- Em Mensagens, a lista vazia mandava a mesa usar "Novo bilhete", um botão que ela não tem.
- Na Agora e em Documentos, um título comprido era cortado sem reticências.

## Testes

- `src/lib/menu.test.ts`: o item marcado em cada tela.
- `tests/47-cabecalho.spec.ts`: no celular, o cabeçalho tem uma linha, e Perfil e Sair ficam em "Mais".
