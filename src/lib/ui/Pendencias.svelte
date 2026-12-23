<script lang="ts">
	// Passo 90: as linhas do que espera a pessoa nos documentos, iguais em Documentos e na Agora.
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import type { Pendencia } from '#lib/pendencias.ts';

	let { itens }: { itens: Pendencia[] } = $props();
</script>

{#each itens as p (p.chave)}
	<li>
		<span>{p.texto}{#if p.conta}{' '}<span class="selo">{p.conta}</span>{/if} {#if p.detalhe}<span class="detalhe">{p.detalhe}</span>{/if}</span>
		<a class="botao botao--secundario botao--pequeno" href={p.href} aria-label={`${t('Abrir')}: ${p.texto}`} {@attach dica(p.dica)}>{t('Abrir')}</a>
	</li>
{/each}
