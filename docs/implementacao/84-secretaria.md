# Passo 84 · A Secretaria

**Parte de:** pedido de 22/12/2026.
**Depende de:** 71, 73, 74 e 79
**Esforço:** M
**Situação:** feito em 22/12/2026. Só telas, sem migração.

**Pedido de 22/12/2026:** a mesma clareza das outras telas na Secretaria. As telas eram compridas demais, o vermelho de "em sessão" se confundia com o de "parado", e duas ações sem volta aconteciam com um toque só.

## Como fica

- **Sala de controle:** três grupos. "Precisam de ajuda" traz um cartão por comitê parado, com o alerta. "Em sessão" traz uma linha por comitê. "Sem sessão aberta" vem recolhido, e aberto quando nenhum comitê está em sessão. O vermelho agora é só alerta.
- **Participantes:** 15 pessoas por lista e "Mostrar mais". A busca e os filtros valem para todas, e o "Voltar" devolve quantas estavam à mostra. Uma linha por pessoa, também no celular; quem tem país não repete "Delegado".
- **Comitês:** uma linha por comitê, com um selo para o que falta (países, mesa ou tópicos). A linha abre o painel do comitê, com a mesa, os tópicos, as ações e os países.
- **Check-in:** "Marcar presença" fica sozinha na linha. "Gerar código" e "Revogar crachá" ficam em "Perdeu o crachá?", e revogar pede confirmação.
- **Dados e arquivo:** apagar a conta de uma pessoa pede confirmação. Em "Crachás e códigos", a busca vem primeiro, e as últimas emissões ficam recolhidas.
- **Importar:** "Criar n convites" fica sempre à vista. **Crachás:** como dobrar e entregar fica recolhido.
- **Barra de baixo do celular, em todos os papéis:** os nomes aparecem inteiros, em até duas linhas. "Mais" aparece para todos: a Diretoria da Press, com só quatro telas, não o tinha, e o cabeçalho dela ocupava três linhas.

## Altura no celular, com os dados de teste

| Tela | Antes (em telas) | Depois |
|---|---|---|
| Participantes | 133 | 5 |
| Sala de controle, com 6 comitês parados | 27 | 5,2 |
| Comitês | 11,5 | 4,4 |
| Dados e arquivo | 3 | 2 |

Os dados de teste têm 44 comitês e centenas de pessoas; um evento real fica bem abaixo disso.

## Testes

- `src/lib/sala-de-controle.test.ts`: `agrupar` põe o comitê parado primeiro, mesmo sem sessão.
- `tests/73-sala-de-controle.spec.ts`: o comitê muda de grupo ao vivo.
- `tests/71-comites.spec.ts`: montar e apagar um comitê pelo painel.
- `tests/51-acabamento.spec.ts`: "Mostrar mais" sobrevive ao "Voltar".
- `tests/47-cabecalho.spec.ts`: o cabeçalho da Diretoria da Press cabe numa linha no celular.
- `tests/14-login-e-secretaria.spec.ts` e `tests/19-lgpd.spec.ts`: revogar um crachá e apagar uma conta pedem confirmação.

## Para depois

- Mostrar quem já entrou e quem só foi convidado: pede mudança no banco, e espera o piloto confirmar.
