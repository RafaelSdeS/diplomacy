<script lang="ts">
	// O que entrou (sublinhado) e o que saiu (riscado) entre dois textos. Quem usa põe a classe `diferenca`.
	import type { Trecho } from '#lib/diferenca.ts';

	let { trechos }: { trechos: Trecho[] } = $props();
</script>

{#each trechos as d, i (i)}{#if d.tipo === 'entrou'}<ins>{d.texto}</ins>{:else if d.tipo === 'saiu'}<del>{d.texto}</del>{:else}{d.texto}{/if}{/each}
