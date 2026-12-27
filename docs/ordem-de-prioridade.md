# Ordem de prioridade dos próximos planos

**Atualizado:** 27 de dezembro de 2026

Este documento consolida os planos discutidos e define uma ordem para o trabalho futuro. Cada plano virou um passo do [plano de implementação](implementacao/README.md) (passos 44 a 51; os passos 52 a 58 vieram de pedidos depois de usar o app), com esforço e dependências.

## Critério

Os itens são classificados por:

1. segurança e integridade dos dados;
2. valor para o piloto real;
3. quantidade de novos componentes;
4. dependências técnicas;
5. risco de atraso ou confusão no evento.

Recomendação geral: não começar todos os itens ao mesmo tempo. Trabalhar por etapas pequenas, com testes e uso manual em cada etapa.

## Ordem recomendada

A sequência de execução tem o **piloto depois da interface**. Os passos 44, 45 parte A, 46 e 47 estão feitos. Em 24/11/2026 a sessão de teste foi adiada: a interface ainda está carregada, com ações simples que levam a outra página, pedem rolagem ou passam por menus genéricos, e testar assim mediria esse excesso, não o app. Primeiro vieram o passo 47 ampliado; depois de usá-lo, em 24/11/2026, a interface ainda pareceu pouco intuitiva (formulários sempre abertos sem dizer para que servem, botões que parecem links, caderno longe), e os testes, lentos. Por isso vêm agora o passo 52 (testes rápidos) e os lotes 0, 1 e 2 do passo 51 (ações em botões e modais, presidência e Agora); depois a sessão de teste do passo 12; só então o resto, já com o que o piloto mostrou. Ainda em 24/11/2026, depois dos lotes 1 e 2, o uso na conta da secretaria (que também é mesa) mostrou defeitos e pedidos novos: a conta não via o comitê, modais fora do centro, telão sem saída, lista de oradores solta, a ordem agenda → working papers → resolução pouco clara, agenda, documentos e bilhetes pouco intuitivos, e a falta de documentos da mesa. Viraram os passos 54 a 58 e o lote 3 do 51; os que o roteiro do piloto usa (54 a 56 e a parte A do 57) vêm antes dele. A coletiva segue dividida em duas partes (ver a seção 2): o texto protegido já está feito, o fluxo oral completo vem depois do piloto. Em 26/11/2026, o uso do CSNU-T online populado mostrou a crise tomando a tela, metade da Agora vazia e a ordem difícil de ler (passo 62), e o usuário decidiu o caminho dos documentos como no UFRGSMUN: um working paper por grande item da agenda, de toda a sala, e um projeto por tópico (passo 63). Os dois vêm antes do piloto. Em 27/11/2026, o usuário pediu a edição de documentos mais intuitiva, da agenda à resolução, usando a tela toda sem mostrar tudo de uma vez (passo 64, feito no mesmo dia, antes do piloto).

| Ordem | Passo | Plano | Esforço | Por que nesta posição | Escopo mínimo |
|---:|---|---|:-:|---|---|
| 1 | [44](implementacao/44-seguranca-dos-dados.md) | Segurança da sessão e dos dados (**feito**) | M | Impede vazamento e acesso indevido em aparelhos compartilhados, e o piloto já os usa | Cache offline por usuário, limpeza de sessão, testes de RLS e revogação de participação |
| 2 | [45](implementacao/45-coletiva-oral.md) **parte A** | Texto da pergunta da coletiva protegido (**feito**) | P | Hoje o texto da pergunta é legível por todo o evento | Tabela `coletiva_pergunta_texto`, regra de leitura e migração em três passos |
| 3 | [46](implementacao/46-agora-e-sessao-unificadas.md) | Agora operacional e sessão unificada (**feito**) | M | Reduz a maior dificuldade de uso durante o debate, que é o que o piloto mede | Nota rápida e próxima fala sempre visíveis; pendência que leva direto à ação |
| 4 | [47](implementacao/47-modais-saida-e-icones.md) | Modais, menus de escolha, saída segura e ícones (**pronto**) | G | Ataca o que mais atrapalha hoje: ações que trocam de página, menus genéricos e interface carregada; a demonstração depende dele | Modal base; fichas de votação, ponto, moção e nota; modais de ação curta; menus de escolha; saída com confirmação; `Confirmar` nas ações irreversíveis; ícones do cabeçalho |
| 5 | [52](implementacao/52-testes-do-dia-a-dia.md) | Testes rápidos no dia a dia (**pronto**) | P–M | Cada lote do 51 roda os testes várias vezes; hoje cada rodada refaz a build e a suíte inteira | Rodar só os testes da tela mexida, sem build à toa; sem espera fixa; capturas de uma tela só; instável vira defeito |
| 6 | [51](implementacao/51-melhorias-gerais-de-interface.md) **lotes 0, 1 e 2** | Ações em botões e modais; presidência e Agora sem rolagem (**pronto**) | M | É o que ainda torna o app pouco intuitivo, nas telas que o roteiro do piloto mais usa | Formulário aberto vira botão e modal; botão com fundo e ícone; abas no modelo da aba Comitê; Perfil e Sair só ícone; caderno de qualquer lugar; regra de rolagem a 1366 × 768 |
| 7 | [45](implementacao/45-coletiva-oral.md) **parte B** | Coletiva de imprensa como fluxo oral (**pronto**) | M | Feita antes do piloto, que não a usa | Estados, chamada, cartão da delegação, telão da coletiva, cronômetro e conclusão |
| 8 | [54](implementacao/54-correcoes-do-uso-de-24-11.md) | Correções do uso de 24/11 (**pronto**) | P–M | Defeitos à vista que o piloto encontraria: quem é secretaria e mesa não vê o comitê, modais no canto, telão sem saída, lista de oradores solta | Menu e Agora com todos os papéis; classe `modal-ficha`; "Sair do telão"; cartão "A palavra"; página "Sobre" com créditos e LGPD |
| 9 | [55](implementacao/55-paises-clicaveis.md) | Todo país abre a sua ficha (**pronto**) | P–M | Pequeno, e muda todas as telas; o 56 e o 57 usam as bandeiras clicáveis | `NomeDelegacao` em todo lugar; ficha sempre com as minhas anotações e as compartilhadas comigo; caderno da mesa |
| 10 | [56](implementacao/56-ordem-do-topico.md) | A ordem do tópico, a aba Agenda e a aba Documentos (**pronto**) | M | O roteiro do piloto passa por agenda, working paper e projeto, e hoje a ordem não aparece | Trilha agenda → working papers → projeto → resolução; agenda com editor de itens e propostas lado a lado; Documentos pela ordem, sem rolar |
| 11 | [57](implementacao/57-escrita-de-documentos.md) **parte A** | Escrever documentos sem atrito (**pronto**) | G | Os 20 minutos de working paper e projeto do piloto dependem dele | Documento formatado editado no lugar; inserir no meio e reordenar; assinaturas no topo; posição num toque; comentários com autor, na cláusula |
| 12 | [59](implementacao/59-presidencia-e-sessao.md) | Uma presidência só, numa tela só, e a sessão na ordem certa (**pronto**) | M | O uso de 25/11 mostrou a mesa presidindo junto com a delegação, a presidência passando a qualquer hora, as placas como fila e o ponto ou moção escondido; o roteiro passa por tudo isso | Bureau preside só a plenária, a fase de ação e casos excepcionais; no debate, só bureau; presidência muda só no fim da sessão ou na não-confiança, pulando a ausente; quem preside vota no painel; placas sem ordem, próximos com ordem; ponto ou moção em cima |
| 13 | [61](implementacao/61-saber-onde-estou.md) | Saber onde estou e o que chegou (**pronto**) | M | Mesmo quem conhece as regras se perdeu na plenária, não viu bilhete chegar e achou que o documento assinado sumiu | Linha do comitê desde a plenária, com "Agora/Depois" por papel; "Como funciona"; contagem e aviso de bilhetes; "Seus documentos" |
| 14 | [60](implementacao/60-agenda-do-bureau.md) | A agenda parte do documento do bureau (**pronto**) | M–G | O roteiro começa pela agenda, e o bureau já chega com ela pronta | Agenda do bureau cadastrada antes e liberada no dia; uma agenda por tópico, alterada como um working paper (por item, com posição e comentários), aceita pela presidência e adotada pela sala |
| 15 | [58](implementacao/58-documentos-da-mesa.md) | Documentos da mesa para o comitê (**pronto**; o telão e o "está editando" em 26/11/2026) | M | Pedido novo; o piloto manda o guia por fora, e pode subir se a mesa do piloto pedir | Texto e PDF publicados ao vivo, versão conferida ao salvar, "o que mudou", telão |
| 15a | [62](implementacao/62-fluxo-do-comite.md) **lotes 1, 2 e 3** | O fluxo do comitê: as regras do bloco, a crise compacta e a Agora sem buracos (**prontos** em 26/11/2026) | M | O uso de 26/11, com o CSNU-T online populado, mostrou a crise tomando a tela, metade da Agora vazia e o bloco podendo ficar sem redator | Um bloco por vez e o bloco nunca sem redator (feito); crise numa faixa, com o briefing num modal; Agora numa coluna por importância |
| 15b | [63](implementacao/63-um-projeto-por-topico.md) | Um working paper por item da agenda, de toda a sala, e um projeto por tópico (**pronto** em 26/11/2026) | G | Vários textos por tópico fragmentam o debate e excluem as delegações pequenas; no UFRGSMUN a sala inteira trabalha num working paper por item | Um working paper por grande item, criado com a agenda; os redatores (ou a delegação sem bloco) propõem; quem preside aceita ou rejeita; a mesa transforma em projeto, com as assinaturas; consenso primeiro, voto com objeção; sem emendas. Absorve a primeira entrega do 49 e a parte B do 57 |
| 15c | [62](implementacao/62-fluxo-do-comite.md) **lotes 5 e 6** | Uma trilha só, com nomes; destaque por papel e dicas (**prontos** em 26/11/2026, com dicas em todo o app) | M | Vêm depois do 63 porque a trilha e os destaques usam o fluxo novo | Agenda → Working papers → Projeto → Fase de ação → Resolução; duas ou três ações por papel; cada ação diz o que faz e por que está desativada |
| 15d | [64](implementacao/64-editar-o-topico.md) | Editar o tópico, da agenda à resolução (**pronto** em 27/11/2026) | M | A agenda e a sala mostravam botões e propostas no meio do texto, com muita informação de uma vez; a fase de ação e a resolução não tinham caminho a partir do projeto | Texto limpo na largura toda, resumo ao lado e cada item ou cláusula num painel à direita; os verbos no painel; a trilha na sala; da fase de ação à Presidência a um clique; a etapa Resolução leva ao texto aprovado |
| 15e | [65](implementacao/65-ata-da-sessao.md) | Ata da sessão (**pronto** em 27/11/2026) | P | A mesa e a secretaria fazem a ata à mão, mas o app já registra presença, pontos, votações e propostas decididas | A ata de cada sessão, só para a mesa, no atalho do Comitê, pronta para imprimir ou salvar como PDF; sem as falas, que o banco não registra |
| 15f | [66](implementacao/66-apoio-lista-e-espaco.md) | Apoio automático, debate por lista e mais espaço na tela (**pronto** em 27/11/2026) | M | Uso de 27/11: menos cliques e menos rolagem; faltava a moção de debate por lista | Quem propõe já apoia; moção de debate por lista; quem preside no cabeçalho; menu lateral recolhível; caderno com busca; presidência com 163 px a mais; o olho na senha |
| 15g | [67](implementacao/67-campos-e-sessao.md) | Campos estilizados e a aba Sessão mais aproveitada (**pronto** em 27/11/2026) | M | Campos com cara de padrão do navegador e a Sessão empilhada numa coluna estreita | Campos, rádios e setas do app em todo lugar; ponto ou moção em cartões; anotar mais claro; A palavra no topo; votação recolhível com votos lado a lado; blocos na Sessão |
| 15h | [68](implementacao/68-alinhamentos-e-menu-fixo.md) | Blocos alinhados, Agora sem vãos e o menu lateral sempre à mão (**pronto** em 27/11/2026) | P | O bloco com o nome numa ponta e os membros na outra, metade dos cartões da Agora vazia e o menu sumindo ao rolar | Nome do bloco em cima e membros embaixo; listas e resumo da crise na largura do cartão; menu lateral fixo ao rolar; Sessão da mesa em duas colunas |
| 15i | [69](implementacao/69-crise-da-sala.md) | A crise no padrão da sala (**pronto** em 01/12/2026) | M–G | A resolução de crise era o último documento de um bloco, e aprová-la zerava a sessão | A resposta à crise é da sala e nasce com o incidente; prazo esgotado; "pede ajuste" reabre a nota; diretiva conjunta; linha do tempo; telão com a contagem e a cláusula em foco |
| 15j | [70](implementacao/70-mesa-conduz-a-crise.md) | A mesa conduz a crise (**pronto** em 03/12/2026) | M–G | No UFRGSMUN a mesa é a equipe de crise; o roteiro do piloto tem a crise | O papel "crise" sai; a mesa lança, responde e encerra; crises preparadas, lançadas com um toque da presidência |
| 15k | [71](implementacao/71-montar-a-edicao.md) | Montar a edição pela tela (**pronto** em 03/12/2026) | M | Sem ele, cada comitê e cada país do evento real passa pelo `seed` | Comitês, tópicos, países pelo catálogo (com duplas), outra delegação e convite da mesa |
| 15l | [72](implementacao/72-distribuicao-dos-paises.md) | A distribuição dos países (**pronto** em 03/12/2026) | M | Usa os países do 71; tira da secretaria a planilha feita à mão | Três opções do Forms, ordem de inscrição ou sorteio, duplas vaga a vaga, prévia com troca à mão |
| 15m | [73](implementacao/73-sala-de-controle.md) | A sala de controle da secretaria (**pronto** em 03/12/2026) | M | Ajuda no evento, não no piloto; usa a crise da mesa do 70 | Todos os comitês ao vivo, com o que está parado em destaque |
| 15n | [74](implementacao/74-cracha-e-secretaria-protegidos.md) | Crachá e secretaria protegidos (**pronto** em 08/12/2026) | M–G | Da investigação de segurança de 08/12/2026: uma foto do crachá, uma conta da secretaria ou uma senha vazada bastavam para entrar na conta de outra pessoa ou apagar o evento | Revogar o crachá derruba as sessões, o crachá vence no fim do evento e dobra (QR no verso), o registro de quem emite e de quem entra, a secretaria fora do crachá e em duas etapas, e apagar o evento só depois do fim |
| 15o | [75](implementacao/75-organizacao-do-codigo.md) | Organização do código (**pronto** em 20/12/2026) | M | Pedido de 20/12/2026: arquivos de até 5009 linhas, a mesma ação copiada em 12 telas e 238 traduções sem uso | O CSS e as traduções num arquivo por área, a presidência em componentes, uma ação no banco num lugar só; a tela não muda |
| 15p | [76](implementacao/76-painel-com-palco.md) | O painel da presidência com um palco no centro (**pronto** em 22/12/2026) | M | Pedido de 22/12/2026: o painel estava confuso, com muitos botões do mesmo peso | Quem fala e o tempo no centro, três botões sempre no mesmo lugar, as placas à esquerda, as maiorias à vista e um só menu para o que é raro |
| 15q | [77](implementacao/77-sorteio-entre-interessadas.md) | A presidência sorteada entre as interessadas (**pronto** em 22/12/2026) | P–M | Pedido de 22/12/2026: como no UFRGSMUN, só preside quem quer | A mesa marca quem levantou a placa e sorteia; quem desiste sai, e quem muda de ideia vai para o fim; a ordem à vista de todos, o aviso a quem preside a próxima sessão, e sem limite de sessões por delegação |
| 15r | [78](implementacao/78-minha-sessao.md) | A sessão de quem não preside (**pronto** em 22/12/2026) | M | Pedido de 22/12/2026: a tela da delegação deve ser mais clara e intuitiva | Uma frase diz a situação da delegação (a vez, o voto, a chamada); a placa e o ponto ou moção sempre no mesmo lugar, presos ao pé da tela no celular; o resto recolhido, com o mais recente no resumo; a Agora igual |
| 15s | [79](implementacao/79-base-das-telas.md) | O que vale para todas as telas (**pronto** em 22/12/2026) | M | Pedido de 22/12/2026: levar às outras telas a clareza do passo 78 | O cabeçalho do celular numa linha; o caminho e o rótulo juntos; listas na largura da tela, sem linha dupla; o menu marca o item certo |
| 15t | [80](implementacao/80-a-mesa.md) | A mesa: o que espera por ela, já aberto (**pronto** em 22/12/2026) | M | O painel da mesa, quando uma delegação preside, era só um texto | Quem fala à esquerda, pedidos e chegadas à direita; na Agora, só o que há para fazer; na chamada, concluir sempre à vista |
| 15u | [81](implementacao/81-comite-e-documentos.md) | Comitê, Documentos, DPO e Blocos: primeiro o que se procura (**pronto** em 22/12/2026) | M | No celular, o Comitê tinha 4 telas de altura e o DPO, 5; os mesmos atalhos em três lugares | Tópicos com a trilha, "Para você" primeiro, uma linha por delegação nos DPOs e o seu bloco na frente |
| 15v | [82](implementacao/82-escrever.md) | Escrever, com a ação sempre à vista (**pronto** em 22/12/2026) | S | No celular, propor, assinar e publicar ficavam longe de onde se lê e se escreve | Propor e assinar presas ao pé no working paper e no projeto; "Publicar" sempre à vista, e o opcional recolhido |
| 15w | [83](implementacao/83-press-e-cronograma.md) | Press e Cronograma: primeiro o seu comitê e o agora (**pronto** em 22/12/2026) | S | A capa dava o mesmo peso a todos os comitês, e o cronograma começava pelo primeiro dia | As matérias do seu comitê primeiro, com a mais recente em destaque; o que já passou, recolhido |
| 15x | [84](implementacao/84-secretaria.md) | A Secretaria: primeiro quem precisa de ajuda (**pronto** em 22/12/2026) | M | As telas eram compridas demais, e apagar uma conta ou revogar um crachá não pedia confirmação | Os comitês parados primeiro, uma linha por comitê e por pessoa, e confirmação no que não tem volta |
| 15y | [85](implementacao/85-apresentacao.md) | A página de apresentação (**pronto** em 23/12/2026) | S | Quem abria o endereço sem conta caía no formulário de entrar, sem saber o que é o app | O que é o app e o que muda para cada papel, com "Entrar" e o contato à vista |
| 15z | [86](implementacao/86-logo.md) | A nova logo (**pronto** em 23/12/2026) | S | A placa dentro do "D" parecia amadora | Um "D" que é um globo de linhas com a haste dourada, nítido também na aba do navegador |
| 15aa | [87](implementacao/87-por-que-e-como-testar.md) | A apresentação responde por que usar e como testar (**pronto** em 23/12/2026) | S | Quem organiza via o que o app é, mas não a vantagem nem como experimentar | Um teste de 1 minuto sem conta, "Hoje" e "Com o Diplomacy", a sessão guiada e as dúvidas |
| 15ab | [88](implementacao/88-globo-e-tema-na-apresentacao.md) | O globo da logo no fundo da apresentação e o botão de tema (**pronto** em 23/12/2026) | XS | Sem conta, o modo escuro dependia do tema do aparelho | O botão de tema ao lado do idioma, e a marca presente na página |
| 15ac | [89](implementacao/89-sessao-guiada.md) | Uma sessão guiada, da chamada à ata, sem conta (**pronto** em 23/12/2026) | M | O teste de 1 minuto mostrava só a placa e o voto | Nove etapas em que a pessoa faz a parte da mesa, da presidência e de uma delegação, e a ata no fim |
| 15ad | [90](implementacao/90-o-texto-em-debate.md) | O texto em debate e o que espera cada um, iguais em todas as telas (**pronto** em 23/12/2026) | P | Documentos, Agora e painel se contradiziam, e parte dos textos falava do jeito antigo de escrever | Uma regra para o texto em debate, uma para as pendências, situações com nome claro e o caminho de volta |
| 15ae | [91](implementacao/91-documentos-pelo-nome.md) | A aba Documentos mostra cada texto pelo nome, em duas colunas (**pronto** em 23/12/2026) | M | A aba não dizia o nome de nenhum working paper, e o segundo pedia três cliques | Tópico em debate aberto, um clique por texto, trilha igual em todas as telas |
| 15af | [92](implementacao/92-propostas-a-vista.md) | As propostas à vista, com as mesmas palavras (**pronto** em 23/12/2026) | M | A coluna ao lado do texto contava as propostas e não as mostrava; a agenda usava outras palavras | Todas as propostas ao lado do texto, na sala e na agenda, com "falta a sua posição" e "consenso"; proposta, aceitar e rejeitar nas duas; quem não é redator vê quem propõe e a conversa do bloco |
| 15ag | [93](implementacao/93-sessao-ligada-ao-texto.md) | A Sessão e o painel ligados ao texto em debate (**pronto** em 23/12/2026) | M | Na sessão, a tela não dizia qual texto a sala discute, e quem preside só via as propostas com consenso procurando no texto | "Texto em debate" na Sessão, com a cláusula em foco, e no painel, com as propostas que já têm consenso, ao vivo; cada um a um clique |
| 15ah | [94](implementacao/94-um-nome-para-cada-coisa.md) | Um nome para cada coisa (**pronto** em 23/12/2026) | P | A mesma coisa tinha mais de um nome (mesa e bureau; Painel e Presidência), e "nota" valia para três coisas | Mesa em português e bureau em inglês; Painel; "nota" só para a crise e "anotação" para o resto; a resposta às notas é da mesa |
| 15ai | [95](implementacao/95-onde-estou-e-os-blocos.md) | Onde estou, o que a proposta muda e os blocos à vista (**pronto** em 23/12/2026) | M | A trilha não dizia qual página estava aberta, os blocos não tinham lugar no menu e a lista de propostas não apontava a cláusula | Contorno na página aberta e preenchimento na etapa em curso; os blocos no Comitê; a proposta sob o mouse destaca a cláusula |
| 15aj | [96](implementacao/96-apoio-a-propria-mocao.md) | Quem pede uma moção já vota a favor (**pronto** em 23/12/2026) | P | Quem pedia uma moção ainda votava no próprio pedido, e assinava a própria não-confiança | O voto e a assinatura de quem pede entram sozinhos; a mesa corrige |
| 15ak | [97](implementacao/97-propostas-num-toque.md) | Ler, comparar e se posicionar num toque (**pronto** em 23/12/2026) | M | A proposta trazia o texto inteiro, marcar a posição pedia abrir cada painel, e o que se escrevia se perdia ao fechar | Só o que muda, a posição na própria lista, o rascunho guardado, a cláusula em foco ao abrir e o que é novo |
| 15al | [98](implementacao/98-retirar-a-propria-proposta.md) | Quem propôs retira a própria proposta (**pronto** em 23/12/2026) | P | Uma proposta com engano ficava em debate até a presidência rejeitá-la | Retirar, na sala e na agenda, enquanto está aberta; fica no histórico como retirada |
| 15am | [105](implementacao/105-consertos-do-visual.md) | Três consertos do visual (**pronto** em 27/12/2026) | P | A Sessão da delegação fica com meia tela vazia, o cabeçalho da mesa quebra em 360 px e a logo tem um quadrado no tema escuro | Os blocos usam a largura toda, o cabeçalho cabe numa linha e a logo fica sem fundo |
| 15an | [99](implementacao/99-o-comite-da-tela.md) | O comitê da tela, para quem está em mais de um (**pronto** em 27/12/2026) | M | Quem está em dois comitês só usa um deles pelo menu, e a anotação de um pode ir para o caderno do outro | O menu, o cabeçalho e o caderno seguem o comitê aberto; "Trocar de comitê" no cabeçalho e os outros na Agora, só para quem tem mais de um |
| 15ao | [107](implementacao/107-menu-conta-e-agora-da-secretaria.md) | O menu, o botão "Conta" e a Agora da secretaria (**pronto** em 27/12/2026) | P | O cabeçalho tem sete botões iguais, a Crise é o último item do menu e a Agora da secretaria só repete o menu | Tema, idioma, Perfil e Sair em "Conta"; o menu em dois grupos, com a contagem das notas; a Agora mostra o evento |
| 15ap | [100](implementacao/100-secretaria-atua-como-mesa.md) | A secretaria acompanha e, se precisar, atua como mesa (**pronto** em 27/12/2026) | M | Dentro de um comitê, a secretaria vê botões da mesa que o banco recusa | Acompanha sem esses botões; "Atuar como mesa" e "Deixar a mesa" com confirmação, no registro do evento |
| 15aq | [106](implementacao/106-uma-linguagem-visual.md) | Uma linguagem visual (**pronto** em 27/12/2026) | M | O azul cheio quer dizer três coisas, a maioria dos botões não tem ícone e o topo das telas se repete | Uma aparência para cada sentido, um ícone por verbo, o topo sem repetição e as etapas numa linha no celular |
| 15ar | [101](implementacao/101-painel-por-momento.md) | O Painel muda com o momento da sessão (**pronto** em 27/12/2026) | G | O painel não diz o que fazer agora, e os pedidos, as moções e o projeto ficam atrás de modais | "Agora" e "Depois", os pedidos abertos na pausa, a moção e o projeto no centro, e "Encerrar sessão" à vista |
| 15as | [102](implementacao/102-abrir-a-sessao.md) | Abrir a sessão em três passos (**pronto** em 27/12/2026) | P | Abrir a sessão passa por duas telas, com o sorteio recolhido | Quem preside, abrir e presença, na ordem da sala, numa tela só |
| 15at | [103](implementacao/103-responder-a-crise.md) | Responder às notas de crise em sequência (**pronto** em 27/12/2026) | P | Depois de cada resposta, a mesa procura a próxima nota na fila | A tela abre na nota que espera há mais tempo, e a próxima abre sozinha |
| 15au | [104](implementacao/104-conduzir-a-coletiva.md) | A Coletiva começa pelo que está em andamento (**pronto** em 27/12/2026) | P | O formulário de abrir fica no topo mesmo com uma coletiva em andamento | Abrir vira um modal, e a condução vem primeiro |
| 15av | [108](implementacao/108-mensagens-e-documentos-sem-repeticao.md) | Mensagens e Documentos sem repetição (**pronto** em 27/12/2026) | P | A regra dos bilhetes ocupa uma faixa inteira, e há avisos e selos iguais em todas as linhas | A regra fica onde se escreve, "Denunciar" vira um ícone e o selo só aparece quando distingue |
| — | [12](implementacao/12-teste-do-piloto.md) | **Sessão de teste do piloto** ([piloto.md](piloto.md)) | — | Valida o app já com a interface limpa, antes de construir mais | Roteiro, questionário e plano B em papel |
| 16 | [53](implementacao/53-dpo-como-arquivo.md) | DPO como arquivo público (**pronto**, 26/11/2026, antes do piloto, a pedido) | M | O DPO é preparado antes do evento e é público; hoje o app o escreve num editor e esconde por regra | PDF por tópico, aberto ao comitê, sem aprovação; prévia; editor e impressão saem |
| 17 | [48](implementacao/48-demonstracao-online.md) | Demonstração online com acesso rápido por papel | M | Depende da segurança, da coletiva e dos modais; mostra o app inteiro por papel | Projeto separado, um comitê completo, `/demo` por papel e reinício |
| 18 | [49](implementacao/49-edicao-por-clausula.md) e [57](implementacao/57-escrita-de-documentos.md) **parte B** | Edição colaborativa por cláusula (**absorvida pelo 63** em 26/11/2026) | — | A proposta estruturada, a decisão explícita, a comparação e a junção com a origem foram para o 63, antes do piloto | Só o que o piloto ainda pedir |
| 19 | [50](implementacao/50-preparacao-da-fala.md) | Preparação de discursos e notas | M | Permite acompanhar outras delegações enquanto prepara a próxima fala, **se o piloto confirmar** | Captura rápida por tipo, painel curto da delegação e rascunho da fala |
| 20 | [51](implementacao/51-melhorias-gerais-de-interface.md) **demais lotes** | Melhorias gerais (**prontos**, 26/11/2026: crise, blocos, secretaria, perfil e preferências) | G | Acabamento das demais telas | Lote 3 (bilhetes como conversa) em 25/11; em 26/11, crise, blocos (passar a redação), secretaria, perfil, favoritos, tamanho do texto e densidade, estados vazios e rascunho guardado. Ainda em 26/11, o voltar com filtro e rolagem e a votação aberta sem rolar. Fica a troca de redator por consenso (se o piloto pedir) |

Esforço **P**, **M** ou **G** como nos passos 01 a 43. O item 19, e o que sobrar do 18 depois do 63, só começam depois da validação com o piloto (abaixo).

## O piloto depois da interface

A sessão do piloto ([piloto.md](piloto.md), passo 12) não está registrada como feita: os critérios de aceite do passo 12 seguem abertos. Ela ficava logo depois do passo 46, mas em 24/11/2026 foi adiada: a interface ainda está carregada, e uma sessão de teste agora mediria o excesso de páginas, rolagem e menus, que já se sabe que precisa mudar.

- **Feito:** 44, 45 parte A, 46 e 47, o que o roteiro exercita (sessão, notas, aparelho compartilhado), o que não pode vazar e a base dos modais.
- **Antes do piloto:** 52 (testes rápidos) e os lotes 0, 1 e 2 do 51 (feitos); depois, 54 (correções do uso de 24/11), 55 (países clicáveis), 56 (ordem do tópico, Agenda e Documentos) e a parte A do 57 (escrita de documentos), as telas que o roteiro mais usa (feitos em 25/11/2026). Do uso de 25/11/2026, como mesa, presidência e delegação, saíram o 59 (uma presidência só, numa tela só), o 61 (saber onde estou e o que chegou) e o 60 (agenda do bureau), também antes do piloto: mesmo quem conhece as regras se perdeu.
- **Feitos antes do piloto, em 25/11/2026, a pedido:** o lote 3 do 51 (mensagens como conversa) e o 58 (documentos da mesa); o telão e o "está editando" do 58 vieram em 26/11/2026.
- **Feito antes do piloto, em 26/11/2026, a pedido:** o 53 (DPO como arquivo).
- **Do pedido de 02/12/2026 (a organização como administradora):** o 70 antes do piloto, porque o roteiro tem a crise e no UFRGSMUN quem a faz é a mesa (feito); o 71, o 72 e o 73 preparam o evento real e não mudam o roteiro.
- **Da investigação de segurança de 08/12/2026:** o 74, antes de imprimir os crachás do evento real (feito); não muda o roteiro do piloto.
- **Do pedido de 20/12/2026:** o 75 (organização do código; feito); não muda o que a pessoa vê nem o roteiro do piloto.
- **Dos pedidos de 22/12/2026:** o 76 (painel com palco), o 77 (sorteio entre as interessadas), o 78 (a sessão de quem não preside) e os passos 79 a 84 (as outras telas e a Secretaria com a mesma clareza), feitos antes do piloto porque mudam o que a mesa, a presidência e as delegações usam no roteiro.
- **Antes do piloto, do uso de 26/11/2026:** o 62 (lotes 1, 2 e 3, feitos), depois o 63 (um working paper por item da agenda, de toda a sala, e um projeto por tópico), depois os lotes 5 e 6 do 62 (trilha com nomes, destaque e dicas). O roteiro do piloto já descreve o fluxo do 63. Do pedido de 27/11/2026, o 64 (editar o tópico, da agenda à resolução; feito) o 65 (a ata da sessão, só para a mesa; feito) o 66 (apoio automático, debate por lista e mais espaço na tela; feito) o 67 (campos estilizados e a aba Sessão mais aproveitada; feito) e o 68 (blocos alinhados, Agora sem vãos e o menu lateral fixo; feito). Do pedido de 01/12/2026, o 69 (a crise no padrão da sala; feito).
- **Depois do piloto:** o 48 tem requisitos claros (a 45 parte B já foi feita) e entram em seguida, ajustados ao que a sessão mostrar. A coletiva completa e a demonstração não fazem parte do roteiro do piloto.
- **Só com dor confirmada:** **o passo 50, e o que sobrar do 49 depois do 63, só começam depois que o questionário do piloto responder às perguntas deles** (a rodada de propostas deu conta? o que faltou ao preparar a fala?). Se o piloto não mostrar dor, os dois ficam para depois do evento. O que o passo 46 já entrega (nota e próxima fala visíveis) pode bastar.
- Os demais lotes do 51 entram aos poucos, o ano todo.

As seções abaixo descrevem cada plano; a sequência de execução é a da tabela acima.

## 1. Segurança da sessão e dos dados

Documento: [Plano de segurança online](seguranca-online.md) · Passo: [44](implementacao/44-seguranca-dos-dados.md)

É a primeira prioridade porque o app já pode lidar com dados privados e pode ser usado em aparelhos compartilhados.

### Deve ser corrigido primeiro

- o cache do service worker não pode misturar contas: um cache por usuário, com validade de 12 horas, e a leitura offline do passo 15 continua;
- logout deve limpar dados autenticados;
- RLS precisa continuar protegendo cada objeto;
- revogação de participação deve revogar acesso no banco e na interface;
- Storage deve usar permissões por participante;
- demonstração deve ficar em projeto separado;
- nenhuma chave de serviço pode entrar no app ou no build.

### Ordem dentro deste plano

1. particionar o cache das APIs autenticadas por usuário e criar a lista de exclusão (pergunta da coletiva, nota de crise, voto individual);
2. adicionar limpeza de sessão em troca de conta e logout;
3. revisar RLS e políticas de Storage;
4. adicionar testes de usuário errado, comitê errado e evento errado;
5. testar dispositivo compartilhado e cache offline;
6. separar produção e demonstração;
7. documentar resposta a incidente.

### Não iniciar neste momento

- sistema complexo de detecção;
- logs analíticos avançados;
- auditoria externa;
- personalização de segurança por usuário.

## 2. Coletiva de imprensa — implementação limitada ao momento real

Documento: [Plano detalhado da coletiva de imprensa](coletiva-de-imprensa.md) · Passo: [45](implementacao/45-coletiva-oral.md)

A coletiva é uma dinâmica oral:

- o jornalista prepara uma pergunta longa;
- a delegação não conhece a pergunta antes de a jornalista fazê-la em voz alta;
- a pergunta é feita em voz alta;
- a delegação responde em voz alta;
- o app organiza a chamada, a ordem e a informação pública;
- a resposta não é digitada no app.

### Duas partes

- **Parte A (antes do piloto, esforço P):** o texto da pergunta sai de `coletiva_pergunta`, hoje legível por todo o evento, e vai para `coletiva_pergunta_texto`, legível só pela press autora e pela Diretoria da Press até existirem os estados.
- **Parte B (depois do piloto):** estados, chamada, cartão da delegação, telão da coletiva (`/telao/coletiva`), cronômetro e conclusão, como na lista abaixo.

### Primeira entrega

- abrir e fechar uma coletiva;
- enviar até quatro perguntas por veículo;
- guardar o texto em tabela própria (a RLS filtra linhas, não colunas), legível pela delegação só a partir de `Respondendo` (parte A, com a regra de estados completa na parte B);
- chamar uma delegação;
- mostrar a delegação e o veículo no telão e a pergunta só em `Respondendo`;
- iniciar e concluir a resposta oral;
- cronômetro opcional;
- encerrar a coletiva;
- registrar chamadas e conclusões;
- permitir nota curta da press depois da fala.

### Fora da primeira entrega

- gravação automática;
- transcrição;
- resposta escrita;
- geração automática de matéria a partir de texto falado;
- reconhecimento de voz;
- parecer automático da resposta;
- chat entre jornalista e delegação.

### Por que está dividida

A parte A fecha um vazamento que existe hoje e é pequena, então vai logo depois da segurança. A parte B corrige uma área explicitamente sem utilidade e não exige um editor complexo, mas é um fluxo inteiro que o roteiro do piloto não exercita: melhor construí-lo depois de ver como a imprensa usa o app. A primeira entrega pode reutilizar tabela, tempo real e a interface existente.

## 3. Agora operacional e sessão unificada

Documentos relacionados:

- [Passo 32 · Agora por papel](implementacao/32-agora-por-papel.md)
- [Passo 43 · fácil de achar e de voltar](implementacao/43-facil-de-achar-e-voltar.md)
- [Passo 46 · Agora e sessão unificadas](implementacao/46-agora-e-sessao-unificadas.md) (o que falta)
- [Melhorias de interface](melhorias-interface.pdf), fonte única das regras de interface

**Já entregue nos passos 32 e 43:** Agora por papel, “Precisa de você” e a sessão do delegado em duas colunas. **Falta (passo 46):** tirar a nota rápida (hoje dentro de um `<details>` na sessão) e o rascunho da próxima fala para uma área sempre visível.

### Primeira entrega

- perguntar ao app “o que preciso fazer agora?”;
- delegado vê sessão ao vivo e uma lista curta de pendências;
- mesa vê chamada, pedidos e documentos pendentes;
- press vê coletiva e entrevistas relevantes;
- crise vê notas pendentes;
- sessão mantém orador, relógios, tópico e votação ativa;
- rascunho curto fica ligado ao tópico e ao orador;
- uma ação principal por momento.

### Limites

- não criar favoritos nesta etapa;
- não criar personalização avançada;
- não criar editor completo de discurso;
- não mostrar todas as ferramentas ao mesmo tempo;
- não criar rastreamento por teclas;
- não expandir o modelo além do rascunho associado ao contexto.

## 4. Modais, painéis e aparência oficial

Documento: [Plano de interface oficial e demonstração](interface-e-demonstracao.md) · Passo: [47](implementacao/47-modais-saida-e-icones.md)

### Ordem

Já entregue no passo 43: ficha da delegação em painel lateral, “Ir para…” (Ctrl+K) e o componente `Confirmar`.

1. modal base, que todos os outros usam (hoje `Confirmar`, `FichaDelegacao` e `IrPara` têm cada um o seu `<dialog>`);
2. confirmar saída (hoje o botão *Sair* sai direto);
3. usar `Confirmar` em todas as ações irreversíveis (hoje só agenda e presidência);
4. fichas de votação, ponto, moção e nota, no painel lateral da ficha da delegação;
5. modal para prévia de DPO, carta, working paper, projeto e notícia;
6. modais de ação curta: entrevista, destinatários de carta, delegações citadas, nova carta e novo bilhete;
7. menus de escolha: `<select>` curto com o visual do app só em CSS; listas longas ou com bandeira no componente `Escolha`, com busca; nada que mude a sessão em `<select>`;
8. ícones no cabeçalho: só a lupa e o sino sem texto; Perfil e Sair mantêm a palavra (no celular, em “Mais”). Usar o Lucide já instalado, ícone a ícone;
9. ampliar “Ir para…” (veículos, matérias, agrupamento por papel);
10. desfazer no lugar de confirmar quando a ação é reversível.

Rolagem, densidade, estados e a revisão das páginas de links secundários ficam no passo 51.

Modais são adequados para consulta curta e ação contextual. Páginas completas continuam para:

- condução da sessão;
- edição prolongada;
- painel da mesa;
- documentos completos;
- telão;
- perfil completo;
- exportação LGPD.

## 5. Demonstração online

Documento: [Plano de interface oficial e demonstração](interface-e-demonstracao.md) · Passo: [48](implementacao/48-demonstracao-online.md)

O ambiente deve existir em projeto separado e usar somente dados fictícios.

### Escopo mínimo

- pelo menos um comitê completo;
- delegados;
- três contas de bureau;
- conta de press;
- Diretoria da Press;
- secretaria;
- documentos;
- uma coletiva em curso;
- uma pergunta não revelada;
- uma delegação chamada;
- telão;
- reinício do cenário protegido.

### Ordem

1. criar projeto separado;
2. criar contas fictícias;
3. criar cenário CSNU-T;
4. criar tela de escolha por papel;
5. validar o fluxo completo;
6. permitir reinício;
7. publicar a demonstração somente depois de controles de segurança.

Não misturar dados da demonstração com os dados reais do evento.

## 6. Edição colaborativa por cláusula

Documento: [Plano de edição colaborativa](plano-editor-documentos.pdf) · Passo: [49](implementacao/49-edicao-por-clausula.md)

**A primeira entrega foi absorvida pelo [passo 63](implementacao/63-um-projeto-por-topico.md) em 26/11/2026, antes do piloto:** propostas estruturadas no working paper de toda a sala, decididas por quem preside, com o texto atual e o proposto lado a lado e a junção com a origem. O que sobrar depende da validação com o piloto.

Fonte: [Plano HTML](plano-editor-documentos.html)

### Entrega recomendada

- documento estruturado em cláusulas;
- uma proposta por vez;
- comentários ligados à cláusula;
- prazo curto;
- votação ou aprovação pelos responsáveis;
- histórico de alterações;
- fusão básica de working papers;
- nenhuma edição livre simultânea confusa.

### Estrutura do piloto

Trabalhar apenas:

- working paper;
- projeto de resolução;
- proposta;
- comentário;
- acordo;
- rejeição;
- fusão.

Não iniciar:

- edição livre concorrente;
- merging complexo;
- presença avançada por cursor;
- conflitos em texto livre;
- aprovações configuráveis para todos os tipos.

## 7. Preparação de discursos e notas

Documento: [Plano de preparação de discursos](plano-preparacao-discursos.pdf) · Passo: [50](implementacao/50-preparacao-da-fala.md)

**Depende da validação com o piloto.** O passo 46 já cobre a nota rápida e a próxima fala visíveis.

Fonte: [Plano HTML](plano-preparacao-discursos.html)

### Entrega recomendada

- nota rápida durante o debate;
- associação automática com comitê, sessão, tópico e orador;
- rascunho curto da próxima fala;
- histórico recente de delegações;
- documentos relevantes da delegação;
- ensaio apenas local e simples.

O recurso deve ficar dentro da área unificada da sessão, não como outra página ampla.

## 8. Melhorias gerais

Passo: [51](implementacao/51-melhorias-gerais-de-interface.md)

Documentos relacionados:

- [Melhorias gerais em PDF](melhorias-interface.pdf): **fonte única** das regras de interface
- [Melhorias gerais em texto](melhorias.txt): texto de partida, só histórico
- [Melhorias depois da revisão](melhorias-pos-revisao.pdf)

Entra logo depois dos passos 47 e 52, em lotes por tela. O lote 0 (ações em botões e modais, cabeçalho só com ícones, caderno de qualquer lugar) e os lotes 1 (presidência) e 2 (Agora) vêm antes do piloto, com a regra de rolagem: num notebook de 1366 × 768, a tarefa principal de cada papel cabe sem rolar. Os demais lotes entram aos poucos:

- trilha de voltar;
- números clicáveis;
- placeholders;
- estados vazios;
- feedback offline;
- densidade por papel;
- consistência de estados;
- indicadores de reconexão;
- preferências: favoritos, tamanho do texto e densidade no Perfil;
- ajustes menores de aparência.

Não iniciar itens que dependem de um segundo evento, habilidades especiais ou edição livre simultânea.

## Dependências

```text
FEITO
Segurança (44)
  └─ RLS, cache, logout e Storage validados
       ├─ Coletiva parte A: texto da pergunta protegido (45)
       ├─ Agora operacional e sessão unificada (46)
       └─ Modais, menus de escolha, saída e ícones (47)

ANTES DO PILOTO
Testes rápidos no dia a dia (52)                      (feito)
  └─ Ações em botões e modais (51, lote 0)           (feito)
       └─ Presidência e Agora sem rolagem (51, lotes 1 e 2)   (feito)
            └─ Correções do uso de 24/11 (54)                    (feito)
                 └─ Países clicáveis (55)                         (feito)
                      └─ Ordem do tópico, Agenda e Documentos (56) (feito)
                           └─ Escrita de documentos, parte A (57)  (feito)
Uma presidência só (59) ── Saber onde estou (61) ── Agenda do bureau (60)   (feito)
Mensagens como conversa (51, lote 3) e documentos da mesa (58)            (feito)
Fluxo do comitê (62): regras do bloco, lote 1                             (feito)
  └─ crise compacta e Agora sem buracos (62, lotes 2 e 3)                   (feito)
       └─ Working paper da sala e projeto por tópico (63)                    (feito)
            └─ depende da agenda (60), da escrita (57, parte A) e do lote 1 do 62
            └─ Trilha com nomes, destaque e dicas (62, lotes 5 e 6)       (feito)

PILOTO (passo 12) ── mostra o que ajustar e o que vale construir

DEPOIS DO PILOTO

DPO como arquivo público (53)                                              (feito)
  └─ depende do DPO (10), do Storage (44) e da prévia (47)

Demonstração (48)
  └─ depende de segurança (44), coletiva (45), modais (47) e do DPO como arquivo (53)

Editor por cláusula (49) e preparação de discursos (50)
  └─ a primeira entrega do 49 foi para o 63; o resto, só se o questionário do piloto confirmar a dor
  └─ 49 depende de sessão, documentos e RLS; 50, da sessão unificada (46) e do caderno

Demais lotes das melhorias gerais (51)                                    (feitos em 26/11/2026)
  └─ o que sobrar do piloto entra aos poucos, o ano todo
```

## Sequência recomendada de trabalho

### Lote A — feito (passos 44, 45 parte A, 46 e 47)

1. corrigir cache;
2. limpar sessão;
3. corrigir RLS e Storage;
4. testar perfis e aparelho compartilhado;
5. separar o texto da pergunta da coletiva;
6. Agora por pendências;
7. nota rápida e próxima fala sempre visíveis na sessão.

Do passo 47 (feito): modal base; saída com confirmação e `Confirmar`; fichas de votação, ponto e nota; prévias e modais de ação curta; menus de escolha; ícones do cabeçalho, “Ir para…” ampliado e desfazer.

### Lote B — interface, antes do piloto (passo 52 e lotes 0, 1 e 2 do 51)

1. testes rápidos no dia a dia (52);
2. formulários sempre abertos viram botão e modal no centro;
3. botões com fundo e ícone, abas no modelo da aba Comitê;
4. Perfil e Sair só com ícone; caderno de qualquer lugar;
5. presidência e Agora sem rolagem.

### Lote B2 — pedidos de 24/11, antes do piloto (passos 54, 55, 56 e 57 parte A)

1. papéis somados no menu e na Agora; modais no centro; sair do telão; lista de oradores junto de quem fala; página "Sobre" (54);
2. todo país abre a ficha, com as anotações (55);
3. a trilha do tópico, a aba Agenda sem sintaxe e a aba Documentos pela ordem (56);
4. o documento editado no lugar, assinaturas no topo, posição num toque e comentários na cláusula (57, parte A).

### Lote B3 — uso de 25/11, antes do piloto (passos 59, 61, 60, o lote 3 do 51 e o 58), feito

1. uma presidência só por sessão, numa tela só, com a delegação ausente pulada (59);
2. a linha do comitê desde a plenária, "Como funciona", o aviso de bilhetes e "Seus documentos" (61);
3. a agenda do bureau, liberada no dia e alterada por consenso, como um working paper (60);
4. as mensagens como conversa, em duas colunas, com quem escreveu e a sessão de cada mensagem (51, lote 3);
5. os documentos da mesa, com rascunho, publicação, alterações e conflito entre duas pessoas da mesa (58; o telão e o "está editando" vieram em 26/11/2026).

### Lote B4 — uso de 26/11, antes do piloto (passos 62 e 63)

1. as regras do bloco: um bloco por vez e o bloco nunca sem redator (62, lote 1; feito em 26/11/2026);
2. a crise compacta e a Agora sem buracos (62, lotes 2 e 3; feitos em 26/11/2026);
3. um working paper por grande item da agenda, de toda a sala, e um projeto por tópico (63; feito em 26/11/2026);
4. a trilha com nomes, o destaque por papel e as dicas (62, lotes 5 e 6; feitos em 26/11/2026);
5. de 27/11, editar o tópico da agenda à resolução: o texto limpo, o resumo ao lado e o painel à direita (64; feito em 27/11/2026);
6. a ata da sessão, só para a mesa (65; feito em 27/11/2026);
7. o apoio automático, o debate por lista e mais espaço na tela (66; feito em 27/11/2026);
8. os campos estilizados e a aba Sessão mais aproveitada (67; feito em 27/11/2026);
9. os blocos alinhados, a Agora sem vãos e o menu lateral fixo (68; feito em 27/11/2026);
10. de 01/12, a crise no padrão da sala: a resposta à crise é um documento de toda a sala, mais cinco melhorias da crise (69; feito em 01/12/2026).

### Piloto (passo 12)

Roteiro de [piloto.md](piloto.md), com a troca de conta no mesmo aparelho. A coletiva completa e a demonstração ainda não existem e ficam de fora.

### Lote C — depois do piloto (passos 53 e 48)

1. DPO como arquivo público (feito em 26/11/2026, antes do piloto);
2. demonstração: ambiente separado, um comitê completo, contas por papel e roteiro manual.

### Lote D — produtividade (depois do piloto)

1. editor por cláusula: só o que sobrar do 49 e da parte B do 57 depois do 63;
2. preparação da fala;
3. busca e documentação.

Só entra o que o piloto confirmar.

### Lote E — acabamento (demais lotes do passo 51), feito em 26/11/2026; ajustes do piloto entram aos poucos

1. visual oficial;
2. consistência;
3. captura;
4. acessibilidade;
5. testes manuais.

## Critérios gerais

Nenhum plano deve avançar sem:

- requisitos claros;
- migração reversível;
- RLS testada;
- teste de dois papéis diferentes;
- teste em celular;
- teste em notebook;
- teste com reconexão;
- nenhuma chave secreta no browser;
- teste manual do fluxo real;
- documentação atualizada.

## Calendário

O [plano completo](plano-do-app.pdf) (seção 17) prevê validação de dezembro de 2026 a fevereiro de 2027, piloto de março a junho, evento completo de julho a setembro e ensaio em outubro de 2027. A data exata da edição de 2027 segue em aberto, e sem ela não há prazos para fixar.

Proposta de encaixe, a confirmar quando a data sair:

- **antes da sessão do piloto:** lotes A, B, B2 e B3 (feitos), a pedido o 53 e os demais lotes do 51 (feitos), e o lote B4 (passos 62 e 63);
- **depois da sessão do piloto:** o 48, ajustado ao que a sessão mostrar, e em seguida o lote D (o 50 e o que sobrar do 49), só com o que o questionário confirmar;
- **lote E (demais lotes do passo 51):** feito em 26/11/2026; o que o piloto pedir entra em lotes pequenos, o ano todo, e congela antes do ensaio de outubro.

Para cada passo o esforço (P, M ou G) está na tabela; a duração em semanas depende de quanto tempo por semana a pessoa do projeto tem, e isso o documento não sabe.
