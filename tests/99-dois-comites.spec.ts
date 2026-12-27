import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contaDoTreino, isolado } from '../scripts/delegacoes.ts';
import { clienteComo, entrar } from './ajuda.ts';

// Passo 99: quem está em mais de um comitê (a mesa do TREINO-99, que o seed põe também no
// TREINO-99a) troca de um para o outro, e a tela inteira fala do comitê aberto.
const [A, B] = [isolado('99'), isolado('99a')];
const MESA = A.conta('mesa-treino@exemplo.test');
const CHILE = A.conta(contaDoTreino('Chile'));

test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'as duas telas se conferem aqui');
});

const cabecalho = (page: Page) => page.getByRole('banner');
const noMenu = (page: Page, nome: string) => page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: nome, exact: true });
const trocar = (page: Page) => cabecalho(page).getByRole('button', { name: 'Trocar de comitê' });

test('trocar pelo cabeçalho muda o menu, e a Agora lembra do último comitê', async ({ page }) => {
	await entrar(page, MESA);
	await expect(noMenu(page, 'Documentos')).toHaveAttribute('href', `/comite/${A.sigla}/documentos`);

	await trocar(page).click();
	const modal = page.getByRole('dialog', { name: 'Seus comitês' });
	await expect(modal.getByRole('listitem')).toHaveCount(2);
	await expect(modal.getByRole('listitem').first()).toContainText(/Sessão aberta|Sem sessão/);
	await expect(modal.getByRole('listitem').first()).toContainText('atual');
	expect((await new AxeBuilder({ page }).include('dialog[open]').analyze()).violations).toEqual([]);
	await modal.getByRole('link', { name: `Abrir ${B.sigla}`, exact: true }).click();
	await expect(page).toHaveURL(new RegExp(`/comite/${B.sigla}/sessao/presidencia$`));
	await expect(modal).toBeHidden();
	for (const tela of ['Painel', 'Documentos', 'Mensagens', 'Comitê']) await expect(noMenu(page, tela)).toHaveAttribute('href', new RegExp(`/comite/${B.sigla}(/|$)`));
	await expect(cabecalho(page)).toContainText(B.sigla);

	// Fora das telas de comitê, vale o último aberto, também depois de recarregar.
	await noMenu(page, 'Agora').click();
	for (const vez of ['ao voltar', 'ao recarregar']) {
		if (vez === 'ao recarregar') await page.reload();
		await expect(page.getByRole('article', { name: `Mesa · ${B.sigla}`, exact: true }), vez).toBeVisible();
		const outros = page.getByRole('article', { name: 'Seus outros comitês' });
		await expect(outros.getByRole('listitem'), vez).toHaveCount(1);
		await expect(outros.getByRole('link', { name: `Abrir ${A.sigla}`, exact: true }), vez).toBeVisible();
	}
	await page.goto('/perfil');
	for (const c of [A, B]) await expect(page.getByRole('article', { name: 'Credencial' }).getByText(`Mesa · ${c.sigla}`, { exact: true })).toBeVisible();
});

test('a anotação e o rascunho ficam no caderno do comitê aberto', async ({ page }) => {
	const texto = `Só do segundo comitê ${Date.now()}`;
	const rascunho = `Rascunho do primeiro ${Date.now()}`;
	const caderno = page.getByRole('dialog', { name: 'Caderno' });
	const abrir = async (sigla: string) => {
		await page.goto(`/comite/${sigla}`);
		await cabecalho(page).getByRole('button', { name: 'Caderno' }).click();
		await expect(caderno.getByRole('heading', { name: `Caderno · ${sigla}`, exact: true })).toBeVisible();
	};
	await entrar(page, MESA);
	await abrir(A.sigla);
	await caderno.getByLabel('Anotação').fill(rascunho);
	await abrir(B.sigla);
	await expect(caderno.getByLabel('Anotação')).toHaveValue('');
	await caderno.getByLabel('Anotação').fill(texto);
	await caderno.getByRole('button', { name: 'Guardar no caderno' }).click();
	await expect(caderno.getByRole('region', { name: 'Anotações recentes' })).toContainText(texto);
	await abrir(A.sigla);
	await expect(caderno.getByLabel('Anotação')).toHaveValue(rascunho);
	await expect(caderno).not.toContainText(texto);

	const mesa = await clienteComo(MESA);
	const salva = await mesa.from('anotacao').select('comite_id').eq('texto', texto).single();
	const comite = await mesa.from('comite').select('sigla').eq('id', salva.data!.comite_id).single();
	expect(comite.data?.sigla).toBe(B.sigla);
});

test('com um comitê só, nada muda; em 360 px, o cabeçalho de quem tem dois cabe numa linha', async ({ browser }) => {
	const [de_um, de_dois] = await Promise.all(
		[CHILE, MESA].map(async (conta) => {
			const page = await (await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true })).newPage();
			await entrar(page, conta);
			await expect(cabecalho(page)).toContainText(A.sigla);
			return page;
		})
	);
	await expect(trocar(de_um)).toHaveCount(0);
	await expect(de_um.getByRole('article', { name: 'Seus outros comitês' })).toHaveCount(0);
	await expect(trocar(de_dois)).toBeVisible();
	expect((await cabecalho(de_dois).boundingBox())!.height).toBeLessThan(60);
	expect(await de_dois.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'sem rolagem lateral').toBeLessThanOrEqual(0);
	for (const page of [de_um, de_dois]) await page.context().close();
});
