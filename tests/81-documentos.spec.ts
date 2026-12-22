import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contaDoTreino, isolado } from '../scripts/delegacoes.ts';
import { clienteComo, entrar } from './ajuda.ts';

// Passo 81: Comitê, Documentos, DPO e Blocos começam pelo que a pessoa procura.
const C = isolado('81');
const BRASIL = C.conta(contaDoTreino('Brasil'));
const CHILE = C.conta(contaDoTreino('Chile'));
const CELULAR = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true };

test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'os documentos do comitê de teste são uns só');
});
const ok = <T>(r: { data: T; error: { message: string } | null }) => {
	expect(r.error?.message ?? null).toBeNull();
	return r.data as NonNullable<T>;
};

test('em Documentos, no celular, "Para você" vem primeiro, e a conta de DPOs é por delegação e tópico', async ({ browser }) => {
	const brasil = await clienteComo(BRASIL);
	const { id, topicos } = ok(await brasil.from('comite').select('id, topicos').eq('sigla', C.sigla).single());
	const delegacoes = ok(await brasil.from('delegacao').select('id').eq('comite_id', id)).length;
	const enviados = ok(await brasil.from('dpo').select('id').eq('comite_id', id).in('status', ['enviado', 'aprovado'])).length;

	const page = await (await browser.newContext(CELULAR)).newPage();
	await entrar(page, BRASIL);
	await page.goto(`/comite/${C.sigla}/documentos`);
	await expect(page.getByRole('region', { name: 'Para você' })).toBeInViewport({ ratio: 1 });
	const dpo = page.getByRole('navigation', { name: 'Atalhos de documentos' }).getByRole('link', { name: /^\s*DPO/ });
	await expect(dpo).toContainText(`${enviados} de ${delegacoes * topicos.length}`);
	expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'sem rolagem lateral').toBeLessThanOrEqual(0);
	await page.context().close();
});

test('no Comitê, cada tópico leva à agenda dele, e os atalhos não repetem o menu', async ({ page }) => {
	await entrar(page, BRASIL);
	await page.goto(`/comite/${C.sigla}`);
	const atalhos = page.getByRole('navigation', { name: 'Atalhos do comitê' });
	await expect(atalhos.getByRole('link', { name: /^\s*Votações/ })).toBeVisible();
	await expect(atalhos.getByRole('link', { name: /^\s*(Sessão|Documentos|Mensagens|Agenda|Blocos|DPO|Cartas|Caderno)/ })).toHaveCount(0);
	await page.getByRole('navigation', { name: 'Ordem do tópico 1' }).getByRole('link', { name: /^Agenda/ }).click();
	await expect(page).toHaveURL(/\/sessao\/agenda\?topico=1$/);
});

test('em Blocos, o da delegação vem primeiro, e redatores e saída ficam em "Opções do bloco"', async ({ page }) => {
	const [brasil, chile] = [await clienteComo(BRASIL), await clienteComo(CHILE)];
	const comite = ok(await brasil.from('comite').select('id').eq('sigla', C.sigla).single()).id;
	const marca = Date.now();
	ok(await chile.rpc('criar_bloco', { p_comite: comite, p_nome: `Do Chile ${marca}` }));
	ok(await brasil.rpc('criar_bloco', { p_comite: comite, p_nome: `Do Brasil ${marca}` }));

	await entrar(page, BRASIL);
	await page.goto(`/comite/${C.sigla}/blocos`);
	const meu = page.getByRole('article').first();
	await expect(meu.getByRole('heading')).toHaveText(`Do Brasil ${marca} Seu bloco`);
	const sair = meu.getByRole('button', { name: 'Sair do bloco' });
	await expect(sair).toBeHidden();
	await meu.getByText('Opções do bloco').click();
	await expect(meu.getByRole('button', { name: 'Mudar: Redatores' })).toBeVisible();
	const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
	expect(violations).toEqual([]);
	await sair.click();
	await expect(page.getByRole('article', { name: `Bloco Do Brasil ${marca}` }).getByText('Seu bloco')).toHaveCount(0);
});
