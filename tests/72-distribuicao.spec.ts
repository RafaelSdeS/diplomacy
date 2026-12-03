import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { clienteComo, CONTAS, entrar } from './ajuda.ts';

// Passo 72: a secretaria importa o CSV do Forms com três opções por pessoa, distribui por sorteio
// e por ordem de inscrição, troca uma linha e cria os convites. O comitê é novo a cada execução
// (Brasil em dupla, Chile, Peru e México, sem ninguém), e as sobras de uma execução que falhou
// saem antes.
const SIGLA = `T72-${Date.now().toString(36).toUpperCase()}`;
const email = (n: number) => `p${n}-72@exemplo.test`;
const linha = (n: number, hora: string, opcoes: string) => `03/12/2026 10:${hora}:00,P${n},${email(n)},${SIGLA},${opcoes}`;
const CSV = [
	'Carimbo de data/hora,Nome,Endereço de e-mail,Comitê,1ª opção de país,2ª opção de país,3ª opção de país',
	linha(2, '01', 'Brasil,Chile,Peru'),
	linha(3, '00', 'brasil,chile,peru'),
	linha(4, '02', 'Brasil,Peru,Chile'),
	linha(5, '03', 'Peru,Brasil,Chile'),
	linha(6, '04', 'Chile,Peru,Brasil'),
	linha(7, '05', 'Brasil,Chile,Atlântida')
].join('\n');

test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'cria convites num comitê do evento: roda num projeto só');
});

let comite = '';

async function limpar() {
	const secretaria = await clienteComo(CONTAS.secretaria);
	for (const c of (await secretaria.from('comite').select('id').like('sigla', 'T72-%')).data ?? []) {
		await secretaria.from('convite').delete().eq('comite_id', c.id);
		await secretaria.rpc('apagar_comite', { p_id: c.id });
	}
	return secretaria;
}

test.beforeAll(async ({}, info) => {
	if (info.project.name !== 'notebook') return;
	const secretaria = await limpar();
	const evento = (await secretaria.from('comite').select('evento_id').eq('sigla', 'CSNU-T').single()).data!.evento_id;
	comite = (
		await secretaria.from('comite').insert({ evento_id: evento, sigla: SIGLA, nome: 'Distribuição (teste)', nome_oficial: 'The Test Committee' }).select('id').single()
	).data!.id;
	const { error } = await secretaria.from('delegacao').insert([
		{ comite_id: comite, nome: 'Brasil', nome_oficial: 'Federative Republic of Brazil', bandeira: 'br', vagas: 2 },
		{ comite_id: comite, nome: 'Chile', nome_oficial: 'Republic of Chile', bandeira: 'cl', vagas: 1 },
		{ comite_id: comite, nome: 'Peru', nome_oficial: 'Republic of Peru', bandeira: 'pe', vagas: 1 },
		{ comite_id: comite, nome: 'México', nome_oficial: 'United Mexican States', bandeira: 'mx', vagas: 1 }
	]);
	expect(error).toBeNull();
});
test.afterAll(async ({}, info) => {
	if (info.project.name === 'notebook') await limpar();
});

async function importar(page: Page, novas: string) {
	await entrar(page, CONTAS.secretaria);
	await page.goto('/secretaria/importar');
	await page.getByLabel('Arquivo CSV').setInputFiles({ name: 'inscricoes.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) });
	await expect(page.getByRole('region', { name: 'Distribuir' })).toContainText(novas);
}

const tabela = (page: Page) => page.getByRole('table', { name: 'Distribuição dos países' });
const pessoa = (page: Page, n: number) => tabela(page).getByRole('row').filter({ hasText: email(n) });

test('a secretaria distribui os países pelas opções, troca uma linha e cria os convites', async ({ page }) => {
	await importar(page, '6 pessoas escolheram países pelas opções.');
	await expect(page.getByRole('list', { name: 'Avisos' })).toContainText(`Linha 7: 3ª opção ignorada, sem par em ${SIGLA}: "Atlântida"`);

	// Por sorteio: cinco recebem país, uma fica na espera, e dá para sortear de novo.
	const distribuir = page.getByRole('region', { name: 'Distribuir' });
	await distribuir.getByRole('radio', { name: 'Sorteio' }).check();
	await distribuir.getByRole('button', { name: 'Distribuir' }).click();
	await expect(tabela(page).getByRole('row')).toHaveCount(7);
	await distribuir.getByRole('button', { name: 'Sortear de novo' }).click();
	await expect(page.getByText(/de 6 com a 1ª opção/)).toBeVisible();
	await expect(tabela(page).getByRole('cell', { name: 'lista de espera', exact: true })).toHaveCount(1);

	// Pela ordem de inscrição: o resultado é sempre o mesmo.
	await distribuir.getByRole('radio', { name: 'Ordem de inscrição' }).check();
	await distribuir.getByRole('button', { name: 'Distribuir' }).click();
	await expect(page.getByText('2 de 6 com a 1ª opção, 1 com a 2ª, 1 com a 3ª, 1 fora das opções, 1 na lista de espera.')).toBeVisible();
	await expect(pessoa(page, 3)).toContainText('Brasil1ª opção');
	await expect(pessoa(page, 2)).toContainText('Brasil1ª opção');
	await expect(pessoa(page, 6)).toContainText('Méxicofora das opções');

	// A troca à mão: o Peru está com P4, então os dois trocam.
	await pessoa(page, 6).getByRole('button', { name: 'Trocar o país de P6' }).click();
	const troca = page.getByRole('dialog', { name: 'Trocar o país de P6' });
	await troca.getByRole('radio', { name: /^Peru.*troca com P4/ }).check();
	await troca.getByRole('button', { name: 'Trocar', exact: true }).click();
	await expect(pessoa(page, 6)).toContainText('Peru2ª opção');
	await expect(pessoa(page, 4)).toContainText('Méxicofora das opções');

	// Os convites: cinco, e a espera fica de fora.
	await page.getByRole('button', { name: 'Criar 5 convites' }).click();
	await expect(page.getByRole('status')).toHaveText(`5 convites criados. Na lista de espera, sem convite: P7 (${email(7)}, ${SIGLA}).`);
	const secretaria = await clienteComo(CONTAS.secretaria);
	const paises = new Map((await secretaria.from('delegacao').select('id, nome').eq('comite_id', comite)).data!.map((d) => [d.id, d.nome]));
	const criados = (await secretaria.from('convite').select('email, delegacao_id').eq('comite_id', comite).order('email')).data!;
	expect(criados.map((c) => `${c.email}:${paises.get(c.delegacao_id!)}`)).toEqual([
		`${email(2)}:Brasil`,
		`${email(3)}:Brasil`,
		`${email(4)}:México`,
		`${email(5)}:Chile`,
		`${email(6)}:Peru`
	]);

	// No "Novo convite", o Brasil (dupla, com os dois convites) vem sem vaga.
	await page.goto('/secretaria/participantes');
	await page.getByRole('button', { name: 'Novo convite' }).click();
	const novo = page.getByRole('dialog', { name: 'Novo convite' });
	await novo.getByLabel('Comitê').selectOption({ label: `${SIGLA} · Distribuição (teste)` });
	await novo.getByRole('button', { name: 'Escolher: Delegação' }).click();
	await expect(page.getByRole('dialog', { name: 'Delegação' }).getByRole('radio', { name: /^Brasil/ })).toBeDisabled();
});

for (const tema of ['light', 'dark'] as const) {
	test(`a distribuição não tem erros de acessibilidade (tema ${tema})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: tema });
		// A mesma planilha de novo: só a P7, que ficou na espera, é nova; os países já estão ocupados.
		await importar(page, '1 pessoa escolheu países pelas opções.');
		await expect(page.getByRole('list', { name: 'Linhas com problema' })).toContainText(`já convidado: ${email(2)}`);
		await page.getByRole('region', { name: 'Distribuir' }).getByRole('button', { name: 'Distribuir' }).click();
		await expect(tabela(page)).toBeVisible();
		const axe = () => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
		expect((await axe()).violations).toEqual([]);
		await pessoa(page, 7).getByRole('button', { name: 'Trocar o país de P7' }).click();
		await expect(page.getByRole('dialog', { name: 'Trocar o país de P7' })).toBeVisible();
		expect((await axe()).violations).toEqual([]);
	});
}
