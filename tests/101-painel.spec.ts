import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contaDoTreino, isolado } from '../scripts/delegacoes.ts';
import { clienteComo, comiteEmDebate, desfazerRapido, entrar, projetoPronto } from './ajuda.ts';

// Passo 101: o centro do Painel muda com o momento da sessão: a moção, a pausa e a fase de ação se
// resolvem ali, sem abrir modal; e, no celular, os botões da fala ficam presos ao pé.
const C = isolado('101');
const MESA = C.conta('mesa-treino@exemplo.test');
const BRASIL = C.conta(contaDoTreino('Brasil'));
const PAINEL = `/comite/${C.sigla}/sessao/presidencia`;
const ok = <T>(r: { data: T; error: { message: string } | null }) => {
	expect(r.error?.message ?? null).toBeNull();
	return r.data as NonNullable<T>;
};

test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'a sessão do comitê de teste é uma só');
});

let comite = '';
let mesa: Awaited<ReturnType<typeof clienteComo>>;
let brasil: typeof mesa;
let chile: typeof mesa;
test.beforeAll(async ({}, info) => {
	if (info.project.name !== 'notebook') return;
	({ mesa, comite } = await comiteEmDebate(MESA, C.sigla, BRASIL));
	[brasil, chile] = [await clienteComo(BRASIL), await clienteComo(C.conta(contaDoTreino('Chile')))];
	// Sobras de uma rodada anterior no mesmo banco.
	for (const v of ok(await mesa.from('votacao').select('id').eq('comite_id', comite).eq('aberta', true))) ok(await mesa.rpc('encerrar_votacao', { p_votacao: v.id }));
	for (const p of ok(await mesa.from('ponto_mocao').select('id').eq('comite_id', comite).in('status', ['aberto', 'em_discussao'])))
		ok(await mesa.rpc('responder_ponto', { p_ponto: p.id, p_status: 'recusado' }));
	ok(await mesa.rpc('dar_palavra', { p_comite: comite, p_delegacao: null as unknown as string }));
	ok(await mesa.rpc('encerrar_pausa', { p_comite: comite }));
});

async function abrir(page: Page) {
	await desfazerRapido(page);
	await entrar(page, MESA);
	await page.goto(PAINEL);
	await expect(page.locator('main [data-ao-vivo="sim"]').first()).toBeAttached({ timeout: 10_000 });
}
const pedir = async (quem: typeof mesa, p_tipo: string, p_detalhe?: string) =>
	ok(await quem.rpc('enviar_ponto', { p_comite: comite, p_tipo: p_tipo as 'ponto_duvida', p_detalhe }));
/** A 1366 × 768, nem a página nem a coluna do centro rolam. */
async function cabeNaTela(page: Page) {
	expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(2);
	const sobras = await page.locator('.painel > .painel-coluna').evaluateAll((c) => c.map((x) => x.scrollHeight - x.clientHeight));
	for (const sobra of sobras) expect(sobra, 'nem a coluna rola').toBeLessThanOrEqual(2);
}
const semModal = (page: Page) => expect(page.locator('dialog[open]')).toHaveCount(0);

test('uma moção com lista especial, do pedido à votação, sem abrir modal; o Enter só dá a palavra', async ({ page }) => {
	await abrir(page);
	const agora = page.getByRole('region', { name: 'Momento do comitê' });
	await expect(agora).toContainText('Agora:');
	await expect(agora).toContainText('Depois:');

	await pedir(brasil, 'adiamento_debate');
	const pedidos = page.getByRole('region', { name: 'Pontos e moções' });
	await pedidos.getByRole('button', { name: /^Abrir lista especial: Moção de adiamento/ }).click({ timeout: 10_000 });
	const palco = page.getByRole('region', { name: 'Com a palavra' });
	await expect(palco).toContainText(/Em discussão: Moção de adiamento.*, Brasil/);
	await expect(pedidos).toHaveCount(0);

	const ponto = ok(await mesa.from('ponto_mocao').select('id').eq('comite_id', comite).eq('status', 'em_discussao').single()).id;
	ok(await chile.rpc('inscrever_lista', { p_ponto: ponto, p_lado: 'contra' }));
	await palco.getByRole('button', { name: 'Dar a palavra a Chile' }).click({ timeout: 10_000 });
	await expect(palco.locator('.palco-nome')).toContainText('Chile');
	await palco.getByRole('button', { name: 'Encerrar fala' }).click();
	// Todos falaram: o botão grande põe a voto, e o Enter, fora dele, não vota.
	const votar = palco.locator('.palco-acoes').getByRole('button', { name: 'Votar a moção' });
	await expect(votar).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(votar).toBeVisible();
	await semModal(page);
	await votar.click();
	await expect(page.getByRole('region', { name: 'Votação aberta' })).toContainText('Adiamento do debate');
	await semModal(page);
	const votacao = ok(await mesa.from('votacao').select('id').eq('comite_id', comite).eq('aberta', true).single()).id;
	ok(await mesa.rpc('encerrar_votacao', { p_votacao: votacao }));
	await expect(palco).toBeVisible({ timeout: 10_000 });
});

test('no meio da fala, o pedido é só uma contagem; na pausa, ele se resolve no centro', async ({ page }) => {
	await abrir(page);
	const palco = page.getByRole('region', { name: 'Com a palavra' });
	const chileId = ok(await mesa.from('delegacao').select('id').eq('comite_id', comite).eq('nome', 'Chile').single()).id;
	ok(await mesa.rpc('dar_palavra', { p_comite: comite, p_delegacao: chileId, p_seg: 90 }));
	await expect(palco.locator('.palco-nome')).toContainText('Chile', { timeout: 10_000 });
	const botao = palco.getByRole('button', { name: 'Encerrar fala' });
	const antes = await botao.boundingBox();

	await pedir(brasil, 'ponto_duvida', 'Qual é o tempo de fala?');
	await pedir(chile, 'adiamento_debate');
	await expect(page.getByRole('region', { name: 'Para decidir' }).getByRole('button', { name: /^Pontos e moções\s*2/ })).toBeVisible({ timeout: 10_000 });
	await expect(page.getByText('Qual é o tempo de fala?').filter({ visible: true })).toHaveCount(0);
	const depois = await botao.boundingBox();
	expect(Math.abs(depois!.y - antes!.y), 'os botões não saem do lugar').toBeLessThan(2);

	await botao.click();
	const pausa = palco.getByRole('region', { name: 'Há pontos ou moções?' });
	await expect(pausa).toContainText('Qual é o tempo de fala?');
	await cabeNaTela(page);
	await pausa.getByRole('button', { name: /^Aceitar: Ponto de dúvida, Brasil/ }).click();
	await expect(page.getByText('Qual é o tempo de fala?').filter({ visible: true })).toHaveCount(0);
	await semModal(page);
	const { data } = await mesa.from('ponto_mocao').select('status').eq('comite_id', comite).eq('detalhe', 'Qual é o tempo de fala?').order('criado_em', { ascending: false }).limit(1).single();
	expect(data!.status).toBe('aceito');
	for (const p of ok(await mesa.from('ponto_mocao').select('id').eq('comite_id', comite).eq('status', 'aberto')))
		ok(await mesa.rpc('responder_ponto', { p_ponto: p.id, p_status: 'recusado' }));
	ok(await mesa.rpc('encerrar_pausa', { p_comite: comite }));
});

test('com três pedidos abertos, dois ficam na tela, e a página não rola a 1366 × 768', async ({ page }) => {
	await page.setViewportSize({ width: 1366, height: 768 });
	await abrir(page);
	for (const n of [1, 2, 3]) await pedir(brasil, 'ponto_duvida', `Dúvida ${n}`);
	const pedidos = page.getByRole('region', { name: 'Pontos e moções' });
	await expect(pedidos.getByRole('listitem')).toHaveCount(2);
	const todos = pedidos.getByRole('button', { name: 'Ver todos (3)' });
	await expect(todos).toBeVisible({ timeout: 10_000 });
	await cabeNaTela(page);
	const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
	expect(violations).toEqual([]);
	await todos.click();
	await expect(page.getByRole('dialog', { name: 'Pontos e moções' }).getByRole('listitem')).toHaveCount(3);
	for (const p of ok(await mesa.from('ponto_mocao').select('id').eq('comite_id', comite).eq('status', 'aberto')))
		ok(await mesa.rpc('responder_ponto', { p_ponto: p.id, p_status: 'recusado' }));
});

test('no celular, dar a palavra e encerrar a fala ficam à vista, sem rolar', async ({ browser }) => {
	const page = await (await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true })).newPage();
	await abrir(page);
	const palco = page.getByRole('region', { name: 'Com a palavra' });
	for (const nome of [/^Dar a palavra/, 'Encerrar fala', /^(Pausar|Retomar)/]) await expect(palco.getByRole('button', { name: nome })).toBeInViewport({ ratio: 1 });
	await expect(palco.locator('.palco-nome')).toBeInViewport({ ratio: 1 });
	expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'sem rolagem lateral').toBeLessThanOrEqual(0);
	// A barra da sessão desce, na tela e na ordem do teclado.
	const barra = page.getByRole('button', { name: 'Encerrar sessão' });
	expect((await barra.boundingBox())!.y).toBeGreaterThan((await palco.boundingBox())!.y);
	const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
	expect(violations).toEqual([]);
	await page.context().close();
});

test('na fase de ação, o projeto fica no centro, e o consenso é um clique', async ({ page }) => {
	const titulo = `Águas do Prata ${Date.now()}`;
	const id = await projetoPronto(C.sigla, titulo, [['operativa', 'Cria a comissão das águas']], ['Brasil', 'Argentina', 'Chile', 'Paraguai', 'Uruguai'], 'enviado');
	ok(await mesa.rpc('aprovar_documento', { p_documento: id, p_aprovar: true }));
	await abrir(page);
	const acao = page.getByRole('region', { name: 'Fase de ação' });
	await expect(acao.getByRole('link', { name: new RegExp(titulo) })).toHaveAttribute('href', `/documento/${id}/sala`);
	await expect(page.getByRole('region', { name: 'Com a palavra' })).toBeVisible();
	await cabeNaTela(page);
	await acao.getByRole('button', { name: new RegExp(`^Aprovar por consenso: .*${titulo}$`) }).click();
	await expect(acao).toHaveCount(0, { timeout: 10_000 });
	expect(ok(await mesa.from('documento').select('status').eq('id', id).single()).status).toBe('aprovado');
});
