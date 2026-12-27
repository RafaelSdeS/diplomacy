import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { conectarAdmin } from '../scripts/admin.ts';
import { isolado } from '../scripts/delegacoes.ts';
import { CONTAS, clienteComo, entrar } from './ajuda.ts';

// Passo 73: a sala de controle. A mesa abre a sessão pela API e o cartão muda sem recarregar;
// uma nota de crise parada há 11 minutos marca o cartão; o toque abre a Sessão. Cópia do
// TREINO só deste arquivo. A secretaria01 vê todas as cópias: o teste olha só o cartão dela.
const C = isolado('73');
const MESA = C.conta('mesa-treino@exemplo.test');

test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'o comitê de teste é um só');
});

let comite = '';

// Sessão fechada e nenhuma nota na fila, antes e depois.
async function limpar() {
	const mesa = await clienteComo(MESA);
	comite = (await mesa.from('comite').select('id').eq('sigla', C.sigla).single()).data!.id;
	const estado = await mesa.from('estado_sessao').select('sessao_id').eq('comite_id', comite).maybeSingle();
	if (estado.data?.sessao_id) await mesa.rpc('encerrar_sessao', { p_comite: comite });
	const { db } = await conectarAdmin('TESTES_PERMITIR_REMOTO');
	const { error } = await db.from('nota_crise').delete().eq('comite_id', comite);
	if (error) throw new Error(error.message);
	return { mesa, db };
}

test.beforeAll(async ({}, info) => {
	if (info.project.name === 'notebook') await limpar();
});
test.afterAll(async ({}, info) => {
	if (info.project.name === 'notebook') await limpar();
});

const cartao = (page: Page) => page.locator(`[data-sigla="${C.sigla}"]`);
// Passo 84: o comitê muda de grupo. O "Sem sessão aberta" vem recolhido, então conta mesmo escondido.
const noGrupo = (page: Page, nome: RegExp) => page.getByRole('list', { name: nome, includeHidden: true }).locator(`[data-sigla="${C.sigla}"]`);
const aoVivo = (page: Page) => expect(page.locator('[data-ao-vivo="sim"]')).toBeVisible({ timeout: 10_000 });

test('a sessão aberta e a nota parada aparecem no cartão sem recarregar, e o toque abre a sessão', async ({ page }) => {
	const { mesa, db } = await limpar();
	await entrar(page, CONTAS.secretaria);
	await page.goto('/secretaria');
	await aoVivo(page);
	await expect(noGrupo(page, /^Sem sessão aberta/)).toHaveCount(1);

	expect((await mesa.rpc('abrir_sessao', { p_comite: comite })).error).toBeNull();
	await expect(noGrupo(page, /^Em sessão/)).toContainText(/Sessão \d+ ·/);

	// A nota gravada direto no banco, como se esperasse há 11 minutos.
	const brasil = (await db.from('delegacao').select('id').eq('comite_id', comite).eq('nome', 'Brasil').single()).data!.id;
	const nota = await db.from('nota_crise').insert({
		comite_id: comite,
		delegacao_id: brasil,
		tipo: 'nota',
		titulo: 'Corredor humanitário',
		texto: 'O Brasil propõe abrir um corredor humanitário.',
		criado_em: new Date(Date.now() - 11 * 60_000).toISOString()
	});
	expect(nota.error).toBeNull();
	await expect(cartao(page).getByRole('list', { name: `O que está parado no ${C.sigla}` })).toContainText('Nota de crise esperando');
	await expect(noGrupo(page, /^Precisam de ajuda/)).toHaveCount(1);
	await expect(noGrupo(page, /^Em sessão/)).toHaveCount(0);
	await expect(cartao(page)).toContainText('1 nota esperando');

	// Passo 107: a Agora da secretaria diz quantos comitês precisam de ajuda, e quais. Outros testes
	// mudam outros comitês ao mesmo tempo: este só entra na lista se couber nos três primeiros.
	await page.goto('/');
	const secretaria = page.getByRole('article', { name: 'Secretaria' });
	await expect(secretaria.getByText(/comitês? precisa(m)? de ajuda/)).toBeVisible();
	const parados = secretaria.getByRole('list', { name: 'Precisam de ajuda' });
	await expect(parados).toContainText(/esperando há|esgotado|não está na chamada/);
	await expect(parados.getByRole('link', { name: /^Abrir / }).first()).toHaveAttribute('href', /^\/comite\/.+\/sessao$/);
	await secretaria.getByRole('link', { name: 'Abrir a Sala de controle' }).click();

	// O cartão inteiro abre a sessão do comitê (o canto do cartão, longe dos botões).
	await cartao(page).click({ position: { x: 8, y: 8 } });
	await expect(page).toHaveURL(new RegExp(`/comite/${C.sigla}/sessao$`));
});

test('o menu e a Agora levam à sala de controle', async ({ page }) => {
	await entrar(page, CONTAS.secretaria);
	await page.getByRole('link', { name: 'Sala de controle' }).first().click();
	await expect(page.getByRole('heading', { level: 1, name: 'Sala de controle' })).toBeVisible();
});

for (const tema of ['light', 'dark'] as const) {
	test(`a sala de controle não tem erros de acessibilidade (tema ${tema})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: tema });
		await entrar(page, CONTAS.secretaria);
		await page.goto('/secretaria');
		await aoVivo(page);
		await expect(cartao(page)).toBeVisible();
		const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
		expect(violations).toEqual([]);
	});
}
