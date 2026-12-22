import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { conectarAdmin, criarContas } from '../scripts/admin.ts';
import { clienteComo, CONTAS, entrar, irPeloMenu } from './ajuda.ts';

// Passo 71: a secretaria monta um comitê pela tela (tópicos, países do catálogo, um em dupla,
// outra delegação e a mesa), a mesa convidada o vê, e a secretaria o apaga no fim. O comitê é
// novo a cada execução; as sobras de uma execução que falhou saem antes.
const SIGLA = `T71-${Date.now().toString(36).toUpperCase()}`;
const MESA = 'mesa-71@exemplo.test';

test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'monta e apaga um comitê do evento: roda num projeto só');
});

async function limpar() {
	const secretaria = await clienteComo(CONTAS.secretaria);
	const sobras = (await secretaria.from('comite').select('id').like('sigla', 'T71-%')).data ?? [];
	for (const c of sobras) {
		await secretaria.from('participacao').delete().eq('comite_id', c.id);
		await secretaria.from('convite').delete().eq('comite_id', c.id);
		await secretaria.rpc('apagar_comite', { p_id: c.id });
	}
}

test.beforeAll(async ({}, info) => {
	if (info.project.name !== 'notebook') return;
	await criarContas((await conectarAdmin('TESTES_PERMITIR_REMOTO')).db, [{ email: MESA, nome: 'Mesa do 71' }]);
	await limpar();
});
test.afterAll(async ({}, info) => {
	if (info.project.name === 'notebook') await limpar();
});

const linhaDoComite = (page: Page) => page.getByRole('main').getByRole('button', { name: new RegExp(`^${SIGLA} ·`) });
// Passo 84: a linha abre o painel do comitê, com a mesa, as ações e os países.
const painelDoComite = (page: Page) => page.getByRole('dialog', { name: `${SIGLA} · Comitê de teste`, exact: true });

test('a secretaria monta um comitê, a mesa convidada o vê, e ele sai no fim', async ({ page, browser }) => {
	await entrar(page, CONTAS.secretaria);
	await irPeloMenu(page, 'Comitês');
	await expect(page.getByRole('heading', { level: 1, name: 'Comitês' })).toBeVisible();

	// O comitê, com dois tópicos.
	await page.getByRole('button', { name: 'Novo comitê' }).click();
	const form = page.getByRole('form', { name: 'Novo comitê' });
	await form.getByLabel('Sigla').fill(SIGLA);
	await form.getByLabel('Nome', { exact: true }).fill('Comitê de teste');
	await form.getByLabel('Nome oficial, a linha das resoluções').fill('The Test Committee');
	await form.getByRole('button', { name: 'Acrescentar tópico' }).click();
	await form.getByRole('textbox', { name: 'Tópico 1', exact: true }).fill('Água');
	await form.getByRole('button', { name: 'Acrescentar tópico' }).click();
	await form.getByRole('textbox', { name: 'Tópico 2', exact: true }).fill('Energia');
	await form.getByRole('button', { name: 'Criar comitê' }).click();
	await expect(page.getByRole('status')).toHaveText(`${SIGLA} criado. Agora, os países e a mesa.`);
	await expect(linhaDoComite(page)).toContainText('sem países');
	await expect(linhaDoComite(page)).toContainText('sem mesa');

	// Três países pelo catálogo (a busca ignora acentos e acha pelo nome oficial).
	await linhaDoComite(page).click();
	const painel = painelDoComite(page);
	const paises = painel.getByRole('list', { name: 'Países' }).getByRole('listitem');
	await expect(painel).toContainText('2 tópicos');
	await painel.getByRole('button', { name: 'Adicionar países' }).click();
	const catalogo = page.getByRole('dialog', { name: `Adicionar países ao ${SIGLA}` });
	await catalogo.getByLabel('Filtrar').fill('cote');
	await catalogo.getByRole('checkbox', { name: 'Costa do Marfim' }).check();
	await catalogo.getByLabel('Filtrar').fill('brasil');
	await catalogo.getByRole('checkbox', { name: 'Brasil' }).check();
	await catalogo.getByLabel('Filtrar').fill('japao');
	await catalogo.getByRole('checkbox', { name: 'Japão' }).check();
	await catalogo.getByRole('button', { name: 'Adicionar 3 países' }).click();
	await expect(catalogo).toBeHidden();
	await expect(paises).toHaveCount(3);

	// O Brasil em dupla; no catálogo, ele vem desabilitado.
	await painel.getByRole('checkbox', { name: 'Dupla: Brasil' }).check();
	await expect(painel).toContainText('3 países, 4 vagas');
	await painel.getByRole('button', { name: 'Adicionar países' }).click();
	await expect(catalogo.getByRole('checkbox', { name: /^Brasil/ })).toBeDisabled();
	await catalogo.press('Escape');

	// Outra delegação, sem bandeira; e o Japão sai.
	await painel.getByRole('button', { name: 'Outra delegação' }).click();
	const outra = page.getByRole('dialog', { name: `Outra delegação no ${SIGLA}` });
	await outra.getByLabel('Nome', { exact: true }).fill('Cruz Vermelha');
	await outra.getByLabel('Nome oficial').fill('International Committee of the Red Cross');
	await outra.getByRole('button', { name: 'Adicionar a delegação' }).click();
	await expect(paises).toHaveCount(4);
	await paises.filter({ hasText: 'Japão' }).getByRole('button', { name: 'Remover' }).click();
	await page.getByRole('dialog', { name: `Remover Japão do ${SIGLA}?` }).getByRole('button', { name: 'Remover' }).click();
	await expect(paises).toHaveCount(3);

	// A mesa: a conta já existe, então recebe o papel na hora.
	await painel.getByRole('button', { name: `Convidar para a mesa do ${SIGLA}` }).click();
	const convite = page.getByRole('dialog', { name: `Convidar para a mesa do ${SIGLA}` });
	await convite.getByLabel('Nome').fill('Mesa do 71');
	await convite.getByLabel('E-mail').fill(MESA);
	await convite.getByRole('button', { name: 'Convidar', exact: true }).click();
	await expect(painel.getByRole('status')).toContainText(`Convite para a mesa do ${SIGLA} criado`);
	await expect(painel.getByRole('button', { name: 'Apagar' })).toHaveCount(0);
	await painel.press('Escape');
	await expect(linhaDoComite(page)).toContainText('Mesa: Mesa do 71');
	await expect(linhaDoComite(page)).not.toContainText('sem mesa');

	// A mesa convidada vê o comitê, com os tópicos e os países.
	const outraAba = await (await browser.newContext()).newPage();
	await entrar(outraAba, MESA);
	await outraAba.goto(`/comite/${SIGLA}`);
	await expect(outraAba.getByRole('main')).toContainText('Água');
	await expect(outraAba.getByRole('main')).toContainText('Cruz Vermelha');
	await outraAba.context().close();

	// Para apagar: tirar o acesso e o convite (em Participantes), e o comitê sai.
	await irPeloMenu(page, 'Participantes');
	await page.getByLabel('Filtrar por comitê').selectOption({ label: SIGLA });
	await page.getByRole('region', { name: /^Com acesso/ }).getByRole('button', { name: /^Remover o acesso de Mesa do 71/ }).click();
	await page.getByRole('dialog', { name: /^Remover o acesso de Mesa do 71/ }).getByRole('button', { name: 'Remover', exact: true }).click();
	await page.getByRole('button', { name: `Remover o convite de ${MESA}` }).click();
	await expect(page.getByRole('region', { name: /^Convites/ })).toContainText('Nenhum convite neste filtro.');
	await irPeloMenu(page, 'Comitês');
	await linhaDoComite(page).click();
	await painel.getByRole('button', { name: 'Apagar' }).click();
	await page.getByRole('dialog', { name: `Apagar o comitê ${SIGLA}?` }).getByRole('button', { name: 'Apagar' }).click();
	await expect(page.getByRole('status')).toHaveText(`${SIGLA} apagado.`);
	await expect(linhaDoComite(page)).toHaveCount(0);
});

for (const tema of ['light', 'dark'] as const) {
	test(`a tela dos comitês não tem erros de acessibilidade (tema ${tema})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: tema });
		await entrar(page, CONTAS.secretaria);
		await page.goto('/secretaria/comites');
		await expect(page.getByRole('heading', { level: 1, name: 'Comitês' })).toBeVisible();
		const axe = () => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
		expect((await axe()).violations).toEqual([]);
		await page.getByRole('main').getByRole('button', { name: /^CE-T ·/ }).click();
		const painel = page.getByRole('dialog', { name: /^CE-T ·/ });
		await expect(painel).toBeVisible();
		expect((await axe()).violations).toEqual([]);
		await painel.getByRole('button', { name: 'Adicionar países' }).click();
		await expect(page.getByRole('dialog', { name: /^Adicionar países ao / })).toBeVisible();
		expect((await axe()).violations).toEqual([]);
	});
}
