<script lang="ts">
	// Apoio, ressalva ou contra, num toque; tocar de novo tira a posição. Passo 97: o mesmo grupo no
	// painel da proposta e na lista ao lado do texto.
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { POSICOES, type Posicao } from '#lib/propostas.ts';

	type Props = { proposta: string; minha?: string; onmarcar: (p: Posicao | null) => void };
	let { proposta, minha, onmarcar }: Props = $props();
	const P = $derived(Object.entries(POSICOES()) as [Posicao, ReturnType<typeof POSICOES>[Posicao]][]);
</script>

<span class="acoes" role="group" aria-label={t('Sua posição sobre: {proposta}', { proposta })}>
	{#each P as [p, x] (p)}
		<button
			class={['botao botao--pequeno', minha !== p && 'botao--secundario']}
			type="button"
			aria-pressed={minha === p}
			{@attach dica(x.dica)}
			onclick={() => onmarcar(minha === p ? null : p)}>{x.nome}</button
		>
	{/each}
</span>
