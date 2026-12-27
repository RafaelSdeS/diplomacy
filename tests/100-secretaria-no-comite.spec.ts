import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { isolado } from '../scripts/delegacoes.ts';
import { clienteComo, entrar } from './ajuda.ts';

// Passo 100: a secretaria acompanha um comitê sem os botões da mesa e, se faltar alguém, entra na
// mesa dele e a deixa, sem sair do app. Cópia do TREINO e uma conta de secretaria só deste arquivo.
const C = isolado('100');
const SECRETARIA = C.conta('secretaria@exemplo.test');
const MESA = C.conta('mesa-treino@exemplo.test');
const SESSAO = `/comite/${C.sigla}/sessao`;

test.describe.configure({ mode: 'serial' });
test.beforeEach(async ({}, info) => {
	test.skip(info.project.name !== 'notebook', 'o comitê de teste é um só');
	// Sem sessão aberta e fora da mesa, mesmo depois de uma execução que parou no meio.
	const mesa = await clienteComo(MESA);
	const comite = (await mesa.from('comite').select('id').eq('sigla', C.sigla).single()).data!.id;
	const estado = await mesa.from('estado_sessao').select('sessao_id').eq('comite_id', comite).maybeSingle();
	if (estado.data?.sessao_id) await mesa.rpc('encerrar_sessao', { p_comite: comite });
	const secretaria = await clienteComo(SECRETARIA);
	const eu = (await secretaria.auth.getUser()).data.user!.id;
	expect((await secretaria.from('participacao').delete().match({ pessoa_id: eu, comite_id: comite, papel: 'mesa' })).error).toBeNull();
});

test('a secretaria acompanha, atua como mesa, abre a sessão, deixa a mesa e continua no app', async ({ page }) => {
	await entrar(page, SECRETARIA);
	await page.goto(SESSAO);
	const menu = page.getByRole('navigation', { name: 'Principal' });
	const main = page.getByRole('main');

	// Acompanha: o menu tem as telas do comitê, e nenhum botão da mesa aparece.
	await expect(main.getByText(`Você acompanha o ${C.sigla} pela secretaria.`)).toBeVisible();
	for (const nome of ['Sessão', 'Documentos', 'Comitê']) await expect(menu.getByRole('link', { name: nome, exact: true })).toBeVisible();
	for (const nome of ['Painel', 'Mensagens']) await expect(menu.getByRole('link', { name: nome, exact: true })).toHaveCount(0);
	await expect(main.getByRole('link', { name: 'Chamada e rodízio' })).toHaveCount(0);
	await page.goto(`${SESSAO}/chamada`);
	await expect(main.getByText('Só a mesa faz a chamada.')).toBeVisible();
	await page.goto(`${SESSAO}/presidencia`);
	await expect(page).toHaveURL(SESSAO);
	expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

	// Atua: confirma, e o menu e as telas passam a ser os da mesa.
	await main.getByRole('button', { name: 'Atuar como mesa' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Atuar como mesa' }).click();
	await expect(main.getByText(`Você atua como mesa no ${C.sigla}.`)).toBeVisible();
	await menu.getByRole('link', { name: 'Painel', exact: true }).click();
	await expect(page).toHaveURL(`${SESSAO}/presidencia`);
	await page.goto(`${SESSAO}/chamada`);
	// Passo 102: sem a lista da presidência, o sorteio vem primeiro, e dá para pular.
	const pular = main.getByRole('button', { name: 'Sortear depois' });
	await expect(pular.or(main.getByRole('button', { name: 'Abrir sessão' })).first()).toBeVisible();
	if (await pular.isVisible()) await pular.click();
	await main.getByRole('button', { name: 'Abrir sessão' }).click();
	await main.getByRole('button', { name: 'Marcar todas como presentes' }).click();
	await expect(main.getByText(/Presentes: (\d+) de \1/)).toBeVisible();

	// Deixa a mesa no Painel: volta à Sessão, sem os botões, e a conta continua aberta.
	await page.goto(`${SESSAO}/presidencia`);
	await main.getByRole('button', { name: 'Deixar a mesa' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Deixar a mesa' }).click();
	await expect(page).toHaveURL(SESSAO);
	await expect(main.getByText(`Você acompanha o ${C.sigla} pela secretaria.`)).toBeVisible();
	await expect(main.getByRole('link', { name: 'Painel' })).toHaveCount(0);
	await page.reload();
	await expect(main.getByText(`Você acompanha o ${C.sigla} pela secretaria.`)).toBeVisible();
	// A sessão da conta ainda vale no banco.
	await page.goto('/secretaria');
	await expect(page.getByRole('heading', { level: 1, name: 'Sala de controle' })).toBeVisible();
});

test('fora dos comitês, o menu da secretaria volta ao de sempre; no celular, "Mais" guarda a Crise', async ({ page }) => {
	await entrar(page, SECRETARIA);
	await page.goto(SESSAO);
	const menu = page.getByRole('navigation', { name: 'Principal' });
	await expect(menu.getByRole('link', { name: 'Sessão', exact: true })).toBeVisible();
	await menu.getByRole('link', { name: 'Sala de controle' }).click();
	await expect(menu.getByRole('link', { name: 'Sessão', exact: true })).toHaveCount(0);

	await page.setViewportSize({ width: 360, height: 740 });
	await page.goto(SESSAO);
	await expect(menu.getByRole('link')).toHaveText([/Agora/, /Sessão/, /Documentos/, /Comitê/, /Mais/]);
	await menu.getByRole('link', { name: 'Mais' }).click();
	await expect(page.getByRole('main').getByRole('link', { name: /^Crise/ })).toHaveAttribute('href', `/crise/${C.sigla}`);
});
