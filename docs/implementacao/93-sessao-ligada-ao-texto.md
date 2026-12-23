# Passo 93 · A Sessão e o painel ligados ao texto em debate

**Parte de:** pedido de 23/12/2026 (a aba dos documentos não estava intuitiva).
**Depende de:** 76, 78, 90 e 92
**Esforço:** M
**Situação:** feito em 23/12/2026. Só telas, sem migração.

## O que estava errado

Na sessão, a sala fala sobre um texto, e a tela não dizia qual. A delegação abria o caminho do comitê e depois a etapa. Quem preside só descobria que uma proposta já tinha consenso saindo do painel para procurar.

## Como fica

- **Na Sessão**, ao lado de quem preside e do momento do comitê: "Texto em debate: B. Resposta internacional", com a cláusula em foco, se houver (na dica, ela aparece inteira). Um clique abre o texto.
- **No painel**, em "Para decidir": o mesmo botão. Para quem preside, com quantas propostas já têm consenso ("2 com consenso"), ao vivo. Nesse caso, o texto abre com a lista filtrada nelas.
- As duas ações fixas da Sessão (a placa e o ponto ou moção) continuam sendo as principais.

As propostas e as posições só avisam no canal do documento. O painel passou a ouvir também esse canal, um só, e só enquanto há texto em debate.

| Tarefa | Antes | Agora |
|---|---|---|
| Da Sessão ao texto em debate | 2 cliques | 1 |
| Do painel às propostas com consenso | 2 cliques e a busca no texto | 1 |

## Testes

- `tests/90-texto-em-debate.spec.ts`: o botão na Sessão com a cláusula em foco, a contagem que chega ao vivo no painel e a lista filtrada.
