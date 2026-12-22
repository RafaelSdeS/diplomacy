<script lang="ts">
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import Hand from '@lucide/svelte/icons/hand';
	import { invalidate } from '$app/navigation';
	import { mensagemDeErro } from '#lib/acoes.svelte.ts';
	import { supabase } from '#lib/supabase.ts';

	// A placa da delegação: levantar e baixar (passo 32: a Sessão e a Agora usam o mesmo botão).
	// Passo 78: só o botão; a frase ao lado (MinhaSessao) diz a situação. Erros sobem por `onerro`.
	type Props = { comiteId: string; levantada: boolean; secundario?: boolean; onerro?: (mensagem: string) => void };
	let { comiteId, levantada, secundario = false, onerro }: Props = $props();

	async function mudar() {
		const { error } = await supabase.rpc(levantada ? 'baixar_placa' : 'levantar_placa', { p_comite: comiteId });
		if (error) onerro?.(mensagemDeErro(error));
		await invalidate('app:sessao-ao-vivo');
	}
</script>

<!-- Um botão só nos dois estados: ele não sai do lugar, nem perde o foco, ao mudar. -->
<button class={['botao', (secundario || levantada) && 'botao--secundario']} type="button" onclick={mudar}
	{@attach dica(levantada ? t('Retira o pedido de palavra da delegação.') : t('Pede a palavra; a presidência escolhe quem fala entre as placas.'))}
	><Hand aria-hidden="true" size={20} strokeWidth={1.75} /> {levantada ? t('Baixar placa') : t('Levantar placa')}</button
>
