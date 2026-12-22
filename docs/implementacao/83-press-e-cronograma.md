# Passo 83 · Press e Cronograma

**Parte de:** pedido de 22/12/2026.
**Depende de:** 04, 11 e 79
**Esforço:** S
**Situação:** feito em 22/12/2026. Só telas, sem migração.

**Pedido de 22/12/2026:** a mesma clareza da Sessão nas outras telas. A capa misturava as matérias de todos os comitês com o mesmo peso, e o cronograma começava sempre pelo primeiro dia.

## Como fica

- **Capa:** as matérias do comitê da pessoa vêm primeiro, com a mais recente em destaque. As dos outros comitês ficam numa lista compacta. Quem não tem comitê, ou cujo comitê ainda não tem matéria, vê todas na capa. As ações da press ficam numa linha só, com "Escrever matéria" na frente.
- **Cronograma:** começa pelo que acontece agora. O que já acabou fica em "Já passou (n)", recolhido no alto. Antes do evento e depois do fim, tudo aparece aberto.

## Testes

- `src/lib/cronograma.test.ts`: `separarPassados` durante, antes e depois do evento.
- `tests/04-agora.spec.ts`: o primeiro item à vista é o de agora, e o que passou abre com um clique.
- `tests/11-press.spec.ts`: a matéria nova chega à capa do comitê, e a de outro comitê fica na lista.
