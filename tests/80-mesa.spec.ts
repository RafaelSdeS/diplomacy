import { expect, test, type Browser } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contaDoTreino, isolado } from '../scripts/delegacoes.ts';
import { clienteComo, comiteEmDebate, entrar } from './ajuda.ts';

// Passo 80: com uma delegação presidindo, a mesa vê no painel quem fala e o que espera por ela,
// já aberto. Na Agora, só aparece o que há para fazer. Na chamada, concluir fica à vista.
const C = isolado('80');
const MESA = C.conta('mesa-treino@exemplo.test');
const PAISES = ['Brasil', 'Chile', 'Paraguai'];
const PAINEL = `/comite/${C.sigla}/sessao/presidencia`;
const CELULAR = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true };

test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'a sessão do comitê de teste é uma só');
});

const ok = <T>(r: { data: T; error: { message: string } | null }) => {
	expect(r.error?.message ?? null).toBeNull();
	return r.data as NonNullable<T>;
};
async function abrir(browser: Browser, rota: string, opcoes = {}) {
	const page = await (await browser.newContext(opcoes)).newPage();
	await entrar(page, MESA);
	await page.goto(rota);
	await expect(page.locator('[data-ao-vivo="sim"]')).toBeVisible({ timeout: 10_000 });
	return page;
}

let comite = '';
let presidente = '';
let outra = '';
let mesa: Awaited<ReturnType<typeof clienteComo>>;
test.beforeAll(async ({}, info) => {
	if (info.project.name !== 'notebook') return;
	mesa = await clienteComo(MESA);
	comite = ok(await mesa.from('comite').select('id').eq('sigla', C.sigla).single()).id;
	const delegacoes = ok(await mesa.from('delegacao').select('id, nome').eq('comite_id', comite).in('nome', PAISES));
	// O sorteio decide a próxima sessão: vale antes de abrir.
	if (!(await mesa.from('estado_sessao').select('sessao_id').eq('comite_id', comite).maybeSingle()).data?.sessao_id)
		ok(await mesa.rpc('sortear_presidencia', { p_comite: comite, p_delegacoes: delegacoes.map((d) => d.id) }));
	await comiteEmDebate(MESA, C.sigla, C.conta(contaDoTreino('Brasil')), { mesaConduz: false });
	const { sessao_id } = ok(await mesa.from('estado_sessao').select('sessao_id').eq('comite_id', comite).single());
	const { presidencia_delegacao_id } = ok(await mesa.from('sessao').select('presidencia_delegacao_id').eq('id', sessao_id!).single());
	presidente = delegacoes.find((d) => d.id === presidencia_delegacao_id)?.nome ?? '';
	outra = PAISES.find((p) => p !== presidente)!;
});

test('a mesa vê quem fala e julga o pedido sem abrir nada', async ({ browser }) => {
	const page = await abrir(browser, PAINEL);
	const palco = page.getByRole('region', { name: 'Sessão ao vivo' });
	const bureau = page.getByRole('region', { name: 'Bureau · pedidos para aprovar' });
	await expect(palco).toContainText(`Quem conduz o debate é a delegação da vez: ${presidente}.`);

	const preside = await clienteComo(C.conta(contaDoTreino(presidente)));
	const delegada = await clienteComo(C.conta(contaDoTreino(outra)));
	const id = ok(await mesa.from('delegacao').select('id').eq('comite_id', comite).eq('nome', outra).single()).id;
	ok(await preside.rpc('dar_palavra', { p_comite: comite, p_delegacao: id, p_seg: 60 }));
	await expect(palco.locator('.palco-nome')).toContainText(outra, { timeout: 10_000 });

	ok(await delegada.rpc('enviar_ponto', { p_comite: comite, p_tipo: 'ponto_duvida', p_detalhe: 'Qual é o tempo de fala?' }));
	await expect(bureau).toContainText('Qual é o tempo de fala?', { timeout: 10_000 });
	const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
	expect(violations).toEqual([]);
	await bureau.getByRole('button', { name: `Em ordem: Ponto de dúvida, ${outra}` }).click();
	await expect(bureau).toHaveCount(0);
	await expect(page.getByRole('region', { name: 'Para decidir' })).toContainText('Nada espera a mesa agora.');
	await page.context().close();
});

test('na Agora da mesa, o pedido aparece quando existe', async ({ browser }) => {
	const page = await abrir(browser, '/');
	const cartao = page.getByRole('article', { name: `Mesa · ${C.sigla}` });
	const pedidos = cartao.getByRole('link', { name: /^Pedidos para o bureau/ });
	await expect(cartao.getByRole('link', { name: 'Abrir o painel' })).toBeVisible();
	await expect(pedidos).toHaveCount(0);
	const delegada = await clienteComo(C.conta(contaDoTreino(outra)));
	ok(await delegada.rpc('enviar_ponto', { p_comite: comite, p_tipo: 'ponto_duvida' }));
	await expect(pedidos).toHaveText(/1$/, { timeout: 10_000 });
	for (const p of ok(await delegada.from('ponto_mocao').select('id').eq('comite_id', comite).eq('status', 'aberto'))) await delegada.rpc('retirar_ponto', { p_ponto: p.id });
	await page.context().close();
});

test('na chamada, no celular, a contagem e "Concluir" ficam à vista ao abrir e no fim', async ({ browser }) => {
	const page = await abrir(browser, `/comite/${C.sigla}/sessao/chamada`, CELULAR);
	const menu = page.getByRole('navigation', { name: 'Principal' });
	const barra = page.locator('.presa-ao-pe');
	for (const onde of ['ao abrir', 'no fim da tela']) {
		if (onde === 'no fim da tela') await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
		await expect(page.getByRole('link', { name: 'Concluir chamada' }), onde).toBeInViewport({ ratio: 1 });
		const [b, m] = [(await barra.boundingBox())!, (await menu.boundingBox())!];
		expect(b.y + b.height, onde).toBeLessThanOrEqual(m.y + 1);
	}
	// O último país da lista termina acima da barra.
	const [ultimo, topo] = [(await page.locator('.chamada-item').last().boundingBox())!, (await barra.boundingBox())!];
	expect(ultimo.y + ultimo.height).toBeLessThanOrEqual(topo.y);
	await page.context().close();
});
