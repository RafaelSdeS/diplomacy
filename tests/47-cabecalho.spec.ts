import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contaDoTreino, isolado } from '../scripts/delegacoes.ts';
import { abrirConta, clienteComo, comiteEmDebate, entrar, escolher, desfazerRapido, abrirAcao } from './ajuda.ts';

// Passo 47 (item 8): o cabeçalho com ícones. Só a lupa e o sino ficam sem texto; no celular,
// tema, idioma, Perfil e Sair ficam em "Mais". A conta é do comitê isolado 47: trocar o
// idioma de uma conta compartilhada mudaria os testes que rodam em paralelo.
const CHILE = isolado('47').conta(contaDoTreino('Chile'));
// Só o teste que troca o idioma usa o Uruguai: os outros, em paralelo, veriam a tela em inglês.
const URUGUAI = isolado('47').conta(contaDoTreino('Uruguai'));

test.beforeEach(({}, info) => {
	test.skip(info.project.name === 'telao', 'o telão não tem cabeçalho');
});

// Passo 84: com só quatro telas no menu, a Diretoria da Press também tem o "Mais", e o cabeçalho cabe numa linha.
test('no celular, o cabeçalho da Diretoria da Press cabe numa linha', async ({ page }, info) => {
	test.skip(info.project.name !== 'celular', 'só no celular');
	await entrar(page, 'diretoria-press@exemplo.test');
	expect((await page.getByRole('banner').boundingBox())!.height).toBeLessThan(60);
	await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Mais', exact: true }).click();
	await expect(page.getByRole('main').getByRole('button', { name: /^Sair/ })).toBeVisible();
});

// Passo 105: presidindo, a mesa ganha o crachá com o martelo, e o cabeçalho continua numa linha.
test('no celular, o cabeçalho da mesa cabe numa linha, presidindo ela ou uma delegação', async ({ page }, info) => {
	test.skip(info.project.name !== 'celular', 'só no celular');
	const MESA = isolado('47').conta('mesa-treino@exemplo.test');
	const { mesa, comite } = await comiteEmDebate(MESA, isolado('47').sigla, CHILE);
	const cabecalho = page.getByRole('banner');
	await entrar(page, MESA);
	await expect(cabecalho.locator('.identidade--preside')).toContainText('preside');
	await expect(cabecalho.locator('.preside-agora')).toHaveCount(0);
	expect((await cabecalho.boundingBox())!.height).toBeLessThan(60);

	// Uma delegação na presidência (como no teste 66): sorteia o rodízio e reabre a sessão no debate.
	for (const passo of [
		() => mesa.rpc('sortear_presidencia', { p_comite: comite }),
		() => mesa.rpc('abrir_sessao', { p_comite: comite }),
		() => mesa.rpc('assumir_presidencia', { p_comite: comite, p_assumir: false })
	])
		expect((await passo()).error).toBeNull();
	await page.reload();
	await expect(cabecalho.locator('.preside-agora')).toBeVisible();
	await expect(cabecalho.locator('.identidade--preside')).toHaveCount(0);
	expect((await cabecalho.boundingBox())!.height).toBeLessThan(60);
});

test('a lupa e o sino têm nome; tema e idioma trocam na hora; Tab percorre tudo', async ({ page }, info) => {
	await entrar(page, URUGUAI);
	const cabecalho = page.getByRole('banner');
	await expect(cabecalho.getByRole('button', { name: 'Ir para…' })).toBeVisible();
	await expect(cabecalho.getByRole('link', { name: 'Avisos' })).toHaveAttribute('href', '/avisos');
	if (info.project.name === 'celular') {
		// Passo 79: o cabeçalho cabe numa linha; Perfil, Sair, tema e idioma ficam em "Mais".
		await expect(cabecalho.getByRole('button', { name: 'Sair', exact: true })).toBeHidden();
		await expect(cabecalho.getByRole('link', { name: 'Perfil' })).toBeHidden();
		await expect(cabecalho.getByRole('button', { name: 'Conta', exact: true })).toBeHidden();
		expect((await cabecalho.boundingBox())!.height).toBeLessThan(60);
		await expect(cabecalho.getByRole('button', { name: /^Usar o tema/ })).toBeHidden();
		await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Mais', exact: true }).click();
		await page.getByRole('main').getByRole('button', { name: /^Usar o tema/ }).click();
		await expect(page.locator('html')).toHaveAttribute('data-theme', /dark|light/);
		return;
	}
	// Passo 107: Perfil, tema, idioma e Sair saem da frente, no botão "Conta".
	await expect(cabecalho.getByRole('button', { name: /^(Sair|Usar o tema.*)$/ })).toHaveCount(0);
	const conta = await abrirConta(page);
	await expect(conta).toContainText('Uruguai');
	await conta.getByRole('button', { name: /^Usar o tema/ }).click();
	const tema = await page.locator('html').getAttribute('data-theme');
	expect(tema).toMatch(/dark|light/);
	await conta.getByRole('button', { name: /^Usar o tema/ }).click();
	await expect(page.locator('html')).not.toHaveAttribute('data-theme', tema!);
	for (const _ of [1, 2]) {
		expect((await new AxeBuilder({ page }).include('header').analyze()).violations).toEqual([]);
		await conta.getByRole('button', { name: /^Usar o tema/ }).click();
	}

	// Idioma: um clique troca o app inteiro, e outro volta. A linha está na língua para onde leva.
	const linhas = page.locator('#menu-conta');
	await expect(conta.getByText('English')).toBeVisible();
	await conta.getByRole('button', { name: 'Switch the app to English' }).click();
	await expect(linhas.getByRole('link', { name: 'Profile' })).toBeVisible();
	await linhas.getByRole('button', { name: 'Mudar o app para português' }).click();
	await expect(linhas.getByRole('link', { name: 'Perfil' })).toBeVisible();

	// Esc fecha e devolve o foco; Tab passa pelo sino e chega a Conta, e dentro dela a Perfil e Sair.
	await page.keyboard.press('Escape');
	await expect(conta).toBeHidden();
	const botao = cabecalho.getByRole('button', { name: 'Conta', exact: true });
	await expect(botao).toBeFocused();
	await cabecalho.getByRole('button', { name: 'Ir para…' }).focus();
	const nomes: string[] = [];
	const tab = async (vezes: number) => {
		for (let i = 0; i < vezes; i++) {
			await page.keyboard.press('Tab');
			nomes.push(await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim() ?? ''));
		}
	};
	for (let i = 0; i < 6 && nomes.at(-1) !== 'Conta'; i++) await tab(1);
	expect(nomes).toEqual(expect.arrayContaining(['Avisos', 'Conta']));
	await page.keyboard.press('Enter');
	await expect(conta).toBeVisible();
	await tab(4);
	expect(nomes.slice(-4)).toEqual(['Perfil', expect.stringMatching(/^Usar o tema/), 'Switch the app to English', 'Sair']);
	// Um clique fora também fecha.
	await page.getByRole('heading', { level: 1 }).click();
	await expect(conta).toBeHidden();
	expect((await new AxeBuilder({ page }).include('header').analyze()).violations).toEqual([]);
});

test('"Ir para…" acha comitês, e documentos e matérias só chegam quando a pessoa digita', async ({ page }, info) => {
	test.skip(info.project.name !== 'notebook', 'uma tela basta');
	await entrar(page, CHILE);
	const pesados: string[] = [];
	page.on('request', (r) => {
		// Só as leituras do "Ir para…" (a Agora também lê documentos, para saber se há votação).
		const url = decodeURIComponent(r.url());
		if (/\/rest\/v1\/(documento\?select=id,tipo,numero,titulo|noticia\?select=id,titulo,veiculo)/.test(url)) pesados.push(url);
	});
	await page.keyboard.press('Control+K');
	const busca = page.getByRole('dialog', { name: 'Ir para…' });
	await expect(busca.getByRole('searchbox')).toBeFocused();
	expect(pesados, pesados.join('\n')).toEqual([]);

	await busca.getByRole('searchbox').pressSequentially('treino-47');
	await expect(busca.getByRole('link', { name: /^TREINO-47/ })).toBeVisible();
	// Uma leitura de documentos e uma de matérias, por mais teclas que a pessoa digite.
	await expect.poll(() => pesados.length).toBe(2);
	expect((await new AxeBuilder({ page }).include('dialog[open]').analyze()).violations).toEqual([]);
});

test('um bilhete não enviado sai da caixa com "Remover", e "Desfazer" o traz de volta', async ({ page, context }, info) => {
	test.skip(info.project.name !== 'notebook', 'uma tela basta');
	const texto = `Bilhete que não vai sair ${Date.now()}`;
	await desfazerRapido(page);
	await entrar(page, CHILE);
	await page.goto(`/comite/${isolado('47').sigla}/mensagens`);
	await expect(page.locator('[data-ao-vivo="sim"]')).toBeVisible({ timeout: 10_000 });
	await context.setOffline(true);
	await abrirAcao(page, 'Novo bilhete');
	const novo = page.getByRole('form', { name: 'Novo bilhete' });
	await escolher(novo, 'Para', 'Brasil');
	await novo.getByRole('textbox', { name: 'Bilhete' }).fill(texto);
	await novo.getByRole('button', { name: 'Enviar bilhete' }).click();

	await page.getByRole('banner').getByRole('button', { name: '1 para enviar' }).click();
	const caixa = page.getByRole('dialog', { name: 'Não enviados' });
	await expect(caixa).toContainText('Bilhete para Brasil');
	await caixa.getByRole('button', { name: 'Remover: Bilhete para Brasil' }).click();
	await caixa.getByRole('button', { name: 'Desfazer' }).click();
	await caixa.getByRole('button', { name: 'Remover: Bilhete para Brasil' }).click();
	await expect(caixa).toContainText('Nada esperando.');
	await expect(page.getByRole('banner').getByRole('button', { name: /para enviar/ })).toHaveCount(0);

	// Com a rede de volta, nada sai: o bilhete foi removido do aparelho.
	await context.setOffline(false);
	const chile = await clienteComo(CHILE);
	await expect.poll(async () => (await chile.from('mensagem').select('id').eq('texto', texto)).data?.length, { timeout: 5_000 }).toBe(0);
});

test('o delegado anota sobre uma delegação de qualquer tela, sem ir à aba Caderno', async ({ page }, info) => {
	test.skip(info.project.name !== 'notebook', 'uma tela basta');
	const texto = `O Brasil quer mudar a cláusula 3 ${Date.now()}`;
	await entrar(page, CHILE);
	await page.getByRole('banner').getByRole('button', { name: 'Caderno' }).click();
	const modal = page.getByRole('dialog', { name: 'Caderno' });
	await escolher(modal, 'Sobre a delegação (opcional)', 'Brasil');
	await modal.getByLabel('Anotação').fill(texto);
	expect((await new AxeBuilder({ page }).include('dialog[open]').analyze()).violations).toEqual([]);
	await modal.getByRole('button', { name: 'Guardar no caderno' }).click();
	// Passo 51 (lote 0b): o caderno também lê; a nota aparece na lista do próprio modal.
	await expect(modal.getByRole('region', { name: /^Anotações recentes/ })).toContainText(texto);
	await page.keyboard.press('Escape');

	// A página da delegação mostra a nota, e o botão dela abre o mesmo modal já com o Brasil.
	const chile = await clienteComo(CHILE);
	const brasil = (await chile.from('delegacao').select('id').eq('nome', 'Brasil').eq('comite_id', (await chile.from('comite').select('id').eq('sigla', isolado('47').sigla).single()).data!.id).single()).data!.id;
	await page.goto(`/comite/${isolado('47').sigla}/delegacao/${brasil}`);
	await expect(page.getByRole('region', { name: /^Suas anotações sobre Brasil/ })).toContainText(texto);
	await page.getByRole('button', { name: 'Anotar sobre Brasil' }).click();
	await expect(modal.locator('.escolha-resumo')).toContainText('Brasil');
	await expect(modal.getByRole('region', { name: 'Anotado sobre Brasil' })).toContainText(texto);
});
