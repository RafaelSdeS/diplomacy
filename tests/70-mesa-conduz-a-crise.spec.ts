import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contaDoTreino, isolado } from '../scripts/delegacoes.ts';
import { abrirAcao, clienteComo, entrar } from './ajuda.ts';

// Passo 70: a mesa conduz a crise. Ela guarda uma crise pronta no console, abre a sessão e a
// lança com um toque pela presidência; a nota da delegação aparece como etiqueta, que leva à
// fila, e a mesa responde. Sem nenhuma conta de crise. Cópia do TREINO só deste arquivo.
const C = isolado('70');
const MESA = C.conta('mesa-treino@exemplo.test');
const BRASIL = C.conta(contaDoTreino('Brasil'));
const TITULO = `Bloqueio do porto ${Date.now()}`;
// Único a cada execução: as notas das execuções anteriores continuam na fila, respondidas.
const NOTA = `Corredor humanitário ${Date.now()}`;

test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'a crise do comitê de teste é uma só');
});

let comite = '';

// Sem crise ativa, sem preparadas e sem notas esperando de outra execução.
async function limpar() {
	const mesa = await clienteComo(MESA);
	comite = (await mesa.from('comite').select('id').eq('sigla', C.sigla).single()).data!.id;
	const ativas = await mesa.from('incidente_comite').select('incidente:incidente_crise(id, encerrado_em)').eq('comite_id', comite);
	for (const a of ativas.data ?? []) {
		if (a.incidente && !a.incidente.encerrado_em) await mesa.rpc('encerrar_incidente', { p_id: a.incidente.id, p_desfecho: 'fracassou', p_texto: '' });
	}
	await mesa.from('crise_preparada').delete().eq('comite_id', comite);
	const abertas = (await mesa.from('nota_crise').select('id').eq('comite_id', comite).in('status', ['pendente', 'em_analise'])).data ?? [];
	if (abertas.length) await mesa.rpc('responder_notas', { p_ids: abertas.map((n) => n.id), p_status: 'rejeitada', p_resposta: 'Limpeza do teste.' });
	return mesa;
}

test.beforeAll(async ({}, info) => {
	if (info.project.name !== 'notebook') return;
	const mesa = await limpar();
	const estado = await mesa.from('estado_sessao').select('sessao_id').eq('comite_id', comite).maybeSingle();
	if (!estado.data?.sessao_id) await mesa.rpc('abrir_sessao', { p_comite: comite });
	await mesa.rpc('marcar_todas_presentes', { p_comite: comite });
});

test.afterAll(async ({}, info) => {
	if (info.project.name === 'notebook') await limpar();
});

const aoVivo = (page: Page) => expect(page.locator('[data-ao-vivo="sim"]')).toBeVisible({ timeout: 10_000 });

test('a mesa guarda a crise, lança pela presidência e responde a nota que chega', async ({ page }) => {
	await entrar(page, MESA);
	await page.goto(`/crise/${C.sigla}`);
	await abrirAcao(page, 'Lançar uma crise');
	const form = page.getByRole('form', { name: 'Lançar uma crise' });
	await form.getByLabel('Título').fill(TITULO);
	await form.getByLabel('Briefing').fill('Os rebeldes fecharam o porto. O comitê tem 30 minutos para reagir.');
	await form.getByLabel('Prazo (minutos)').fill('30');
	await form.getByRole('button', { name: 'Guardar para depois' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'Crise guardada para depois.' })).toBeVisible();
	await expect(page.getByRole('region', { name: 'Crises preparadas' })).toContainText(TITULO);

	// Na sessão, um toque na presidência (com a confirmação, porque não tem volta).
	await page.goto(`/comite/${C.sigla}/sessao/presidencia`);
	await aoVivo(page);
	await abrirAcao(page, 'Lançar crise');
	await page.getByRole('region', { name: 'Crises preparadas' }).getByRole('listitem').filter({ hasText: TITULO }).getByRole('button', { name: 'Lançar', exact: true }).click();
	await page.getByRole('dialog', { name: `Lançar agora: ${TITULO}?` }).getByRole('button', { name: 'Lançar', exact: true }).click();
	await expect(page.getByRole('article', { name: TITULO })).toBeVisible();
	await expect(page.getByRole('dialog')).toHaveCount(0);

	// A delegação escreve à crise; a etiqueta aparece sem recarregar e leva à fila.
	const brasil = await clienteComo(BRASIL);
	const { error } = await brasil.rpc('enviar_nota', {
		p_id: crypto.randomUUID(),
		p_comite: comite,
		p_tipo: 'nota',
		p_titulo: NOTA,
		p_texto: 'O Brasil propõe abrir um corredor humanitário.'
	});
	expect(error).toBeNull();
	// Passo 107: a contagem também está no menu, em qualquer tela, e cai quando a mesa cuida da nota.
	const noMenu = page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: /^Crise/ });
	await expect(noMenu).toHaveText(/1\s*esperando resposta/, { timeout: 10_000 });
	await page.getByRole('main').getByRole('link', { name: /^Notas de crise esperando/ }).click({ timeout: 10_000 });
	await expect(page).toHaveURL(new RegExp(`/crise/${C.sigla}$`));

	await page.getByRole('region', { name: 'Notas', exact: true }).getByRole('button', { name: new RegExp(NOTA) }).click();
	await page.getByRole('region', { name: 'Nota aberta' }).getByRole('button', { name: 'Assumir esta nota' }).click();
	await expect(page.getByRole('status')).toHaveText('Nota assumida.');
	await page.getByLabel('Resposta', { exact: true }).fill('O corredor está aberto por 10 minutos.');
	await page.getByRole('button', { name: 'Aprovar' }).click();
	await expect(page.getByRole('status')).toHaveText('Nota respondida.');
	await expect(noMenu).toHaveText(/^\s*Crise\s*$/, { timeout: 10_000 });
});

for (const tema of ['light', 'dark'] as const) {
	test(`o lançamento com crises preparadas não tem erros de acessibilidade (tema ${tema})`, async ({ page }) => {
		const mesa = await clienteComo(MESA);
		await mesa.from('crise_preparada').insert({ comite_id: comite, titulo: `Preparada ${tema}`, texto: 'Texto.', minutos: 10 });
		await page.emulateMedia({ colorScheme: tema });
		await entrar(page, MESA);
		await page.goto(`/crise/${C.sigla}`);
		await abrirAcao(page, 'Lançar uma crise');
		await expect(page.getByRole('region', { name: 'Crises preparadas' })).toContainText(`Preparada ${tema}`);
		const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
		expect(violations).toEqual([]);
		await mesa.from('crise_preparada').delete().eq('comite_id', comite);
	});
}
