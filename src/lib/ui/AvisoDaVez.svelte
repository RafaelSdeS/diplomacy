<script lang="ts">
	import { untrack } from 'svelte';
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { supabase } from '#lib/supabase.ts';
	import { assinar } from '#lib/tempo-real.ts';
	import Gavel from '@lucide/svelte/icons/gavel';

	// Passo 77: em qualquer tela, a delegação que preside a próxima sessão fica sabendo antes. O
	// aviso fechado não volta neste aparelho, a menos que a lista mude e a vez seja outra.
	type Props = { comite: string; delegacao: string };
	let { comite, delegacao }: Props = $props();

	const guarda = $derived(`vez-de-presidir:${comite}:${delegacao}`);
	let vez = $state<string | null>(null);
	let plenaria = $state(false);

	async function ler() {
		const [proxima, estado] = await Promise.all([
			// A mesma ordem de tomar_proxima_presidencia, no banco.
			supabase
				.from('rodizio_presidencia')
				.select('ordem, vezes, delegacao_id')
				.eq('comite_id', comite)
				.eq('participa', true)
				.order('presidiu_em', { nullsFirst: true })
				.order('ordem')
				.limit(1)
				.maybeSingle(),
			supabase.from('estado_sessao').select('fase').eq('comite_id', comite).maybeSingle()
		]);
		if (proxima.error || estado.error) return;
		const minha = proxima.data?.delegacao_id === delegacao ? `${proxima.data.ordem}:${proxima.data.vezes}` : null;
		// Na fase de ação, preside o bureau.
		vez = estado.data?.fase === 'acao' || minha === localStorage.getItem(guarda) ? null : minha;
		plenaria = estado.data?.fase !== 'debate';
	}
	$effect(() => {
		const canal = `comite:${comite}`;
		untrack(() => void ler());
		return assinar([canal], ['sessao', 'rodizio_presidencia'], () => void ler());
	});
	function fechar() {
		if (vez) localStorage.setItem(guarda, vez);
		vez = null;
	}
</script>

{#if vez}
	<div class="quem-preside aviso-da-vez" role="status">
		<Gavel aria-hidden="true" size={18} strokeWidth={1.75} />
		<strong>{plenaria ? t('Sua delegação preside quando o debate começar.') : t('Sua delegação preside a próxima sessão.')}</strong>
		<button class="botao botao--secundario botao--pequeno" type="button" onclick={fechar} {@attach dica(t('Fecha este aviso. A ordem continua em Sessão, em Mais opções.'))}
			>{t('Fechar')}</button
		>
	</div>
{/if}
