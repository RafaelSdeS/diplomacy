<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import { untrack } from 'svelte';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { ehDaMesa } from '#lib/papeis.ts';
	import { goto } from '$app/navigation';
	import { bureauPreside, momentoDoDebate, quemFalaASeguir, SITUACAO_PONTO } from '#lib/sessao.ts';
	import { Acoes } from '#lib/acoes.svelte.ts';
	import AoVivo from '#lib/ui/AoVivo.svelte';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import Confirmar from '#lib/ui/Confirmar.svelte';
	import { manterTelaAcesa } from '#lib/aparelho.ts';
	import { dica } from '#lib/dica.ts';
	import { MediaQuery } from 'svelte/reactivity';
	import { esperaASala, listaEsgotada, momentoDoPainel } from '#lib/momento-do-painel.ts';
	import LinhaDoComite from '#lib/ui/LinhaDoComite.svelte';
	import FaseDeAcao from './FaseDeAcao.svelte';
	import AlertaCrise from '#lib/ui/AlertaCrise.svelte';
	import MinhaSessao from '#lib/ui/MinhaSessao.svelte';
	import { TABELAS_SESSAO } from '#lib/tempo-real.ts';
	import { ETAPAS, listaAtiva, proximoDaLista } from '#lib/votacao.ts';
	import BarraDaMesa from './BarraDaMesa.svelte';
	import ColunaFila from './ColunaFila.svelte';
	import ColunaPalavra from './ColunaPalavra.svelte';
	import Votacao from './Votacao.svelte';
	import ParaDecidir from './ParaDecidir.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let diferenca = $state(0);
	const tela = new Acoes('app:sessao-ao-vivo');
	const { rpc } = tela;
	let tempoFala = $state(0);

	const comite = $derived(data.comite.id);
	const sessao = $derived(data.estado?.sessao);
	const ehMesa = $derived(ehDaMesa(data.participacoes, data.comite.id));
	const emDiscussao = $derived(sessao?.pontos.find((p) => p.status === 'em_discussao'));
	const lista = $derived(listaAtiva(data.lista, emDiscussao?.id, data.fase));
	const daLista = $derived(proximoDaLista(lista));
	// Passo 66: no debate por lista (formal-formal), a palavra segue a ordem das placas.
	const porLista = $derived(data.fase === 'debate' && data.estado?.forma === 'formal_formal');

	// Passo 76: os próximos, escolhidos na coluna das delegações. O banco troca a lista inteira de
	// cada vez; por isso, enquanto grava, vale a lista da tela, e as gravações vão uma de cada vez:
	// dois cliques rápidos não apagam um ao outro.
	let escolhidos = $state.raw<string[] | null>(null);
	let gravando: Promise<unknown> = Promise.resolve();
	const idsProximos = $derived(escolhidos ?? (sessao?.proximos ?? []).flatMap((p) => p.delegacao?.id ?? []));
	const proximos = $derived(idsProximos.flatMap((id) => data.delegacoes.find((d) => d.id === id) ?? []));
	function alternarProximo(delegacao: string) {
		const novos = idsProximos.includes(delegacao) ? idsProximos.filter((d) => d !== delegacao) : [...idsProximos, delegacao];
		escolhidos = novos;
		gravando = gravando
			.catch(() => {})
			.then(() => rpc('definir_proximos', { p_comite: comite, p_delegacoes: novos }))
			.finally(() => {
				if (escolhidos === novos) escolhidos = null;
			});
	}
	// Quem recebe a palavra pelo botão do palco e pelo Enter: sempre a mesma delegação.
	const seguinte = $derived(
		quemFalaASeguir({ daLista: daLista?.delegacao, porLista, placas: (sessao?.pedidos ?? []).map((p) => p.delegacao), proximos })
	);
	const votando = $derived(!!data.podePresidir && !!data.votacao?.aberta);
	const pausado = $derived(data.estado?.cronometro_pausado_restante_seg !== null);
	const correndo = $derived(!!data.estado?.cronometro_inicio && !pausado);
	// O relógio de cada segundo, para os prazos, a pausa e o tempo do debate (passo 28).
	let agora = $state(Date.now());
	$effect(() => {
		const relogio = setInterval(() => (agora = Date.now()), 1000);
		return () => clearInterval(relogio);
	});
	// Passo 101: o centro muda com o momento da sessão.
	const daMesa = $derived(bureauPreside(data.fase, data.estado?.mesa_assumiu, sessao?.presidencia?.id));
	const naPausa = $derived(!!data.estado && momentoDoDebate(data.estado, agora + diferenca) === 'pausa');
	const daSala = $derived(data.projetos.filter(esperaASala));
	const momento = $derived(
		momentoDoPainel({ fase: data.fase, votando, emDiscussao: !!emDiscussao, pausa: naPausa, projeto: ehMesa && daSala.length > 0 })
	);
	const pontosAbertos = $derived((sessao?.pontos ?? []).filter((p) => !['aceito', 'recusado', 'retirado'].includes(p.status)));
	// Passo 29: com uma delegação presidindo, a mesa aprova antes, e a presidência só vê o aprovado.
	const paraJulgar = $derived(pontosAbertos.filter((p) => p.status === 'aberto' && p.aprovado_bureau == null));
	const paraConceder = $derived(daMesa ? pontosAbertos : pontosAbertos.filter((p) => p.status !== 'aberto' || p.aprovado_bureau));
	// Até dois pedidos abertos. No meio de uma fala, só a contagem: os botões do palco não saem do lugar.
	const doisPedidos = $derived(paraConceder.filter((p) => p.status === 'aberto').slice(0, 2));
	const naFaixa = $derived((momento === 'debate' || momento === 'plenaria') && !data.estado?.orador ? doisPedidos : []);
	// Com os pedidos ou o projeto no centro, o palco encolhe, e a última votação dá o lugar.
	const centroOcupado = $derived(momento === 'acao' || naFaixa.length > 0);
	let paraDecidir = $state<ParaDecidir>();
	const fimDaEtapa = $derived(data.estado?.etapa_plenaria !== 'discursos' || (listaEsgotada(lista) && !data.estado?.orador));
	// No celular, o palco vem primeiro, e a barra da sessão desce.
	const celular = new MediaQuery('max-width: 1023px');
	// Passo 59: acabada a presidência (fim da sessão ou não-confiança), a delegação volta à sessão.
	let presidia = untrack(() => data.podePresidir);
	$effect(() => {
		if (data.podePresidir) presidia = true;
		else if (presidia && !ehMesa) void goto(`/comite/${data.comite.sigla}/sessao?fim-da-presidencia`);
	});
	// Passo 59: a delegação da vez ausente.
	const daVezAusente = $derived(
		!!sessao?.presidencia && !!sessao.presenca.length && !sessao.presenca.some((p) => p.delegacao_id === sessao.presidencia?.id)
	);
	// A presidência em vigor, com a bandeira quando é uma delegação.
	const quemPreside = $derived(
		sessao && data.estado && !bureauPreside(data.fase, data.estado.mesa_assumiu, sessao.presidencia?.id) ? sessao.presidencia : null
	);

	// O campo segue o tempo de fala gravado na sessão, mas só quando ele muda: outros
	// eventos ao vivo (uma placa levantada) não apagam o que a presidência digitou.
	const tempoGravado = $derived(data.estado?.tempo_fala_seg);
	$effect(() => {
		if (tempoGravado) tempoFala = tempoGravado;
	});

	$effect(manterTelaAcesa);
	const duracaoMin = (r: { inicio: string; fim: string }) => Math.max(1, Math.round((Date.parse(r.fim) - Date.parse(r.inicio)) / 60_000));

	// Sem delegação (null), encerra a fala. Os tipos gerados não sabem que o argumento aceita null.
	// Espera a gravação dos próximos: ela, chegando depois, devolveria quem acabou de receber a palavra.
	const darPalavra = async (delegacao: string | null) => {
		await gravando.catch(() => {});
		return rpc('dar_palavra', { p_comite: comite, p_delegacao: delegacao as string, p_seg: tempoFala });
	};
	const pausarOuRetomar = () =>
		pausado ? rpc('retomar', { p_comite: comite }) : correndo ? rpc('pausar', { p_comite: comite }) : undefined;
	const baixarTodas = () => rpc('baixar_todas_placas', { p_comite: comite });

	// Atalhos: Espaço pausa ou retoma; Enter dá a palavra a quem o botão do palco mostra; B baixa
	// todas as placas. Só fora de campos e botões.
	function atalho(evento: KeyboardEvent) {
		const alvo = evento.target as HTMLElement;
		if (alvo.closest('input, textarea, select, button:not([aria-disabled="true"]), a, summary, dialog, [contenteditable]')) return;
		if (evento.key === ' ') {
			evento.preventDefault();
			void pausarOuRetomar();
		} else if (evento.key === 'Enter' && seguinte) {
			evento.preventDefault();
			if (!evento.repeat) void darPalavra(seguinte.id);
		} else if (evento.key.toLowerCase() === 'b') {
			evento.preventDefault();
			void baixarTodas();
		}
	}
</script>

<svelte:window onkeydown={data.podePresidir && sessao ? atalho : undefined} />

<svelte:head>
	<title>{tituloDaAba(t('Painel'), data.comite.sigla)}</title>
</svelte:head>

<!-- Passo 66: o título e a barra da sessão numa linha só: a altura que sobra vai para as colunas. -->
<div class="topo-painel">
	<div>
		<AoVivo
			comiteId={data.comite.id}
			canais={[...(data.crise ? [`mesa:${data.comite.id}`] : []), ...(data.texto ? [`documento:${data.texto.id}`] : [])]}
			tabelas={[...TABELAS_SESSAO, 'proposta_alteracao', 'posicao_proposta', ...(data.crise ? ['nota_crise', 'crise_preparada'] : [])]}
			bind:diferenca
		/>
		<h1>
			{t('Painel')}{#if quemPreside}<span class="painel-quem">{' · '}<Bandeira codigo={quemPreside.bandeira} /> {quemPreside.nome}</span
				>{:else if sessao}<span class="painel-quem">{' · '}{t('Mesa')}</span>{/if}
		</h1>
	</div>
	{#if !celular.current}{@render barra()}{/if}
</div>

{#if !data.podePresidir && !ehMesa}
	<p class="suave">{t('Você não preside esta sessão. Quando for a vez da sua delegação, o painel aparece aqui.')}</p>
{:else if !data.estado || !sessao}
	{#if tela.erro}
		<p class="erro" role="alert">{tela.erro}</p>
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
			<!-- Passo 102: "Abrir sessão" mora num lugar só, a Chamada, depois de saber quem preside. -->
			<a class="botao" href={`/comite/${data.comite.sigla}/sessao/chamada`} {@attach dica(t('Leva à chamada: quem preside, abrir a sessão e a presença.'))}>
				<ClipboardCheck aria-hidden="true" size={16} strokeWidth={1.75} /> {data.resumo ? t('Preparar a sessão {n}', { n: data.resumo.numero + 1 }) : t('Preparar a sessão')}
			</a>
		</p>
	{:else}
		<p class="suave">{t('Nenhuma sessão aberta. A mesa abre a sessão na chamada.')}</p>
	{/if}
{:else}

	{#if tela.erro}
		<p class="erro" role="alert">{tela.erro}</p>
	{/if}

	<!-- Passo 101: o que fazer agora e o que vem depois, com a passagem de etapa da plenária ao lado. -->
	{#if data.podePresidir && !votando}
		{@const proxima = data.fase === 'plenaria' && ehMesa && ETAPAS[data.estado.etapa_plenaria].proxima}
		<div class="agora-painel">
			<LinhaDoComite recolhida frase sigla={data.comite.sigla} estado={data.estado} papel={daMesa ? 'mesa' : 'presidencia'} ordem={data.ordem} topicos={data.comite.topicos} />
			{#if proxima}
				<button
					class={['botao', !fimDaEtapa && 'botao--secundario']}
					type="button"
					{@attach dica(t('Avança a plenária de abertura para a próxima etapa.'))}
					onclick={(e) => {
						// O botão troca de texto ("Passar à moção..."): solto o foco para um Enter,
						// o atalho de dar a palavra, não avançar a plenária por engano.
						e.currentTarget.blur();
						void rpc('avancar_plenaria', { p_comite: comite });
					}}><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {proxima}</button
				>
			{/if}
		</div>
	{/if}

	<!-- Passo 62: a crise é uma faixa acima das colunas; "Com a palavra" fica sempre à vista. -->
	<AlertaCrise compacta incidentes={data.incidentes} {diferenca} />
	<!-- Passo 76: as delegações à esquerda e um palco no centro. Com a votação aberta, ninguém fala:
		 ficam só a votação e o que decidir (passo 51). Quem é só bureau não escolhe oradores. -->
	<div class={['painel', votando && 'painel--votacao', (votando || !data.podePresidir) && 'painel--sem-delegacoes', !data.podePresidir && 'painel--bureau']}>
		<div class="painel-coluna">
			<!-- Passo 59: com a delegação da vez conduzindo, a mesa é só bureau. -->
			{#if !data.podePresidir}{@render bureau(data.estado)}{/if}
			{#if !celular.current || !data.podePresidir}{@render decidir(sessao)}{/if}
			{#if momento === 'acao'}
				<section class="cartao cartao--destaque" aria-labelledby="t-acao">
					<h2 id="t-acao">{t('Fase de ação')}</h2>
					<FaseDeAcao {data} projetos={daSala} {tela} centro />
				</section>
			{/if}
			{#if data.podePresidir && !votando}
				<ColunaPalavra
					{data}
					estado={data.estado}
					{sessao}
					{tela}
					{ehMesa}
					instante={agora + diferenca}
					{diferenca}
					bind:tempoFala
					{pausado}
					{correndo}
					{pausarOuRetomar}
					{darPalavra}
					{seguinte}
					proximos={porLista || daLista ? [] : proximos}
					{lista}
					{emDiscussao}
					{momento}
					menor={centroOcupado}
					pedidos={doisPedidos}
					total={paraConceder.length}
					verTodos={() => paraDecidir?.verTodos()}
					verPonto={(id) => paraDecidir?.verPonto(id)}
				/>
			{/if}
			<!-- No celular, o que decidir vem depois do palco, ou da votação aberta. -->
			{#if celular.current && data.podePresidir && !votando}{@render decidir(sessao)}{/if}
			{#if !centroOcupado}<Votacao {data} {sessao} {tela} {ehMesa} />{/if}
			{#if celular.current && votando}{@render decidir(sessao)}{/if}
		</div>
		{#if data.podePresidir && !votando}
			<div class="painel-delegacoes">
				<ColunaFila
					{data}
					{sessao}
					{tela}
					{ehMesa}
					instante={agora + diferenca}
					proximos={idsProximos}
					{alternarProximo}
					{porLista}
					comLista={!!daLista}
					{baixarTodas}
				/>
			</div>
		{/if}
	</div>
	{#if celular.current}{@render barra()}{/if}
{/if}

{#snippet barra()}
	{#if (data.podePresidir || ehMesa) && data.estado && sessao}
		<BarraDaMesa {data} estado={data.estado} {sessao} {tela} {ehMesa} instante={agora + diferenca} />
	{/if}
{/snippet}

{#snippet decidir(sessao: NonNullable<NonNullable<typeof data.estado>['sessao']>)}
	<ParaDecidir
		bind:this={paraDecidir}
		{data}
		{sessao}
		{tela}
		{ehMesa}
		presidePeloBureau={daMesa}
		{paraJulgar}
		{paraConceder}
		abertos={naFaixa}
		projetosNoCentro={momento === 'acao'}
	/>
{/snippet}

<!-- Passo 80: a mesa acompanha a sessão daqui, com o palco que as delegações veem. -->
{#snippet bureau(estado: NonNullable<typeof data.estado>)}
	<section class="cartao" aria-labelledby="t-bureau">
		<h2 id="t-bureau">{t('Sessão ao vivo')}</h2>
		{#if daVezAusente}
			<p class="telegrama" role="status">{t('A delegação da vez, {delegacao}, está ausente na chamada.', { delegacao: sessao?.presidencia?.nome ?? '' })}</p>
			<Confirmar
				classe="botao"
				rotulo={t('Passar à próxima presente')}
				icone={ArrowRight}
				pergunta={t('Passar a presidência à próxima delegação presente?')}
				explicacao={t('{delegacao} não perde a vez: preside numa próxima sessão.', { delegacao: sessao?.presidencia?.nome ?? '' })}
				acao={() => rpc('presidencia_ausente', { p_comite: comite })}
			/>
		{/if}
		<!-- A votação aberta tem o próprio cartão, com os votos. -->
		{#if !data.votacao?.aberta}<MinhaSessao comite={data.comite} dados={data} {estado} ordem={data.ordem} instante={agora + diferenca} {diferenca} />{/if}
		<p class="suave">
			{t('Quem conduz o debate é a delegação da vez: {delegacao}.', { delegacao: sessao?.presidencia?.nome ?? '' })}
			{t('Num caso excepcional, a mesa assume em "Mais opções".')}
		</p>
	</section>
{/snippet}
