import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contaDoTreino, isolado } from '../scripts/delegacoes.ts';
import { adotarAgenda, clienteComo, comiteEmDebate, entrar, reabrirTopicoDaSala } from './ajuda.ts';

// Passo 97: na lista ao lado do texto, a proposta mostra só o que muda, recebe a posição num toque, diz se
// é nova e fica em destaque com o mouse na cláusula; o rascunho não se perde e o texto abre na cláusula em
// foco. Passo 98: quem propôs retira a própria proposta.
const C = isolado('97');
const MESA = C.conta('mesa-treino@exemplo.test');
const PARAGUAI = C.conta(contaDoTreino('Paraguai'));
const CHILE = C.conta(contaDoTreino('Chile'));
let comite = '';
let wp = '';
let clausulas: { id: string; texto: string }[] = [];

test.describe.configure({ mode: 'serial' });
test.use({ viewport: { width: 1366, height: 768 } });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'o tópico do comitê de teste é um só');
});
const ok = <T>(r: { data: T; error: { message: string } | null }) => {
	expect(r.error?.message ?? null).toBeNull();
	return r.data as NonNullable<T>;
};
const clausula = (n: number) => clausulas.find((c) => c.texto.includes(`cláusula ${n},`))!;
const lista = (page: Page) => page.getByRole('region', { name: /^Propostas abertas/ });
const naLista = (page: Page, texto: RegExp) => lista(page).getByRole('listitem').filter({ hasText: texto });
const noTexto = (page: Page, n: number) => page.getByRole('article', { name: 'Texto do documento' }).getByRole('button', { name: new RegExp(`cláusula ${n},`) });
const abrirSala = async (page: Page) => {
	await page.goto(`/documento/${wp}/sala`);
	await expect(lista(page)).toBeVisible();
};

test.beforeAll(async ({}, info) => {
	if (info.project.name !== 'notebook') return;
	({ comite } = await comiteEmDebate(MESA, C.sigla, CHILE));
	const mesa = await clienteComo(MESA);
	await adotarAgenda(MESA, C.sigla, 1);
	await reabrirTopicoDaSala(C.sigla, 1);
	wp = ok(await mesa.from('documento').select('id, ponto_pauta(ordem)').eq('comite_id', comite).eq('tipo', 'working_paper').eq('topico', 1)).sort(
		(a, b) => a.ponto_pauta!.ordem - b.ponto_pauta!.ordem
	)[0].id;
	ok(await mesa.rpc('focar_clausula', { p_documento: wp, p_clausula: null as unknown as string }));
	// Um texto maior que a tela, e quatro propostas do Paraguai (com quatro, a lista ganha os filtros).
	const paraguai = await clienteComo(PARAGUAI);
	for (let i = 1; i <= 10; i++) {
		const p_texto = `Decide, na cláusula ${i}, ${'que os Estados compartilhem os dados dos rios que atravessam as suas fronteiras, '.repeat(3)}sem demora`;
		const id = ok(await paraguai.rpc('propor_no_documento', { p_documento: wp, p_acao: 'incluir', p_texto, p_tipo: 'operativa' }));
		ok(await mesa.rpc('decidir_proposta', { p_proposta: id, p_aceitar: true }));
	}
	clausulas = ok(await paraguai.from('clausula').select('id, texto').eq('documento_id', wp));
	for (const n of [1, 2, 3, 10])
		ok(
			await paraguai.rpc('propor_no_documento', {
				p_documento: wp,
				p_acao: 'alterar',
				p_clausula: clausula(n).id,
				p_texto: clausula(n).texto.replace('sem demora', `com urgência ${n}`)
			})
		);
});

test('a lista mostra só o que muda, recebe a posição num toque e leva à próxima sem posição', async ({ page }) => {
	await entrar(page, CHILE);
	await abrirSala(page);
	// O que sai e o que entra, mesmo no fim de uma cláusula comprida; quem ouve recebe a frase inteira.
	const primeira = naLista(page, /com urgência 1(?!0)/);
	await expect(primeira.locator('del')).toHaveText('sem demora');
	await expect(primeira.locator('ins')).toHaveText('com urgência 1');
	await expect(primeira.locator('ins')).toBeInViewport();
	await expect(primeira.getByRole('button', { name: /^Operativa 1 Mudar para: "Decide, na cláusula 1, .* com urgência 1"/ })).toBeVisible();
	// Na primeira visita nada é "novo".
	await expect(lista(page).getByText('Nova', { exact: true })).toHaveCount(0);

	// Marcada no filtro, a linha fica onde está: o segundo clique não cai na de baixo.
	await lista(page).getByRole('button', { name: /^Sem a sua posição/ }).click();
	await primeira.getByRole('button', { name: 'Apoio' }).click();
	await expect(primeira.getByRole('button', { name: 'Apoio' })).toHaveAttribute('aria-pressed', 'true');
	await expect(primeira).not.toContainText('falta a sua posição');
	await expect(lista(page).getByRole('button', { name: /^Sem a sua posição/ })).toContainText('3');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await lista(page).getByRole('button', { name: /^Sem a sua posição/ }).click();
	await expect(primeira).toHaveCount(0);

	// No painel, da cláusula 2 à 3 e à 10, sem fechar.
	await noTexto(page, 2).click();
	const painel = page.getByRole('dialog');
	const proxima = painel.getByRole('button', { name: 'Próxima sem a sua posição' });
	for (const n of [2, 3, 10]) {
		await expect(painel.getByRole('heading', { level: 3 })).toHaveText(`Operativa ${n}`);
		await expect(painel.locator('ins')).toHaveText(`com urgência ${n}`);
		await painel.getByRole('button', { name: 'Ressalva' }).click();
		await expect(painel.getByRole('button', { name: 'Ressalva' })).toHaveAttribute('aria-pressed', 'true');
		if (n !== 10) await proxima.click();
	}
	await expect(proxima).toHaveCount(0);
	// Só quem propôs retira.
	await expect(painel.getByRole('button', { name: /^Retirar a proposta/ })).toHaveCount(0);
});

test('o mouse na cláusula destaca as propostas dela, e a que chega com a tela aberta é nova', async ({ page }) => {
	await entrar(page, CHILE);
	await abrirSala(page);
	const realce = page.locator('.proposta-aberta--realce');
	await noTexto(page, 2).hover();
	await expect(realce).toHaveCount(1);
	await expect(realce).toContainText('com urgência 2');
	const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
	expect(violations).toEqual([]);
	await page.mouse.move(5, 5);
	await expect(realce).toHaveCount(0);

	const texto = `Recomenda um fundo ${Date.now()}`;
	ok(await (await clienteComo(PARAGUAI)).rpc('propor_no_documento', { p_documento: wp, p_acao: 'incluir', p_texto: texto, p_tipo: 'operativa' }));
	await expect(naLista(page, new RegExp(texto)).getByText('Nova', { exact: true })).toBeVisible();
	await expect(lista(page).getByText('Nova', { exact: true })).toHaveCount(1);
	await page.reload();
	await expect(naLista(page, new RegExp(texto))).toBeVisible();
	await expect(lista(page).getByText('Nova', { exact: true })).toHaveCount(0);
});

test('o texto abre na cláusula em foco; se ela muda com a tela aberta, um botão leva até ela', async ({ page }) => {
	const mesa = await clienteComo(MESA);
	await entrar(page, CHILE);
	await abrirSala(page);
	const ir = page.getByRole('button', { name: 'Ir para a cláusula em foco' });
	await expect(ir).toHaveCount(0);
	ok(await mesa.rpc('focar_clausula', { p_documento: wp, p_clausula: clausula(10).id }));
	await expect(ir).toBeInViewport({ ratio: 1 });
	expect(await page.evaluate(() => scrollY), 'a tela não pula sozinha').toBe(0);
	await ir.click();
	await expect(noTexto(page, 10)).toBeInViewport({ ratio: 1 });
	await expect(noTexto(page, 10)).toBeFocused();
	await expect(ir).toHaveCount(0);

	// Mesmo quando a letra do documento demora e o texto cresce depois de aberto.
	await page.route(/\.woff2/, async (r) => {
		await new Promise((f) => setTimeout(f, 700));
		await r.continue();
	});
	await page.goto(`/comite/${C.sigla}/documentos`);
	await abrirSala(page);
	await page.evaluate(() => document.fonts.ready);
	await expect(noTexto(page, 10)).toBeInViewport({ ratio: 1 });
	ok(await mesa.rpc('focar_clausula', { p_documento: wp, p_clausula: null as unknown as string }));
});

test('o rascunho da proposta não se perde, e quem propôs retira a própria proposta', async ({ page }) => {
	await entrar(page, PARAGUAI);
	await abrirSala(page);
	const painel = page.getByRole('dialog');
	const campo = painel.getByRole('textbox', { name: 'Texto novo' });
	const mudar = async () => {
		await noTexto(page, 1).click();
		await painel.getByRole('button', { name: 'Mudar o texto' }).click();
	};
	await mudar();
	await expect(painel.getByRole('button', { name: 'Descartar o rascunho' })).toHaveCount(0);
	await campo.fill('Um texto pela metade');
	await expect(painel.getByText('Rascunho guardado neste aparelho.')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(painel).toHaveCount(0);
	await page.reload();
	await mudar();
	await expect(campo).toHaveValue('Um texto pela metade');
	await painel.getByRole('button', { name: 'Descartar o rascunho' }).click();
	await expect(campo).toHaveValue(clausula(1).texto);

	// Feita, a proposta leva o rascunho; retirada, sai da lista e fica no histórico.
	await campo.fill('Um texto com engano');
	await painel.getByRole('button', { name: 'Propor', exact: true }).click();
	await expect(painel.getByRole('status')).toContainText('Proposta feita');
	await painel.getByRole('button', { name: 'Mudar o texto' }).click();
	await expect(campo).toHaveValue(clausula(1).texto);
	await painel.getByRole('button', { name: 'Voltar' }).click();
	await painel.getByRole('button', { name: /^Retirar a proposta: .*engano/ }).click();
	await page.getByRole('dialog', { name: 'Retirar a sua proposta?' }).getByRole('button', { name: 'Retirar a proposta' }).click();
	await expect(painel.getByRole('status')).toHaveText('Proposta retirada.');
	await page.keyboard.press('Escape');
	await expect(naLista(page, /engano/)).toHaveCount(0);
	await page.getByText(/^Decididas \(\d+\)$/).click();
	await expect(page.getByRole('listitem').filter({ hasText: 'Um texto com engano' })).toContainText('retirada');
});

test('na agenda, a posição também se marca na lista, e quem propôs retira', async ({ page, browser }) => {
	const paraguai = await clienteComo(PARAGUAI);
	const agenda = ok(await paraguai.from('proposta_agenda').select('id, pontos:ponto_pauta(id, texto)').eq('comite_id', comite).eq('topico', 1).eq('adotada', true).single());
	const marca = `e prazos ${Date.now()}`;
	ok(await paraguai.rpc('propor_alteracao_agenda', { p_proposta: agenda.id, p_acao: 'alterar', p_ponto: agenda.pontos[0].id, p_texto: `${agenda.pontos[0].texto} ${marca}` }));
	await entrar(page, CHILE);
	await page.goto(`/comite/${C.sigla}/sessao/agenda?topico=1`);
	const linha = naLista(page, new RegExp(marca));
	await expect(linha.locator('ins')).toContainText(marca);
	await expect(linha.locator('del')).toHaveCount(0);
	await linha.getByRole('button', { name: 'Contra' }).click();
	await expect(linha.getByRole('button', { name: 'Contra' })).toHaveAttribute('aria-pressed', 'true');

	const dona = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
	await entrar(dona, PARAGUAI);
	await dona.goto(`/comite/${C.sigla}/sessao/agenda?topico=1`);
	await naLista(dona, new RegExp(marca)).getByRole('button', { name: new RegExp(marca) }).first().click();
	await dona.getByRole('dialog').getByRole('button', { name: new RegExp(`^Retirar a proposta: .*${marca}`) }).click();
	await dona.getByRole('dialog', { name: 'Retirar a sua proposta?' }).getByRole('button', { name: 'Retirar a proposta' }).click();
	await expect(dona.getByRole('status')).toHaveText('Proposta retirada.');
	// Some da lista de quem está com a tela aberta.
	await expect(linha).toHaveCount(0);
	await dona.context().close();
});
