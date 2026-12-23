<script lang="ts">
	// Passo 97: no painel de uma proposta, vai à próxima sem a posição de quem lê, sem fechar e abrir.
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';

	let { onclick }: { onclick: () => void } = $props();
	function ir(evento: MouseEvent) {
		(evento.currentTarget as HTMLElement).closest('dialog')?.scrollTo(0, 0);
		onclick();
	}
</script>

<button class="botao" type="button" onclick={ir} {@attach dica(t('A próxima que espera a sua delegação.'))}
	>{t('Próxima sem a sua posição')} <ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /></button
>
