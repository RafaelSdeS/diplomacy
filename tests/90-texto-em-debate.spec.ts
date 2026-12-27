import { expect, test, type Page } from '@playwright/test';
import { contaDoTreino, isolado } from '../scripts/delegacoes.ts';
import { aprovarProjeto, clienteComo, comiteEmDebate, entrar, reabrirTopicoDaSala } from './ajuda.ts';

// Passo 90: todas as telas concordam sobre o texto em debate e sobre o que espera cada um. O tópico
// tem três working papers, e o debate está no segundo. Cópia do TREINO só deste arquivo.
const C = isolado('90');
const MESA = C.conta('mesa-treino@exemplo.test');
const PARAGUAI = C.conta(contaDoTreino('Paraguai'));
const CHILE = C.conta(contaDoTreino('Chile'));
const DOCUMENTOS = `/comite/${C.sigla}/documentos`;
let comite = '';
let segundo = '';

test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'o tópico do comitê de teste é um só');
});

const semErro = async (r: PromiseLike<{ error: unknown }>) => expect((await r).error).toBeNull();
const paraVoce = (page: Page) => page.getByRole('region', { name: 'Para você' });
const precisa = (page: Page) => page.getByRole('article', { name: 'Precisa de você' });

test.beforeAll(async ({}, info) => {
	if (info.project.name !== 'notebook') return;
	const { mesa, comite: id } = await comiteEmDebate(MESA, C.sigla, CHILE);
	comite = id;
	if (!(await mesa.rpc('agenda_adotada', { p_comite: comite, p_topico: 1 })).data) {
		const itens = ['A. Causas', 'B. Resposta', 'Ajuda', 'C. Prevenção'].map((texto) => ({ texto, nivel: texto === 'Ajuda' ? 1 : 0 }));
		const proposta = await mesa.rpc('salvar_proposta_agenda', { p_comite: comite, p_topico: 1, p_itens: itens });
		await semErro(mesa.rpc('adotar_proposta', { p_proposta: proposta.data! }));
	}
	await reabrirTopicoDaSala(C.sigla, 1);
	const pontos = (await mesa.from('ponto_pauta').select('id, texto').eq('comite_id', comite)).data!;
	// O subitem em debate conta para o working paper do item grande dele.
	await semErro(mesa.rpc('marcar_ponto_pauta', { p_ponto: pontos.find((p) => p.texto === 'Ajuda')!.id, p_status: 'em_debate' }));
	segundo = (await mesa.from('documento').select('id').eq('comite_id', comite).eq('tipo', 'working_paper').eq('titulo', 'B. Resposta').single()).data!.id;
});

test('o working paper em debate abre de Documentos e da Agora, e o caminho volta a Documentos', async ({ page, browser }) => {
	await entrar(page, PARAGUAI);
	await page.goto(DOCUMENTOS);
	await page.getByRole('article', { name: /^Tópico 1/ }).getByRole('link', { name: /Working papers/ }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'B. Resposta' })).toBeVisible();
	await page.reload();
	await page.locator('.caminho').getByRole('link', { name: 'Documentos' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Documentos' })).toBeVisible();

	const mesa = await (await browser.newContext()).newPage();
	await entrar(mesa, MESA);
	await mesa.goto('/');
	await expect(mesa.getByRole('link', { name: 'Working paper em debate' })).toHaveAttribute('href', `/documento/${segundo}/sala`);
	await mesa.context().close();
});

// Passo 91: a aba Documentos mostra cada texto pelo nome.
test('Documentos mostra os textos do tópico em debate, cada um a um clique; o outro tópico fica em uma linha', async ({ page }) => {
	await entrar(page, PARAGUAI);
	await page.goto(DOCUMENTOS);
	const topico = page.getByRole('article', { name: /^Tópico 1/ });
	// Passo 108: o selo só aparece quando distingue; aberto a propostas é o normal.
	await expect(topico.getByText('Aberto a propostas', { exact: true })).toHaveCount(0);
	await expect(topico.locator('.textos-do-topico').first().getByRole('link')).toHaveText([/^A\. Causas/, /^B\. Resposta em debate/, /^C\. Prevenção/]);
	// A etapa que ainda não existe diz por quê, em vez de abrir uma lista vazia.
	const resolucao = topico.getByRole('button', { name: 'Resolução' });
	await expect(resolucao).toHaveAttribute('aria-disabled', 'true');
	await expect(resolucao).toHaveAccessibleDescription('A resolução é o projeto do tópico depois de aprovado.');
	const outro = page.getByRole('article', { name: /^Tópico 2/ });
	await expect(outro.getByRole('navigation')).toBeHidden();
	await outro.locator('summary').click();
	await expect(outro.getByRole('navigation', { name: 'Ordem do tópico 2' })).toBeVisible();

	await topico.getByRole('link', { name: /^C\. Prevenção/ }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'C. Prevenção' })).toBeVisible();
});

// Passo 92: as propostas à vista ao lado do texto, e quem propõe por quem não é redator.
test('a sala lista as propostas ao lado do texto e diz de quem falta a posição; o membro do bloco vê o redator', async ({ page }) => {
	const [chile, paraguai] = [await clienteComo(CHILE), await clienteComo(PARAGUAI)];
	const bloco = await chile.rpc('criar_bloco', { p_comite: comite, p_nome: `Cone Sul ${Date.now()}` });
	expect(bloco.error).toBeNull();
	await semErro(paraguai.rpc('entrar_bloco', { p_bloco: bloco.data! }));
	const proposta = await chile.rpc('propor_no_documento', { p_documento: segundo, p_acao: 'incluir', p_texto: 'Recomenda abrir as fronteiras', p_tipo: 'operativa' });
	expect(proposta.error).toBeNull();

	await entrar(page, PARAGUAI);
	await page.goto(`/documento/${segundo}/sala`);
	const propostas = page.getByRole('region', { name: /^Propostas abertas/ });
	const linha = propostas.getByRole('button', { name: /Recomenda abrir as fronteiras/ });
	await expect(linha).toContainText('falta a sua posição');
	await expect(page.getByText(/^Quem propõe pelo bloco Cone Sul \d+: Chile\.$/)).toBeVisible();
	await expect(page.getByRole('link', { name: 'Conversa do bloco' })).toHaveAttribute('href', new RegExp(`conversa=bl:${bloco.data}$`));
	await linha.click();
	await page.getByRole('dialog').getByRole('group', { name: /^Sua posição sobre: / }).getByRole('button', { name: 'Apoio' }).click();
	await page.keyboard.press('Escape');
	await expect(linha).not.toContainText('falta a sua posição');

	await semErro((await clienteComo(MESA)).rpc('decidir_proposta', { p_proposta: proposta.data!, p_aceitar: false }));
	await expect(propostas).toContainText('Nenhuma proposta aberta.');
	for (const api of [paraguai, chile]) await semErro(api.rpc('sair_bloco', { p_bloco: bloco.data! }));
});

test('a proposta sem posição espera a delegação nas duas telas, e some quando ela responde', async ({ page }) => {
	const chile = await clienteComo(CHILE);
	const proposta = await chile.rpc('propor_no_documento', { p_documento: segundo, p_acao: 'incluir', p_texto: 'Decide cooperar', p_tipo: 'operativa' });
	expect(proposta.error).toBeNull();
	await entrar(page, PARAGUAI);
	for (const [rota, lista] of [[DOCUMENTOS, paraVoce], ['/', precisa]] as const) {
		await page.goto(rota);
		await expect(lista(page).getByRole('link', { name: 'Abrir: 1 proposta sem a sua posição' })).toHaveAttribute('href', `/documento/${segundo}/sala`);
	}
	const paraguai = await clienteComo(PARAGUAI);
	const id = (await paraguai.from('proposta_alteracao').select('id').eq('documento_id', segundo).eq('status', 'aberta').single()).data!.id;
	await semErro(paraguai.rpc('marcar_posicao_proposta', { p_proposta: id, p_posicao: 'apoio' }));
	for (const rota of [DOCUMENTOS, '/']) {
		await page.goto(rota);
		await expect(page.getByRole('link', { name: 'Abrir: Enviar o seu DPO' })).toBeVisible();
		await expect(page.getByText('sem a sua posição')).toHaveCount(0);
	}
	const mesa = await clienteComo(MESA);
	await semErro(mesa.rpc('decidir_proposta', { p_proposta: id, p_aceitar: true }));
});

// Passo 93: a Sessão e o painel levam ao texto em debate num clique.
test('a Sessão abre o texto em debate, com a cláusula em foco; o painel conta, ao vivo, as propostas com consenso e abre nelas', async ({ page, browser }) => {
	const [chile, paraguai, uruguai, mesaApi] = [await clienteComo(CHILE), await clienteComo(PARAGUAI), await clienteComo(C.conta(contaDoTreino('Uruguai'))), await clienteComo(MESA)];
	const clausula = (await mesaApi.from('clausula').select('id').eq('documento_id', segundo).eq('texto', 'Decide cooperar').limit(1).single()).data!.id;
	await semErro(mesaApi.rpc('focar_clausula', { p_documento: segundo, p_clausula: clausula }));

	await entrar(page, PARAGUAI);
	await page.goto(`/comite/${C.sigla}/sessao`);
	const texto = page.getByRole('link', { name: /^Texto em debate: B\. Resposta/ });
	await expect(texto).toContainText('Decide cooperar');
	await texto.click();
	await expect(page).toHaveURL(new RegExp(`/documento/${segundo}/sala$`));

	const mesa = await (await browser.newContext()).newPage();
	await entrar(mesa, MESA);
	await mesa.goto(`/comite/${C.sigla}/sessao/presidencia`);
	const noPainel = mesa.getByRole('region', { name: 'Para decidir' }).getByRole('link', { name: /^Texto em debate: B\. Resposta/ });
	await expect(noPainel).toBeVisible();
	await expect(noPainel).not.toContainText('com consenso');
	await expect(mesa.getByText('Ao vivo', { exact: true })).toBeVisible();
	const proposta = await chile.rpc('propor_no_documento', { p_documento: segundo, p_acao: 'incluir', p_texto: 'Recomenda um fundo comum', p_tipo: 'operativa' });
	expect(proposta.error).toBeNull();
	// Metade das delegações (3 de 6), e ninguém contra: o sinal de consenso.
	for (const api of [paraguai, uruguai]) await semErro(api.rpc('marcar_posicao_proposta', { p_proposta: proposta.data!, p_posicao: 'apoio' }));
	await expect(noPainel).toContainText('1 com consenso', { timeout: 10_000 });
	// No celular, o nome comprido encurta em vez de alargar a tela.
	await mesa.setViewportSize({ width: 360, height: 740 });
	expect(await mesa.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
	await noPainel.click();
	await expect(mesa.getByRole('button', { name: /^Com consenso/ })).toHaveAttribute('aria-pressed', 'true');
	await expect(mesa.getByRole('region', { name: /^Propostas abertas/ }).getByRole('button', { name: /Recomenda um fundo comum/ })).toBeVisible();
	await mesa.context().close();

	await semErro(mesaApi.rpc('decidir_proposta', { p_proposta: proposta.data!, p_aceitar: false }));
	await semErro(mesaApi.rpc('focar_clausula', { p_documento: segundo, p_clausula: null as unknown as string }));
});

test('o projeto pede a assinatura à delegação e mostra à mesa quantas faltam; assinado, abre pela lista', async ({ page, browser }) => {
	const mesaApi = await clienteComo(MESA);
	const projeto = await mesaApi.rpc('transformar_em_projeto', { p_comite: comite, p_topico: 1 });
	expect(projeto.error).toBeNull();
	const sala = `/documento/${projeto.data}/sala`;
	await entrar(page, PARAGUAI);
	for (const [rota, lista] of [[DOCUMENTOS, paraVoce], ['/', precisa]] as const) {
		await page.goto(rota);
		await expect(lista(page).getByRole('link', { name: 'Abrir: Assinar o projeto de resolução' })).toHaveAttribute('href', sala);
	}
	await semErro((await clienteComo(PARAGUAI)).rpc('assinar', { p_documento: projeto.data!, p_assinar: true }));

	const mesa = await (await browser.newContext()).newPage();
	await entrar(mesa, MESA);
	await mesa.goto(DOCUMENTOS);
	await expect(paraVoce(mesa).getByRole('listitem').filter({ hasText: 'Projeto do tópico 1' })).toContainText(/1 de \d+ recolhendo assinaturas/);
	await mesa.goto('/');
	await expect(mesa.getByRole('link', { name: /^Projeto do tópico 1 1 de \d+ assinaturas/ })).toHaveAttribute('href', sala);
	await mesa.context().close();

	// Antes, o nome abria uma prévia que não carregava os textos da sala.
	await page.goto(DOCUMENTOS);
	await expect(paraVoce(page)).not.toContainText('Assinar o projeto');
	await page.getByRole('article', { name: /^Seus documentos/ }).getByRole('button', { name: 'Ver todos' }).click();
	const meu = page.getByRole('dialog', { name: 'Seus documentos' }).getByRole('listitem').filter({ hasText: 'Projeto de resolução' });
	await expect(meu).toContainText('Recolhendo assinaturas');
	await meu.getByRole('link').click();
	await expect(page).toHaveURL(new RegExp(`${sala}$`));
	await expect(page.getByText('Decide cooperar')).toBeVisible();

	// Com o projeto, os working papers que o formaram ficam recolhidos; aprovado, "Resolução" abre o texto.
	await page.goto(DOCUMENTOS);
	const topico = page.getByRole('article', { name: /^Tópico 1/ });
	await expect(topico.getByRole('link', { name: /^Projeto de resolução.*Recolhendo assinaturas \(1 de \d+\)/ })).toBeVisible();
	await expect(topico.getByRole('link', { name: /^A\. Causas/ })).toBeHidden();
	await topico.getByText('Textos anteriores (3)').click();
	await expect(topico.getByRole('link', { name: /^A\. Causas Virou projeto/ })).toBeVisible();
	await aprovarProjeto(projeto.data!);
	await page.reload();
	await topico.getByRole('link', { name: /^Resolução$/ }).click();
	await expect(page).toHaveURL(new RegExp(`${sala}$`));
});
