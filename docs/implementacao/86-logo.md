# Passo 86 · A nova logo

**Parte de:** pedido de 23/12/2026.
**Depende de:** 27 e 42
**Esforço:** S
**Situação:** feito em 23/12/2026. Só imagens, sem migração.

**Pedido de 23/12/2026:** trocar a placa dentro do "D" (passo 27), que parecia amadora, por um "D" formado por linhas, quase como um globo. De quatro versões, foi escolhida a A, o globo completo.

## Como fica

- **Desenho:** a curva do "D" é a borda do globo, com dois meridianos e três paralelos em branco. A haste é o fio dourado do app. Cantos retos e as cores da chancelaria (passo 42).
- **Sem o emblema da ONU:** o globo é visto de lado, sem mapa e sem ramos.
- **Tamanhos pequenos:** o `static/favicon.svg` traz dois desenhos. A partir de 32 px, aparece o globo completo; abaixo disso (a aba do navegador), um com menos linhas e traço mais grosso, que não borra.
- **Ícones do app instalado:** `icone-192.png`, `icone-512.png`, `apple-touch-icon.png` e `icone-maskable-512.png` (com o desenho dentro da zona segura de 80%), gerados do mesmo SVG com o Chromium headless.

Quem já instalou o app pode ver o ícone antigo por um tempo: o celular atualiza sozinho, e o iPhone só ao instalar de novo.

## Testes

- As capturas de referência com o cabeçalho (`npm run capturas`).
