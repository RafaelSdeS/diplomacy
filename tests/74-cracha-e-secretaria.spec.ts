import { expect, test } from '@playwright/test';
import { conectarAdmin, criarContas, SENHA, usuariosPorEmail } from '../scripts/admin.ts';
import { codigoTotp, segredoTotp } from '../scripts/totp.ts';
import { clienteComo, comATrava, CONTAS, entrar, irPeloMenu } from './ajuda.ts';

// Passo 74: o último dia do evento (na tela Comitês), apagar os dados só depois dele, o
// registro de crachás e códigos, o crachá da secretaria sem QR e as duas etapas.
test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'mexe no evento e nas credenciais: roda num projeto só');
});

const RODADA = Date.now();
const EMAIL = `cracha74-${RODADA}@exemplo.test`;

test('o último dia do evento é definido em Comitês, e apagar os dados espera por ele', async ({ page }) => {
	await entrar(page, CONTAS.secretaria);
	await irPeloMenu(page, 'Comitês');
	await page.getByRole('button', { name: /^(Definir o último dia do evento|Último dia: )/ }).click();
	// Uma data longe: o crachá do seed continua valendo, e uma nova execução não a antecipa.
	await page.getByLabel('Último dia', { exact: true }).fill('2099-12-31');
	await page.getByRole('button', { name: 'Salvar' }).click();
	await expect(page.getByRole('status')).toHaveText('O evento termina em 31/12/2099.');
	await expect(page.getByRole('button', { name: 'Último dia: 31/12/2099' })).toBeVisible();

	await page.goto('/secretaria/dados');
	const apagar = page.getByRole('button', { name: 'Apagar os dados pessoais' });
	await expect(apagar).toHaveAttribute('aria-disabled', 'true');
	await expect(apagar).toHaveAccessibleDescription(/O evento termina em 31\/12\/2099/);
});

test('emitir um crachá e entrar com ele ficam no registro da secretaria', async ({ page, browser }) => {
	const secretaria = await clienteComo(CONTAS.secretaria);
	const treino = (await secretaria.from('comite').select('id, evento_id').eq('sigla', 'TREINO').single()).data!;
	const chile = (await secretaria.from('delegacao').select('id').eq('comite_id', treino.id).eq('nome', 'Chile').single()).data!;
	const convite = await secretaria
		.from('convite')
		.insert({ email: EMAIL, evento_id: treino.evento_id, papel: 'delegado', comite_id: treino.id, delegacao_id: chile.id, nome: 'Pessoa do 74' });
	expect(convite.error).toBeNull();
	const { data, error } = await secretaria.rpc('emitir_crachas', { p_evento: treino.evento_id, p_emails: [EMAIL] });
	expect(error).toBeNull();

	const celular = await (await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true })).newPage();
	await celular.goto(`/entrar/cracha#${data![0].codigo}`);
	await expect(celular.getByRole('heading', { level: 1, name: 'Agora' })).toBeVisible({ timeout: 15_000 });
	await celular.context().close();

	await entrar(page, CONTAS.secretaria);
	await page.goto('/secretaria/dados');
	const cartao = page.getByRole('region', { name: 'Crachás e códigos' });
	await cartao.getByText(/^Últimas emissões/).click();
	await expect(cartao.getByRole('listitem').filter({ hasText: `Crachá emitido: ${EMAIL}` })).toBeVisible();
	await cartao.getByLabel('Histórico de uma pessoa (e-mail)').fill(EMAIL);
	await cartao.getByRole('button', { name: 'Ver o histórico' }).click();
	const historico = cartao.getByRole('list', { name: 'Histórico' });
	await expect(historico.getByRole('listitem')).toHaveCount(2);
	await expect(historico.getByRole('listitem').first()).toContainText('Entrou pelo crachá');
	await expect(historico.getByRole('listitem').last()).toContainText('Crachá emitido');
});

test('o crachá da secretaria sai sem QR', async ({ page }) => {
	await entrar(page, CONTAS.secretaria);
	await page.goto('/imprimir/crachas');
	await page.getByRole('combobox', { name: 'Comitê' }).selectOption({ label: 'Secretaria (sem QR)' });
	await page.getByRole('button', { name: 'Emitir e montar os crachás' }).click();
	const crachas = page.getByRole('article', { name: /^Crachá de / });
	await expect(crachas.first()).toContainText('Secretaria: entre com e-mail');
	expect(await crachas.count()).toBeGreaterThan(0);
	await expect(page.locator('.folha-crachas figure')).toHaveCount(0);
});

test('sem o código do aplicativo, a tela da secretaria pede as duas etapas e depois abre, ao vivo', async ({ page }) => {
	// Sem a ajuda entrar(), que já confirma o código; com a trava dela, que nenhum outro teste
	// confirme a mesma conta no meio (o GoTrue derrubaria esta sessão).
	await comATrava(CONTAS.secretaria, async () => {
		await page.goto('/entrar');
		await page.getByLabel('E-mail', { exact: true }).fill(CONTAS.secretaria);
		await page.getByLabel('Senha', { exact: true }).fill(SENHA);
		await page.getByRole('button', { name: 'Entrar', exact: true }).click();
		await expect(page).not.toHaveURL(/\/entrar$/, { timeout: 15_000 });

		await page.goto('/secretaria');
		await expect(page).toHaveURL(/\/secretaria\/duas-etapas\?volta=%2Fsecretaria$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Duas etapas' })).toBeVisible();
		await page.getByLabel('Código do aplicativo', { exact: true }).fill(codigoTotp(segredoTotp(CONTAS.secretaria)!));
		await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Sala de controle' })).toBeVisible({ timeout: 10_000 });
		// Sem recarregar: o canal da secretaria entra com o token confirmado.
		await expect(page.locator('[data-ao-vivo="sim"]')).toBeVisible({ timeout: 10_000 });
	});
});

test('na primeira vez, a secretaria ativa as duas etapas lendo o QR', async ({ page }) => {
	const email = `secretaria74-${RODADA}@exemplo.test`;
	const secretaria = await clienteComo(CONTAS.secretaria);
	const evento = (await secretaria.from('comite').select('evento_id').eq('sigla', 'TREINO').single()).data!.evento_id;
	expect((await secretaria.from('convite').insert({ email, evento_id: evento, papel: 'secretaria', nome: 'Secretaria do 74' })).error).toBeNull();
	const { db } = await conectarAdmin('TESTES_PERMITIR_REMOTO');
	await criarContas(db, [{ email, nome: 'Secretaria do 74' }]);
	try {
		await entrar(page, email);
		await page.goto('/secretaria');
		await expect(page).toHaveURL(/\/secretaria\/duas-etapas/);
		await page.getByRole('button', { name: 'Ativar as duas etapas' }).click();
		await expect(page.getByRole('img', { name: 'QR para o aplicativo autenticador' })).toBeVisible();
		const chave = (await page.getByRole('main').locator('code').textContent())!;
		await page.getByLabel('Código do aplicativo', { exact: true }).fill(codigoTotp(chave));
		await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Sala de controle' })).toBeVisible({ timeout: 10_000 });
	} finally {
		const id = (await usuariosPorEmail(db)).get(email);
		if (id) await db.auth.admin.deleteUser(id);
		await secretaria.from('convite').delete().eq('email', email);
	}
});
