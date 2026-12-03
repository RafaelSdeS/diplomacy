<script lang="ts">
	import { untrack } from 'svelte';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { contador } from '#lib/contador.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { goto, invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import type { Database } from '#lib/database.types.ts';
	import { nomeDoDocumento, STATUS_DOCUMENTO } from '#lib/formatacao.ts';
	import { assinaturasDesconfianca, REGRAS_VOTACAO } from '#lib/votacao.ts';
	import { bureauPreside, momentoDoDebate, pausaRestanteSeg, descreverPonto, ehPonto, FORMAS, mensagemDeErro, MOCOES_COM_LISTA, SITUACAO_PONTO, type TipoPonto } from '#lib/sessao.ts';
	import { supabase } from '#lib/supabase.ts';
	import AoVivo from '#lib/ui/AoVivo.svelte';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import Cronometro from '#lib/ui/Cronometro.svelte';
	import Contagem from '#lib/ui/Contagem.svelte';
	import Confirmar from '#lib/ui/Confirmar.svelte';
	import Votar from '#lib/ui/Votar.svelte';
	import { filtrarDelegacoes, LISTA_LONGA } from '#lib/filtro.ts';
	import { manterTelaAcesa } from '#lib/aparelho.ts';
	import { dica } from '#lib/dica.ts';
	import AlertaCrise from '#lib/ui/AlertaCrise.svelte';
	import AcaoEmModal from '#lib/ui/AcaoEmModal.svelte';
	import LancarCrise from '#lib/ui/LancarCrise.svelte';
	import Siren from '@lucide/svelte/icons/siren';
	import { TABELAS_SESSAO } from '#lib/tempo-real.ts';
	import { resumoDaFila, semVoz } from '#lib/crise.ts';
	import { relogioDebate, restanteSeg, temDebate } from '#lib/cronometro.ts';
	import GradeVotos from '#lib/ui/GradeVotos.svelte';
	import FichaVotacao from '#lib/ui/FichaVotacao.svelte';
	import FichaPonto from '#lib/ui/FichaPonto.svelte';
	import Modal from '#lib/ui/Modal.svelte';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import {
		escolhasPermitidas,
		ESCOLHAS,
		ETAPAS,
		FASES,
		listaAtiva,
		proximoDaLista,
		textoResultado,
		type Escolha
	} from '#lib/votacao.ts';
	import ListaEscolha from '#lib/ui/Escolha.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	type Funcoes = Database['public']['Functions'];

	let diferenca = $state(0);
	let erro = $state('');
	let tempoFala = $state(0);
	let forma = $state<'formal_informal' | 'formal_formal' | 'informal_informal'>('formal_informal');
	let minutos = $state<number | null>(null);

	const comite = $derived(data.comite.id);
	const sessao = $derived(data.estado?.sessao);
	const ehMesa = $derived(
		data.participacoes.some((p) => (p.papel === 'mesa' && p.comite_id === data.comite.id) || p.papel === 'secretaria')
	);
	// Passo 59: as placas levantadas não são uma ordem: em ordem alfabética, sem número. A ordem
	// de fala é a dos próximos, que a presidência monta.
	// Passo 66: no debate por lista (formal-formal no debate), a fila é a lista de oradores, na ordem
	// em que as placas subiram; no formal-informal, em ordem alfabética, e a presidência escolhe.
	const porLista = $derived(data.fase === 'debate' && data.estado?.forma === 'formal_formal');
	const fila = $derived(
		porLista
			? [...(sessao?.pedidos ?? [])]
			: [...(sessao?.pedidos ?? [])].sort((a, b) => (a.delegacao?.nome ?? '').localeCompare(b.delegacao?.nome ?? ''))
	);
	const pontosAbertos = $derived((sessao?.pontos ?? []).filter((p) => !['aceito', 'recusado', 'retirado'].includes(p.status)));
	const emDiscussao = $derived(pontosAbertos.find((p) => p.status === 'em_discussao'));
	// Passo 29: com uma delegação presidindo, o bureau aprova antes e a presidência só vê o aprovado.
	const presidePeloBureau = $derived(bureauPreside(data.fase, data.estado?.mesa_assumiu, sessao?.presidencia?.id));
	const paraJulgar = $derived(pontosAbertos.filter((p) => p.status === 'aberto' && p.aprovado_bureau == null));
	const paraConceder = $derived(
		presidePeloBureau ? pontosAbertos : pontosAbertos.filter((p) => p.status !== 'aberto' || p.aprovado_bureau)
	);
	let motivo = $state<Record<string, string>>({});
	// Passo 47: as fichas da votação e do ponto, abertas pelo nome, sem mudar a URL.
	let verVotacao = $state(false);
	let pontoVisto = $state<string | null>(null);
	const pontoDaFicha = $derived(sessao?.pontos.find((p) => p.id === pontoVisto));
	const julgar = (ponto: string, emOrdem: boolean) =>
		rpc('julgar_ponto', { p_ponto: ponto, p_em_ordem: emOrdem, p_motivo: emOrdem ? undefined : motivo[ponto] || undefined });
	const lista = $derived(listaAtiva(data.lista, emDiscussao?.id, data.fase));
	const proximo = $derived(proximoDaLista(lista));
	const pausado = $derived(data.estado?.cronometro_pausado_restante_seg !== null);
	// O relógio do debate (passo 28): minutos da forma de debate, separados da fala.
	let agora = $state(Date.now());
	$effect(() => {
		const relogio = setInterval(() => (agora = Date.now()), 1000);
		return () => clearInterval(relogio);
	});
	const comDebate = $derived(!!data.estado && temDebate(data.estado));
	// Passo 70: a mesa lança a crise daqui; os comitês em que é mesa permitem a crise conjunta.
	let modalCrise = $state<AcaoEmModal>();
	const meusComites = $derived(
		data.participacoes.filter((p) => p.papel === 'mesa' && p.comite_id && p.crise_ligada).map((p) => ({ id: p.comite_id!, sigla: p.comite_sigla! }))
	);
	const notasEsperando = $derived(data.crise ? resumoDaFila(data.crise.notas, agora + diferenca) : null);
	const debatePausado = $derived(data.estado?.debate_pausado_restante_seg != null);
	const debateEsgotado = $derived(
		!!data.estado && comDebate && data.estado.forma === 'informal_informal'
			&& restanteSeg(relogioDebate(data.estado), agora + diferenca) === 0
	);
	const aplicarTempo = (seg: number) => rpc('aplicar_tempo_fala', { p_comite: comite, p_seg: seg });
	// Debate rápido (passo 30): a pausa depois de cada fala e a lista curta escolhida entre as placas.
	const momento = $derived(data.estado ? momentoDoDebate(data.estado, agora + diferenca) : null);
	const proximos = $derived(sessao?.proximos ?? []);
	let escolhidos = $state<string[]>([]);
	const escolher = (delegacao: string) =>
		(escolhidos = escolhidos.includes(delegacao)
			? escolhidos.filter((d) => d !== delegacao)
			: escolhidos.length < 4
				? [...escolhidos, delegacao]
				: escolhidos);
	const definirProximos = () =>
		rpc('definir_proximos', { p_comite: comite, p_delegacoes: escolhidos }).then(() => (escolhidos = []));
	const baixarTodas = () => rpc('baixar_todas_placas', { p_comite: comite });
	// Passo 31: a mesa assume a delegação de quem faltou.
	const representada = $derived(data.representacoes.find((r) => r.pessoa_id === data.usuario?.id)?.delegacao ?? null);
	const ausentes = $derived(new Set(data.delegacoes.filter((d) => !sessao?.presenca.some((p) => p.delegacao_id === d.id)).map((d) => d.id)));
	const paraAssumir = $derived([...data.delegacoes].sort((a, b) => Number(ausentes.has(b.id)) - Number(ausentes.has(a.id))));
	let assumir = $state('');
	// Passo 43: o raro fica recolhido (assumir delegação, ajustes de tempo e forma), e o
	// estado aberto sobrevive às recargas ao vivo.
	let representarAberto = $state(false);
	// Passo 59: acabada a presidência (fim da sessão ou não-confiança), a delegação volta à sessão.
	let presidia = untrack(() => data.podePresidir);
	$effect(() => {
		if (data.podePresidir) presidia = true;
		else if (presidia && !ehMesa) void goto(`/comite/${data.comite.sigla}/sessao?fim-da-presidencia`);
	});
	// Passo 59: o motivo de a mesa assumir (caso excepcional) e a delegação da vez ausente.
	let motivoMesa = $state('');
	const daVezAusente = $derived(
		!!sessao?.presidencia && !!sessao.presenca.length && !sessao.presenca.some((p) => p.delegacao_id === sessao.presidencia?.id)
	);
	// Passo 59: a delegação que preside também é delegação: vota e discursa daqui.
	const minha = $derived(data.participacoes.find((p) => p.comite_id === data.comite.id && p.papel === 'delegado'));
	const souDaVez = $derived(!!minha?.delegacao_id && sessao?.presidencia?.id === minha.delegacao_id && data.podePresidir);
	let modalAjustes = $state<Modal>();
	let modalPontos = $state<Modal>();
	let modalBureau = $state<Modal>();
	let modalChegadas = $state<Modal>();
	let modalProjetos = $state<Modal>();
	// Passo 64: o projeto na fase de ação leva até aqui com ?projetos, e a lista já abre.
	$effect(() => {
		if (modalProjetos && page.url.searchParams.has('projetos')) untrack(() => modalProjetos?.abrir());
	});
	// Passo 51 (lote 1): uma ação dentro do modal fecha ele e volta ao painel (a ficha, não).
	const fecharAoAgir = (m: Modal | undefined) => (e: MouseEvent) => {
		if ((e.target as Element).closest('button:not(.abre-ficha)')) setTimeout(() => m?.fechar(), 400);
	};
	// A presidência em vigor, com a bandeira quando é uma delegação.
	const quemPreside = $derived(
		sessao && data.estado && !bureauPreside(data.fase, data.estado.mesa_assumiu, sessao.presidencia?.id) ? sessao.presidencia : null
	);
	// Passo 33: os números abrem o que contam.
	const paginaDe = (id: string) => `/comite/${data.comite.sigla}/delegacao/${id}`;
	const nomeDe = (id: string) => data.delegacoes.find((d) => d.id === id)?.nome ?? '';
	const chamada = $derived(
		data.delegacoes
			.filter((d) => d.situacao !== 'suspensa')
			.map((d) => ({ d, presente: !ausentes.has(d.id) }))
			.sort((a, b) => Number(b.presente) - Number(a.presente))
			.map(({ d, presente }) => ({ texto: `${d.nome} · ${presente ? t('presente') : t('ausente')}`, href: paginaDe(d.id) }))
	);
	const presentesN = $derived(chamada.length - [...ausentes].filter((id) => data.delegacoes.find((d) => d.id === id)?.situacao !== 'suspensa').length);
	const correndo = $derived(!!data.estado?.cronometro_inicio && !pausado);
	const votacao = $derived(data.votacao);
	const meuVoto = $derived(votacao?.votos.find((v) => v.delegacao_id === minha?.delegacao_id)?.escolha);
	const possoVotar = $derived(
		votacao?.aberta && minha
			? escolhasPermitidas(
					votacao.tipo,
					data.delegacoes.find((d) => d.id === minha.delegacao_id)?.situacao,
					sessao?.presenca.find((p) => p.delegacao_id === minha.delegacao_id)?.situacao
				)
			: []
	);
	// Quem pode votar nesta votação: presentes, menos suspensas (e observadoras, na substantiva).
	const votantes = $derived(
		data.delegacoes.filter(
			(d) =>
				votacao &&
				escolhasPermitidas(votacao.tipo, d.situacao, sessao?.presenca.find((p) => p.delegacao_id === d.id)?.situacao)
					.length > 0
		)
	);

	// O campo segue o tempo de fala gravado na sessão, mas só quando ele muda: outros
	// eventos ao vivo (uma placa levantada) não apagam o que a presidência digitou.
	const tempoGravado = $derived(data.estado?.tempo_fala_seg);
	$effect(() => {
		if (tempoGravado) tempoFala = tempoGravado;
	});

	async function executar(acao: PromiseLike<{ error: { code?: string; message?: string } | null }>) {
		erro = '';
		const { error } = await acao;
		if (error) erro = mensagemDeErro(error);
		await invalidate('app:sessao-ao-vivo');
	}
	// Chama uma função do banco com nome e argumentos checados pelos tipos gerados.
	let pedidoDe = $state('');
	// A lista de votos de placa fica aberta entre as recargas ao vivo (e abre sozinha na nominal).
	let chamadaAberta = $state(false);
	$effect(() => {
		if (votacao?.aberta && votacao.nominal) chamadaAberta = true;
	});
	let parte = $state<string[]>([]);
	const rpc = <F extends keyof Funcoes>(funcao: F, args: Funcoes[F]['Args']) => executar(supabase.rpc(funcao, args));

	// Abrir, encerrar e aceitar quem chegou depois (passo 21).
	$effect(manterTelaAcesa);
	let buscaVotos = $state('');
	// Passo 41: a fila de placas também ganha o filtro quando passa de 12 delegações.
	let buscaFila = $state('');
	const filaVisivel = $derived(buscaFila.trim() ? fila.filter((p) => p.delegacao && filtrarDelegacoes([p.delegacao], buscaFila).length) : fila);
	const encerrarSessao = () => rpc('encerrar_sessao', { p_comite: comite });
	const confirmarPresenca = (delegacao: string) =>
		executar(supabase.from('presenca').upsert({ sessao_id: sessao!.id, comite_id: comite, delegacao_id: delegacao }));
	async function abrirSessao() {
		await executar(supabase.rpc('abrir_sessao', { p_comite: comite }));
		if (!erro) await goto(`/comite/${data.comite.sigla}/sessao/chamada`);
	}
	const duracaoMin = (r: { inicio: string; fim: string }) => Math.max(1, Math.round((Date.parse(r.fim) - Date.parse(r.inicio)) / 60_000));

	// Sem delegação (null), encerra a fala. Os tipos gerados não sabem que o argumento aceita null.
	const darPalavra = (delegacao: string | null) =>
		rpc('dar_palavra', { p_comite: comite, p_delegacao: delegacao as string, p_seg: tempoFala });
	const pausarOuRetomar = () =>
		pausado ? rpc('retomar', { p_comite: comite }) : correndo ? rpc('pausar', { p_comite: comite }) : undefined;
	const registrar = (delegacao: string, escolha: Escolha) =>
		rpc('registrar_voto', { p_votacao: votacao!.id, p_delegacao: delegacao, p_escolha: escolha });

	function mudarForma(evento: SubmitEvent) {
		evento.preventDefault();
		void rpc('mudar_forma', { p_comite: comite, p_forma: forma, p_minutos: minutos ?? undefined });
	}

	// Atalhos: Espaço pausa ou retoma; Enter dá a palavra ao primeiro dos próximos (ou ao
	// próximo da lista de oradores), nunca à placa mais antiga (passo 59); B baixa todas as
	// placas. Só fora de campos e botões.
	function atalho(evento: KeyboardEvent) {
		const alvo = evento.target as HTMLElement;
		if (alvo.closest('input, textarea, select, button:not([aria-disabled="true"]), a, summary, dialog, [contenteditable]')) return;
		const seguinte = proximos[0]?.delegacao?.id ?? proximo?.delegacao?.id;
		if (evento.key === ' ') {
			evento.preventDefault();
			void pausarOuRetomar();
		} else if (evento.key === 'Enter' && seguinte) {
			evento.preventDefault();
			void darPalavra(seguinte);
		} else if (evento.key.toLowerCase() === 'b') {
			evento.preventDefault();
			void baixarTodas();
		}
	}
</script>

<svelte:window onkeydown={data.podePresidir && sessao ? atalho : undefined} />

<svelte:head>
	<title>{tituloDaAba(t('Presidência'), data.comite.sigla)}</title>
</svelte:head>

<!-- Passo 66: o título e a barra da sessão numa linha só: a altura que sobra vai para as colunas. -->
<div class="topo-painel">
	<div>
		<p class="rotulo">
			{t('Comitê')} · {data.comite.sigla}
			<AoVivo
				comiteId={data.comite.id}
				canais={data.crise ? [`mesa:${data.comite.id}`] : []}
				tabelas={data.crise ? [...TABELAS_SESSAO, 'nota_crise', 'crise_preparada'] : TABELAS_SESSAO}
				bind:diferenca
			/>
		</p>
		<h1>
			{t('Presidência')}{#if quemPreside}<span class="painel-quem">{' · '}<Bandeira codigo={quemPreside.bandeira} /> {quemPreside.nome}</span
				>{:else if sessao}<span class="painel-quem">{' · '}{t('Mesa')}</span>{/if}
		</h1>
	</div>
	{#if (data.podePresidir || ehMesa) && data.estado && sessao}
		<div class="barra-painel">
			<p class="suave">
				<Contagem rotulo={t('Presentes: {n} de {total}', { n: presentesN, total: chamada.length })} itens={chamada} /> ·
				{t('Sessão {n}', { n: sessao.numero })} · {FASES[data.fase]} · {FORMAS[data.estado.forma]}
			</p>
			<div class="acoes">
				{#if ehMesa}
					<a
						class="botao botao--secundario botao--pequeno"
						href={`/comite/${data.comite.sigla}/sessao/chamada`}
						{@attach dica(t('Confirmar as chegadas e ver a ordem da presidência.'))}>{t('Chamada')}</a
					>
					<a
						class="botao botao--secundario botao--pequeno"
						href={`/comite/${data.comite.sigla}/sessao/agenda`}
						{@attach dica(t('Os itens do tópico e as alterações propostas.'))}>{t('Agenda')}</a
					>
					{#if data.crise}
						<AcaoEmModal
							bind:this={modalCrise}
							pequeno
							secundario
							rotulo={t('Lançar crise')}
							titulo={t('Lançar uma crise')}
							icone={Siren}
							descricao={t('Lance uma crise preparada com um toque, ou escreva uma agora.')}
						>
							<LancarCrise
								comite={data.comite}
								delegacoes={data.delegacoes}
								comites={meusComites}
								preparadas={data.crise.preparadas}
								dependencia="app:sessao-ao-vivo"
								aoLancar={() => modalCrise?.fechar()}
							/>
						</AcaoEmModal>
						{#if notasEsperando?.pendentes}
							<a
								class={['botao botao--pequeno', !notasEsperando.alerta && 'botao--secundario']}
								href={`/crise/${data.comite.sigla}`}
								{@attach dica(t('A fila de notas da crise, para responder às delegações.'))}
								>{notasEsperando.pendentes === 1 ? t('1 nota esperando') : t('{n} notas esperando', { n: notasEsperando.pendentes })}</a
							>
						{/if}
					{/if}
					<!-- Passo 59: a mesa assume só em caso excepcional, com motivo; devolver volta à mesma delegação. -->
					{#if data.fase === 'debate' && sessao.presidencia}
						<details class="menu-painel">
							<summary class="botao botao--secundario botao--pequeno" {@attach dica(t('O caso excepcional: a mesa assume ou devolve a presidência.'))}>{t('Mais opções')}</summary>
							<section class="cartao" aria-label={t('Caso excepcional')}>
								{#if data.estado.mesa_assumiu}
									<button
										class="botao botao--secundario botao--pequeno"
										type="button"
										{@attach dica(t('A delegação da vez volta a conduzir o debate.'))}
										onclick={() => rpc('assumir_presidencia', { p_comite: comite, p_assumir: false })}
										>{t('Devolver a presidência a {delegacao}', { delegacao: sessao.presidencia.nome })}</button
									>
								{:else}
									<label class="campo">
										{t('Motivo (caso excepcional)')}
										<input maxlength="200" bind:value={motivoMesa} />
									</label>
									<Confirmar
										classe="botao botao--secundario botao--pequeno"
										rotulo={t('Mesa assume a presidência')}
										pergunta={t('A mesa assume a presidência desta sessão?')}
										explicacao={t('Só em caso excepcional. A delegação da vez fica sem os controles até a mesa devolver.')}
										acao={() => rpc('assumir_presidencia', { p_comite: comite, p_assumir: true, p_motivo: motivoMesa })}
									/>
								{/if}
							</section>
						</details>
					{/if}
					<details class="menu-painel" bind:open={representarAberto}>
						<summary class="botao botao--secundario botao--pequeno" {@attach dica(t('A mesa age no lugar de uma delegação que faltou.'))}>{representada ? t('No lugar de {delegacao}', { delegacao: representada.nome }) : t('Assumir uma delegação')}</summary>
						<section class="cartao" aria-labelledby="t-representar">
							<h2 id="t-representar">{t('Assumir uma delegação')}</h2>
							{#if representada}
								<p>{t('Você está no lugar de {delegacao}.', { delegacao: representada.nome })}</p>
								<div class="acoes">
									<a class="botao botao--secundario botao--pequeno" href={`/comite/${data.comite.sigla}/sessao`} {@attach dica(t('Vai à tela da sessão para pedir a palavra e votar por ela.'))}>{t('Agir pela delegação')}</a>
									<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => rpc('representar', { p_comite: comite, p_delegacao: null as unknown as string })}
										{@attach dica(t('Você deixa de agir no lugar desta delegação.'))}
										>{t('Deixar')}</button
									>
								</div>
							{:else}
								<form
									class="acoes"
									aria-label={t('Assumir uma delegação')}
									onsubmit={(e) => {
										e.preventDefault();
										if (assumir) void rpc('representar', { p_comite: comite, p_delegacao: assumir });
									}}
								>
									<ListaEscolha
										unica
										rotulo={t('Delegação')}
										botao={t('Escolher')}
										opcoes={paraAssumir.map((d) => ({ ...d, detalhe: ausentes.has(d.id) ? t('ausente') : undefined }))}
										bind:valor={assumir}
									/>
									<button class="botao botao--secundario botao--pequeno" {@attach dica(t('Você passa a agir pela delegação escolhida nesta sessão.'))}>{t('Assumir')}</button>
								</form>
							{/if}
						</section>
					</details>
				{/if}
				<details class="menu-painel">
					<summary class="botao botao--secundario botao--pequeno" {@attach dica(t('As teclas do painel: dar a palavra, pausar e passar ao próximo.'))}>{t('Atalhos')}</summary>
					<p class="cartao atalhos-ajuda">
						<kbd>{t('Espaço')}</kbd> {t('pausa ou retoma;')} <kbd>{t('Enter')}</kbd> {t('dá a palavra ao primeiro dos próximos;')} <kbd>B</kbd> {t('baixa todas as placas.')}
					</p>
				</details>
				{#if ehMesa}
					<Confirmar
						classe="botao botao--secundario botao--pequeno"
						rotulo={t('Encerrar sessão')}
						pergunta={t('Encerrar a sessão {n}?', { n: sessao.numero })}
						explicacao={votacao?.aberta
							? t('Há uma votação aberta: ela fecha sem resultado (um projeto volta a esperar a mesa). Para ter o resultado, encerre a votação antes.')
							: t('O cronômetro para e a presidência passa à próxima delegação na sessão seguinte.')}
						acao={encerrarSessao}
					/>
				{/if}
			</div>
		</div>
	{/if}
</div>

{#if !data.podePresidir && !ehMesa}
	<p class="suave">{t('Você não preside esta sessão. Quando for a vez da sua delegação, o painel aparece aqui.')}</p>
{:else if !data.estado || !sessao}
	{#if erro}
		<p class="erro" role="alert">{erro}</p>
	{/if}
	{#if data.resumo}
		{@const r = data.resumo}
		<section class="cartao" aria-labelledby="t-resumo">
			<h2 id="t-resumo">{t('Sessão {n} encerrada', { n: r.numero })}</h2>
			<p>
				{t('{n} min', { n: duracaoMin(r) })} · {t('Presentes: {n}', { n: r.presentes })} ·
				{t('Pontos e moções: {n}', { n: Object.values(r.pontos).reduce((a, b) => a + b, 0) })}
			</p>
			{#if Object.keys(r.pontos).length}
				<p class="suave">
					{Object.entries(r.pontos)
						.map(([status, n]) => `${SITUACAO_PONTO[status as keyof typeof SITUACAO_PONTO] ?? status}: ${n}`)
						.join(' · ')}
				</p>
			{/if}
			{#if r.votacoes.length}
				<ul class="lista" aria-label={t('Votações')}>
					{#each r.votacoes as v, i (i)}
						<li>
							<span>{v.objeto}</span>
							<span class="selo {v.aprovada ? 'selo--ok' : 'selo--erro'}">{v.aprovada ? t('Aprovada') : t('Rejeitada')}</span>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}
	{#if ehMesa}
		<p>
			<button class="botao" type="button" onclick={abrirSessao} {@attach dica(t('Começa a próxima sessão e leva à chamada das delegações.'))}>
				{data.resumo ? t('Abrir a sessão {n}', { n: data.resumo.numero + 1 }) : t('Abrir sessão')}
			</button>
		</p>
	{:else}
		<p class="suave">{t('Nenhuma sessão aberta. A mesa abre a sessão na chamada.')}</p>
	{/if}
{:else}

	{#if erro}
		<p class="erro" role="alert">{erro}</p>
	{/if}

	<!-- Passo 62: a crise é uma faixa acima das colunas; "Com a palavra" fica sempre à vista. -->
	<AlertaCrise compacta incidentes={data.incidentes} {diferenca} />
	<!-- Passo 51: com a votação aberta, ninguém fala; o painel mostra só a votação e o que decidir. -->
	<div class={['painel', data.podePresidir && votacao?.aberta && 'painel--votacao']}>
		{#if !data.podePresidir}
			<!-- Passo 59: com a delegação da vez conduzindo, a mesa é só bureau. -->
			<div class="painel-coluna">{@render bureau()}</div>
		{:else}
		<div class="painel-coluna">
			{#if lista.length}
				<section class="cartao" aria-labelledby="t-lista">
					<h2 id="t-lista">{emDiscussao ? t('Lista especial') : t('Lista de oradores')}</h2>
					<ol class="lista">
						{#each lista as inscricao (inscricao.id)}
							<li aria-current={inscricao.id === proximo?.id ? 'step' : undefined}>
								<NomeDelegacao ficha sigla={data.comite.sigla} delegacao={inscricao.delegacao} />
								{#if inscricao.lado}<span class="selo">{inscricao.lado === 'a_favor' ? t('A favor') : t('Contra')}</span>{/if}
								{#if inscricao.falou}<span class="selo selo--ok">{t('Falou')}</span>{/if}
							</li>
						{/each}
					</ol>
					{#if proximo}
						<button class="botao" type="button" onclick={() => darPalavra(proximo.delegacao!.id)} {@attach dica(t('Esta delegação passa a falar, e o cronômetro começa.'))}>
							{t('Dar a palavra a {delegacao}', { delegacao: proximo.delegacao?.nome ?? '' })}
						</button>
					{/if}
				</section>
			{/if}

			{#if proximos.length}
				<section class="cartao" aria-labelledby="t-proximos">
					<h2 id="t-proximos">{t('Próximos')}</h2>
					<ol class="lista">
						{#each proximos as p (p.delegacao?.id)}
							<li><NomeDelegacao ficha sigla={data.comite.sigla} delegacao={p.delegacao} /></li>
						{/each}
					</ol>
					<button class="botao" type="button" onclick={() => darPalavra(proximos[0].delegacao!.id)} {@attach dica(t('Esta delegação passa a falar, e o cronômetro começa.'))}>
						{t('Dar a palavra a {delegacao}', { delegacao: proximos[0].delegacao?.nome ?? '' })}
					</button>
				</section>
			{/if}

			<section class="cartao" aria-labelledby="t-fila">
				<h2 id="t-fila">{porLista ? t('Lista de oradores, pela ordem das placas') : t('Placas levantadas')}</h2>
				{#if porLista && fila[0]?.delegacao}
					<button class="botao" type="button" onclick={() => darPalavra(fila[0].delegacao!.id)} {@attach dica(t('No debate por lista, a palavra segue a ordem das placas.'))}>
						{t('Dar a palavra a {delegacao}', { delegacao: fila[0].delegacao.nome })}
					</button>
				{/if}
				{#if fila.length > LISTA_LONGA}
					<label class="campo">{t('Filtrar')} <input type="search" bind:value={buscaFila} /></label>
				{/if}
				<ul class="lista">
					{#each filaVisivel as pedido, i (pedido.id)}
						{@const ordem = escolhidos.indexOf(pedido.delegacao?.id ?? '')}
						<li>
							<span>
								<NomeDelegacao ficha sigla={data.comite.sigla} delegacao={pedido.delegacao} />
								{#if pedido.pela_mesa}<span class="selo">{t('pela mesa')}</span>{/if}
								{#if semVoz(data.incidentes, pedido.delegacao?.id, agora + diferenca)}<span class="selo selo--alerta">{t('impedida')}</span>{/if}
							</span>
							{#if porLista}
								<span class="selo">{i + 1}º</span>
							{:else}
							<span class="acoes">
								<button
									class="botao botao--secundario botao--pequeno"
									type="button"
									aria-pressed={ordem >= 0}
									aria-label={t('Escolher para a lista curta: {delegacao}', { delegacao: pedido.delegacao?.nome ?? '' })}
									{@attach dica(t('Põe a delegação na lista curta dos próximos, até quatro.'))}
									onclick={() => escolher(pedido.delegacao!.id)}>{ordem >= 0 ? `${ordem + 1}º` : t('Escolher')}</button
								>
								<button
									class="botao botao--pequeno"
									type="button"
									aria-label={`Dar a palavra a ${pedido.delegacao?.nome}`}
									{@attach dica(t('Esta delegação passa a falar, e o cronômetro começa.'))}
									onclick={() => darPalavra(pedido.delegacao!.id)}>{t('Dar a palavra')}</button
								>
							</span>
							{/if}
						</li>
					{:else}
						<li class="suave">{fila.length ? t('Nenhuma delegação encontrada.') : t('Nenhuma placa levantada.')}</li>
					{/each}
				</ul>
				{#if fila.length}
					<div class="acoes">
						{#if !porLista}
						<button class="botao botao--secundario botao--pequeno" type="button" onclick={definirProximos}
							{@attach dica(
								escolhidos.length ? t('Os escolhidos passam a ser os próximos, nesta ordem.') : t('Escolha pelo menos uma delegação entre as placas.'),
								!escolhidos.length
							)}
							>{t('Definir os próximos ({n})', { n: escolhidos.length })}</button
						>
						{/if}
						<button class="botao botao--secundario botao--pequeno" type="button" onclick={baixarTodas} {@attach dica(t('Abaixa as placas de todas as delegações (atalho: B).'))}>{t('Baixar todas as placas')}</button>
					</div>
				{/if}
				{#if ehMesa && data.comite.tecnologia_restrita}
					<form
						class="acoes"
						aria-label={t('Registrar pedido de fala')}
						onsubmit={(e) => {
							e.preventDefault();
							if (pedidoDe) void rpc('registrar_pedido_fala', { p_comite: comite, p_delegacao: pedidoDe });
						}}
					>
						<ListaEscolha unica rotulo={t('Delegação que levantou a placa')} botao={t('Escolher')} opcoes={data.delegacoes} bind:valor={pedidoDe} />
						<button class="botao botao--secundario botao--pequeno" {@attach dica(t('A mesa levanta a placa pela delegação, na tecnologia restrita.'))}>{t('Registrar pedido de fala')}</button>
					</form>
				{/if}
			</section>
		</div>

		<div class="painel-coluna">
			{#if momento === 'pausa' && data.estado}
				<section class="cartao cartao--destaque pausa-pontos" aria-labelledby="t-pausa">
					<h2 id="t-pausa">{t('Há pontos ou moções?')}</h2>
					<p class="destaque" aria-live="polite">{t('{n} s', { n: pausaRestanteSeg(data.estado.pausa_ate, agora + diferenca) })}</p>
					<button class="botao botao--secundario" type="button" onclick={() => rpc('encerrar_pausa', { p_comite: comite })}
						{@attach dica(t('Termina a pausa para pontos e moções e volta ao debate.'))}
						>{t('Encerrar a pausa')}</button
					>
				</section>
			{/if}

			{#if debateEsgotado}
				<section class="cartao cartao--destaque" aria-labelledby="t-esgotado">
					<h2 id="t-esgotado">{t('Tempo do informal-informal esgotado')}</h2>
					<button class="botao" type="button" onclick={() => rpc('mudar_forma', { p_comite: comite, p_forma: 'formal_informal' })}
						{@attach dica(t('O tempo acabou: o debate volta à forma formal-informal.'))}
						>{t('Voltar ao formal-informal')}</button
					>
				</section>
			{/if}

			{#if ehMesa && data.fase === 'plenaria'}
				<section class="cartao cartao--destaque" aria-labelledby="t-plenaria">
					<h2 id="t-plenaria">{t('Plenária de abertura')}</h2>
					<p class="destaque">{ETAPAS[data.estado.etapa_plenaria].rotulo}</p>
					{#if ETAPAS[data.estado.etapa_plenaria].proxima}
						<button
							class="botao"
							type="button"
							{@attach dica(t('Avança a plenária de abertura para a próxima etapa.'))}
							onclick={(e) => {
								// O botão troca de texto ("Passar à moção..."): solto o foco para um Enter,
								// o atalho de dar a palavra, não avançar a plenária por engano.
								e.currentTarget.blur();
								void rpc('avancar_plenaria', { p_comite: comite });
							}}
						>
							{ETAPAS[data.estado.etapa_plenaria].proxima}
						</button>
					{:else}
						<p class="suave">{t('Uma delegação propõe o tópico no topo; a votação dessa moção encerra a plenária.')}</p>
					{/if}
				</section>
			{/if}
			<section class="cartao cartao--ao-vivo" aria-labelledby="t-palavra">
				<h2 id="t-palavra">{t('Com a palavra')}</h2>
				{#if data.estado.orador}
					<p class="destaque"><NomeDelegacao sigla={data.comite.sigla} delegacao={data.estado.orador} /></p>
				{:else}
					<p class="suave">{t('Ninguém com a palavra.')}</p>
				{/if}
				<Cronometro cronometro={data.estado} avisoSeg={data.regras.aviso_fala_seg} {diferenca} grande />
				<div class="acoes">
					<button
						class="botao"
						type="button"
						onclick={pausarOuRetomar}
						{@attach dica(
							!pausado && !correndo ? t('Não há fala em andamento.') : t('Para ou continua o cronômetro da fala (atalho: Espaço).'),
							!pausado && !correndo
						)}>
						{pausado ? t('Retomar') : t('Pausar')}
					</button>
					<button
						class="botao botao--secundario"
						type="button"
						{@attach dica(!data.estado.cronometro_inicio ? t('Não há fala em andamento.') : t('Dá mais 30 segundos à fala.'), !data.estado.cronometro_inicio)}
						onclick={() => rpc('somar_segundos', { p_comite: comite, p_seg: 30 })}>{t('+30 s')}</button
					>
					<button
						class="botao botao--secundario"
						type="button"
						{@attach dica(!data.estado.cronometro_inicio ? t('Não há fala em andamento.') : t('Tira 10 segundos da fala.'), !data.estado.cronometro_inicio)}
						onclick={() => rpc('somar_segundos', { p_comite: comite, p_seg: -10 })}>{t('−10 s')}</button
					>
					<button class="botao botao--secundario" type="button" onclick={() => darPalavra(null)}
						{@attach dica(data.estado.orador ? t('A delegação deixa de falar, e o cronômetro para.') : t('Ninguém está com a palavra.'), !data.estado.orador)}
						>{t('Encerrar fala')}</button
					>
				</div>
				{#if comDebate}
					<div class="relogio-debate">
						<p class="rotulo">{FORMAS[data.estado.forma]} · {t('tempo do debate')}</p>
						<Cronometro cronometro={relogioDebate(data.estado)} avisoSeg={60} {diferenca} />
						<div class="acoes">
							<button
								class="botao botao--secundario botao--pequeno"
								type="button"
								{@attach dica(t('Para ou continua o relógio do tempo do debate.'))}
								onclick={() => rpc(debatePausado ? 'retomar' : 'pausar', { p_comite: comite, p_relogio: 'debate' })}
								>{debatePausado ? t('Retomar o debate') : t('Pausar o debate')}</button
							>
							<button
								class="botao botao--secundario botao--pequeno"
								type="button"
								{@attach dica(t('Dá mais 1 minuto ao debate.'))}
								onclick={() => rpc('somar_segundos', { p_comite: comite, p_seg: 60, p_relogio: 'debate' })}>{t('+1 min')}</button
							>
							<button
								class="botao botao--secundario botao--pequeno"
								type="button"
								{@attach dica(t('Tira 1 minuto do debate.'))}
								onclick={() => rpc('somar_segundos', { p_comite: comite, p_seg: -60, p_relogio: 'debate' })}>{t('−1 min')}</button
							>
						</div>
					</div>
				{/if}
				<!-- Passo 51 (lote 1): os ajustes num modal; ele fecha quando uma mudança é aplicada. -->
				<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => modalAjustes?.abrir()}
					{@attach dica(t('Mudar o tempo de fala e a forma de debate.'))}
					><SlidersHorizontal aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Ajustes da fala e do debate')}</button
				>
				<Modal bind:this={modalAjustes} nome={t('Ajustes da fala e do debate')} classe="modal-acao">
					<h3>{t('Ajustes da fala e do debate')}</h3>
					<div class="ajustes" onsubmit={() => setTimeout(() => modalAjustes?.fechar(), 300)}>
					<div class="tempo-fala">
						<label class="campo campo--curto">
							{t('Tempo de fala (segundos)')}
							<input type="number" min="1" max="3600" bind:value={tempoFala} />
						</label>
						<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => aplicarTempo(tempoFala)}
							{@attach dica(t('Vale para as próximas falas e ajusta a fala em curso.'))}
							>{t('Aplicar')}</button
						>
						<span class="acoes" role="group" aria-label={t('Tempos rápidos')}>
							{#each [30, 60, 90, 120] as seg (seg)}
								<button
									class="botao botao--secundario botao--pequeno"
									type="button"
									{@attach dica(t('Vale para as próximas falas e ajusta a fala em curso.'))}
									onclick={() => {
										tempoFala = seg;
										void aplicarTempo(seg);
									}}>{seg} s</button
								>
							{/each}
						</span>
					</div>
					{#if data.fase !== 'plenaria'}
						<form class="formulario" onsubmit={mudarForma} aria-label={t('Forma de debate')}>
							<label class="campo">
								{t('Forma de debate')}
								<select bind:value={forma}>
									<option value="formal_informal">{FORMAS.formal_informal}</option>
									<option value="formal_formal">{FORMAS.formal_formal}</option>
									<option value="informal_informal">{FORMAS.informal_informal}</option>
								</select>
							</label>
							<label class="campo campo--curto">
								{forma === 'informal_informal'
									? t('Minutos (até {n} por sessão)', { n: data.regras.informal_informal_max_min })
									: t('Minutos (opcional)')}
								<input type="number" min="1" max="120" bind:value={minutos} required={forma === 'informal_informal'} />
							</label>
							<button class="botao botao--secundario" {@attach dica(t('Passa o debate para a forma escolhida, com os minutos dados.'))}>{t('Mudar a forma de debate')}</button>
							<p class="suave">
								{t('Informal-informal encerrado nesta sessão: {n} de {total} min', {
									n: sessao.informal_min_usados,
									total: data.regras.informal_informal_max_min
								})}
							</p>
						</form>
					{/if}
					</div>
					<div class="acoes"><button class="botao botao--secundario" type="button" onclick={() => modalAjustes?.fechar()}>{t('Fechar')}</button></div>
				</Modal>
			</section>
		</div>
		{/if}

		<div class="painel-coluna painel-coluna--decisao">
			{#if souDaVez && minha}
				<section class="cartao" aria-labelledby="t-sua-delegacao">
					<h2 id="t-sua-delegacao">{t('Sua delegação')} · {minha.delegacao_nome}</h2>
					{#if votacao?.aberta}
						<p class="rotulo">{votacao.objeto}</p>
						<Votar votacaoId={votacao.id} escolhas={possoVotar} {meuVoto} onerro={(m) => (erro = m)} />
					{/if}
					<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => darPalavra(minha.delegacao_id!)}
						{@attach dica(t('Sua delegação passa a falar, e o cronômetro começa.'))}
						>{t('Dar a palavra a si mesma')}</button
					>
				</section>
			{/if}
			{#if votacao}
				<section class="cartao cartao--destaque cartao-votacao" aria-labelledby="t-votacao">
					<h2 id="t-votacao">{votacao.aberta ? t('Votação aberta') : t('Última votação')}</h2>
					<!-- Passo 51 (lote 1): encerrada, a votação ocupa pouco; aberta, ganha destaque. -->
					<p class={votacao.aberta ? 'destaque' : undefined}><button class="abre-ficha" type="button" onclick={() => (verVotacao = true)} {@attach dica(t('Ver os detalhes e os votos desta votação.'))}>{votacao.objeto}</button></p>
					{#if votacao.aberta}
						<p>
							<Contagem
								rotulo={t('{n} de {total} votaram', { n: votacao.votos.length, total: votantes.length })}
								itens={votantes.map((d) => {
									const v = votacao.votos.find((x) => x.delegacao_id === d.id);
									return { texto: `${d.nome} · ${v ? ESCOLHAS[v.escolha] : t('falta votar')}`, href: paginaDe(d.id) };
								})}
							/> · {votacao.tipo === 'substantiva'
								? t('substantiva')
								: t('procedimental')}, {REGRAS_VOTACAO[votacao.regra]}
							{#if votacao.nominal}· <strong>{t('votação nominal')}</strong>, {t('em ordem alfabética')}{/if}
						</p>
						<GradeVotos sigla={data.comite.sigla} delegacoes={votantes} votos={votacao.votos} compacta />
					{:else}
						<p>{textoResultado(votacao)}</p>
					{/if}
				</section>
				<!-- Passo 51: os controles da votação num cartão próprio; no notebook, ao lado da grade. -->
				{#if votacao.aberta && (ehMesa || data.podePresidir)}
					<section class="cartao controles-votacao" aria-label={t('Conduzir a votação')}>
					{#if ehMesa}
						<details bind:open={chamadaAberta}>
							<summary>{votacao.nominal ? t('Chamada nominal') : t('Registrar votos de placa')}</summary>
							{#if votantes.length > LISTA_LONGA}
								<label class="campo">{t('Filtrar')} <input type="search" bind:value={buscaVotos} /></label>
							{/if}
							<ul class="lista">
								{#each filtrarDelegacoes(votantes, buscaVotos) as d (d.id)}
									{@const passou = votacao.passes.some((x) => x.delegacao_id === d.id)}
									{@const parteNaDisputa = votacao.partes.includes(d.id)}
									<li>
										<span>
											{d.nome}
											{#if passou}<span class="selo">{t('Passou a vez')}</span>{/if}
											{#if parteNaDisputa}<span class="selo selo--alerta">{t('Parte na disputa')}</span>{/if}
										</span>
										<span class="acoes">
											{#if votacao.nominal && !passou && !votacao.votos.some((v) => v.delegacao_id === d.id)}
												<button
													class="botao botao--secundario botao--pequeno"
													type="button"
													aria-label={`Passou a vez: ${d.nome}`}
													{@attach dica(t('A delegação passou a vez e será chamada de novo no fim.'))}
													onclick={() => rpc('passar_vez', { p_votacao: votacao.id, p_delegacao: d.id })}>{t('Passou')}</button
												>
											{/if}
											{#if votacao.regra === 'csnu'}
												<button
													class="botao botao--secundario botao--pequeno"
													type="button"
													aria-label={`${parteNaDisputa ? t('Não é parte') : t('Parte na disputa')}: ${d.nome}`}
													{@attach dica(t('Marca ou desmarca a delegação como parte na disputa, que se abstém.'))}
													onclick={() => rpc('marcar_parte', { p_votacao: votacao.id, p_delegacao: d.id, p_parte: !parteNaDisputa })}
													>{parteNaDisputa ? t('Não é parte') : t('Parte')}</button
												>
											{/if}
											{#each escolhasPermitidas(votacao.tipo, d.situacao, sessao.presenca.find((p) => p.delegacao_id === d.id)?.situacao) as escolha (escolha)}
												<button
													class="botao botao--secundario botao--pequeno"
													type="button"
													aria-label={`${ESCOLHAS[escolha]}: ${d.nome}`}
													{@attach dica(t('Registra o voto que a delegação deu na sala.'))}
													onclick={() => registrar(d.id, escolha)}>{ESCOLHAS[escolha]}</button
												>
											{/each}
										</span>
									</li>
								{/each}
							</ul>
						</details>
					{/if}
					{#if data.podePresidir}
						<Confirmar
							rotulo={t('Encerrar a votação')}
							pergunta={t('Encerrar a votação de {objeto}?', { objeto: votacao.objeto })}
							explicacao={t('Quem não votou fica sem voto, e o resultado sai na hora.')}
							acao={() => rpc('encerrar_votacao', { p_votacao: votacao.id })}
						/>
					{/if}
					</section>
				{/if}
			{/if}

			<!-- Passo 51 (lote 1): o que espera uma decisão vira contagem; cada linha abre um modal no centro.
				 Com zero, a linha some (menos pontos e moções, a entrada de sempre). -->
			<section class="cartao para-decidir" aria-labelledby="t-para-decidir">
				<h2 id="t-para-decidir">{t('Para decidir')}</h2>
				<ul class="lista">
					{#if data.podePresidir}
					<li>
						<button class="botao botao--secundario botao--pequeno linha-decidir" type="button" onclick={() => modalPontos?.abrir()}
							{@attach dica(t('Os pedidos das delegações para aceitar, votar ou recusar.'))}
							><span>{t('Pontos e moções')}</span><span class={['selo', paraConceder.length && 'selo--alerta']}>{paraConceder.length}</span></button
						>
					</li>
					{/if}
					{#if ehMesa && !presidePeloBureau && paraJulgar.length}
						<li>
							<button class="botao botao--secundario botao--pequeno linha-decidir" type="button" onclick={() => modalBureau?.abrir()}
								{@attach dica(t('Os pontos e moções que esperam o bureau julgar se estão em ordem.'))}
								><span>{t('Bureau · pedidos para aprovar')}</span><span class={['selo', paraJulgar.length && 'selo--alerta']}>{paraJulgar.length}</span></button
							>
						</li>
					{/if}
					{#if ehMesa && sessao.avisos.length}
						<li>
							<button class="botao botao--secundario botao--pequeno linha-decidir" type="button" onclick={() => modalChegadas?.abrir()}
								{@attach dica(t('As delegações que avisaram que chegaram.'))}
								><span>{t('Chegadas')}</span><span class={['selo', sessao.avisos.length && 'selo--alerta']}>{sessao.avisos.length}</span></button
							>
						</li>
					{/if}
					{#if ehMesa && data.projetos.length}
						<li>
							<button class="botao botao--secundario botao--pequeno linha-decidir" type="button" onclick={() => modalProjetos?.abrir()}
								{@attach dica(t('Os projetos que a mesa aprovou, para consenso ou votação.'))}
								><span>{t('Projetos de resolução')}</span><span class="selo">{data.projetos.length}</span></button
							>
						</li>
					{/if}
				</ul>
			</section>
			<Modal bind:this={modalPontos} nome={t('Pontos e moções')} classe="modal-acao modal-painel">
				<!-- Agir aqui (aceitar, votar, julgar, confirmar) devolve ao painel. -->
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<div onclick={fecharAoAgir(modalPontos)}>
					<section class="cartao" aria-labelledby="t-pontos">
						<h2 id="t-pontos">{t('Pontos e moções')}</h2>
						{#if !presidePeloBureau}<p class="suave">{t('A presidência concede os pedidos que o bureau aprovou.')}</p>{/if}
						<ul class="lista">
							{#each paraConceder as ponto (ponto.id)}
								<li>
									<span>
										<button class="abre-ficha" type="button" onclick={() => (pontoVisto = ponto.id)} {@attach dica(t('Ver os detalhes deste pedido.'))}>{descreverPonto(ponto)}</button>
										{#if ponto.aprovado_bureau && ponto.status === 'aberto'}<span class="selo selo--ok">{t('Aprovado pelo bureau')}</span>{/if}
										<span class="detalhe"
											>{ponto.delegacao?.nome}{ponto.detalhe ? ` · ${ponto.detalhe}` : ''}{ponto.tipo === 'voto_desconfianca'
												? ` · ${t('{n} de {total} assinaturas', { n: ponto.assinaturas.length, total: assinaturasDesconfianca(data.regras.assinaturas_desconfianca_fracao, data.delegacoes) })}`
												: ''}</span
										>
									</span>
									<span class="acoes">{@render concederPonto(ponto)}</span>
								</li>
							{:else}
								<li class="suave">{t('Nenhum ponto ou moção.')}</li>
							{/each}
						</ul>
					</section>
				</div>
				<div class="acoes"><button class="botao botao--secundario" type="button" onclick={() => modalPontos?.fechar()}>{t('Fechar')}</button></div>
			</Modal>
			<Modal bind:this={modalBureau} nome={t('Bureau · pedidos para aprovar')} classe="modal-acao modal-painel">
				<!-- Agir aqui (aceitar, votar, julgar, confirmar) devolve ao painel. -->
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<div onclick={fecharAoAgir(modalBureau)}>
					<section class="cartao cartao--destaque" aria-labelledby="t-julgar">
						<h2 id="t-julgar">{t('Bureau · pedidos para aprovar')}</h2>
						<ul class="lista">
							{#each paraJulgar as ponto (ponto.id)}
								<li>
									<span
										><button class="abre-ficha" type="button" onclick={() => (pontoVisto = ponto.id)} {@attach dica(t('Ver os detalhes deste pedido.'))}>{descreverPonto(ponto)}</button>
										<span class="detalhe">{ponto.delegacao?.nome}{ponto.detalhe ? ` · ${ponto.detalhe}` : ''}</span></span
									>
									<span class="acoes">{@render julgarPonto(ponto)}</span>
								</li>
							{:else}
								<li class="suave">{t('Nenhum pedido esperando o bureau.')}</li>
							{/each}
						</ul>
					</section>
				</div>
				<div class="acoes"><button class="botao botao--secundario" type="button" onclick={() => modalBureau?.fechar()}>{t('Fechar')}</button></div>
			</Modal>
			<Modal bind:this={modalChegadas} nome={t('Chegadas')} classe="modal-acao modal-painel">
				<!-- Agir aqui (aceitar, votar, julgar, confirmar) devolve ao painel. -->
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<div onclick={fecharAoAgir(modalChegadas)}>
					<section class="cartao cartao--destaque" aria-labelledby="t-chegadas">
						<h2 id="t-chegadas">{t('Chegadas')}</h2>
						<ul class="lista">
							{#each sessao.avisos as aviso (aviso.delegacao?.id)}
								<li>
									<NomeDelegacao sigla={data.comite.sigla} delegacao={aviso.delegacao} />
									<button
										class="botao botao--pequeno"
										type="button"
										aria-label={t('Confirmar presença: {delegacao}', { delegacao: aviso.delegacao?.nome ?? '' })}
										{@attach dica(t('A delegação entra na chamada e passa a votar.'))}
										onclick={() => confirmarPresenca(aviso.delegacao!.id)}>{t('Confirmar presença')}</button
									>
								</li>
							{:else}
								<li class="suave">{t('Ninguém avisou que chegou.')}</li>
							{/each}
						</ul>
					</section>
				</div>
				<div class="acoes"><button class="botao botao--secundario" type="button" onclick={() => modalChegadas?.fechar()}>{t('Fechar')}</button></div>
			</Modal>
			<Modal bind:this={modalProjetos} nome={t('Projetos de resolução')} classe="modal-acao modal-painel">
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<div onclick={fecharAoAgir(modalProjetos)}>
					<section class="cartao" aria-labelledby="t-projetos">
						<h2 id="t-projetos">{t('Projetos de resolução')}</h2>
						<ul class="lista">
							{#each data.projetos as p (p.id)}
								<li>
									<span>
										{nomeDoDocumento(p)}
										<span class="detalhe">
											<span class="selo {STATUS_DOCUMENTO[p.status].selo}">{STATUS_DOCUMENTO[p.status].rotulo}</span>
											{#if p.status === 'aprovado_mesa'}
												<!-- Passo 63: no projeto da sala, ninguém escolhe antes; o consenso vem primeiro. -->
												· {p.aprovacao === 'consenso'
													? t('os signatários pedem consenso')
													: p.aprovacao === 'votacao'
														? t('os signatários pedem votação')
														: t('pergunte se alguma delegação se opõe: sem objeção, consenso; com objeção, votação')}
											{/if}
										</span>
									</span>
									{#if p.status === 'aprovado_mesa' || (p.status === 'em_votacao' && !votacao?.aberta)}
										<span class="acoes">
											{#if p.status === 'aprovado_mesa'}
												<button
													class="botao botao--pequeno"
													type="button"
													aria-label={`Aprovar por consenso: ${nomeDoDocumento(p)}`}
													{@attach dica(t('Sem objeção na sala, o projeto é aprovado sem votação.'))}
													onclick={() => rpc('aprovar_por_consenso', { p_documento: p.id })}>{t('Aprovar por consenso')}</button
												>
												<button
													class="botao botao--secundario botao--pequeno"
													type="button"
													aria-label={`Iniciar a votação (sala fechada): ${nomeDoDocumento(p)}`}
													{@attach dica(t('Fecha a sala para votar; dá para dividir a questão antes.'))}
													onclick={() => rpc('iniciar_votacao_projeto', { p_documento: p.id })}>{t('Iniciar a votação')}</button
												>
											{/if}
											<button
												class={['botao botao--pequeno', p.status === 'aprovado_mesa' && 'botao--secundario']}
												type="button"
												aria-label={`Abrir a votação: ${nomeDoDocumento(p)}`}
												{@attach dica(t('As delegações votam o projeto inteiro agora.'))}
												onclick={() => rpc('abrir_votacao_projeto', { p_documento: p.id })}
												>{p.status === 'em_votacao' ? t('Abrir a votação final') : t('Abrir votação')}</button
											>
										</span>
									{/if}
								</li>
								{#if p.status === 'em_votacao' && !votacao?.aberta}
									{@const ops = data.operativas.filter((o) => o.documento_id === p.id)}
									<li>
										<fieldset class="opcoes">
											<legend>{t('Divisão da questão: operativas votadas em separado')}</legend>
											{#each ops as o, i (o.id)}
												<label class="opcao"><input type="checkbox" value={o.id} bind:group={parte} /> {i + 1}. {o.texto}</label>
											{/each}
											<button
												class="botao botao--secundario botao--pequeno"
												type="button"
												{@attach dica(parte.length ? t('As delegações votam só as operativas marcadas.') : t('Marque as operativas desta parte primeiro.'), !parte.length)}
												onclick={() => rpc('abrir_votacao_parte', { p_documento: p.id, p_clausulas: parte }).then(() => (parte = []))}
												>{t('Votar esta parte')}</button
											>
										</fieldset>
									</li>
								{/if}
							{/each}
						</ul>
					</section>
				</div>
				<div class="acoes"><button class="botao botao--secundario" type="button" onclick={() => modalProjetos?.fechar()}>{t('Fechar')}</button></div>
			</Modal>
		</div>
	</div>
{/if}

{#snippet bureau()}
	<section class="cartao cartao--destaque" aria-labelledby="t-bureau">
		<h2 id="t-bureau">{t('A mesa como bureau')}</h2>
		<p>{t('Quem conduz o debate é a delegação da vez: {delegacao}.', { delegacao: sessao?.presidencia?.nome ?? '' })}</p>
		<p class="suave">{t('A mesa aprova os pontos e moções, confirma as chegadas e avalia os documentos. Num caso excepcional, assume em "Mais opções".')}</p>
		{#if daVezAusente}
			<p class="telegrama" role="status">{t('A delegação da vez, {delegacao}, está ausente na chamada.', { delegacao: sessao?.presidencia?.nome ?? '' })}</p>
			<Confirmar
				classe="botao"
				rotulo={t('Passar à próxima presente')}
				pergunta={t('Passar a presidência à próxima delegação presente?')}
				explicacao={t('{delegacao} não perde a vez: preside numa próxima sessão.', { delegacao: sessao?.presidencia?.nome ?? '' })}
				acao={() => rpc('presidencia_ausente', { p_comite: comite })}
			/>
		{/if}
		<p><a class="botao botao--secundario botao--pequeno" href={`/comite/${data.comite.sigla}/sessao`} {@attach dica(t('Ver a sessão como as delegações a veem.'))}>{t('Acompanhar a sessão')}</a></p>
	</section>
{/snippet}

{#snippet julgarPonto(ponto: (typeof paraJulgar)[number])}
	{@const nome = descreverPonto(ponto)}
	<button
		class="botao botao--pequeno"
		type="button"
		aria-label={t('Em ordem: {pedido}, {delegacao}', { pedido: nome, delegacao: ponto.delegacao?.nome ?? '' })}
		{@attach dica(t('O pedido segue para a presidência conceder.'))}
		onclick={() => julgar(ponto.id, true)}>{t('Em ordem')}</button
	>
	<input
		class="motivo"
		maxlength="200"
		placeholder={t('Motivo (opcional)')}
		aria-label={t('Motivo da recusa: {pedido}', { pedido: nome })}
		bind:value={motivo[ponto.id]} {@attach contador(motivo[ponto.id])}
	/>
	<button
		class="botao botao--secundario botao--pequeno"
		type="button"
		aria-label={t('Fora de ordem: {pedido}, {delegacao}', { pedido: nome, delegacao: ponto.delegacao?.nome ?? '' })}
		{@attach dica(t('Recusa o pedido, com o motivo ao lado, se houver.'))}
		onclick={() => julgar(ponto.id, false)}>{t('Fora de ordem')}</button
	>
{/snippet}

{#snippet concederPonto(ponto: (typeof paraConceder)[number])}
	{@const nome = descreverPonto(ponto)}
	{#if ponto.tipo === 'votacao_nominal' && ponto.status === 'aberto'}
		<button
			class="botao botao--pequeno"
			type="button"
			aria-label={`Reconhecer: ${nome}`}
			{@attach dica(t('A votação seguinte será nominal, com chamada em ordem alfabética.'))}
			onclick={() => rpc('responder_ponto', { p_ponto: ponto.id, p_status: 'aceito' })}>{t('Reconhecer')}</button
		>
	{:else if ehPonto(ponto.tipo)}
		<button
			class="botao botao--pequeno"
			type="button"
			aria-label={`Aceitar: ${nome}, ${ponto.delegacao?.nome}`}
			{@attach dica(t('Concede o ponto, e a delegação é atendida agora.'))}
			onclick={() => rpc('responder_ponto', { p_ponto: ponto.id, p_status: 'aceito' })}>{t('Aceitar')}</button
		>
	{:else if ponto.status !== 'em_votacao'}
		{#if ponto.status === 'aberto' && MOCOES_COM_LISTA.includes(ponto.tipo as TipoPonto)}
			<button
				class="botao botao--pequeno"
				type="button"
				aria-label={`Abrir lista especial: ${nome}`}
				{@attach dica(t('Abre a lista com até 2 discursos a favor e 2 contra.'))}
				onclick={() => rpc('abrir_lista_especial', { p_ponto: ponto.id })}>{t('Abrir lista especial')}</button
			>
		{/if}
		<button
			class="botao botao--pequeno"
			type="button"
			aria-label={`Votar: ${nome}`}
			{@attach dica(t('A sala vota esta moção agora.'))}
			onclick={() => rpc('abrir_votacao', { p_ponto: ponto.id })}>{t('Votar')}</button
		>
	{/if}
	{#if ponto.status !== 'em_votacao'}
		<button
			class="botao botao--secundario botao--pequeno"
			type="button"
			aria-label={`${ehPonto(ponto.tipo) ? t('Recusar') : t('Fora de ordem')}: ${nome}, ${ponto.delegacao?.nome}`}
			{@attach dica(t('A presidência não concede o pedido.'))}
			onclick={() => rpc('responder_ponto', { p_ponto: ponto.id, p_status: 'recusado' })}
			>{ehPonto(ponto.tipo) ? t('Recusar') : t('Fora de ordem')}</button
		>
	{/if}
{/snippet}

{#snippet acoesDaFicha(ponto: (typeof paraConceder)[number])}
	{#if ehMesa && !presidePeloBureau && paraJulgar.some((p) => p.id === ponto.id)}
		{@render julgarPonto(ponto)}
	{:else if paraConceder.some((p) => p.id === ponto.id)}
		{@render concederPonto(ponto)}
	{/if}
{/snippet}

<FichaVotacao
	votacao={verVotacao ? votacao : null}
	sigla={data.comite.sigla}
	delegacoes={data.delegacoes}
	presentes={new Set((sessao?.presenca ?? []).map((p) => p.delegacao_id))}
	encerrar={() => votacao && rpc('encerrar_votacao', { p_votacao: votacao.id })}
	onclose={() => (verVotacao = false)}
/>
<FichaPonto
	ponto={pontoDaFicha}
	sigla={data.comite.sigla}
	assinaturas={assinaturasDesconfianca(data.regras.assinaturas_desconfianca_fracao, data.delegacoes)}
	acoes={acoesDaFicha}
	onclose={() => (pontoVisto = null)}
/>
