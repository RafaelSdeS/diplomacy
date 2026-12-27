import { expect, test, type Browser, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contaDoTreino, isolado } from '../scripts/delegacoes.ts';
import { clienteComo, comiteEmDebate, entrar } from './ajuda.ts';

// Passo 78: quem não preside vê, na Sessão e na Agora, quem fala, uma frase com a situação da
// própria delegação e as duas ações sempre no mesmo lugar (no celular, presas ao pé da tela).
const C = isolado('78');
const MESA = C.conta('mesa-treino@exemplo.test');
const BRASIL = C.conta(contaDoTreino('Brasil'));
const SESSAO = `/comite/${C.sigla}/sessao`;
const CELULAR = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true };

test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'a sessão do comitê de teste é uma só');
});

const ok = <T>(r: { data: T; error: { message: string } | null }) => {
	expect(r.error?.message ?? null).toBeNull();
	return r.data as NonNullable<T>;
};
const frase = (page: Page) => page.locator('.minha-vez-frase');
const botao = (page: Page, nome: string) => page.locator('.acoes-da-delegacao').getByText(nome);
async function abrir(browser: Browser, rota: string, opcoes = {}) {
	const page = await (await browser.newContext(opcoes)).newPage();
	await entrar(page, BRASIL);
	await page.goto(rota);
	await expect(page.locator('[data-ao-vivo="sim"]')).toBeVisible({ timeout: 10_000 });
	return page;
}

let comite = '';
let brasil = '';
let mesa: Awaited<ReturnType<typeof clienteComo>>;
test.beforeAll(async ({}, info) => {
	if (info.project.name !== 'notebook') return;
	({ mesa, comite } = await comiteEmDebate(MESA, C.sigla, BRASIL));
	brasil = ok(await mesa.from('delegacao').select('id').eq('comite_id', comite).eq('nome', 'Brasil').single()).id;
	await mesa.rpc('baixar_todas_placas', { p_comite: comite });
	await mesa.rpc('dar_palavra', { p_comite: comite, p_delegacao: null as unknown as string, p_seg: 60 });
	await mesa.rpc('encerrar_pausa', { p_comite: comite });
});

test('no celular, as duas ações ficam à vista ao abrir e no fim da tela, acima do menu', async ({ browser }) => {
	const page = await abrir(browser, SESSAO, CELULAR);
	const menu = page.getByRole('navigation', { name: 'Principal' });
	for (const onde of ['ao abrir', 'no fim da tela']) {
		if (onde === 'no fim da tela') await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
		for (const nome of ['Levantar placa', 'Fazer um ponto ou moção']) await expect(botao(page, nome), onde).toBeInViewport({ ratio: 1 });
		const [acoes, barra] = [(await page.locator('.acoes-da-delegacao').boundingBox())!, (await menu.boundingBox())!];
		expect(acoes.y + acoes.height, onde).toBeLessThanOrEqual(barra.y + 1);
	}
	// Nada da tela fica embaixo das ações: o último cartão termina acima delas.
	const [fim, topo] = [(await page.locator('.sessao-colunas').boundingBox())!, (await page.locator('.minha-vez-barra').boundingBox())!];
	expect(fim.y + fim.height).toBeLessThanOrEqual(topo.y);
	expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'sem rolagem lateral').toBeLessThanOrEqual(0);

	// Os blocos e as votações recolhidos; o resumo já traz o resultado mais recente.
	await expect(page.getByRole('list', { name: 'Blocos do comitê' })).toBeHidden();
	await expect(page.getByRole('group', { name: 'Votações desta sessão' }).locator('.recolhivel-ultimo')).toContainText(/Aprovada|Rejeitada/);
	await page.context().close();
});

test('a frase acompanha a delegação: pedir a palavra, esperar a vez, falar e votar, igual na Agora', async ({ browser }) => {
	const [sessao, agora] = [await abrir(browser, SESSAO), await abrir(browser, '/')];
	const nasDuas = async (texto: string | RegExp) => {
		for (const page of [sessao, agora]) await expect(frase(page)).toHaveText(texto, { timeout: 10_000 });
	};
	await nasDuas('Levante a placa para pedir a palavra');

	// Levanta pela Agora: a Sessão muda junto, e o botão fica no mesmo lugar.
	const antes = (await botao(agora, 'Levantar placa').boundingBox())!;
	await botao(agora, 'Levantar placa').click();
	await nasDuas('Placa levantada');
	const depois = (await botao(agora, 'Baixar placa').boundingBox())!;
	expect(Math.abs(antes.x - depois.x)).toBeLessThan(2);

	ok(await mesa.rpc('definir_proximos', { p_comite: comite, p_delegacoes: [brasil] }));
	await nasDuas('Sua delegação é a próxima a falar');
	ok(await mesa.rpc('dar_palavra', { p_comite: comite, p_delegacao: brasil, p_seg: 60 }));
	await nasDuas('A palavra é sua');
	await expect(sessao.getByRole('article', { name: 'A palavra' }).locator('.palco-nome')).toContainText('Brasil');

	// Encerrada a fala, a pausa chama para os pontos e moções.
	ok(await mesa.rpc('dar_palavra', { p_comite: comite, p_delegacao: null as unknown as string, p_seg: 60 }));
	await nasDuas('Tem um ponto ou uma moção? Faça agora.');
	await botao(sessao, 'Fazer um ponto ou moção').click();
	await expect(sessao.getByRole('dialog', { name: 'Ponto ou moção' })).toBeVisible();

	// A votação aberta toma o lugar das ações, sem fechar o que a pessoa escrevia.
	ok(await mesa.rpc('encerrar_pausa', { p_comite: comite }));
	const objeto = `Pausa para o café ${Date.now()}`;
	const votacao = ok(await mesa.rpc('abrir_votacao_livre', { p_comite: comite, p_objeto: objeto })) as unknown as string;
	await nasDuas('Vote agora');
	await expect(sessao.getByRole('dialog', { name: 'Ponto ou moção' })).toBeVisible();
	await sessao.keyboard.press('Escape');
	await expect(botao(sessao, 'Levantar placa')).toHaveCount(0);
	await botao(sessao, 'A favor').click();
	await nasDuas('Voto da sua delegação: A favor');
	await expect(botao(sessao, 'Levantar placa')).toBeVisible();

	// Encerrada, o resultado aparece no resumo, sem abrir nada.
	ok(await mesa.rpc('encerrar_votacao', { p_votacao: votacao }));
	await expect(sessao.getByRole('group', { name: 'Votações desta sessão' }).locator('.recolhivel-ultimo')).toContainText(objeto, { timeout: 10_000 });
	for (const page of [sessao, agora]) await page.context().close();
});

// Passo 105: sem pedidos nem votações, a sala usa a largura toda; com algo da delegação, as duas colunas voltam.
test('no notebook, a coluna da delegação só existe quando tem o que mostrar', async ({ browser }) => {
	const page = await abrir(browser, SESSAO);
	const colunas = page.locator('.sessao-colunas');
	const sala = colunas.locator('> .cartoes').last();
	const larguras = async () => [(await colunas.boundingBox())!.width, (await sala.boundingBox())!.width];
	const acao = colunas.locator('> .sessao-acao');
	await expect(acao.locator('> *')).not.toHaveCount(0);
	let [toda, daSala] = await larguras();
	expect(daSala).toBeLessThan(toda * 0.6);
	// O que o Svelte deixa quando nenhum {#if} vale: a coluna só com espaços, nunca `:empty`.
	await acao.evaluate((el) => el.replaceChildren(document.createTextNode(' ')));
	[toda, daSala] = await larguras();
	expect(Math.abs(toda - daSala)).toBeLessThan(2);
	await expect(acao).toBeHidden();
	await page.context().close();
});

test('a Sessão e a Agora sem falhas de acessibilidade, nos dois temas e nas duas telas', async ({ browser }) => {
	for (const opcoes of [{}, CELULAR]) {
		const page = await abrir(browser, SESSAO, opcoes);
		for (const tema of ['light', 'dark'] as const) {
			await page.emulateMedia({ colorScheme: tema });
			for (const rota of [SESSAO, '/']) {
				await page.goto(rota);
				await expect(frase(page)).toBeVisible();
				expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);
			}
		}
		await page.context().close();
	}
});
