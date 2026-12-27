<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { meusComites, noComite, rotuloPapel, telaDoPapel } from '#lib/papeis.ts';
	import { comiteAtual } from '#lib/preferencias.svelte.ts';
	import { supabase, type Participacao } from '#lib/supabase.ts';
	import Modal from './Modal.svelte';

	// Passo 99: quem está em mais de um comitê troca de um para o outro em dois toques. Com um
	// comitê só, nada aparece.
	let { participacoes }: { participacoes: Participacao[] } = $props();
	const comites = $derived(meusComites(participacoes));
	const atual = $derived(noComite(participacoes, comiteAtual.sigla)?.comite_id);
	let modal = $state<Modal>();
	let emSessao = $state<(string | null)[] | null>(null); // null: ainda não se sabe
	async function abrir() {
		modal?.abrir();
		const { data } = await supabase
			.from('estado_sessao')
			.select('comite_id')
			.in('comite_id', comites.map((p) => p.comite_id!))
			.not('sessao_id', 'is', null);
		emSessao = data?.map((e) => e.comite_id) ?? null;
	}
</script>

{#if comites.length > 1}
	<button
		class="botao botao--secundario botao--pequeno botao--icone trocar-comite"
		type="button"
		aria-label={t('Trocar de comitê')}
		onclick={abrir}
		{@attach dica(t('Os seus comitês: abra outro sem sair do app.'))}
	>
		<ArrowLeftRight aria-hidden="true" size={16} strokeWidth={1.75} />
	</button>
	<Modal bind:this={modal} rotulo="trocar-comite-titulo" classe="modal-acao">
		<h3 id="trocar-comite-titulo">{t('Seus comitês')}</h3>
		<ul class="lista">
			{#each comites as p (p.comite_id)}
				<li>
					<span>
						<strong>{p.comite_sigla}</strong> · {p.delegacao_nome ?? rotuloPapel(p.papel)}
						{#if emSessao}<span class="detalhe">{emSessao.includes(p.comite_id) ? t('Sessão aberta') : t('Sem sessão')}</span>{/if}
						{#if p.comite_id === atual}<span class="selo selo--info">{t('atual')}</span>{/if}
					</span>
					<a
						class="botao botao--secundario botao--pequeno"
						href={telaDoPapel(p)}
						aria-label={t('Abrir {comite}', { comite: p.comite_sigla ?? '' })}
						onclick={() => modal?.fechar()}><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Abrir')}</a
					>
				</li>
			{/each}
		</ul>
		<form method="dialog" class="acoes"><button class="botao botao--secundario">{t('Fechar')}</button></form>
	</Modal>
{/if}
