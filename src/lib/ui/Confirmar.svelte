<script lang="ts">
	import { t } from '#lib/i18n.svelte.ts';
	import type House from '@lucide/svelte/icons/house';
	import { dica } from '#lib/dica.ts';
	import Modal from './Modal.svelte';

	// Um botão para o que não tem volta (passo 38): abre a confirmação num <dialog>.
	// `nome` é o nome para o leitor de tela, quando o rótulo se repete numa lista (passo 84).
	// `icone` é o do verbo (src/routes/estilo/verbos.ts, passo 106).
	type Props = { rotulo: string; icone: typeof House; nome?: string; pergunta: string; explicacao?: string; dica?: string; classe?: string; acao: () => unknown };
	let { rotulo, icone: Icone, nome, pergunta, explicacao, dica: dicaDoBotao, classe = 'botao', acao }: Props = $props();
	let modal = $state<Modal>();
	const id = $props.id();
</script>

<!-- Passo 62 (lote 6): a dica do botão é a explicação da confirmação (ou a dica dada). -->
<button class={classe} type="button" aria-label={nome} onclick={() => modal?.abrir()} {@attach dica(dicaDoBotao ?? explicacao)}><Icone aria-hidden="true" size={16} strokeWidth={1.75} /> {rotulo}</button>
<Modal bind:this={modal} rotulo={id}>
	<h3 {id}>{pergunta}</h3>
	{#if explicacao}<p>{explicacao}</p>{/if}
	<form method="dialog" class="acoes">
		<button class="botao" onclick={() => acao()}><Icone aria-hidden="true" size={16} strokeWidth={1.75} /> {rotulo}</button>
		<button class="botao botao--secundario">{t('Cancelar')}</button>
	</form>
</Modal>
