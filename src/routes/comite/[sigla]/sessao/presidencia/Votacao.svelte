<script lang="ts">
	// A votação no painel: o voto da delegação que preside, a votação aberta (ou a última), a
	// chamada nominal e os votos de placa, e a ficha com os detalhes.
	import { t } from '#lib/i18n.svelte.ts';
	import type { Acoes } from '#lib/acoes.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { filtrarDelegacoes, LISTA_LONGA } from '#lib/filtro.ts';
	import { escolhasPermitidas, ESCOLHAS, REGRAS_VOTACAO, textoResultado, type Escolha } from '#lib/votacao.ts';
	import Contagem from '#lib/ui/Contagem.svelte';
	import Confirmar from '#lib/ui/Confirmar.svelte';
	import Votar from '#lib/ui/Votar.svelte';
	import GradeVotos from '#lib/ui/GradeVotos.svelte';
	import FichaVotacao from '#lib/ui/FichaVotacao.svelte';
	import type { PageData } from './$types';

	type Props = {
		data: PageData;
		sessao: NonNullable<NonNullable<PageData['estado']>['sessao']>;
		tela: Acoes;
		ehMesa: boolean;
		darPalavra: (delegacao: string | null) => unknown;
	};
	let { data, sessao, tela, ehMesa, darPalavra }: Props = $props();

	const votacao = $derived(data.votacao);
	// Passo 59: a delegação que preside também é delegação: vota e discursa daqui.
	const minha = $derived(data.participacoes.find((p) => p.comite_id === data.comite.id && p.papel === 'delegado'));
	const souDaVez = $derived(!!minha?.delegacao_id && sessao.presidencia?.id === minha.delegacao_id && data.podePresidir);
	const meuVoto = $derived(votacao?.votos.find((v) => v.delegacao_id === minha?.delegacao_id)?.escolha);
	const possoVotar = $derived(
		votacao?.aberta && minha
			? escolhasPermitidas(
					votacao.tipo,
					data.delegacoes.find((d) => d.id === minha.delegacao_id)?.situacao,
					sessao.presenca.find((p) => p.delegacao_id === minha.delegacao_id)?.situacao
				)
			: []
	);
	// Quem pode votar nesta votação: presentes, menos suspensas (e observadoras, na substantiva).
	const votantes = $derived(
		data.delegacoes.filter(
			(d) =>
				votacao &&
				escolhasPermitidas(votacao.tipo, d.situacao, sessao.presenca.find((p) => p.delegacao_id === d.id)?.situacao)
					.length > 0
		)
	);
	// Passo 47: a ficha da votação, aberta pelo nome, sem mudar a URL.
	let verVotacao = $state(false);
	// Passo 33: os números abrem o que contam.
	const paginaDe = (id: string) => `/comite/${data.comite.sigla}/delegacao/${id}`;
	// A lista de votos de placa fica aberta entre as recargas ao vivo (e abre sozinha na nominal).
	let chamadaAberta = $state(false);
	$effect(() => {
		if (votacao?.aberta && votacao.nominal) chamadaAberta = true;
	});
	let buscaVotos = $state('');
	const registrar = (delegacao: string, escolha: Escolha) =>
		tela.rpc('registrar_voto', { p_votacao: votacao!.id, p_delegacao: delegacao, p_escolha: escolha });
</script>

{#if souDaVez && minha}
	<section class="cartao" aria-labelledby="t-sua-delegacao">
		<h2 id="t-sua-delegacao">{t('Sua delegação')} · {minha.delegacao_nome}</h2>
		{#if votacao?.aberta}
			<p class="rotulo">{votacao.objeto}</p>
			<Votar votacaoId={votacao.id} escolhas={possoVotar} {meuVoto} onerro={(m) => (tela.erro = m)} />
		{/if}
		<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => darPalavra(minha.delegacao_id!)}
			{@attach dica(t('Sua delegação passa a falar, e o cronômetro começa.'))}
			>{t('Dar a palavra a si mesma')}</button
		>
	</section>
{/if}
{#if votacao}
	<section class="cartao cartao--destaque cartao-votacao" aria-labelledby="t-votacao">
		<h2 id="t-votacao">{votacao.aberta ? t('Votação aberta') : t('Última votação')}</h2>
		<!-- Passo 51 (lote 1): encerrada, a votação ocupa pouco; aberta, ganha destaque. -->
		<p class={votacao.aberta ? 'destaque' : undefined}><button class="abre-ficha" type="button" onclick={() => (verVotacao = true)} {@attach dica(t('Ver os detalhes e os votos desta votação.'))}>{votacao.objeto}</button></p>
		{#if votacao.aberta}
			<p>
				<Contagem
					rotulo={t('{n} de {total} votaram', { n: votacao.votos.length, total: votantes.length })}
					itens={votantes.map((d) => {
						const v = votacao.votos.find((x) => x.delegacao_id === d.id);
						return { texto: `${d.nome} · ${v ? ESCOLHAS[v.escolha] : t('falta votar')}`, href: paginaDe(d.id) };
					})}
				/> · {votacao.tipo === 'substantiva'
					? t('substantiva')
					: t('procedimental')}, {REGRAS_VOTACAO[votacao.regra]}
				{#if votacao.nominal}· <strong>{t('votação nominal')}</strong>, {t('em ordem alfabética')}{/if}
			</p>
			<GradeVotos sigla={data.comite.sigla} delegacoes={votantes} votos={votacao.votos} compacta />
		{:else}
			<p>{textoResultado(votacao)}</p>
		{/if}
	</section>
	<!-- Passo 51: os controles da votação num cartão próprio; no notebook, ao lado da grade. -->
	{#if votacao.aberta && (ehMesa || data.podePresidir)}
		<section class="cartao controles-votacao" aria-label={t('Conduzir a votação')}>
		{#if ehMesa}
			<details bind:open={chamadaAberta}>
				<summary>{votacao.nominal ? t('Chamada nominal') : t('Registrar votos de placa')}</summary>
				{#if votantes.length > LISTA_LONGA}
					<label class="campo">{t('Filtrar')} <input type="search" bind:value={buscaVotos} /></label>
				{/if}
				<ul class="lista">
					{#each filtrarDelegacoes(votantes, buscaVotos) as d (d.id)}
						{@const passou = votacao.passes.some((x) => x.delegacao_id === d.id)}
						{@const parteNaDisputa = votacao.partes.includes(d.id)}
						<li>
							<span>
								{d.nome}
								{#if passou}<span class="selo">{t('Passou a vez')}</span>{/if}
								{#if parteNaDisputa}<span class="selo selo--alerta">{t('Parte na disputa')}</span>{/if}
							</span>
							<span class="acoes">
								{#if votacao.nominal && !passou && !votacao.votos.some((v) => v.delegacao_id === d.id)}
									<button
										class="botao botao--secundario botao--pequeno"
										type="button"
										aria-label={`Passou a vez: ${d.nome}`}
										{@attach dica(t('A delegação passou a vez e será chamada de novo no fim.'))}
										onclick={() => tela.rpc('passar_vez', { p_votacao: votacao.id, p_delegacao: d.id })}>{t('Passou')}</button
									>
								{/if}
								{#if votacao.regra === 'csnu'}
									<button
										class="botao botao--secundario botao--pequeno"
										type="button"
										aria-label={`${parteNaDisputa ? t('Não é parte') : t('Parte na disputa')}: ${d.nome}`}
										{@attach dica(t('Marca ou desmarca a delegação como parte na disputa, que se abstém.'))}
										onclick={() => tela.rpc('marcar_parte', { p_votacao: votacao.id, p_delegacao: d.id, p_parte: !parteNaDisputa })}
										>{parteNaDisputa ? t('Não é parte') : t('Parte')}</button
									>
								{/if}
								{#each escolhasPermitidas(votacao.tipo, d.situacao, sessao.presenca.find((p) => p.delegacao_id === d.id)?.situacao) as escolha (escolha)}
									<button
										class="botao botao--secundario botao--pequeno"
										type="button"
										aria-label={`${ESCOLHAS[escolha]}: ${d.nome}`}
										{@attach dica(t('Registra o voto que a delegação deu na sala.'))}
										onclick={() => registrar(d.id, escolha)}>{ESCOLHAS[escolha]}</button
									>
								{/each}
							</span>
						</li>
					{/each}
				</ul>
			</details>
		{/if}
		{#if data.podePresidir}
			<Confirmar
				rotulo={t('Encerrar a votação')}
				pergunta={t('Encerrar a votação de {objeto}?', { objeto: votacao.objeto })}
				explicacao={t('Quem não votou fica sem voto, e o resultado sai na hora.')}
				acao={() => tela.rpc('encerrar_votacao', { p_votacao: votacao.id })}
			/>
		{/if}
		</section>
	{/if}
{/if}

<FichaVotacao
	votacao={verVotacao ? votacao : null}
	sigla={data.comite.sigla}
	delegacoes={data.delegacoes}
	presentes={new Set(sessao.presenca.map((p) => p.delegacao_id))}
	encerrar={() => votacao && tela.rpc('encerrar_votacao', { p_votacao: votacao.id })}
	onclose={() => (verVotacao = false)}
/>
