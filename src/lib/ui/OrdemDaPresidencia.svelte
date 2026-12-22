<script lang="ts">
	import { t } from '#lib/i18n.svelte.ts';
	import { supabase } from '#lib/supabase.ts';
	import AcaoEmModal from './AcaoEmModal.svelte';
	import NomeDelegacao from './NomeDelegacao.svelte';
	import Gavel from '@lucide/svelte/icons/gavel';

	// Passo 77: a ordem sorteada, à vista de quem está no comitê. É consulta: lê ao abrir, e quem
	// muda a lista é a mesa, na Chamada.
	type Props = { comite: { id: string; sigla: string }; /** A delegação que preside agora, se não for a mesa. */ preside?: string | null };
	let { comite, preside = null }: Props = $props();

	const ler = () =>
		supabase
			.from('rodizio_presidencia')
			.select('ordem, presidiu_em, delegacao(id, nome, bandeira)')
			.eq('comite_id', comite.id)
			.eq('participa', true)
			.order('ordem');
	let leitura = $state.raw<ReturnType<typeof ler>>();
</script>

<AcaoEmModal
	secundario
	pequeno
	icone={Gavel}
	rotulo={t('Ordem da presidência')}
	descricao={t('A ordem sorteada em que as delegações presidem as sessões de debate.')}
	aoAbrir={() => (leitura = ler())}
>
	{#if leitura}
		{#await leitura}
			<p class="suave">{t('Carregando…')}</p>
		{:then { data, error }}
			{#if error}
				<p class="erro" role="alert">{t('Não foi possível carregar a ordem.')}</p>
			{:else if !data.length}
				<p class="suave">{t('A mesa ainda não sorteou a ordem.')}</p>
			{:else}
				<ol class="lista lista--ordem" aria-label={t('Ordem da presidência')}>
					{#each data as vez, i (vez.ordem)}
						<li>
							<span class="vez"><strong>{i + 1}ª</strong> <NomeDelegacao sigla={comite.sigla} delegacao={vez.delegacao} /></span>
							{#if vez.delegacao?.id === preside}<span class="selo selo--ok">{t('Preside agora')}</span>
							{:else if vez.presidiu_em}<span class="selo">{t('Já presidiu')}</span>{/if}
						</li>
					{/each}
				</ol>
			{/if}
		{/await}
	{/if}
</AcaoEmModal>
