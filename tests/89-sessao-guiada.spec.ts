import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Passo 89: a sessão guiada da apresentação, da chamada à ata, sem conta e sem o banco.
test.beforeEach(({}, info) => {
	test.skip(info.project.name === 'telao', 'uma página da apresentação, não o telão');
});

test('uma sessão inteira, só com o teclado: o que a pessoa faz aparece no telão e na ata', async ({ page }) => {
	const pedidos: string[] = [];
	page.on('request', (r) => /\/(rest|auth|realtime|functions)\/v1\//.test(r.url()) && pedidos.push(r.url()));
	// Sem a transição de cor dos botões, que o axe mediria pela metade.
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/conheca/sessao');
	const aparelho = page.locator('.guia-aparelho');
	const telao = page.locator('.conheca-telao');
	const apertar = async (nome: string | RegExp) => {
		await aparelho.getByRole('button', { name: nome }).focus();
		await page.keyboard.press('Enter');
	};
	// O foco vai ao título da etapa, que o leitor de tela lê; e nenhuma etapa tem erro de acessibilidade.
	const etapa = async (nome: string) => {
		await expect(page.getByRole('heading', { level: 2, name: nome })).toBeFocused();
		expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
	};

	await expect(aparelho.getByRole('button', { name: 'Pular' })).toBeVisible();
	for (const pais of ['Equador', 'Moçambique', 'Noruega']) await apertar(pais);
	await expect(telao).toContainText('6/6');
	await apertar('Seguir: A placa');

	await etapa('A placa');
	await apertar('Levantar placa');
	await expect(telao.getByRole('listitem').filter({ hasText: 'Moçambique' })).toBeVisible();
	await apertar('Seguir: A palavra');

	await etapa('A palavra');
	await apertar('Dar a palavra a Moçambique');
	await expect(telao.locator('.conheca-telao-nome')).toContainText('Moçambique');
	// O botão usado saiu da tela: o foco passa ao de seguir.
	await expect(aparelho.getByRole('button', { name: 'Seguir: A moção' })).toBeFocused();
	await page.keyboard.press('Enter');

	await etapa('A moção');
	await apertar('Votar');
	await expect(telao).toContainText('Aprovada');
	await apertar('Seguir: A crise');

	await etapa('A crise');
	await apertar('Lançar crise');
	await expect(telao).toContainText('Barragem rompida na fronteira');
	await apertar('Seguir: A nota');

	await etapa('A nota');
	await apertar('Enviar à crise');
	await expect(aparelho.getByText('Na fila', { exact: true })).toBeVisible();
	await expect(aparelho.getByText('A mesa respondeu')).toBeVisible();
	await apertar('Seguir: O texto');

	await etapa('O texto');
	await apertar('Contra');
	await expect(aparelho.getByText('A Noruega não aceitou a proposta')).toBeVisible();
	await apertar('Seguir: A votação');

	await etapa('A votação');
	await apertar('Contra');
	await expect(telao.getByRole('listitem').filter({ hasText: 'Moçambique' })).toContainText('Contra');
	await apertar('Seguir: A ata');

	await etapa('A ata');
	const ata = page.getByRole('article', { name: 'Ata da sessão' });
	await expect(ata).toContainText('6 de 6 presentes');
	await expect(ata).toContainText('Moção de informal-informal: 10 minutos · Aceito');
	await expect(ata).toContainText('recusada');
	await expect(ata.getByRole('list', { name: 'Contra (1)' })).toContainText('Moçambique');
	await expect(aparelho.getByRole('link', { name: 'Combinar uma sessão de teste' })).toHaveAttribute('href', /^mailto:/);
	expect(pedidos).toEqual([]);
});

test('dá para ir direto a qualquer etapa, voltar e recomeçar; a sala resolve o que ficou para trás', async ({ page }) => {
	await page.goto('/conheca');
	await page.getByRole('link', { name: 'Ver uma sessão inteira' }).first().click();
	await expect(page).toHaveURL(/\/conheca\/sessao$/);
	const etapas = page.getByRole('navigation', { name: 'Etapas da sessão' });
	await etapas.getByRole('button', { name: 'A ata' }).click();
	await expect(page.getByRole('article', { name: 'Ata da sessão' })).toContainText('aceita');
	await expect(page.getByRole('list', { name: 'A favor (5)' })).toContainText('Moçambique');

	await etapas.getByRole('button', { name: 'A votação' }).click();
	await expect(page.getByText('Voto da sua delegação: A favor')).toBeVisible();
	await etapas.getByRole('button', { name: 'A ata' }).click();
	await page.getByRole('button', { name: 'Recomeçar' }).click();
	await expect(page.getByRole('heading', { level: 2, name: 'A chamada' })).toBeFocused();
	await expect(page.locator('.conheca-telao')).toContainText('3/6');
});
