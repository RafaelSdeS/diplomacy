import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contaDaDelegacao, isolado } from '../scripts/delegacoes.ts';
import { clienteComo, CONTAS, entrar, abrirAcao } from './ajuda.ts';

// Passo 39: a cópia do CSNU-T só deste arquivo (scripts/delegacoes.ts).
const C = isolado('09');

// Passo 95: os blocos moram na aba Comitê.
const BLOCOS = `/comite/${C.sigla}`;
// O nome do bloco muda a cada execução: blocos não se repetem no comitê.
const BLOCO = `Bloco de teste ${Date.now()}`;
const MEMBROS = ['Rússia', 'China', 'Reino Unido', 'França'];

test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'o bloco roda num projeto só');
});

// Passo 69: nenhum documento é mais do bloco (o working paper, o projeto e a resposta à crise são
// da sala, com os testes 63 e 69). O bloco reúne as delegações, e o redator propõe por elas.
test('uma delegação cria um bloco, é a redatora, e as outras entram', async ({ page }) => {
	await entrar(page, C.conta(CONTAS.delegado)); // EUA
	await page.goto(BLOCOS);
	await abrirAcao(page, 'Novo bloco');
	await page.getByLabel('Nome do novo bloco').fill(BLOCO);
	await page.getByRole('button', { name: 'Criar bloco' }).click();
	const bloco = page.getByRole('article', { name: `Bloco ${BLOCO}` });
	await expect(bloco).toContainText('Redator');
	await expect(bloco.getByRole('button', { name: 'Nova resolução de crise' })).toHaveCount(0);

	// As outras delegações entram pela API, como no app.
	const eua = await clienteComo(C.conta(CONTAS.delegado));
	const blocoId = (await eua.from('bloco').select('id').eq('nome', BLOCO).single()).data!.id;
	for (const nome of MEMBROS) {
		const { error } = await (await clienteComo(C.conta(contaDaDelegacao(nome)))).rpc('entrar_bloco', { p_bloco: blocoId });
		expect(error).toBeNull();
	}
	await expect(bloco.getByRole('listitem')).toHaveCount(5, { timeout: 10_000 });
});

for (const tema of ['light', 'dark'] as const) {
	test(`os blocos no Comitê não têm erros de acessibilidade (tema ${tema})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: tema });
		await entrar(page, C.conta(CONTAS.delegado));
		await page.goto(BLOCOS);
		await expect(page.locator('[data-ao-vivo="sim"]')).toBeVisible({ timeout: 10_000 });
		const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
		expect(violations).toEqual([]);
	});
}
