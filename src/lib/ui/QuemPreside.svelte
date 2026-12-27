<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { bureauPreside } from '#lib/sessao.ts';
	import Gavel from '@lucide/svelte/icons/gavel';
	import NomeDelegacao from './NomeDelegacao.svelte';

	// Passo 51 (lote 0b): quem preside a sessão, à vista de todos, com a bandeira. Para a
	// delegação que preside, o aviso é dela e leva ao painel.
	type Props = {
		fase: string;
		mesaAssumiu: boolean | null | undefined;
		presidencia: { id: string; nome: string; bandeira: string | null } | null | undefined;
		minhaDelegacao?: string | null;
		sigla: string;
		/** Passo 59: o motivo, quando a mesa assumiu num caso excepcional. */
		motivo?: string | null;
	};
	let { fase, mesaAssumiu, presidencia, minhaDelegacao = null, sigla, motivo = null }: Props = $props();
	const pelaMesa = $derived(bureauPreside(fase, mesaAssumiu, presidencia?.id));
	const souEu = $derived(!pelaMesa && !!minhaDelegacao && presidencia?.id === minhaDelegacao);
</script>

<p class={['quem-preside', souEu && 'quem-preside--eu']}>
	<Gavel aria-hidden="true" size={18} strokeWidth={1.75} />
	{#if souEu}
		<strong>{t('Sua delegação preside a sessão')}</strong>
		<a class="botao botao--pequeno" href={`/comite/${sigla}/sessao/presidencia`} {@attach dica(t('Dar a palavra, decidir pontos e moções e conduzir as votações.'))}>
<ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Abrir o painel')}</a>
	{:else}
		<span>{t('Preside a sessão')}:</span>
		<strong>
			{#if pelaMesa}{t('Mesa')}{:else}<NomeDelegacao {sigla} delegacao={presidencia} />{/if}
		</strong>
		{#if mesaAssumiu && fase === 'debate'}<span class="suave">{t('caso excepcional')}{motivo ? `: ${motivo}` : ''}</span>{/if}
	{/if}
</p>
