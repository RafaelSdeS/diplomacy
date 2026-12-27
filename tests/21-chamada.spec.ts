import { expect, test, type Browser, type Page } from '@playwright/test';
import { conectarAdmin } from '../scripts/admin.ts';
import { isolado } from '../scripts/delegacoes.ts';
import AxeBuilder from '@axe-core/playwright';
import { abrirMenuDoPainel, entrar, abrirPainel } from './ajuda.ts';

// Passo 39: a cópia do CE-T só deste arquivo (scripts/delegacoes.ts).
const C = isolado('21');

// Passo 21: abrir, fazer a chamada, aceitar quem chega depois e encerrar com resumo.
// Usa o Conselho Europeu de teste (CE-T), para não disputar a sessão do CSNU-T.
const CHAMADA = `/comite/${C.sigla}/sessao/chamada`;
const PAINEL = `/comite/${C.sigla}/sessao/presidencia`;
const SESSAO = `/comite/${C.sigla}/sessao`;
const MESA = C.conta('mesa-ce@exemplo.test');
const ALEMANHA = C.conta('ce-alemanha@exemplo.test');

test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'a sessão do comitê de teste é uma só');
});

const aoVivo = (page: Page) => expect(page.locator('[data-ao-vivo="sim"]')).toBeVisible({ timeout: 10_000 });

async function abrir(browser: Browser, conta: string, rota: string) {
	const page = await (await browser.newContext()).newPage();
	await entrar(page, conta);
	await page.goto(rota);
	await aoVivo(page);
	return page;
}

async function semErrosDeAcessibilidade(page: Page) {
	const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
	expect(violations).toEqual([]);
}

/** Banco reaproveitado: encerra a sessão que ficou aberta, para começar do zero. */
async function semSessaoAberta(page: Page) {
	await page.goto(PAINEL);
	await aoVivo(page);
	if (await page.locator('.menu-painel').isVisible()) {
		await abrirMenuDoPainel(page);
		await page.getByRole('button', { name: 'Encerrar sessão' }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Encerrar sessão' }).click();
		await expect(page.getByRole('heading', { name: /Sessão \d+ encerrada/ })).toBeVisible();
	}
}

test('do Painel sem sessão, a mesa decide quem preside, abre a sessão, faz a chamada em poucos toques e conclui', async ({ page }) => {
	await entrar(page, MESA);
	await semSessaoAberta(page);
	const { db } = await conectarAdmin('TESTES_PERMITIR_REMOTO');
	const comite = (await db.from('comite').select('id').eq('sigla', C.sigla).single()).data!.id;
	await db.from('rodizio_presidencia').delete().eq('comite_id', comite);

	// Passo 102: "Abrir sessão" mora num lugar só, a Chamada.
	await expect(page.getByRole('button', { name: /^Abrir/ })).toHaveCount(0);
	await page.getByRole('link', { name: /^Preparar a sessão/ }).click();
	await expect(page).toHaveURL(CHAMADA);
	await aoVivo(page);

	// Sem lista, o passo 1 está aberto e o resto, em uma linha; sorteada a ordem, é a vez de abrir a sessão.
	const preside = page.getByRole('region', { name: 'Quem preside' });
	const sessao = page.getByRole('region', { name: 'sessão' });
	const presenca = page.getByRole('region', { name: 'Presença' });
	const quer = preside.getByRole('form', { name: 'Quem quer presidir?' });
	await expect(sessao.getByRole('button', { name: 'Abrir sessão' })).toBeHidden();
	await expect(presenca).toContainText('Depois de abrir a sessão');
	await semErrosDeAcessibilidade(page);
	await quer.getByRole('button', { name: 'Alemanha' }).click();
	await quer.getByRole('button', { name: 'Sortear a ordem (1)' }).click();
	await expect(quer).toBeHidden();
	await expect(preside).toContainText('Alemanha, a 1ª da lista');
	await expect(sessao.getByRole('button', { name: 'Abrir sessão' })).toBeVisible();

	// Com a lista no fim, o passo 1 abre sozinho, com a pergunta à sala; dá para pular.
	expect((await db.from('rodizio_presidencia').update({ presidiu_em: new Date().toISOString() }).eq('comite_id', comite)).error).toBeNull();
	await page.reload();
	await aoVivo(page);
	await expect(preside).toContainText('A lista chegou ao fim');
	await expect(quer).toBeVisible();
	await preside.getByRole('button', { name: 'Sortear depois' }).click();
	await expect(quer).toBeHidden();
	await sessao.getByRole('button', { name: 'Abrir sessão' }).click();
	await expect(sessao).toContainText(/Sessão \d+ aberta/);

	// Aberta, a tela segue direto para a presença, também ao recarregar.
	await page.reload();
	await aoVivo(page);
	await expect(quer).toBeHidden();

	await presenca.getByRole('button', { name: 'Marcar todas como presentes' }).click();
	await expect(presenca).toContainText('Presentes: 5 de 5');
	// A Alemanha ainda não chegou.
	const alemanha = presenca.getByRole('button', { name: 'Alemanha', exact: true });
	await alemanha.click();
	await expect(alemanha).toHaveAttribute('aria-pressed', 'false');
	await expect(presenca).toContainText('Presentes: 4 de 5');

	await semErrosDeAcessibilidade(page);

	await page.getByRole('link', { name: 'Concluir chamada' }).click();
	await expect(page).toHaveURL(PAINEL);
});

test('a delegação que chega depois avisa, e a mesa confirma em um toque', async ({ page, browser }) => {
	await entrar(page, MESA);
	await page.goto(PAINEL);
	await aoVivo(page);

	const delegada = await abrir(browser, ALEMANHA, SESSAO);
	// Passo 78: a ausência e o "Cheguei" ficam no cartão "A palavra".
	const palavra = delegada.getByRole('article', { name: 'A palavra' });
	await expect(palavra).toContainText('Sua delegação está ausente na chamada');
	await palavra.getByRole('button', { name: 'Cheguei' }).click();
	await expect(palavra).toContainText('Aguardando a mesa confirmar a presença.');

	await abrirPainel(page, 'Chegadas');
	const chegadas = page.getByRole('region', { name: 'Chegadas' });
	await chegadas.getByRole('button', { name: 'Confirmar presença: Alemanha' }).click();
	await expect(chegadas).toHaveCount(0);
	await expect(palavra).not.toContainText('Aguardando a mesa confirmar a presença.');
});

test('encerrar pede confirmação e mostra o resumo da sessão', async ({ page }) => {
	await entrar(page, MESA);
	await page.goto(PAINEL);
	await aoVivo(page);

	await abrirMenuDoPainel(page);
	await page.getByRole('button', { name: 'Encerrar sessão' }).click();
	const dialogo = page.getByRole('dialog');
	await dialogo.getByRole('button', { name: 'Cancelar' }).click();
	await expect(dialogo).toBeHidden();
	await expect(page.getByRole('button', { name: 'Encerrar sessão' })).toBeVisible();

	await page.getByRole('button', { name: 'Encerrar sessão' }).click();
	await dialogo.getByRole('button', { name: 'Encerrar sessão' }).click();
	const resumo = page.getByRole('region', { name: /Sessão \d+ encerrada/ });
	await expect(resumo).toContainText('Presentes: 5');
	await expect(page.getByRole('link', { name: /^Preparar a sessão \d+/ })).toBeVisible();
});
