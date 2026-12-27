<script lang="ts">
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import Mic from '@lucide/svelte/icons/mic';
	import FlagOff from '@lucide/svelte/icons/flag-off';
	import Check from '@lucide/svelte/icons/check';
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	// Passo 76: o palco. Quem fala e o tempo no centro, três botões sempre no mesmo lugar, o tempo
	// de fala com um toque e quem vem a seguir. Na pausa, os pontos e moções tomam o lugar do orador.
	import { t } from '#lib/i18n.svelte.ts';
	import type { Acoes } from '#lib/acoes.svelte.ts';
	import { descreverPonto, FORMAS, pausaRestanteSeg } from '#lib/sessao.ts';
	import { listaEsgotada, type MomentoDoPainel } from '#lib/momento-do-painel.ts';
	import { relogioDebate, restanteSeg, temDebate } from '#lib/cronometro.ts';
	import { dica } from '#lib/dica.ts';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import Cronometro from '#lib/ui/Cronometro.svelte';
	import Modal from '#lib/ui/Modal.svelte';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import Vote from '@lucide/svelte/icons/vote';
	import Pedidos, { type Ponto } from './Pedidos.svelte';
	import type { PageData } from './$types';

	type Estado = NonNullable<PageData['estado']>;
	type Delegacao = { id: string; nome: string; bandeira: string | null };
	type Props = {
		data: PageData;
		estado: Estado;
		sessao: NonNullable<Estado['sessao']>;
		tela: Acoes;
		ehMesa: boolean;
		/** Agora, no relógio do servidor. */
		instante: number;
		/** A diferença entre o relógio do aparelho e o do servidor, para os cronômetros. */
		diferenca: number;
		tempoFala: number;
		pausado: boolean;
		correndo: boolean;
		pausarOuRetomar: () => unknown;
		darPalavra: (delegacao: string | null) => unknown;
		/** Quem recebe a palavra agora, pelo botão ou pelo Enter. */
		seguinte: Delegacao | null;
		/** Vazio quando a ordem é a de uma lista (de oradores, especial ou das placas). */
		proximos: Delegacao[];
		/** A lista de oradores, ou a especial do ponto em discussão. */
		lista: PageData['lista'];
		/** A moção que a sala discute na lista especial. */
		emDiscussao: Ponto | undefined;
		momento: MomentoDoPainel;
		/** Outra coisa ocupa o centro (os pedidos, o projeto): o palco encolhe. */
		menor: boolean;
		/** Na pausa, os pedidos ficam no centro: até dois, e quantos há. */
		pedidos: Ponto[];
		total: number;
		verTodos: () => void;
		verPonto: (id: string) => void;
	};
	let {
		data,
		estado,
		sessao,
		tela,
		ehMesa,
		instante,
		diferenca,
		tempoFala = $bindable(),
		pausado,
		correndo,
		pausarOuRetomar,
		darPalavra,
		seguinte,
		proximos,
		lista,
		emDiscussao,
		momento,
		menor,
		pedidos,
		total,
		verTodos,
		verPonto
	}: Props = $props();
	const comite = $derived(data.comite.id);

	let forma = $state<'formal_informal' | 'formal_formal' | 'informal_informal'>('formal_informal');
	let minutos = $state<number | null>(null);
	// O relógio do debate (passo 28): minutos da forma de debate, separados da fala.
	const comDebate = $derived(temDebate(estado));
	const debatePausado = $derived(estado.debate_pausado_restante_seg != null);
	const debateEsgotado = $derived(
		comDebate && estado.forma === 'informal_informal' && restanteSeg(relogioDebate(estado), instante) === 0
	);
	const aplicarTempo = (seg: number) => tela.rpc('aplicar_tempo_fala', { p_comite: comite, p_seg: seg });
	// Passo 101: todos falaram da moção, e o botão grande passa a pôr a voto. O Enter só dá a palavra.
	const horaDeVotar = $derived(!!emDiscussao && !seguinte && !estado.orador && listaEsgotada(lista));
	const votarMocao = () => emDiscussao && tela.rpc('abrir_votacao', { p_ponto: emDiscussao.id });
	let modalAjustes = $state<Modal>();

	// Depois de um clique, solta o foco: o Espaço seguinte pausa a fala, em vez de repetir o botão. E o
	// segundo clique de um duplo não conta: "Dar a palavra" já traria a delegação seguinte.
	const umaVez = (acao: () => unknown) => (e: MouseEvent & { currentTarget: HTMLButtonElement }) => {
		if (e.detail) e.currentTarget.blur();
		if (e.detail < 2) void acao();
	};

	function mudarForma(evento: SubmitEvent) {
		evento.preventDefault();
		void tela.rpc('mudar_forma', { p_comite: comite, p_forma: forma, p_minutos: minutos ?? undefined });
	}
</script>

{#if debateEsgotado}
	<section class="cartao cartao--destaque" aria-labelledby="t-esgotado">
		<h2 id="t-esgotado">{t('Tempo do informal-informal esgotado')}</h2>
		<button class="botao" type="button" onclick={() => tela.rpc('mudar_forma', { p_comite: comite, p_forma: 'formal_informal' })}
			{@attach dica(t('O tempo acabou: o debate volta à forma formal-informal.'))}
			><ArrowLeft aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Voltar ao formal-informal')}</button
		>
	</section>
{/if}

<section class={['cartao cartao--ao-vivo palco', menor && 'palco--menor']} aria-labelledby="t-palavra">
	{#if emDiscussao}
		<p class="palco-mocao">
			<span><strong>{t('Em discussão')}:</strong> {descreverPonto(emDiscussao)}, {emDiscussao.delegacao?.nome}</span>
			{#if !horaDeVotar}
				<button class="botao botao--secundario botao--pequeno" type="button" onclick={votarMocao} {@attach dica(t('A sala vota esta moção agora.'))}
					><Vote aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Votar a moção')}</button
				>
			{/if}
		</p>
	{/if}
	<h2 id="t-palavra">{t('Com a palavra')}</h2>
	{#if momento === 'pausa'}
		<section class="palco-pausa" aria-labelledby="t-pausa">
			<h3 id="t-pausa" class="palco-nome">{t('Há pontos ou moções?')}</h3>
			<p class="palco-contagem" aria-live="polite">{t('{n} s', { n: pausaRestanteSeg(estado.pausa_ate, instante) })}</p>
			<button class={['botao botao--pequeno', pedidos.length && 'botao--secundario']} type="button" onclick={() => tela.rpc('encerrar_pausa', { p_comite: comite })}
				{@attach dica(t('Termina a pausa para pontos e moções e volta ao debate.'))}
				><FlagOff aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Encerrar a pausa')}</button
			>
			{#if pedidos.length}
				<div class="palco-pedidos">
					<Pedidos {data} pontos={pedidos} {tela} vazio="" aoVer={verPonto} />
					{#if total > pedidos.length}
						<button class="botao botao--secundario botao--pequeno" type="button" onclick={verTodos} {@attach dica(t('Os pedidos das delegações para aceitar, votar ou recusar.'))}
							>{t('Ver todos ({n})', { n: total })}</button
						>
					{/if}
				</div>
			{/if}
		</section>
	{:else}
		{#if estado.orador}
			<p class="palco-nome"><Bandeira codigo={estado.orador.bandeira} /> {estado.orador.nome}</p>
		{:else}
			<p class="palco-nome palco-nome--vazio">{t('Ninguém com a palavra.')}</p>
		{/if}
		{#if estado.orador || !menor}<Cronometro cronometro={estado} avisoSeg={data.regras.aviso_fala_seg} {diferenca} grande />{/if}
	{/if}
	<!-- No celular, os três ficam presos ao pé (passo 101). -->
	<div class="palco-acoes presa-ao-pe">
		<button
			class="botao botao--secundario"
			type="button"
			onclick={umaVez(pausarOuRetomar)}
			{@attach dica(
				!pausado && !correndo ? t('Não há fala em andamento.') : t('Para ou continua o cronômetro da fala (atalho: Espaço).'),
				!pausado && !correndo
			)}>
			{#if pausado}<Play aria-hidden="true" size={16} strokeWidth={1.75} />{:else}<Pause aria-hidden="true" size={16} strokeWidth={1.75} />{/if} {pausado ? t('Retomar') : t('Pausar')}
		</button>
		<button class={['botao', !estado.orador && 'botao--secundario']} type="button" onclick={umaVez(() => darPalavra(null))}
			{@attach dica(estado.orador ? t('A delegação deixa de falar, e o cronômetro para.') : t('Ninguém está com a palavra.'), !estado.orador)}
			><FlagOff aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Encerrar fala')}</button
		>
		{#if horaDeVotar}
			<button class="botao" type="button" onclick={umaVez(votarMocao)} {@attach dica(t('Todos falaram: a sala vota esta moção agora.'))}
				><Vote aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Votar a moção')}</button
			>
		{:else}
		<button class={['botao', (estado.orador || momento === 'pausa') && 'botao--secundario']} type="button" onclick={umaVez(() => seguinte && darPalavra(seguinte.id))}
			{@attach dica(
				seguinte ? t('Esta delegação passa a falar, e o cronômetro começa (atalho: Enter).') : t('Escolha a próxima entre as placas levantadas.'),
				!seguinte
			)}
			><Mic aria-hidden="true" size={16} strokeWidth={1.75} /> {seguinte ? t('Dar a palavra a {delegacao}', { delegacao: seguinte.nome }) : t('Dar a palavra')}</button
		>
		{/if}
	</div>
	<div class="palco-tempo">
		<span class="acoes">
			<button
				class="botao botao--secundario botao--pequeno"
				type="button"
				{@attach dica(!estado.cronometro_inicio ? t('Não há fala em andamento.') : t('Tira 10 segundos da fala.'), !estado.cronometro_inicio)}
				onclick={() => tela.rpc('somar_segundos', { p_comite: comite, p_seg: -10 })}>{t('−10 s')}</button
			>
			<button
				class="botao botao--secundario botao--pequeno"
				type="button"
				{@attach dica(!estado.cronometro_inicio ? t('Não há fala em andamento.') : t('Dá mais 30 segundos à fala.'), !estado.cronometro_inicio)}
				onclick={() => tela.rpc('somar_segundos', { p_comite: comite, p_seg: 30 })}>{t('+30 s')}</button
			>
		</span>
		<span class="acoes" role="group" aria-label={t('Tempo de fala')}>
			<span class="rotulo" aria-hidden="true">{t('Tempo de fala')}</span>
			{#each [30, 60, 90, 120] as seg (seg)}
				<button
					class="botao botao--opcao botao--pequeno"
					type="button"
					aria-pressed={estado.tempo_fala_seg === seg}
					{@attach dica(t('Vale para as próximas falas e ajusta a fala em curso.'))}
					onclick={() => {
						tempoFala = seg;
						void aplicarTempo(seg);
					}}>{seg} s</button
				>
			{/each}
		</span>
		<button class="botao botao--secundario botao--pequeno" type="button" aria-label={t('Ajustes da fala e do debate')} onclick={() => modalAjustes?.abrir()}
			{@attach dica(t('Mudar o tempo de fala e a forma de debate.'))}
			><SlidersHorizontal aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Ajustes')}</button
		>
	</div>
	{#if comDebate}
		<div class="relogio-debate">
			<!-- A forma já está na barra; aqui, só a do informal-informal, que o relógio encerra. -->
			<p class="rotulo">{estado.forma === 'informal_informal' ? `${FORMAS[estado.forma]} · ` : ''}{t('tempo do debate')}</p>
			<Cronometro cronometro={relogioDebate(estado)} avisoSeg={60} {diferenca} />
			<div class="acoes">
				<button
					class="botao botao--secundario botao--pequeno"
					type="button"
					{@attach dica(t('Para ou continua o relógio do tempo do debate.'))}
					onclick={() => tela.rpc(debatePausado ? 'retomar' : 'pausar', { p_comite: comite, p_relogio: 'debate' })}
					>{#if debatePausado}<Play aria-hidden="true" size={16} strokeWidth={1.75} />{:else}<Pause aria-hidden="true" size={16} strokeWidth={1.75} />{/if} {debatePausado ? t('Retomar o debate') : t('Pausar o debate')}</button
				>
				<button
					class="botao botao--secundario botao--pequeno"
					type="button"
					{@attach dica(t('Dá mais 1 minuto ao debate.'))}
					onclick={() => tela.rpc('somar_segundos', { p_comite: comite, p_seg: 60, p_relogio: 'debate' })}>{t('+1 min')}</button
				>
				<button
					class="botao botao--secundario botao--pequeno"
					type="button"
					{@attach dica(t('Tira 1 minuto do debate.'))}
					onclick={() => tela.rpc('somar_segundos', { p_comite: comite, p_seg: -60, p_relogio: 'debate' })}>{t('−1 min')}</button
				>
			</div>
		</div>
	{/if}
	{#if lista.length}
		<section class="palco-seguir" aria-labelledby="t-lista">
			<h3 id="t-lista">{emDiscussao ? t('Lista especial') : t('Lista de oradores')}</h3>
			<ol>
				{#each lista as inscricao (inscricao.id)}
					<li aria-current={!inscricao.falou && inscricao.delegacao?.id === seguinte?.id ? 'step' : undefined}>
						<NomeDelegacao ficha sigla={data.comite.sigla} delegacao={inscricao.delegacao} />
						{#if inscricao.lado}<span class="selo">{inscricao.lado === 'a_favor' ? t('A favor') : t('Contra')}</span>{/if}
						{#if inscricao.falou}<span class="selo selo--ok">{t('Falou')}</span>{/if}
					</li>
				{/each}
			</ol>
		</section>
	{/if}
	{#if proximos.length}
		<section class="palco-seguir" aria-labelledby="t-proximos">
			<h3 id="t-proximos">{t('Próximos')}</h3>
			<ol>
				{#each proximos as p (p.id)}
					<li><NomeDelegacao ficha sigla={data.comite.sigla} delegacao={p} /></li>
				{/each}
			</ol>
		</section>
	{/if}
	<!-- Passo 51 (lote 1): os ajustes num modal; ele fecha quando uma mudança é aplicada. -->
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
				><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Aplicar')}</button
			>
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
				<button class="botao botao--secundario" {@attach dica(t('Passa o debate para a forma escolhida, com os minutos dados.'))}><ArrowLeftRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Mudar a forma de debate')}</button>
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
