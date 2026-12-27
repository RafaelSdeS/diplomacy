<script lang="ts">
	import Ban from '@lucide/svelte/icons/ban';
	import Eye from '@lucide/svelte/icons/eye';
	import { t } from '#lib/i18n.svelte.ts';
	import type { Regras } from '#lib/regras.ts';

	// Passo 108: quem lê os bilhetes, onde se escreve um. O que foge do normal tem ícone e cor de alerta.
	let { regras }: { regras: Regras } = $props();
</script>

<p class={['regra-bilhetes', (regras.bilhetes_bloqueados || regras.mesa_le_bilhetes) && 'regra-bilhetes--alerta']} role="note" aria-label={t('Regra dos bilhetes')}>
	{#if regras.bilhetes_bloqueados}
		<Ban aria-hidden="true" size={16} strokeWidth={1.75} /> {t('A mesa bloqueou os bilhetes neste comitê.')}
	{:else if regras.mesa_le_bilhetes}
		<Eye aria-hidden="true" size={16} strokeWidth={1.75} /> {t('A mesa pode ler os bilhetes deste comitê.')}
	{:else}
		{t('Os bilhetes deste comitê só são lidos por quem envia e por quem recebe.')}
	{/if}
</p>
