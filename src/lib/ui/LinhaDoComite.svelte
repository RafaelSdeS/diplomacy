<script lang="ts">
	// Passo 61: o caminho inteiro do comitê, sempre à vista: a plenária de abertura (briefing →
	// discursos → moção do tópico) e depois cada tópico, pela ordem dele. O momento atual em
	// destaque, com o "Agora" e o "Depois" de cada papel. Compacta (Agora): só as duas frases.
	// Recolhida (passo 78, a Sessão da delegação): uma linha com o momento, que abre o caminho inteiro.
	// Com a frase (passo 101, o Painel), a linha recolhida já diz o "Agora" e o "Depois".
	import { t } from '#lib/i18n.svelte.ts';
	import { momentoDoComite, type Estado, type Papel } from '#lib/momento.ts';
	import { doTopico, type Ordem } from '#lib/ordem.ts';
	import { dica } from '#lib/dica.ts';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import TrilhaDoTopico from './TrilhaDoTopico.svelte';

	type Props = { sigla: string; estado: Estado | null; papel: Papel; ordem: Ordem; topicos?: string[]; compacta?: boolean; recolhida?: boolean; frase?: boolean };
	let { sigla, estado, papel, ordem, topicos = [], compacta = false, recolhida = false, frase = false }: Props = $props();

	const topico = $derived(estado?.topico_atual ?? null);
	const resumo = $derived(topico ? doTopico(ordem, topico) : null);
	const momento = $derived(momentoDoComite(estado, papel, resumo ?? undefined));
	const PLENARIA = (): [string, string][] => [
		['briefing', t('Briefing')],
		['discursos', t('Discursos de abertura')],
		['topico', t('Moção do tópico')]
	];
	const naPlenaria = $derived(momento.passo === 'plenaria');
	const etapa = $derived(estado?.etapa_plenaria ?? 'briefing');
	const feitaNaPlenaria = (e: string) => PLENARIA().findIndex(([x]) => x === e) < PLENARIA().findIndex(([x]) => x === etapa);
</script>

<section class={['linha-comite', compacta && 'linha-comite--compacta', recolhida && 'linha-comite--recolhida']} aria-label={t('Momento do comitê')}>
	{#if recolhida}
		<details class="recolhivel">
			<summary {@attach dica(t('O caminho do comitê: onde ele está e o que vem depois.'))}
				>{naPlenaria ? t('Plenária de abertura') : topico ? t('Tópico {n}', { n: topico }) : t('Debate dos tópicos')} {#if !frase || momento.passo === 'topico'} · <strong>{momento.etapa}</strong>{/if}{#if frase}<span class="linha-comite-frase"><strong>{t('Agora')}:</strong> {momento.agora}</span>{' '}<span class="linha-comite-frase suave"
						><strong>{t('Depois')}:</strong> {momento.depois}</span
					>{/if}</summary
			>
			{@render caminho()}
		</details>
	{:else}
		{@render caminho()}
	{/if}
</section>

{#snippet caminho()}
	{#if !compacta}
		<ol class="linha-comite-passos">
			<li class={naPlenaria ? 'atual' : 'feito'} aria-current={naPlenaria ? 'step' : undefined}>{t('Plenária de abertura')}</li>
			{#each estado?.topico_atual ? [estado.topico_atual] : [] as n (n)}
				<li class="atual" aria-current="step">{t('Tópico {n}', { n })}: {topicos[n - 1]}</li>
			{:else}
				<li>{t('Debate dos tópicos')}</li>
			{/each}
		</ol>
		{#if naPlenaria}
			<ol class="trilha-topico-plenaria">
				{#each PLENARIA() as [e, rotulo] (e)}
					<li class={e === etapa ? 'atual' : feitaNaPlenaria(e) ? 'feito' : ''} aria-current={e === etapa ? 'step' : undefined}>{rotulo}</li>
				{/each}
			</ol>
		{:else if resumo && topico}
			<TrilhaDoTopico compacta emDebate {sigla} mesa={papel === 'mesa'} {...resumo} />
		{/if}
	{/if}
	{#if frase}
		<p>{@render ajuda()}</p>
	{:else}
		<p class="linha-comite-agora">
			<strong>{t('Agora')}:</strong> {momento.agora}
			{#if compacta}{@render ajuda()}{/if}
		</p>
	{/if}
	{#if !compacta && !frase}
		<p class="linha-comite-depois"><strong>{t('Depois')}:</strong> {momento.depois} {@render ajuda()}</p>
	{/if}
{/snippet}

{#snippet ajuda()}
	<a class="linha-comite-ajuda" href={`/comite/${sigla}/como-funciona`}
		><CircleHelp aria-hidden="true" size={14} strokeWidth={1.75} /> {t('Como funciona o comitê')}</a
	>
{/snippet}
