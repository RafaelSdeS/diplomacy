<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { ehDaMesa } from '#lib/papeis.ts';
	import { filtrarDelegacoes, LISTA_LONGA } from '#lib/filtro.ts';
	import { Acoes } from '#lib/acoes.svelte.ts';
	import { supabase } from '#lib/supabase.ts';
	import { dica } from '#lib/dica.ts';
	import { FASES, presidenciaEmVigor, proximaNaPresidencia } from '#lib/votacao.ts';
	import AoVivo from '#lib/ui/AoVivo.svelte';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import Sorteio from './Sorteio.svelte';
	import type { PageProps, Snapshot } from './$types';

	let { data }: PageProps = $props();
	let busca = $state('');

	const tela = new Acoes('app:sessao-ao-vivo');
	const { executar } = tela;
	// Passo 102: três passos, e só o atual fica aberto. O sorteio vem antes de abrir: a sessão de debate
	// já abre com quem estiver na vez. Dá para pular, e na fase de ação quem preside é a mesa.
	const listaAcabou = $derived(data.rodizio.length > 0 && data.rodizio.every((v) => v.presidiu_em));
	const perguntar = $derived(!data.rodizio.length || listaAcabou);
	let sorteioDepois = $state(false);
	const atual = $derived(data.sessao ? 3 : perguntar && data.fase !== 'acao' && !sorteioDepois ? 1 : 2);
	let abertos = $state([false, false, false]);
	$effect.pre(() => {
		abertos = [atual === 1, atual === 2, atual === 3];
	});
	const vez = $derived(proximaNaPresidencia(data.rodizio));
	const quemPreside = $derived.by(() => {
		if (data.sessao) return `${t('Presidência')}: ${presidenciaEmVigor(data.fase, false, data.sessao.presidencia?.nome)}`;
		if (!vez) return t('Sem sorteio: a mesa preside');
		const delegacao = vez.delegacao?.nome ?? '';
		if (listaAcabou) return t('A lista chegou ao fim. Sem outro sorteio, a próxima é {delegacao}, de novo', { delegacao });
		if (data.fase === 'debate') return t('A próxima é {delegacao}, a {n}ª da lista', { delegacao, n: data.rodizio.indexOf(vez) + 1 });
		return t('A mesa. No debate, a próxima é {delegacao}, a {n}ª da lista', { delegacao, n: data.rodizio.indexOf(vez) + 1 });
	});

	const ehMesa = $derived(ehDaMesa(data.participacoes, data.comite.id));
	const previstas = $derived(data.delegacoes.filter((d) => d.situacao !== 'suspensa'));
	const presentes = $derived(new Set((data.sessao?.presenca ?? []).map((p) => p.delegacao_id)));
	const haQuorum = $derived(presentes.size >= data.quorum);

	// Um toque alterna entre ausente e presente (no UFRGSMUN, "presente e votando" é o mesmo).
	function alternar(delegacao: string) {
		const sessao = data.sessao!.id;
		return executar(
			presentes.has(delegacao)
				? supabase.from('presenca').delete().eq('sessao_id', sessao).eq('delegacao_id', delegacao)
				: supabase.from('presenca').upsert({ sessao_id: sessao, comite_id: data.comite.id, delegacao_id: delegacao }),
			'',
			t('Não foi possível marcar a presença.')
		);
	}

	// O "Voltar" devolve a busca (snapshot do SvelteKit).
	export const snapshot: Snapshot<string> = { capture: () => busca, restore: (v) => (busca = v) };
</script>

<svelte:head>
	<title>{tituloDaAba(t('Chamada'), data.comite.sigla)}</title>
</svelte:head>

<AoVivo comiteId={data.comite.id} />
<h1>{t('Chamada')}</h1>

{#if !ehMesa}
	<p class="suave">{t('Só a mesa faz a chamada.')}</p>
{:else}
	{#if tela.erro}
		<p class="erro" role="alert">{tela.erro}</p>
	{/if}

	<ol class="passos-da-sessao">
		<li class={atual === 1 ? 'atual' : ''}>
			<section aria-labelledby="t-rodizio">
				<details class="recolhivel preparacao" bind:open={abertos[0]}>
					<summary {@attach dica(t('Mostra a lista da presidência e o sorteio.'))}><h2 id="t-rodizio">{t('Quem preside')}</h2> <span class="passo-resumo">{quemPreside}</span>
						{#if data.sessao && !data.rodizio.length && data.fase !== 'acao'}<span class="selo selo--alerta">{t('Falta o sorteio')}</span>{/if}</summary>
					<Sorteio {data} {tela} {perguntar} pular={data.sessao ? undefined : () => (sorteioDepois = true)} />
				</details>
			</section>
		</li>
		<li class={atual === 2 ? 'atual' : ''}>
			<section aria-labelledby="t-sessao">
				{#if data.sessao}
					<h2 id="t-sessao">{t('Sessão {n} aberta', { n: data.sessao.numero })}</h2> <span class="passo-resumo">{FASES[data.fase]}</span>
				{:else}
					<details class="recolhivel" bind:open={abertos[1]}>
						<summary><h2 id="t-sessao">{t('Abrir a sessão')}</h2></summary>
						<button
							class="botao"
							type="button"
							onclick={() => executar(supabase.rpc('abrir_sessao', { p_comite: data.comite.id }), '', t('Não foi possível abrir a sessão.'))}
							{@attach dica(t('Começa uma nova sessão; em seguida, faça a chamada aqui.'))}
							><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Abrir sessão')}</button
						>
					</details>
				{/if}
			</section>
		</li>
		<li class={atual === 3 ? 'atual' : ''}>
			<section aria-labelledby="t-chamada">
				{#if data.sessao}
					<details class="recolhivel" bind:open={abertos[2]}>
						<summary><h2 id="t-chamada">{t('Presença')}</h2></summary>
						<!-- Passo 80: a contagem e "Concluir" sempre à vista: no alto da lista ou, no celular, presas ao pé. -->
						<div class="quorum presa-ao-pe">
							<p aria-live="polite">
								{t('Presentes: {n} de {total}', { n: presentes.size, total: previstas.length })} · {t('Quórum')}: {data.quorum}
								<span class="selo {haQuorum ? 'selo--ok' : 'selo--alerta'}">{haQuorum ? t('Há quórum') : t('Sem quórum')}</span>
							</p>
							<a
								class="botao"
								href={`/comite/${data.comite.sigla}/sessao/presidencia`}
								{@attach dica(t('Vai ao painel, de onde se conduz o resto da sessão.'))}><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Concluir chamada')}</a>
						</div>
						<p class="suave">{t('Quem chegar depois avisa pelo app, e a mesa confirma no painel. Esta tela continua aberta para correções.')}</p>
						<div class="chamada-ferramentas">
							<button
								class="botao botao--secundario botao--pequeno"
								type="button"
								onclick={() =>
									executar(supabase.rpc('marcar_todas_presentes', { p_comite: data.comite.id }), '', t('Não foi possível marcar a presença.'))}
								{@attach dica(t('Para começar rápido; depois, toque nas que faltaram.'))}
								><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Marcar todas como presentes')}</button
							>
							{#if previstas.length > LISTA_LONGA}
								<label class="campo">{t('Filtrar')} <input type="search" bind:value={busca} /></label>
							{/if}
						</div>
						<ul class="chamada">
							{#each filtrarDelegacoes(previstas, busca) as d (d.id)}
								{@const presente = presentes.has(d.id)}
								<li>
									<button
										class="chamada-item"
										type="button"
										aria-pressed={presente}
										onclick={() => alternar(d.id)}
										{@attach dica(t('Um toque alterna entre presente e ausente.'))}
									>
										<span class="com-bandeira"><Bandeira codigo={d.bandeira} /> {d.nome}</span>
										<span class="selo {presente ? 'selo--ok' : ''}" aria-hidden="true">{presente ? t('Presente') : t('Ausente')}</span>
									</button>
								</li>
							{/each}
						</ul>
					</details>
				{:else}
					<h2 id="t-chamada">{t('Presença')}</h2> <span class="passo-resumo">{t('Depois de abrir a sessão')}</span>
				{/if}
			</section>
		</li>
	</ol>
{/if}
