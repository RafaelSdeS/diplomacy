import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contaDoTreino, isolado } from '../scripts/delegacoes.ts';
import { abrirAcao, clienteComo, entrar } from './ajuda.ts';

// Passo 108: a regra dos bilhetes aparece onde se escreve, e "Denunciar" é um ícone em cada mensagem.
const C = isolado('108');
const BRASIL = C.conta(contaDoTreino('Brasil'));
const MENSAGENS = `/comite/${C.sigla}/mensagens`;

test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'a regra dos bilhetes do comitê é uma só');
});

const aoVivo = (page: Page) => expect(page.locator('[data-ao-vivo="sim"]')).toBeVisible({ timeout: 10_000 });
const semErros = async (page: Page) =>
	expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);

async function regra(mesaLe: boolean, bloqueados: boolean) {
	const mesa = await clienteComo(C.conta('mesa-treino@exemplo.test'));
	const comite = (await mesa.from('comite').select('id').eq('sigla', C.sigla).single()).data!.id;
	expect((await mesa.rpc('definir_bilhetes', { p_comite: comite, p_mesa_le: mesaLe, p_bloqueados: bloqueados })).error).toBeNull();
}

test.beforeAll(async ({}, info) => {
	if (info.project.name !== 'notebook') return;
	await regra(false, false);
	const chile = await clienteComo(C.conta(contaDoTreino('Chile')));
	const comite = (await chile.from('comite').select('id').eq('sigla', C.sigla).single()).data!.id;
	const brasil = (await chile.from('delegacao').select('id').eq('comite_id', comite).eq('nome', 'Brasil').single()).data!.id;
	expect((await chile.rpc('enviar_mensagem', { p_id: crypto.randomUUID(), p_comite: comite, p_tipo: 'bilhete', p_texto: 'Café no intervalo?', p_para: brasil })).error).toBeNull();
});

test('a regra dos bilhetes aparece ao escrever: só quem envia e recebe, a mesa lê, bloqueados', async ({ page }) => {
	await entrar(page, BRASIL);
	const conversa = page.getByRole('region', { name: 'Chile' });
	const naConversa = conversa.getByRole('note', { name: 'Regra dos bilhetes' });
	const noNovo = page.getByRole('form', { name: 'Novo bilhete' }).getByRole('note', { name: 'Regra dos bilhetes' });
	for (const [mesaLe, texto] of [
		[false, 'Os bilhetes deste comitê só são lidos por quem envia e por quem recebe.'],
		[true, 'A mesa pode ler os bilhetes deste comitê.']
	] as const) {
		await regra(mesaLe, false);
		await page.goto(MENSAGENS);
		await aoVivo(page);
		await expect(naConversa).toHaveText(texto);
		await expect(naConversa).toBeInViewport({ ratio: 1 });
		await abrirAcao(page, 'Novo bilhete');
		await expect(noNovo).toHaveText(texto);
		await page.keyboard.press('Escape');
	}

	// Bloqueados: não há campo nem botão, e a regra diz por quê nos dois lugares.
	await regra(false, true);
	await page.goto(MENSAGENS);
	await aoVivo(page);
	await expect(naConversa).toHaveText('A mesa bloqueou os bilhetes neste comitê.');
	await expect(conversa.getByRole('textbox')).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Novo bilhete' })).toHaveCount(0);
	await expect(page.getByRole('region', { name: 'Conversas' }).getByRole('note', { name: 'Regra dos bilhetes' })).toBeVisible();
	await regra(false, false);
});

test('"Denunciar" é um ícone ao lado da hora, em dois toques; a conversa usa a altura da tela', async ({ page, browser }) => {
	for (const tema of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme: tema });
		if (tema === 'light') await entrar(page, BRASIL);
		await page.goto(MENSAGENS);
		await aoVivo(page);
		await expect(page.locator('.balao--outro').first()).toBeVisible();
		await semErros(page);
	}
	// A 1366 × 768, a página não rola, e a conversa vai até perto do pé.
	expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(1);
	const chat = (await page.locator('.chat').boundingBox())!;
	expect(chat.y + chat.height).toBeGreaterThan(768 - 48);
	// Com muita coisa em cima (vários pedidos de entrevista), a conversa não some: o conteúdo rola.
	await page.locator('.chat').evaluate((el) => el.insertAdjacentHTML('beforebegin', '<div id="enche" style="flex: none; height: 600px"></div>'));
	expect((await page.locator('.chat').boundingBox())!.height).toBeGreaterThanOrEqual(22 * 16);
	const campo = page.getByRole('region', { name: 'Chile' }).getByRole('textbox');
	await campo.scrollIntoViewIfNeeded();
	await expect(campo).toBeInViewport({ ratio: 1 });
	await page.locator('#enche').evaluate((el) => el.remove());

	const recebida = page.locator('.balao--outro').last();
	const denunciar = recebida.locator('summary');
	await expect(denunciar).toHaveAccessibleName('Denunciar');
	await denunciar.click();
	await recebida.getByRole('button', { name: 'Denunciar à mesa' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'Bilhete denunciado à mesa.' })).toBeVisible();

	const celular = await (await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true })).newPage();
	await entrar(celular, BRASIL);
	await celular.goto(MENSAGENS);
	await celular.getByRole('region', { name: 'Conversas' }).getByRole('button', { name: /Chile/ }).click();
	const alvo = (await celular.locator('.balao--outro summary').last().boundingBox())!;
	expect(Math.min(alvo.width, alvo.height), 'a área de toque').toBeGreaterThanOrEqual(44);
	const quadro = (await celular.locator('.chat').boundingBox())!;
	const enviar = (await celular.getByRole('button', { name: 'Enviar', exact: true }).boundingBox())!;
	expect(enviar.x + enviar.width, '"Enviar" inteiro dentro do quadro').toBeLessThanOrEqual(quadro.x + quadro.width);
	await celular.context().close();
});
