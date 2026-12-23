# Passo 85 · A página de apresentação

**Parte de:** pedido de 23/12/2026.
**Depende de:** 03, 18 e 42
**Esforço:** S
**Situação:** feito em 23/12/2026. Só telas, sem migração.

**Pedido de 23/12/2026:** uma "landing page" para o app, no mesmo estilo. Quem abria o endereço sem conta caía direto no formulário de entrar, sem saber o que é o Diplomacy.

## Como fica

- **Endereço:** `/conheca`. O `/` sem sessão leva para lá; com sessão, continua sendo a Agora. As outras telas, sem sessão, continuam levando a `/entrar`, e quem sai da conta também.
- **Login recusado ou link vencido:** voltam ao `/` com `error=` no endereço e seguem para `/entrar`, não para a apresentação.
- **Conteúdo:** a abertura com o telão, as peças do app (documento, votos e crise), o que muda para cada papel, o que conta no dia do evento e o convite. "Entrar" e "Levar para o meu evento" aparecem no começo, sem rolar, e no fim.
- **Ilustrações:** as peças do próprio app com dados de exemplo, não capturas. Seguem o tema e o idioma e não pesam na instalação do service worker.
- **Contato:** "Levar para o meu evento" abre um e-mail para o endereço que já está em "Sobre" (`ENCARREGADO`, em `src/lib/titulo.svelte.ts`).
- **Idioma:** o botão de idioma do cabeçalho aparece também aqui, sem conta. Vale até recarregar; depois de entrar, vale o do perfil.
- **Link compartilhado:** o `app.html` traz o título e a descrição que o WhatsApp mostra.

## Testes

- `tests/03-login.spec.ts`: o `/` sem sessão abre a apresentação, "Entrar" aparece sem rolar e o idioma escolhido vai junto; com `error=`, o `/` leva a `/entrar`.
- `tests/01-fundacao.spec.ts`: título, acessibilidade nos dois temas e 320 px de largura sem rolagem lateral.

## Para depois

- O `robots.txt` continua fechando o site inteiro aos buscadores. Para a apresentação aparecer no Google, falta abrir só `/conheca`.
