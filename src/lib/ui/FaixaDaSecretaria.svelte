<script lang="ts">
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Gavel from '@lucide/svelte/icons/gavel';
	import { invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { mensagemDeErro } from '#lib/acoes.svelte.ts';
	import { esquecerConta } from '#lib/conta.ts';
	import { dica } from '#lib/dica.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { supabase } from '#lib/supabase.ts';
	import Confirmar from './Confirmar.svelte';

	// Passo 100: a secretaria acompanha qualquer comitê e, se faltar alguém, entra na mesa dele. Não há
	// permissão nova: é a participação de mesa que ela já pode dar a qualquer pessoa.
	type Props = { comite: { id: string; sigla: string }; evento: string; pessoa: string; atua: boolean; duasEtapas: boolean };
	let { comite, evento, pessoa, atua, duasEtapas }: Props = $props();
	let erro = $state('');

	async function mudar(entrar: boolean) {
		erro = '';
		const { error } = entrar
			? await supabase.from('participacao').insert({ pessoa_id: pessoa, evento_id: evento, papel: 'mesa', comite_id: comite.id })
			: await supabase.from('participacao').delete().match({ pessoa_id: pessoa, comite_id: comite.id, papel: 'mesa' });
		if (error) {
			erro = mensagemDeErro(error);
			return;
		}
		esquecerConta();
		// Quem deixa a mesa no Painel volta à Sessão (sessao/presidencia/+page.ts).
		await invalidate('app:sessao');
	}
</script>

<div class="faixa-secretaria">
	<p>{atua ? t('Você atua como mesa no {comite}.', { comite: comite.sigla }) : t('Você acompanha o {comite} pela secretaria.', { comite: comite.sigla })}</p>
	{#if !duasEtapas}
		<a
			class="botao botao--secundario botao--pequeno"
			href={`/secretaria/duas-etapas?volta=${encodeURIComponent(page.url.pathname)}`}
			{@attach dica(t('Pede antes o código do aplicativo autenticador.'))}><ShieldCheck aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Confirmar o código para mudar')}</a
		>
	{:else if atua}
		<Confirmar
			classe="botao botao--secundario botao--pequeno"
			rotulo={t('Deixar a mesa')}
			icone={LogOut}
			pergunta={t('Deixar a mesa do {comite}?', { comite: comite.sigla })}
			explicacao={t('Você volta a só acompanhar, sem os botões da mesa. Se está no lugar de uma delegação, sai dele também.')}
			acao={() => mudar(false)}
		/>
	{:else}
		<Confirmar
			classe="botao botao--secundario botao--pequeno"
			rotulo={t('Atuar como mesa')}
			icone={Gavel}
			pergunta={t('Atuar como mesa no {comite}?', { comite: comite.sigla })}
			explicacao={t('Você passa a ter todos os botões da mesa, lê as mensagens à mesa e aparece como mesa no Comitê. Fica no registro do evento.')}
			acao={() => mudar(true)}
		/>
	{/if}
	{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
</div>
