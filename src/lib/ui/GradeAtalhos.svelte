<script lang="ts">
	import { dica } from '#lib/dica.ts';
	import type House from '@lucide/svelte/icons/house';

	// Passo 51 (lote 0): as ações de uma área em cartões com ícone, nome e uma linha de
	// descrição, no desenho que funcionou na aba Comitê. Vale para as outras abas.
	export type Atalho = { href: string; rotulo: string; descricao: string; icone: typeof House; externo?: boolean; conta?: string | number };
	// Passo 91: compacta, numa coluna estreita, a descrição vira a dica.
	let { atalhos, nome, compacta = false }: { atalhos: Atalho[]; nome: string; compacta?: boolean } = $props();
</script>

<nav aria-label={nome}>
	<ul class={['grade-atalhos', compacta && 'grade-atalhos--compacta']}>
		{#each atalhos as a (a.href)}
			<li>
				<a href={a.href} target={a.externo ? '_blank' : undefined} rel={a.externo ? 'noopener' : undefined} {@attach dica(compacta ? a.descricao : null)}>
					<a.icone aria-hidden="true" size={24} strokeWidth={1.5} />
					<span class="grade-atalhos-nome">{a.rotulo}{#if a.conta !== undefined}{' '}<span class="selo">{a.conta}</span>{/if}</span>
					{#if !compacta}<span class="grade-atalhos-descricao">{a.descricao}</span>{/if}
				</a>
			</li>
		{/each}
	</ul>
</nav>
