import { expect, test, type Browser, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contaDaDelegacao, isolado } from '../scripts/delegacoes.ts';
import { abrirMenuDoPainel, clienteComo, CONTAS, entrar, escolher, sair, abrirAcao, abrirPainel } from './ajuda.ts';

// Passo 39: a cópia do CSNU-T só deste arquivo (scripts/delegacoes.ts).
const C = isolado('06');

const OCULTAR_RODIZIO = `${import.meta.dirname}/ocultar-rodizio.css`;

// Passos 06 e 07: sessão, plenária de abertura, votação, debate, agenda e telão.
const SESSAO = `/comite/${C.sigla}/sessao`;
const PRESIDENCIA = `/comite/${C.sigla}/sessao/presidencia`;
const CHAMADA = `/comite/${C.sigla}/sessao/chamada`;
const AGENDA = `/comite/${C.sigla}/sessao/agenda`;
const TELAO = `/telao/${C.sigla}`;
const PRESENTES = ['Brasil', 'China', 'EUA', 'França', 'Rússia'];

// O comitê de teste tem uma sessão só, e estes testes mexem nela: rodam em série,
// num projeto só, como um fluxo. As telas de outros tamanhos usam viewport próprio.
test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'a sessão do comitê de teste é uma só');
});

async function abrir(browser: Browser, conta: string, rota: string, viewport?: { width: number; height: number }) {
	const contexto = await browser.newContext(viewport ? { viewport, isMobile: viewport.width < 500 } : {});
	const page = await contexto.newPage();
	await entrar(page, conta);
	await page.goto(rota);
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	// As telas ao vivo só valem depois de ligadas ao tempo real (a agenda não é ao vivo).
	if (await page.locator('[data-ao-vivo]').count()) await aoVivo(page);
	return page;
}

/** Espera a tela se ligar ao tempo real. */
const aoVivo = (page: Page) => expect(page.locator('[data-ao-vivo="sim"]')).toBeVisible({ timeout: 10_000 });

const segundos = (texto: string | null) => {
	const [m, s] = texto!.split(':').map(Number);
	return m * 60 + s;
};

/** A delegação que preside agora, lida na tela da sessão. */
async function presidencia(page: Page) {
	await page.goto(SESSAO);
	// Passo 51: a faixa "Preside a sessão" mostra a bandeira e o nome de quem preside.
	return (await page.locator('.quem-preside strong').textContent())!.trim();
}

async function semErrosDeAcessibilidade(page: Page) {
	const { violations } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		.analyze();
	expect(violations).toEqual([]);
}

// Preenchido no fluxo: quem preside o debate e uma delegação presente que não preside.
let preside = '';
let outra = '';

test('a mesa sorteia o rodízio, abre a sessão e faz a chamada', async ({ page }) => {
	await entrar(page, C.conta(CONTAS.mesa));
	await page.goto(CHAMADA);
	await aoVivo(page);

	// Passo 102: "Quem preside" abre sozinho sem lista; com ela (banco reaproveitado, ou depois do sorteio), é uma linha.
	const preparacao = page.locator('details.preparacao');
	const abrirQuemPreside = async () => {
		if ((await preparacao.getAttribute('open')) === null) await preparacao.locator('> summary').click();
	};
	await abrirQuemPreside();
	// Passo 77: a mesa marca quem quer presidir; aqui, todas menos a Somália.
	const outro = page.locator('details.outro-sorteio');
	if (await outro.isVisible()) await outro.locator('summary').click();
	const quer = page.getByRole('form', { name: 'Quem quer presidir?' });
	await expect(quer.getByRole('button', { name: /^Sortear a ordem/ })).toBeDisabled();
	await quer.getByRole('button', { name: 'Marcar todas' }).click();
	await quer.getByRole('button', { name: 'Somália' }).click();
	await quer.getByRole('button', { name: 'Sortear a ordem (14)' }).click();
	await expect(quer).toBeHidden();
	await abrirQuemPreside();
	const ordem = page.getByRole('list', { name: 'Ordem sorteada' });
	await expect(ordem.getByRole('listitem')).toHaveCount(14);
	await expect(ordem).not.toContainText('Somália');

	// O Brasil desiste (sem ele na presidência, quem fala nas capturas é sempre ele), e a Somália muda de ideia: entra no fim, sem outro sorteio.
	await ordem.getByRole('button', { name: 'Tirar da lista: Brasil' }).click();
	await expect(ordem.getByRole('listitem')).toHaveCount(13);
	const primeira = (await ordem.getByRole('listitem').first().locator('.nome-delegacao').innerText()).trim();
	await ordem.getByRole('button', { name: `Pôr no fim da lista: ${primeira}` }).click();
	await expect(ordem.getByRole('listitem').last()).toContainText(primeira);
	const fim = page.getByRole('form', { name: 'Pôr uma delegação no fim da lista' });
	await escolher(fim, 'Mudou de ideia e quer presidir', 'Somália');
	await fim.getByRole('button', { name: 'Pôr no fim da lista' }).click();
	await expect(ordem.getByRole('listitem').last()).toContainText('Somália');

	// Banco reaproveitado: a sessão anterior se encerra no painel (passo 21).
	const sessao = page.getByRole('region', { name: 'Sessão' });
	if (await sessao.getByText(/Sessão \d+ aberta/).isVisible()) {
		await page.goto(PRESIDENCIA);
		await abrirMenuDoPainel(page);
		await page.getByRole('button', { name: 'Encerrar sessão' }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Encerrar sessão' }).click();
		await expect(page.getByRole('heading', { name: /Sessão \d+ encerrada/ })).toBeVisible();
		await page.goto(CHAMADA);
		await aoVivo(page);
	}
	await sessao.getByRole('button', { name: 'Abrir sessão' }).click();
	await expect(sessao).toContainText(/Sessão \d+ aberta/);

	// 15 delegações: quórum de 5. Um toque alterna entre ausente e presente.
	const presenca = page.getByRole('region', { name: 'Presença' });
	await expect(presenca).toContainText('Quórum: 5');
	for (const nome of PRESENTES) {
		const botao = presenca.getByRole('button', { name: nome, exact: true });
		await botao.click();
		await expect(botao).toHaveAttribute('aria-pressed', 'true');
	}
	await expect(presenca).toContainText('Presentes: 5 de 15');
	await expect(presenca).toContainText('Há quórum');
	await presenca.getByRole('button', { name: 'Rússia', exact: true }).click();
	await expect(presenca).toContainText('Sem quórum');
	await presenca.getByRole('button', { name: 'Rússia', exact: true }).click();
	await expect(presenca).toContainText('Há quórum');
});

test('plenária de abertura: discursos pela lista de oradores e moção do tópico votada no celular, vista no telão', async ({
	page,
	browser
}) => {
	test.setTimeout(90_000); // quatro aparelhos, cada um com login
	await entrar(page, C.conta(CONTAS.mesa));
	await page.goto(PRESIDENCIA);
	await aoVivo(page);
	// A fase vem do banco: decidida pela tela, uma mudança nela pularia este teste sem ninguém ver.
	const { data: estado } = await (await clienteComo(C.conta(CONTAS.mesa))).from('estado_sessao').select('fase, comite!inner(sigla)').eq('comite.sigla', C.sigla).single();
	test.skip(estado!.fase !== 'plenaria', 'o comitê já passou da plenária (banco reaproveitado)');
	const plenaria = page.locator('.agora-painel');

	// Briefing → discursos: todas as presentes na lista, em ordem alfabética.
	await expect(plenaria).toContainText('Briefing: apresente os tópicos');
	await plenaria.getByRole('button', { name: 'Começar os discursos de abertura' }).click();
	const lista = page.getByRole('region', { name: 'Lista de oradores' });
	await expect(lista.getByRole('listitem')).toHaveText(PRESENTES.map((n) => new RegExp(n)));
	await page.keyboard.press('Enter'); // o foco saiu do botão: Enter é o atalho, não um clique
	await expect(page.getByRole('region', { name: 'Com a palavra' })).toContainText('Brasil');
	await expect(lista.getByRole('listitem').first()).toContainText('Falou');

	// Discursos → moção do tópico no topo, proposta por uma delegação no celular.
	await plenaria.getByRole('button', { name: 'Passar à moção do tópico no topo' }).click();
	await expect(plenaria).toContainText('Moção do tópico: espere a moção');
	const eua = await abrir(browser, C.conta(CONTAS.delegado), SESSAO, { width: 360, height: 740 });
	await abrirAcao(eua, 'Fazer um ponto ou moção');
	await eua.getByRole('radio', { name: /^Moção de introdução do tópico no topo da agenda/ }).check();
	await eua.getByRole('combobox', { name: /^Tópico/ }).selectOption({ index: 1 });
	await eua.getByRole('button', { name: 'Enviar à mesa' }).click();
	await expect(eua.getByRole('status').filter({ hasText: 'enviado' })).toBeVisible();

	// Lista especial: a Rússia fala a favor.
	const pontos = page.getByRole('region', { name: 'Pontos e moções' });
	await abrirPainel(page, 'Pontos e moções');
	await pontos.getByRole('button', { name: /^Abrir lista especial/ }).click();
	const russia = await abrir(browser, C.conta(contaDaDelegacao('Rússia')), SESSAO);
	await russia.getByRole('button', { name: 'Falar a favor' }).click();
	await expect(page.getByRole('region', { name: 'Lista especial' })).toContainText('Rússia');

	// Votação: o voto dado no celular aparece no telão. O dos EUA, que pediram a moção, entra sozinho (passo 96).
	await abrirPainel(page, 'Pontos e moções');
	await pontos.getByRole('button', { name: /^Votar/ }).click();
	const telao = await abrir(browser, C.conta(CONTAS.mesa), TELAO, { width: 1920, height: 1080 });
	const grade = telao.getByRole('complementary', { name: 'Votação' });
	await expect(grade).toContainText('Tópico 2 no topo da agenda');
	await expect(grade.getByRole('listitem').filter({ hasText: 'EUA' })).toContainText('A favor');
	await expect(eua.getByText('Voto da sua delegação: A favor')).toBeVisible();
	await russia.getByRole('button', { name: 'A favor' }).click();
	await expect(grade.getByRole('listitem').filter({ hasText: 'Rússia' })).toContainText('A favor');

	// Voto de placa, registrado pela mesa; a votação procedimental não aceita abstenção.
	await page.getByText('Registrar votos de placa').click();
	await expect(page.getByRole('button', { name: 'Abstenção: China' })).toHaveCount(0);
	await page.getByRole('button', { name: 'A favor: China' }).click();
	await expect(grade.getByRole('listitem').filter({ hasText: 'China' })).toContainText('A favor');
	await page.getByRole('button', { name: 'Encerrar a votação' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Encerrar a votação' }).click();
	await expect(page.getByRole('region', { name: 'Última votação' })).toContainText(
		'Aprovada: 3 a favor, 0 contra e 0 abstenções (3 votos necessários)'
	);

	// Fim da plenária: o tópico 2 vai para o debate, e a delegação sorteada assume.
	await expect(telao.getByText(/Tópico em debate:/)).toBeVisible();
	await expect(eua.getByText('Debate · Formal-informal')).toBeVisible();
	await Promise.all([eua, russia, telao].map((p) => p.context().close()));
});

test('no debate, preside a delegação sorteada, e um pedido de fala chega ao painel em menos de 1 segundo', async ({
	page,
	browser
}) => {
	await entrar(page, C.conta(CONTAS.mesa));
	preside = await presidencia(page);
	expect(preside).not.toBe('Mesa');
	outra = PRESENTES.find((n) => n !== preside)!;

	const painel = await abrir(browser, C.conta(contaDaDelegacao(preside)), PRESIDENCIA);
	const fila = painel.getByRole('region', { name: 'Placas levantadas' });
	await expect(
		painel.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Sessão' })
	).toHaveAttribute('aria-current', 'true');

	const delegado = await abrir(browser, C.conta(contaDaDelegacao(outra)), SESSAO);
	await delegado.getByRole('button', { name: 'Levantar placa' }).click();
	await expect(fila).toContainText(outra, { timeout: 1_000 });
	await expect(delegado.getByRole('article', { name: 'A palavra' })).toContainText('Placa levantada');
	await Promise.all([painel, delegado].map((p) => p.context().close()));
});

test('Enter dá a palavra ao próximo, e os dois aparelhos mostram o mesmo tempo', async ({ browser }) => {
	const painel = await abrir(browser, C.conta(contaDaDelegacao(preside)), PRESIDENCIA);
	await expect(painel.getByRole('region', { name: 'Placas levantadas' })).toContainText(outra);
	const delegado = await abrir(browser, C.conta(contaDaDelegacao(outra)), SESSAO);

	// Passo 59: a placa não é ordem; o Enter dá a palavra ao primeiro dos próximos, que a
	// presidência escolhe.
	const placas = painel.getByRole('region', { name: 'Placas levantadas' });
	await placas.getByRole('button', { name: outra, exact: true }).click();
	await expect(painel.getByRole('region', { name: 'Próximos' })).toContainText(outra);
	await painel.keyboard.press('Enter');
	// O nome de quem fala, não o da fila "a seguir", que fica no mesmo cartão (passos 76 e 78).
	await expect(painel.getByRole('region', { name: 'Com a palavra' }).locator('.palco-nome')).toContainText(outra);
	await expect(delegado.getByRole('article', { name: 'A palavra' }).locator('.palco-nome')).toContainText(outra);

	const [aqui, la] = await Promise.all([
		painel.locator('[data-cronometro]').textContent(),
		delegado.locator('[data-cronometro]').textContent()
	]);
	expect(segundos(aqui)).toBeGreaterThan(60);
	expect(Math.abs(segundos(aqui) - segundos(la))).toBeLessThanOrEqual(1);
	await Promise.all([painel, delegado].map((p) => p.context().close()));
});

test('Espaço pausa e retoma o cronômetro, mas não dentro de um campo', async ({ browser }) => {
	const painel = await abrir(browser, C.conta(contaDaDelegacao(preside)), PRESIDENCIA);
	const palavra = painel.getByRole('region', { name: 'Com a palavra' });
	const delegado = await abrir(browser, C.conta(contaDaDelegacao(outra)), SESSAO);

	await painel.keyboard.press('Space');
	await expect(palavra.getByRole('status')).toHaveText('Pausado');
	await expect(delegado.getByRole('article', { name: 'A palavra' }).getByRole('status')).toHaveText('Pausado');
	const pausado = await palavra.locator('[data-cronometro]').textContent();
	await painel.waitForTimeout(1_500);
	await expect(palavra.locator('[data-cronometro]')).toHaveText(pausado!);

	// Digitar no campo não pausa nem retoma, e o valor digitado não some com os eventos ao vivo.
	// Passo 43: o tempo de fala fica nos ajustes, recolhidos.
	await painel.getByRole('button', { name: 'Ajustes da fala e do debate' }).click();
	await painel.getByLabel('Tempo de fala (segundos)').fill('120');
	await painel.getByLabel('Tempo de fala (segundos)').press('Space');
	await expect(palavra.getByRole('status')).toHaveText('Pausado');
	await delegado.getByRole('button', { name: 'Levantar placa' }).click();
	await expect(painel.getByRole('region', { name: 'Placas levantadas' })).toContainText(outra);
	await expect(painel.getByLabel('Tempo de fala (segundos)')).toHaveValue('120');

	await painel.keyboard.press('Escape'); // fecha os ajustes (passo 51: um modal)
	await painel.locator('h1').click();
	await painel.keyboard.press('Space');
	await expect(palavra.getByRole('status')).toHaveText('');
	await Promise.all([painel, delegado].map((p) => p.context().close()));
});

test('um ponto chega à presidência, e a resposta volta à delegação', async ({ browser }) => {
	// Pela Agora, que leva à Sessão com o modal já aberto (?ponto).
	const delegado = await abrir(browser, C.conta(contaDaDelegacao(outra)), '/');
	await delegado.getByRole('link', { name: 'Fazer um ponto ou moção' }).click();
	await delegado.waitForURL(/\/sessao\?ponto$/);
	await aoVivo(delegado);
	await delegado.getByRole('radio', { name: /^Ponto de dúvida/ }).check();
	await delegado.getByLabel('Detalhe (opcional)').fill('Qual é o tempo de fala?');
	await delegado.getByRole('button', { name: 'Enviar à mesa' }).click();
	await expect(delegado.getByRole('status').filter({ hasText: 'enviado' })).toBeVisible();

	// Passo 29: o bureau aprova, e só então a presidência vê o pedido.
	const painel = await abrir(browser, C.conta(contaDaDelegacao(preside)), PRESIDENCIA);
	const pontos = painel.getByRole('region', { name: 'Pontos e moções' });
	const semPedidos = painel.getByRole('region', { name: 'Para decidir' }).getByRole('button', { name: /^Pontos e moções\s*0/ });
	await expect(semPedidos).toBeVisible();
	await expect(delegado.getByRole('list', { name: 'Seus pontos e moções' })).toContainText('Aguardando a mesa');
	const mesa = await abrir(browser, C.conta(CONTAS.mesa), PRESIDENCIA);
	await abrirPainel(mesa, 'Pedidos para a mesa aprovar');
	await mesa
		.getByRole('region', { name: 'Pedidos para a mesa aprovar' })
		.getByRole('button', { name: `Em ordem: Ponto de dúvida, ${outra}` })
		.click();
	await expect(delegado.getByRole('list', { name: 'Seus pontos e moções' })).toContainText('Aprovado pela mesa');
	await abrirPainel(painel, 'Pontos e moções');
	await expect(pontos).toContainText('Qual é o tempo de fala?');
	await pontos.getByRole('button', { name: `Aceitar: Ponto de dúvida, ${outra}` }).click();
	await expect(painel.getByRole('dialog', { name: 'Pontos e moções' })).toBeHidden();
	await expect(semPedidos).toBeVisible();

	await expect(delegado.getByRole('list', { name: 'Seus pontos e moções' })).toContainText('Aceito');
	// Os eventos ao vivo (o bureau aprovou, a presidência aceitou) não reabrem o modal.
	await expect(delegado.getByRole('dialog', { name: 'Ponto ou moção' })).toBeHidden();
	await Promise.all([painel, delegado, mesa].map((p) => p.context().close()));
});

test('a delegação vê a ordem da presidência e quem preside agora', async ({ page }) => {
	await entrar(page, C.conta(contaDaDelegacao(outra)));
	await page.goto(SESSAO);
	await aoVivo(page);
	await page.getByText('Mais opções', { exact: true }).click();
	// No celular, o menu abre dentro da tela.
	await page.setViewportSize({ width: 360, height: 740 });
	expect((await page.locator('.nesta-sessao .mais-opcoes-corpo').boundingBox())!.x).toBeGreaterThanOrEqual(0);
	await page.getByRole('button', { name: 'Ordem da presidência' }).click();
	const ordem = page.getByRole('list', { name: 'Ordem da presidência' });
	await expect(ordem.getByRole('listitem')).toHaveCount(14);
	await expect(ordem.getByRole('listitem').filter({ hasText: 'Preside agora' })).toContainText(preside);
});

test('a delegação que preside a próxima sessão é avisada, e o aviso fecha', async ({ page }) => {
	await entrar(page, C.conta(contaDaDelegacao(outra)));
	await page.goto(SESSAO);
	await aoVivo(page);
	const aviso = page.getByRole('status').filter({ hasText: 'Sua delegação preside a próxima sessão.' });
	// Outro sorteio, só com ela: o aviso chega ao vivo.
	const mesa = await clienteComo(C.conta(CONTAS.mesa));
	const { data: d } = await mesa.from('delegacao').select('id, comite_id, comite!inner(sigla)').eq('comite.sigla', C.sigla).eq('nome', outra).single();
	expect((await mesa.rpc('sortear_presidencia', { p_comite: d!.comite_id, p_delegacoes: [d!.id] })).error).toBeNull();
	await expect(aviso).toBeVisible();
	await aviso.getByRole('button', { name: 'Fechar' }).click();
	await expect(aviso).toBeHidden();
	await page.reload();
	await aoVivo(page);
	await expect(aviso).toBeHidden();
});

test('quem não preside não usa o painel', async ({ page }) => {
	await entrar(page, C.conta(contaDaDelegacao(outra)));
	await page.goto(PRESIDENCIA);
	await expect(page.getByText('Você não preside esta sessão.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Pausar' })).toHaveCount(0);

	await page.goto(SESSAO);
	await expect(page.getByRole('link', { name: 'Painel' })).toHaveCount(0);
});

// Passo 60: a agenda do bureau (cadastro, alterações e adoção) está nos testes 22 e 56.

test.describe('telão em 1920 × 1080', () => {
	test.use({ viewport: { width: 1920, height: 1080 } });

	test('mostra orador, bandeira, cronômetro e o tópico, sem rolagem e sem a navegação do app', async ({ page }) => {
		await entrar(page, C.conta(CONTAS.mesa));
		await page.goto(TELAO);
		await aoVivo(page);

		const orador = page.getByRole('region', { name: 'Com a palavra' });
		await expect(orador).toContainText(outra);
		await expect(orador.locator('img.bandeira')).toBeVisible();
		await expect(orador.locator('[data-cronometro]')).toBeVisible();
		await expect(page.getByRole('heading', { level: 1 })).toContainText(/Sessão \d+ · Debate · Formal-informal/);
		await expect(page.getByText(/Tópico em debate:/)).toBeVisible();

		await expect(page.getByRole('navigation', { name: 'Principal' })).toHaveCount(0);
		await expect(page.getByRole('button')).toHaveCount(0);
		const sobra = await page.evaluate(() => {
			const raiz = document.documentElement;
			return [raiz.scrollWidth - raiz.clientWidth, raiz.scrollHeight - raiz.clientHeight];
		});
		expect(sobra).toEqual([0, 0]);
	});

	test('aparência do telão', async ({ page }) => {
		test.skip(!process.env.CAPTURAS, 'capturas só no contêiner (npm run capturas)');
		await page.clock.install();
		await entrar(page, C.conta(CONTAS.mesa));
		await page.goto(TELAO);
		await aoVivo(page);
		await expect(page.getByRole('region', { name: 'Com a palavra' })).toContainText(outra);
		// Depois de uma votação, a grade fica 30 s na tela (passo 23): o relógio pula esse tempo.
		await page.clock.fastForward(30_000);
		await expect(page.getByRole('complementary', { name: 'Próximos oradores' })).toBeVisible();
		// A presidência do rodízio depende de quantas vezes o fluxo já rodou: fica invisível.
		await expect(page).toHaveScreenshot('telao.png', { mask: [page.locator('.cronometro')], stylePath: OCULTAR_RODIZIO });
	});
});

test('aparência do painel da presidência', async ({ page }) => {
	test.skip(!process.env.CAPTURAS, 'capturas só no contêiner (npm run capturas)');
	await entrar(page, C.conta(contaDaDelegacao(preside)));
	await page.goto(PRESIDENCIA);
	await aoVivo(page);
	await expect(page.getByRole('region', { name: 'Com a palavra' })).toContainText(outra);
	// Quem preside muda com o rodízio: o nome da conta e o subtítulo ficam invisíveis.
	await expect(page).toHaveScreenshot('presidencia.png', {
		fullPage: true,
		mask: [page.locator('.cronometro')],
		stylePath: OCULTAR_RODIZIO
	});
});

for (const tema of ['light', 'dark'] as const) {
	test(`as telas da sessão não têm erros de acessibilidade (tema ${tema})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: tema });
		await entrar(page, C.conta(contaDaDelegacao(preside)));
		for (const [rota, titulo] of [
			[SESSAO, /^Painel/], // passo 59: para quem preside, a sessão é o painel
			[PRESIDENCIA, 'Painel'],
			[AGENDA, 'Agenda']
		] as const) {
			await page.goto(rota);
			await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
			await semErrosDeAcessibilidade(page);
		}
		await sair(page);
		await expect(page).toHaveURL(/\/entrar$/);

		await entrar(page, C.conta(CONTAS.mesa));
		for (const rota of [CHAMADA, PRESIDENCIA, TELAO]) {
			await page.goto(rota);
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
			await aoVivo(page);
			await semErrosDeAcessibilidade(page);
		}
	});
}

// Passo 59: uma presidência por vez. A delegação da vez conduz, vota e fala no painel; a
// mesa vê só o bureau; não há "Passar a presidência".
test('uma presidência por vez: a delegação conduz e vota no painel; a mesa vê os pedidos', async ({ browser }) => {
	const painel = await abrir(browser, C.conta(contaDaDelegacao(preside)), PRESIDENCIA);
	await expect(painel.getByRole('button', { name: 'Passar a presidência' })).toHaveCount(0);
	// Passo 76: quem preside também está na lista das delegações, para se dar a palavra.
	await expect(painel.locator('.painel-delegacoes button.delegacao-linha', { hasText: preside })).toBeVisible();
	await expect(painel.getByRole('button', { name: 'Pausar' })).toBeVisible();
	const mesa = await abrir(browser, C.conta(CONTAS.mesa), PRESIDENCIA);
	await expect(mesa.getByRole('region', { name: 'Sessão ao vivo' })).toContainText(preside);
	await expect(mesa.getByRole('button', { name: 'Pausar' })).toHaveCount(0);
	// A delegação que preside, ao abrir a sessão, vai direto ao painel.
	await painel.goto(SESSAO);
	await expect(painel).toHaveURL(PRESIDENCIA);
	await Promise.all([painel, mesa].map((p) => p.context().close()));
});
