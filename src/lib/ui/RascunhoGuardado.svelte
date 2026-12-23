<script lang="ts">
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import Undo2 from '@lucide/svelte/icons/undo-2';

	// Passo 51 ("em todos os lotes"): diz que o texto em edição está guardado no aparelho
	// (rascunho.ts), para ninguém ter medo de recarregar ou de fechar o app.
	// Passo 97: `ondescartar` dá a volta: com o campo já preenchido, é o jeito de recomeçar.
	let { texto, ondescartar }: { texto: string; ondescartar?: () => void } = $props();
</script>

<p class="detalhe rascunho-guardado" aria-live="polite">{texto.trim() ? t('Rascunho guardado neste aparelho.') : ''}</p>
{#if ondescartar && texto.trim()}
	<button class="botao botao--secundario botao--pequeno" type="button" onclick={ondescartar} {@attach dica(t('Apaga o que foi escrito aqui e volta ao começo.'))}
		><Undo2 aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Descartar o rascunho')}</button
	>
{/if}
