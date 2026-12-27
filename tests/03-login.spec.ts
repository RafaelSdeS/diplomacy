import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { abrirAcao, CONTAS, SENHA, entrar, sair } from './ajuda.ts';

const temas = ['light', 'dark'] as const;

async function semErrosDeAcessibilidade(page: import('@playwright/test').Page) {
	const { violations } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		.analyze();
	expect(violations).toEqual([]);
}

test('sem login, qualquer tela leva a /entrar', async ({ page }) => {
	// Um login recusado ou um link vencido volta ao "/" com o erro: segue para entrar (passo 85).
	for (const rota of ['/?error=access_denied', '/#error=access_denied', '/secretaria/participantes', '/sem-acesso']) {
		await page.goto(rota);
		await expect(page).toHaveURL(/\/entrar$/);
	}
	await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible();
	await expect(page.getByRole('navigation', { name: 'Principal' })).toHaveCount(0);
});

// Passo 87: o teste de 1 minuto da apresentação, só com o teclado e sem falar com o banco.
test('na apresentação, dá para levantar a placa, receber a palavra e votar sem conta', async ({ page }) => {
	const pedidos: string[] = [];
	page.on('request', (r) => /\/(rest|auth|realtime|functions)\/v1\//.test(r.url()) && pedidos.push(r.url()));
	await page.goto('/conheca');
	const teste = page.getByRole('region', { name: 'Experimente: você é Moçambique' });
	const placas = teste.getByRole('list').filter({ hasText: 'Japão' });
	await teste.getByRole('button', { name: 'Levantar placa' }).focus();
	await page.keyboard.press('Enter');
	await expect(placas).toContainText('Moçambique');
	// O mesmo botão baixa a placa, e a palavra não chega para quem desistiu.
	await expect(teste.getByRole('button', { name: 'Baixar placa' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(placas).not.toContainText('Moçambique');
	await page.keyboard.press('Enter');
	await expect(teste.getByText('A palavra é sua')).toBeVisible();
	await expect(teste.getByRole('button', { name: 'Seguir para a votação' })).toBeFocused();
	await page.keyboard.press('Enter');
	// O botão usado saiu da tela: o foco passa ao primeiro voto, e o Tab chega aos outros.
	await expect(teste.getByRole('button', { name: 'A favor' })).toBeFocused();
	await page.keyboard.press('Tab');
	await page.keyboard.press('Enter');
	await expect(teste.getByText('Aprovada com 4 votos a favor')).toBeVisible();
	await expect(teste.getByRole('listitem').filter({ hasText: 'Moçambique' })).toContainText('Contra');
	await semErrosDeAcessibilidade(page);
	await expect(teste.getByRole('button', { name: 'Recomeçar' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(teste.getByRole('button', { name: 'Levantar placa' })).toBeFocused();
	expect(pedidos).toEqual([]);
});

test('entra e sai com e-mail e senha', async ({ page }) => {
	await entrar(page, CONTAS.delegado);
	await expect(page.getByRole('heading', { level: 1, name: 'Agora' })).toBeVisible();

	await sair(page);
	await expect(page).toHaveURL(/\/entrar$/);
	await page.goto('/');
	await expect(page).toHaveURL(/\/conheca$/);
});

// Passo 85: a apresentação, para quem chega sem conta.
test('sem login, o endereço do app abre a apresentação, em português e em inglês', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveURL(/\/conheca$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Da placa levantada à resolução aprovada' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Levar para o meu evento' }).first()).toHaveAttribute('href', /^mailto:/);
	// Quem já tem conta acha o "Entrar" sem rolar, e o idioma escolhido vai junto.
	await expect(page.getByRole('link', { name: 'Entrar' }).first()).toBeInViewport({ ratio: 1 });
	// Sem conta, o tema também se troca, e fica neste aparelho.
	await page.emulateMedia({ colorScheme: 'light' });
	await page.getByRole('button', { name: 'Usar o tema escuro' }).click();
	await page.reload();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await expect(page.getByRole('button', { name: 'Usar o tema claro' })).toBeVisible();
	await page.getByRole('button', { name: 'Switch the app to English' }).click();
	await page.getByRole('link', { name: 'Sign in' }).first().click();
	await expect(page).toHaveURL(/\/entrar$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
});

test('senha errada mostra um aviso e não entra', async ({ page }) => {
	await page.goto('/entrar');
	await page.getByLabel('E-mail', { exact: true }).fill(CONTAS.delegado);
	await page.getByLabel('Senha', { exact: true }).fill('senha-errada');
	// O olho no campo tira a senha das bolinhas, e de novo esconde.
	await page.getByRole('button', { name: 'Mostrar senha' }).click();
	await expect(page.getByLabel('Senha', { exact: true })).toHaveAttribute('type', 'text');
	await page.getByRole('button', { name: 'Esconder senha' }).click();
	await expect(page.getByLabel('Senha', { exact: true })).toHaveAttribute('type', 'password');
	await page.getByRole('button', { name: 'Entrar', exact: true }).click();
	await expect(page.getByRole('alert')).toHaveText('E-mail ou senha incorretos.');
	await expect(page).toHaveURL(/\/entrar$/);
});

test('o formulário de entrar funciona só com o teclado', async ({ page }) => {
	await page.goto('/entrar');
	const email = page.getByLabel('E-mail', { exact: true });
	await expect(email).toBeVisible();
	for (let i = 0; i < 6 && !(await email.evaluate((el) => el === document.activeElement)); i++) {
		await page.keyboard.press('Tab');
	}
	await expect(email).toBeFocused();
	await page.keyboard.type(CONTAS.delegado);
	await page.keyboard.press('Tab');
	await expect(page.getByLabel('Senha', { exact: true })).toBeFocused();
	await page.keyboard.type(SENHA);
	await page.keyboard.press('Enter');
	await expect(page.getByRole('heading', { level: 1, name: 'Agora' })).toBeVisible();
});

test('a tela de entrar cabe sem rolar, com as três formas em abas', async ({ page }) => {
	await page.goto('/entrar');
	const abas = page.getByRole('tablist', { name: 'Como entrar' });
	await expect(abas.getByRole('tab', { name: 'Senha' })).toHaveAttribute('aria-selected', 'true');
	for (const aba of ['Senha', 'Código', 'Por e-mail']) {
		await abas.getByRole('tab', { name: aba }).click();
		const sobra = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
		expect(sobra, aba).toBeLessThanOrEqual(0);
	}
	// Só a aba escolhida fica no Tab; as setas trocam de aba.
	await abas.getByRole('tab', { name: 'Por e-mail' }).press('ArrowRight');
	await expect(abas.getByRole('tab', { name: 'Senha' })).toBeFocused();
	await expect(page.getByLabel('Senha', { exact: true })).toBeVisible();
	await page.keyboard.press('ArrowLeft');
	await expect(abas.getByRole('tab', { name: 'Por e-mail' })).toBeFocused();
	await expect(page.getByLabel('E-mail da sua conta')).toBeVisible();
});

test('conta sem convite cai em /sem-acesso, sem menu', async ({ page }) => {
	await entrar(page, CONTAS.semConvite);
	await expect(page).toHaveURL(/\/sem-acesso$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Sem acesso' })).toBeVisible();
	await expect(page.getByRole('navigation', { name: 'Principal' })).toHaveCount(0);
});

const MENUS = {
	delegado: ['Agora', 'Sessão', 'Documentos', 'Mensagens', 'Comitê', 'Press', 'Cronograma', 'Avisos'],
	// Passo 70: a mesa de um comitê com crise conduz a crise.
	mesa: ['Agora', 'Painel', 'Documentos', 'Mensagens', 'Crise', 'Comitê', 'Press', 'Cronograma', 'Avisos'],
	press: ['Agora', 'Press', 'Escrever', 'Mensagens', 'Sessão', 'Documentos', 'Comitê', 'Cronograma', 'Avisos'],
	// Passo 73: a sala de controle é a primeira tela da secretaria.
	secretaria: ['Agora', 'Sala de controle', 'Participantes', 'Comitês', 'Press', 'Cronograma', 'Avisos']
} as const;

// Passo 43: menu por tarefa. No notebook, todas as telas; no celular, as 4 primeiras e "Mais".
for (const [papel, itens] of Object.entries(MENUS)) {
	test(`${papel} vê só o próprio menu`, async ({ page }, info) => {
		await entrar(page, CONTAS[papel as keyof typeof MENUS]);
		const links = page.getByRole('navigation', { name: 'Principal' }).getByRole('link');
		const celular = info.project.name === 'celular' && itens.length > 5;
		// Passo 61: "Mensagens" (ou "Mais") pode trazer a contagem de não lidas depois do nome;
		// passo 107: "Crise", a das notas que esperam a mesa.
		const nomes = celular ? [...itens.slice(0, 4), 'Mais'] : [...itens];
		await expect(links).toHaveText(nomes.map((n) => new RegExp(`^\\s*${n}\\s*(\\d+\\s*(não lidas?|esperando resposta))?\\s*$`)));
	});
}

test('delegado que digita o endereço da secretaria não vê os dados', async ({ page }) => {
	await entrar(page, CONTAS.delegado);
	await page.goto('/secretaria/participantes');
	await expect(page.getByRole('heading', { level: 1, name: 'Sem permissão' })).toBeVisible();
	await expect(page.getByText('@exemplo.test')).toHaveCount(0);
});

test('a secretaria cria e remove um convite', async ({ page }, info) => {
	// E-mail único: os projetos rodam em paralelo e uma nova tentativa não colide.
	const email = `convite-${info.project.name}-${Date.now()}@exemplo.test`;
	await entrar(page, CONTAS.secretaria);
	await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Participantes' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Participantes' })).toBeVisible();

	await abrirAcao(page, 'Novo convite');
	const novo = page.getByRole('dialog', { name: 'Novo convite' });
	await novo.getByLabel('E-mail').fill(email);
	await novo.getByLabel('Papel').selectOption('mesa');
	await novo.getByLabel('Comitê').selectOption({ label: 'CSNU-T · Conselho de Segurança (teste)' });
	await novo.getByRole('button', { name: 'Convidar' }).click();
	await expect(novo).toBeHidden();
	// Passo 51: a busca acha o convite entre todos.
	await page.getByRole('searchbox', { name: 'Buscar' }).fill(email);
	await expect(page.getByRole('heading', { name: /^Convites \(1 de \d+\)$/ })).toBeVisible();

	const item = page.getByRole('listitem').filter({ hasText: email });
	await expect(item).toBeVisible();
	await expect(item).toContainText('Mesa · CSNU-T');

	await item.getByRole('button', { name: `Remover o convite de ${email}` }).click();
	await expect(item).toHaveCount(0);
});

for (const tema of temas) {
	test(`entrar, sem acesso e participantes não têm erros de acessibilidade (tema ${tema})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: tema });

		await page.goto('/entrar');
		await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible();
		await semErrosDeAcessibilidade(page);

		await entrar(page, CONTAS.secretaria);
		await page.goto('/secretaria/participantes');
		await expect(page.getByRole('heading', { level: 1, name: 'Participantes' })).toBeVisible();
		await semErrosDeAcessibilidade(page);

		await sair(page);
		await expect(page).toHaveURL(/\/entrar$/); // espera a saída terminar
		await entrar(page, CONTAS.semConvite);
		await expect(page.getByRole('heading', { level: 1, name: 'Sem acesso' })).toBeVisible();
		await semErrosDeAcessibilidade(page);
	});
}
