# Passo 77 · A presidência sorteada entre as interessadas

**Parte de:** pedido de 22/12/2026.
**Depende de:** 06, 07 e 59
**Esforço:** P–M
**Situação:** feito em 22/12/2026. Tem migração.

**Pedido de 22/12/2026:** pode haver delegação que não quer presidir, e ela não deve entrar no sorteio. No UFRGSMUN, a mesa pergunta na primeira sessão, as interessadas levantam a placa, e o sorteio define quem preside cada sessão. Quando a lista chega ao fim, há outro sorteio.

## Como fica

Em **Chamada → Preparação**, só a mesa:

1. **Quem quer presidir?** A mesa pergunta à sala, marca quem levantou a placa e sorteia. Só as marcadas entram; as observadoras nem aparecem. "Marcar todas" serve quando todas querem.
2. **Depois do sorteio,** "Tirar" tira quem desistiu, e as outras mantêm a ordem. "Pôr no fim da lista" inclui quem mudou de ideia, e "Pôr no fim", em cada linha, dá espaço às outras. Quem já está presidindo termina a sessão.
3. **A lista chegou ao fim:** quando a última da lista preside, a tela avisa para perguntar de novo e fazer outro sorteio antes da próxima sessão. Sem outro sorteio, a lista recomeça por quem presidiu há mais tempo.

**A ordem à vista de todos:** em Sessão → "Mais opções" → "Ordem da presidência", quem está no comitê vê a lista, quem já presidiu e quem preside agora. O mesmo botão está em "Mais opções" no painel. É só consulta (`src/lib/ui/OrdemDaPresidencia.svelte`).

**O aviso a quem preside a próxima:** a delegação da vez vê, em qualquer tela, "Sua delegação preside a próxima sessão" (na plenária, "quando o debate começar"). O aviso fecha num clique e não volta naquele aparelho, a menos que a vez mude (`src/lib/ui/AvisoDaVez.svelte`).

**Sem limite de sessões:** quem já presidiu pode presidir outra vez (decisão de 22/12/2026; o app parava em duas). A mesa decide quando dar espaço a outra. A chave `max_sessoes_presidencia` continua nas regras guardadas no banco, sem uso.

## No banco

Migração `20270113090000_sorteio_entre_interessadas.sql`:

- `rodizio_presidencia` ganha `participa` (quer presidir) e `presidiu_em` (quando teve a vez neste sorteio). Quem fica de fora mantém a linha, para a conta de `vezes` não se perder.
- `sortear_presidencia(p_comite, p_delegacoes)`: sem a lista, sorteia todas do zero, como antes (a demonstração, os testes e o app antigo durante a publicação).
- `participar_do_rodizio(p_comite, p_delegacao, p_participa)`: tira da lista ou põe no fim.
- Um gatilho `transmitir` na tabela, para o aviso mudar ao vivo.
- `tomar_proxima_presidencia` e `presidencia_ausente` seguem as colunas novas.

## Testes

`supabase/tests/77-sorteio-entre-interessadas.test.sql` cobre as permissões, a ordem, quem desiste e quem volta, o segundo sorteio e o recomeço da lista. O `tests/06-sessao.spec.ts` faz o caminho pela tela.
