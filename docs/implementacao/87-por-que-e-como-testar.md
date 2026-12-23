# Passo 87 · A apresentação responde: por que usar e como testar

**Parte de:** pedido de 23/12/2026.
**Depende de:** 78 e 85
**Esforço:** S
**Situação:** feito em 23/12/2026. Só telas, sem migração.

**Pedido de 23/12/2026:** "Por que alguém usaria o app? Qual a vantagem? Como alguém poderia testá-lo?" A `/conheca` mostrava o que o app é, mas não respondia a isso.

**Decisões do usuário:** teste na própria página e sessão guiada (a demonstração com o app inteiro continua no passo 48); não citar o UFRGSMUN; dizer que é gratuito para o evento.

## Como fica

- **Teste de 1 minuto, na abertura** (`src/routes/conheca/Experimente.svelte`): a pessoa é a delegação de Moçambique, com o telão em cima e o celular embaixo. Levanta a placa, recebe a palavra, vota e vê o resultado. Tudo no navegador: sem conta, sem banco, nada é gravado. As frases são as do app (`src/lib/situacao.ts`).
- **Por que trocar o que você já usa:** seis linhas com "Hoje" e "Com o Diplomacy", a partir dos problemas do [plano do app](../plano-do-app.pdf).
- **Peças do app:** o documento e a crise, agora com a fila de notas. A peça dos votos saiu: está no teste.
- **Como testar:** nesta página; com a equipe, em até 2 horas (o roteiro de [piloto.md](../piloto.md)); na edição. O e-mail já abre com evento, data e número de pessoas para preencher.
- **Dúvidas de quem organiza:** custo, instalação, internet, regras, inglês e dados. Substitui "Pensado para o dia do evento".
- **Link compartilhado:** o `app.html` ganhou a imagem (a logo nova).

O piloto ainda não aconteceu: a página não traz números nem depoimentos. Depois dele, o que o questionário mostrar pode entrar aqui.

## Quando alguém pedir uma sessão de teste

As contas são criadas à mão, como em [piloto.md](../piloto.md) ("Antes do dia").

## Testes

- `tests/03-login.spec.ts`: o teste inteiro só com o teclado, com a desistência da placa, o voto contra no resultado, sem erro de acessibilidade e sem nenhum pedido ao Supabase.
- `tests/01-fundacao.spec.ts`: a página nos dois temas e em 320 px.
- `tests/47-fichas.spec.ts`: encerra a sessão no fim. Aberta, ela fazia o `47-cabecalho` falhar na segunda rodada sem resetar o banco.

## Para depois

- **Formulário de contato:** quando os e-mails forem muitos.
- **Aparecer no Google:** abrir o `robots.txt` para a `/conheca`.
