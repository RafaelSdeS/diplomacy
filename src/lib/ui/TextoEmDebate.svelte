<script lang="ts">
	// Passo 93: da Sessão e do painel ao texto em debate, num clique, com a cláusula em foco. No
	// painel, para quem preside, também quantas propostas já têm consenso e esperam a decisão.
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import type { TextoEmDebate } from '#lib/ordem.ts';
	import FileText from '@lucide/svelte/icons/file-text';

	let { texto, decide = false }: { texto: TextoEmDebate; decide?: boolean } = $props();

	const nome = $derived(texto.tipo === 'projeto' ? t('Projeto de resolução') : texto.titulo);
	const consenso = $derived(decide ? texto.comConsenso : 0);
	// Na linha, a cláusula encurta; a dica a mostra inteira.
	const explica = $derived(
		(consenso ? t('Abre o texto nas propostas que já têm consenso, para você decidir.') : t('Abre o texto que a sala debate agora.')) +
			(texto.foco ? ` ${t('Em foco: {clausula}', { clausula: texto.foco })}` : '')
	);
</script>

<a
	class="botao botao--secundario botao--pequeno texto-em-debate"
	href={`/documento/${texto.id}/sala${consenso ? '?consenso' : ''}`}
	{@attach dica(explica)}
>
	<FileText aria-hidden="true" size={16} strokeWidth={1.75} />
	<span class="texto-em-debate-rotulo">{t('Texto em debate')}:</span>
	<span class="texto-em-debate-nome">{nome}{#if texto.foco}{` · ${texto.foco}`}{/if}</span>
	{#if consenso}<span class="selo selo--ok">{consenso === 1 ? t('1 com consenso') : t('{n} com consenso', { n: consenso })}</span>{/if}
</a>
