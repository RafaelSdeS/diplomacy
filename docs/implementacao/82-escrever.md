# Passo 82 · Escrever, com a ação sempre à vista

**Parte de:** pedido de 22/12/2026.
**Depende de:** 11, 64, 66, 67 e 79
**Esforço:** S
**Situação:** feito em 22/12/2026. Só telas, sem migração.

**Pedido de 22/12/2026:** a mesma clareza da Sessão nas outras telas. No celular, quem lia um working paper até o fim precisava voltar ao topo para propor ou assinar, e "Publicar" ficava depois de oito campos.

## Como fica

- **Working paper, projeto e resposta à crise:** no celular, "Propor uma cláusula nova" e "Assinar" ficam presas ao pé da tela (`.presa-ao-pe`). As outras ações continuam no topo. No notebook, nada muda.
- **Escrever matéria:** "Publicar" fica sempre à vista, presa ao pé da tela no celular e ao pé da janela no notebook. O erro e a confirmação aparecem junto do botão.
- Data, imagem e delegações citadas ficam em "Mais detalhes", recolhido. Se faltar algo ali, como a descrição da imagem, publicar abre os detalhes.
- A prévia só aparece quando há título ou texto.

## Testes

- `tests/63-working-paper-da-sala.spec.ts`: no celular, as duas ações à vista ao abrir e no fim do texto, sem cobrir nada.
- `tests/11-press.spec.ts`: "Publicar" à vista desde o começo, e a descrição que falta abre "Mais detalhes".
