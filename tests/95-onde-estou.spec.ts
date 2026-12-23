import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contaDoTreino, isolado } from '../scripts/delegacoes.ts';
import { abrirAcao, adotarAgenda, clienteComo, comiteEmDebate, entrar, reabrirTopicoDaSala } from './ajuda.ts';

// Passo 95: a trilha separa a página aberta da etapa em curso; a proposta sob o mouse, na lista ao lado,
// destaca a cláusula; e os blocos ficam à vista no Comitê. Passo 96: quem pede uma moção já vota a favor.
const C = isolado('95');
const MESA = C.conta('mesa-treino@exemplo.test');
const PARAGUAI = C.conta(contaDoTreino('Paraguai'));
const CHILE = C.conta(contaDoTreino('Chile'));
let comite = '';
let wp = '';

test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'o tópico do comitê de teste é um só');
});
const ok = <T>(r: { data: T; error: { message: string } | null }) => {
	expect(r.error?.message ?? null).toBeNull();
	return r.data as NonNullable<T>;
};
const etapa = (page: Page, nome: string) => page.getByRole('navigation', { name: 'Ordem do tópico 1' }).getByRole('listitem').filter({ hasText: nome });

test.beforeAll(async ({}, info) => {
	if (info.project.name !== 'notebook') return;
	({ comite } = await comiteEmDebate(MESA, C.sigla, CHILE));
	const mesa = await clienteComo(MESA);
	await adotarAgenda(MESA, C.sigla, 1);
	await reabrirTopicoDaSala(C.sigla, 1);
	wp = ok(await mesa.from('documento').select('id, ponto_pauta(ordem)').eq('comite_id', comite).eq('tipo', 'working_paper').eq('topico', 1)).sort(
		(a, b) => a.ponto_pauta!.ordem - b.ponto_pauta!.ordem
	)[0].id;
	// Um texto maior que a tela: a primeira e a última cláusula nunca aparecem juntas.
	const paraguai = await clienteComo(PARAGUAI);
	for (let i = 1; i <= 10; i++) {
		const p_texto = `Decide, na cláusula ${i}, ${'que os Estados compartilhem os dados dos rios que atravessam as suas fronteiras, '.repeat(3)}sem demora`;
		const id = ok(await paraguai.rpc('propor_no_documento', { p_documento: wp, p_acao: 'incluir', p_texto, p_tipo: 'operativa' }));
		ok(await mesa.rpc('decidir_proposta', { p_proposta: id, p_aceitar: true }));
	}
	const clausulas = ok(await paraguai.from('clausula').select('id, texto').eq('documento_id', wp));
	for (const n of [1, 10])
		ok(
			await paraguai.rpc('propor_no_documento', {
				p_documento: wp,
				p_acao: 'alterar',
				p_clausula: clausulas.find((c) => c.texto.includes(`cláusula ${n},`))!.id,
				p_texto: `Texto novo da ${n}`
			})
		);
});

test('a página aberta tem o contorno, e a etapa em curso, o preenchimento; as duas podem coincidir', async ({ page }) => {
	await entrar(page, PARAGUAI);
	await page.goto(`/comite/${C.sigla}/documentos`);
	// Fora das etapas, nenhuma tem o contorno.
	await expect(etapa(page, 'Working papers')).toContainText('em curso');
	await expect(page.locator('.trilha-etapa--aqui')).toHaveCount(0);

	await etapa(page, 'Agenda').getByRole('link').click();
	await expect(etapa(page, 'Agenda').getByRole('link')).toHaveAttribute('aria-current', 'page');
	await expect(etapa(page, 'Working papers').getByRole('link')).toHaveAttribute('aria-current', 'step');
	await expect(page.getByText('em curso')).toHaveCount(1);
	const borda = (nome: string) => etapa(page, nome).getByRole('link').evaluate((e) => getComputedStyle(e).boxShadow);
	expect(await borda('Agenda')).not.toBe('none');
	expect(await borda('Working papers')).toBe('none');

	await etapa(page, 'Working papers').getByRole('link').click();
	await expect(page).toHaveURL(/\/sala$/);
	await expect(etapa(page, 'Working papers').getByRole('link')).toHaveAttribute('aria-current', 'page');
	await expect(etapa(page, 'Working papers')).toContainText('em curso');
	await expect(page.locator('.trilha-etapa--aqui')).toHaveCount(1);

	// O tópico que não está em debate não tem etapa em curso.
	await page.goto(`/comite/${C.sigla}/sessao/agenda?topico=2`);
	await expect(page.getByRole('navigation', { name: 'Ordem do tópico 2' })).toBeVisible();
	await expect(page.getByText('em curso')).toHaveCount(0);
});

test('a proposta sob o mouse, ou no foco do teclado, destaca a cláusula e a traz à vista', async ({ page }) => {
	await page.setViewportSize({ width: 1366, height: 768 });
	await entrar(page, PARAGUAI);
	await page.goto(`/documento/${wp}/sala`);
	const texto = page.getByRole('article', { name: 'Texto do documento' });
	const lista = page.getByRole('region', { name: /^Propostas abertas/ });
	const [primeira, ultima] = [texto.getByRole('button', { name: /cláusula 1,/ }), texto.getByRole('button', { name: /cláusula 10,/ })];
	const realce = page.locator('.linha-item--realce');
	await expect(realce).toHaveCount(0);
	await expect(ultima).not.toBeInViewport();

	await lista.getByRole('button', { name: /Texto novo da 10/ }).hover();
	await expect(ultima).toHaveClass(/linha-item--realce/);
	await expect(ultima).toBeInViewport({ ratio: 1 });
	await lista.getByRole('button', { name: /Texto novo da 1"/ }).hover();
	await expect(primeira).toHaveClass(/linha-item--realce/);
	await expect(primeira).toBeInViewport({ ratio: 1 });
	await expect(realce).toHaveCount(1);
	// Fora da lista, o texto volta ao normal.
	await page.mouse.move(5, 5);
	await expect(realce).toHaveCount(0);

	// O teclado: a tecla Tab até a proposta faz o mesmo. Aberta, a cláusula segue em destaque atrás do painel.
	const item = lista.getByRole('button', { name: /Texto novo da 10/ });
	for (let i = 0; i < 80 && !(await item.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press('Tab');
	await expect(ultima).toHaveClass(/linha-item--realce/);
	await page.keyboard.press('Enter');
	const painel = page.getByRole('dialog');
	await expect(painel.getByRole('button', { name: 'Apoio' }).first()).toHaveAttribute('aria-pressed', 'true');
	await expect(ultima).toHaveClass(/linha-item--realce/);
	await page.keyboard.press('Escape');
	await expect(painel).toBeHidden();
	// Quem propõe vê na lista a própria posição, sem ter marcado nada.
	await expect(lista.getByRole('group', { name: /Texto novo da 10/ }).getByRole('button', { name: 'Apoio' })).toHaveAttribute('aria-pressed', 'true');
	const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
	expect(violations).toEqual([]);
});

test('na agenda, a proposta sob o mouse destaca o item', async ({ page }) => {
	const paraguai = await clienteComo(PARAGUAI);
	const agenda = ok(await paraguai.from('proposta_agenda').select('id, pontos:ponto_pauta(id, texto)').eq('comite_id', comite).eq('topico', 1).eq('adotada', true).single());
	const marca = `Item novo ${Date.now()}`;
	ok(await paraguai.rpc('propor_alteracao_agenda', { p_proposta: agenda.id, p_acao: 'alterar', p_ponto: agenda.pontos[0].id, p_texto: marca }));
	await entrar(page, PARAGUAI);
	await page.goto(`/comite/${C.sigla}/sessao/agenda?topico=1`);
	await page.getByRole('region', { name: /^Propostas abertas/ }).getByRole('button', { name: new RegExp(marca) }).hover();
	await expect(page.locator('.linha-item--realce')).toHaveCount(1);
	await expect(page.locator('.linha-item--realce')).toContainText(agenda.pontos[0].texto);
});

test('os blocos ficam no Comitê: criar sem rolar, e Documentos, Sessão e o endereço antigo levam até lá', async ({ page }) => {
	await page.setViewportSize({ width: 1366, height: 768 });
	await entrar(page, PARAGUAI);
	await page.goto(`/comite/${C.sigla}`);
	const blocos = page.getByRole('region', { name: /^Blocos/ });
	await expect(blocos.getByRole('button', { name: 'Novo bloco' })).toBeInViewport({ ratio: 1 });
	const nome = `Bloco do Prata ${Date.now()}`;
	await abrirAcao(blocos, 'Novo bloco');
	await page.getByLabel('Nome do novo bloco').fill(nome);
	await page.getByRole('button', { name: 'Criar bloco' }).click();
	await expect(blocos.getByRole('article', { name: `Bloco ${nome}` })).toContainText('Seu bloco');

	const naTela = async () => {
		await expect(page).toHaveURL(new RegExp(`/comite/${C.sigla}#blocos$`));
		await expect(blocos.getByRole('heading', { level: 2 })).toBeInViewport();
	};
	await page.goto(`/comite/${C.sigla}/documentos`);
	await page.getByRole('navigation', { name: 'Atalhos de documentos' }).getByRole('link', { name: /^\s*Blocos/ }).click();
	await naTela();
	await page.goto(`/comite/${C.sigla}/sessao`);
	await page.getByRole('link', { name: 'Criar um bloco ou entrar num' }).click();
	await naTela();
	await page.goto(`/comite/${C.sigla}/blocos`);
	await naTela();
	await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Comitê' })).toHaveAttribute('aria-current', 'page');
});

test('quem pede a moção já tem o voto a favor quando a votação abre (passo 96)', async ({ page }) => {
	const [mesa, paraguai] = [await clienteComo(MESA), await clienteComo(PARAGUAI)];
	await entrar(page, PARAGUAI);
	await page.goto(`/comite/${C.sigla}/sessao`);
	ok(await paraguai.rpc('enviar_ponto', { p_comite: comite, p_tipo: 'debate_lista' }));
	const ponto = ok(
		await mesa.from('ponto_mocao').select('id').eq('comite_id', comite).eq('tipo', 'debate_lista').eq('status', 'aberto').order('criado_em', { ascending: false }).limit(1).single()
	).id;
	const votacao = ok(await mesa.rpc('abrir_votacao', { p_ponto: ponto }));
	try {
		await expect(page.getByText('Voto da sua delegação: A favor').first()).toBeVisible({ timeout: 10_000 });
		await expect(page.getByText(/A moção é sua: o voto a favor entrou sozinho/)).toBeVisible();
	} finally {
		ok(await mesa.rpc('encerrar_votacao', { p_votacao: votacao }));
	}
});
