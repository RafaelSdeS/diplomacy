import { expect, test, type Browser, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { contaDoTreino, isolado } from '../scripts/delegacoes.ts';
import { abrirAcao, clienteComo, comiteEmDebate, entrar, prazoVencido } from './ajuda.ts';

// Passo 69: a crise no padrão da sala. Lançada a crise, o comitê responde num documento de toda a
// sala: o redator (ou a delegação sem bloco) propõe, quem preside aceita, a mesa leva à fase de ação
// e aprova; o telão mostra a contagem com a cláusula em foco. Nas notas, a diretiva conjunta e o
// "pede ajuste" que reabre a nota. A cópia do TREINO só deste arquivo.
const C = isolado('69');
// Passo 70: quem lança a crise é a mesa.
const CRISE = C.conta('mesa-treino@exemplo.test');
const MESA = C.conta('mesa-treino@exemplo.test');
const BRASIL = C.conta(contaDoTreino('Brasil'));
const CHILE = C.conta(contaDoTreino('Chile'));
const marca = Date.now();
const TITULO = `Bloqueio do porto ${marca}`;
const CLAUSULA = `Exige a reabertura do porto ${marca}`;
const NOTEBOOK = { viewport: { width: 1366, height: 768 } };

test.describe.configure({ mode: 'serial' });
test.beforeEach(({}, info) => {
	test.skip(info.project.name !== 'notebook', 'a crise do comitê de teste é uma só');
});

let comite = '';
let incidente = '';
let resposta = '';

test.beforeAll(async ({}, info) => {
	if (info.project.name !== 'notebook') return;
	({ comite } = await comiteEmDebate(MESA, C.sigla, BRASIL));
	// Começa limpo: encerra as crises e responde as notas que sobraram de outra execução.
	const crise = await clienteComo(CRISE);
	for (const a of (await crise.from('incidente_comite').select('incidente:incidente_crise(id, encerrado_em)').eq('comite_id', comite)).data ?? [])
		if (a.incidente && !a.incidente.encerrado_em) await crise.rpc('encerrar_incidente', { p_id: a.incidente.id, p_desfecho: 'fracassou', p_texto: '' });
	const pendentes = (await crise.from('nota_crise').select('id').eq('comite_id', comite).in('status', ['pendente', 'em_analise'])).data ?? [];
	if (pendentes.length) await crise.rpc('responder_notas', { p_ids: pendentes.map((n) => n.id), p_status: 'aprovada', p_resposta: 'Ok.' });
});

const aoVivo = (page: Page) => expect(page.locator('[data-ao-vivo="sim"]')).toBeVisible({ timeout: 10_000 });
async function abrir(browser: Browser, conta: string, rota: string) {
	const page = await (await browser.newContext(NOTEBOOK)).newPage();
	await entrar(page, conta);
	await page.goto(rota);
	await aoVivo(page);
	return page;
}

test('a sala responde à crise: o alerta abre a resposta, a mesa aceita a proposta, leva à fase de ação e aprova', async ({ browser }) => {
	const crise = await clienteComo(CRISE);
	const lancada = await crise.rpc('lancar_incidente', { p_comites: [comite], p_titulo: TITULO, p_texto: 'O porto foi bloqueado.', p_minutos: 20 });
	expect(lancada.error).toBeNull();
	incidente = lancada.data!;
	const topicoAntes = (await crise.from('estado_sessao').select('topico_atual').eq('comite_id', comite).single()).data?.topico_atual;

	// O Brasil, sem bloco, é a própria redatora: abre a resposta pelo alerta e propõe.
	const brasil = await abrir(browser, BRASIL, `/comite/${C.sigla}/sessao`);
	await brasil.getByRole('article', { name: TITULO }).getByRole('link', { name: 'Abrir a resposta do comitê' }).click();
	await expect(brasil.getByRole('heading', { level: 1 })).toHaveText(`Resposta à crise: ${TITULO}`);
	resposta = brasil.url().split('/').at(-2)!;
	await expect(brasil.getByRole('button', { name: 'Propor uma cláusula nova' })).toBeInViewport();
	await brasil.getByRole('button', { name: 'Propor uma cláusula nova' }).click();
	const formulario = brasil.getByRole('dialog', { name: 'Propor uma cláusula nova' });
	await formulario.getByLabel('Texto da cláusula').fill(CLAUSULA);
	await formulario.getByRole('button', { name: 'Propor', exact: true }).click();
	await expect(brasil.getByRole('status')).toHaveText('Proposta feita, já com o apoio da sua delegação. A sala debate e marca a posição; quem preside decide.');

	// Quem preside (a mesa) aceita, sem o sinal de consenso: confirma antes.
	const mesa = await abrir(browser, MESA, `/documento/${resposta}/sala`);
	const descricao = `Incluir (Operativa): "${CLAUSULA}"`;
	await mesa.getByRole('button', { name: /cláusulas? novas? propostas?/ }).click();
	await mesa.getByRole('group', { name: `Decidir: ${descricao}` }).getByRole('button', { name: 'Aceitar' }).click();
	await mesa.getByRole('dialog', { name: 'Aceitar sem o sinal de consenso?' }).getByRole('button', { name: 'Aceitar' }).click();
	await expect(mesa.getByRole('status')).toHaveText('Proposta aceita: o texto mudou.');
	await mesa.keyboard.press('Escape');

	// A cláusula em foco vai ao telão, ao lado da contagem, no lugar do briefing.
	await mesa.getByRole('article', { name: 'Texto do documento' }).getByRole('button', { name: new RegExp(CLAUSULA) }).click();
	await mesa.getByRole('dialog').getByRole('button', { name: 'Pôr em foco' }).click();
	await mesa.keyboard.press('Escape');
	const telao = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
	await entrar(telao, MESA);
	await telao.goto(`/telao/${C.sigla}`);
	const faixa = telao.locator('.telao-crise', { hasText: TITULO });
	await expect(faixa.locator('.telao-crise-prazo')).toHaveText(/^(20:00|19:\d\d)$/);
	await expect(faixa.locator('.telao-crise-foco')).toContainText(CLAUSULA);
	await expect(faixa).not.toContainText('O porto foi bloqueado.');

	// Sem as 5 assinaturas, a mesa ainda não leva à fase de ação; com elas, leva.
	await expect(mesa.getByRole('button', { name: 'Levar à fase de ação' })).toHaveAttribute('aria-disabled', 'true');
	for (const nome of ['Argentina', 'Bolívia', 'Brasil', 'Chile', 'Paraguai'])
		expect((await (await clienteComo(C.conta(contaDoTreino(nome)))).rpc('assinar', { p_documento: resposta, p_assinar: true })).error).toBeNull();
	await mesa.reload();
	await mesa.getByRole('button', { name: 'Levar à fase de ação' }).click();
	await mesa.getByRole('dialog', { name: 'Levar a resposta à crise à fase de ação?' }).getByRole('button', { name: 'Levar à fase de ação' }).click();
	await expect(mesa.getByRole('status')).toHaveText('A resposta à crise está na fase de ação.');
	await expect(mesa.getByRole('link', { name: 'Conduzir a fase de ação' })).toBeVisible();

	// Aprovada por consenso (na Presidência; aqui pela API), a sala volta ao debate do mesmo tópico.
	const mesaApi = await clienteComo(MESA);
	expect((await mesaApi.rpc('aprovar_por_consenso', { p_documento: resposta })).error).toBeNull();
	const estado = (await mesaApi.from('estado_sessao').select('fase, topico_atual').eq('comite_id', comite).single()).data!;
	expect(estado).toEqual({ fase: 'debate', topico_atual: topicoAntes });
	await brasil.reload();
	await expect(brasil.getByText('Aprovada: é a resolução de crise do comitê.')).toBeVisible();
	await Promise.all([brasil, mesa, telao].map((p) => p.context().close()));
});

test('a diretiva conjunta: o Chile assina o convite do Brasil; com "pede ajuste", o Brasil corrige e reenvia', async ({ browser }) => {
	const titulo = `Escolta naval ${marca}`;
	const brasil = await abrir(browser, BRASIL, `/comite/${C.sigla}/crise`);
	await abrirAcao(brasil, 'Escrever nota ou diretiva');
	const escrever = brasil.getByRole('dialog', { name: 'Escrever nota ou diretiva' });
	await escrever.getByRole('radio', { name: 'Diretiva (ação da delegação)' }).check();
	await escrever.getByLabel('Título').fill(titulo);
	await escrever.getByLabel('Texto').fill('Navios do Brasil e do Chile escoltam os cargueiros.');
	await escrever.getByRole('button', { name: 'Escolher coautoras: Delegações coautoras (opcional)' }).click();
	const lista = brasil.getByRole('dialog', { name: 'Delegações coautoras (opcional)' });
	await lista.getByRole('checkbox', { name: /^Chile/ }).check();
	await lista.getByRole('button', { name: 'Pronto' }).click();
	await escrever.getByRole('button', { name: 'Enviar à mesa' }).click();
	await expect(brasil.getByRole('status')).toHaveText('Diretiva enviada à mesa.');
	const minhas = brasil.getByRole('region', { name: /^Notas de Brasil/ });
	await expect(minhas.getByRole('listitem').filter({ hasText: titulo })).toContainText('Conjunta com: Chile (convidada)');

	// O Chile recebe o convite e assina; a diretiva passa às notas dele.
	const chile = await abrir(browser, CHILE, `/comite/${C.sigla}/crise`);
	const convites = chile.getByRole('region', { name: 'Convites para assinar' });
	await convites.getByRole('listitem').filter({ hasText: titulo }).getByRole('button', { name: 'Assinar a diretiva' }).click();
	await expect(chile.getByRole('status')).toHaveText('Diretiva assinada.');
	await expect(chile.getByRole('region', { name: /^Notas de Chile/ }).getByRole('listitem').filter({ hasText: titulo })).toContainText('Diretiva conjunta de Brasil');
	await expect(minhas.getByRole('listitem').filter({ hasText: titulo })).toContainText('Conjunta com: Chile', { timeout: 10_000 });
	await expect(minhas.getByRole('listitem').filter({ hasText: titulo })).not.toContainText('convidada');

	// A crise pede ajuste; o Brasil corrige a mesma nota, que volta à fila.
	const crise = await clienteComo(CRISE);
	const nota = (await crise.from('nota_crise').select('id').eq('comite_id', comite).eq('titulo', titulo).single()).data!.id;
	expect((await crise.rpc('responder_notas', { p_ids: [nota], p_status: 'pede_ajuste', p_resposta: 'Quantos navios?' })).error).toBeNull();
	const item = minhas.getByRole('listitem').filter({ hasText: titulo });
	await item.getByRole('button', { name: 'Corrigir e reenviar' }).click({ timeout: 10_000 });
	const ajuste = brasil.getByRole('dialog', { name: 'Corrigir e reenviar' });
	await expect(ajuste).toContainText('Quantos navios?');
	await ajuste.getByLabel('Texto').fill('Quatro navios do Brasil e dois do Chile escoltam os cargueiros.');
	await ajuste.getByRole('button', { name: 'Reenviar à mesa' }).click();
	await expect(brasil.getByRole('status')).toHaveText('Nota corrigida e reenviada: ela voltou à fila.');
	await expect(item).toContainText('Na fila');
	await Promise.all([brasil, chile].map((p) => p.context().close()));
});

test('com o prazo esgotado, a equipe é lembrada de registrar o desfecho, e o telão diz "Prazo esgotado"', async ({ browser }) => {
	await prazoVencido(incidente);
	const equipe = await abrir(browser, CRISE, `/crise/${C.sigla}`);
	await expect(equipe.getByRole('alert').filter({ hasText: `Prazo esgotado: ${TITULO}. Registre o desfecho.` })).toBeVisible();
	const telao = await abrir(browser, MESA, `/telao/${C.sigla}`);
	await expect(telao.locator('.telao-crise', { hasText: TITULO }).locator('.telao-crise-prazo')).toHaveText('Prazo esgotado');

	// O desfecho encerra a crise; a resposta aprovada continua à vista, só para leitura.
	await equipe.getByRole('alert').getByRole('button', { name: `Encerrar: ${TITULO}` }).click();
	await equipe.getByRole('form', { name: `Encerrar: ${TITULO}` }).getByRole('button', { name: 'Encerrar a crise' }).click();
	await expect(equipe.getByRole('status').filter({ hasText: 'Crise encerrada.' })).toBeVisible();
	await Promise.all([equipe, telao].map((p) => p.context().close()));
});

for (const tema of ['light', 'dark'] as const) {
	test(`a resposta à crise e a crise do delegado não têm erros de acessibilidade (tema ${tema})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: tema });
		await entrar(page, BRASIL);
		for (const rota of [`/documento/${resposta}/sala`, `/comite/${C.sigla}/crise`]) {
			await page.goto(rota);
			await aoVivo(page);
			const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
			expect(violations).toEqual([]);
		}
	});
}
