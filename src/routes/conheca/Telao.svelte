<script lang="ts">
	// O telão em miniatura, no teste de 1 minuto e na sessão guiada: quem fala e as placas, ou os
	// votos, ou o que a tela puser no lugar (`children`).
	import type { Snippet } from 'svelte';
	import { t } from '#lib/i18n.svelte.ts';
	import type { Cronometro as Relogio } from '#lib/cronometro.ts';
	import type { Escolha } from '#lib/votacao.ts';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import Cronometro from '#lib/ui/Cronometro.svelte';
	import GradeVotos from '#lib/ui/GradeVotos.svelte';
	import Gavel from '@lucide/svelte/icons/gavel';
	import { pais } from './exemplo.ts';

	type Props = {
		/** Depois de "Sessão 3": a chamada, o debate, a fase de ação. */
		momento?: string;
		preside: string;
		orador?: string | null;
		/** O relógio da fala; sem ele, o tempo parado de `parado`. */
		relogio?: Relogio | null;
		parado?: string;
		placas?: string[];
		/** A própria delegação, em destaque entre as placas. */
		eu?: string;
		votacao?: { objeto: string; votos: Record<string, Escolha>; aprovada?: boolean } | null;
		/** Uma linha acima do palco: a moção em análise ou a crise, com o prazo. */
		faixa?: { rotulo: string; texto: string; relogio?: Relogio } | null;
		children?: Snippet;
	};
	let { momento, preside, orador, relogio, parado = '–:––', placas = [], eu, votacao, faixa, children }: Props = $props();
</script>

<div class="conheca-telao">
	<div class="conheca-telao-topo">
		<p><strong>{t('Conselho de Segurança')}</strong><br />{t('Sessão {n}', { n: 3 })}{momento ? ` · ${momento}` : ''}</p>
		<p><Gavel aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Preside')}: {preside}</p>
	</div>
	{#if faixa}
		<div class={['conheca-telao-faixa', faixa.relogio && 'conheca-telao-faixa--urgente']}>
			<p><span class="rotulo">{faixa.rotulo}</span> <strong>{faixa.texto}</strong></p>
			{#if faixa.relogio}<Cronometro cronometro={faixa.relogio} avisoSeg={60} diferenca={0} />{/if}
		</div>
	{/if}
	{#if votacao}
		<div class="conheca-telao-votacao">
			<p class="conheca-telao-objeto">
				<span><span class="rotulo">{votacao.aprovada === undefined ? t('Votação aberta') : t('Resultado')}</span> <span class="codigo-doc">{votacao.objeto}</span></span>
				{#if votacao.aprovada}<span class="carimbo">{t('Aprovada')}</span>{/if}
			</p>
			<GradeVotos
				delegacoes={['br', 'fr', 'jp', 'mz', 'no', 'ec'].map(pais)}
				votos={Object.entries(votacao.votos).map(([delegacao_id, escolha]) => ({ delegacao_id, escolha }))}
				compacta
			/>
		</div>
	{:else if children}
		{@render children()}
	{:else}
		<div>
			<p class="rotulo">{t('Com a palavra')}</p>
			{#if orador}
				<p class="conheca-telao-nome"><Bandeira codigo={orador} /> {pais(orador).nome}</p>
			{:else}
				<p class="conheca-telao-nome">{t('Aguardando orador')}</p>
			{/if}
			{#if orador && relogio}
				<Cronometro cronometro={relogio} avisoSeg={10} diferenca={0} />
			{:else if orador}
				<div class="cronometro"><span class="cronometro-tempo">{parado}</span></div>
			{/if}
		</div>
		<div class="conheca-telao-fila">
			<p class="rotulo">{t('Placas levantadas')}</p>
			<ol>
				{#each placas as codigo (codigo)}
					<li class:conheca-telao-eu={codigo === eu}><Bandeira {codigo} /> {pais(codigo).nome}</li>
				{/each}
			</ol>
		</div>
	{/if}
</div>
