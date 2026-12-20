<script lang="ts">
	// A coluna da fila: a lista de oradores (ou a especial), os próximos e as placas levantadas.
	import { t } from '#lib/i18n.svelte.ts';
	import type { Acoes } from '#lib/acoes.svelte.ts';
	import { semVoz } from '#lib/crise.ts';
	import { dica } from '#lib/dica.ts';
	import { filtrarDelegacoes, LISTA_LONGA } from '#lib/filtro.ts';
	import { listaAtiva, proximoDaLista } from '#lib/votacao.ts';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import ListaEscolha from '#lib/ui/Escolha.svelte';
	import type { PageData } from './$types';

	type Props = {
		data: PageData;
		sessao: NonNullable<NonNullable<PageData['estado']>['sessao']>;
		tela: Acoes;
		ehMesa: boolean;
		/** Agora, no relógio do servidor. */
		instante: number;
		/** A lista de oradores, ou a especial do ponto em discussão. */
		lista: ReturnType<typeof listaAtiva<PageData['lista'][number]>>;
		proximo: ReturnType<typeof proximoDaLista<PageData['lista'][number]>>;
		emDiscussao: boolean;
		darPalavra: (delegacao: string | null) => unknown;
		baixarTodas: () => unknown;
	};
	let { data, sessao, tela, ehMesa, instante, lista, proximo, emDiscussao, darPalavra, baixarTodas }: Props = $props();
	const comite = $derived(data.comite.id);

	// Passo 59: as placas levantadas não são uma ordem: em ordem alfabética, sem número. A ordem
	// de fala é a dos próximos, que a presidência monta.
	// Passo 66: no debate por lista (formal-formal no debate), a fila é a lista de oradores, na ordem
	// em que as placas subiram; no formal-informal, em ordem alfabética, e a presidência escolhe.
	const porLista = $derived(data.fase === 'debate' && data.estado?.forma === 'formal_formal');
	const fila = $derived(
		porLista ? [...sessao.pedidos] : [...sessao.pedidos].sort((a, b) => (a.delegacao?.nome ?? '').localeCompare(b.delegacao?.nome ?? ''))
	);
	// Debate rápido (passo 30): a lista curta escolhida entre as placas.
	const proximos = $derived(sessao.proximos);
	let escolhidos = $state<string[]>([]);
	const escolher = (delegacao: string) =>
		(escolhidos = escolhidos.includes(delegacao)
			? escolhidos.filter((d) => d !== delegacao)
			: escolhidos.length < 4
				? [...escolhidos, delegacao]
				: escolhidos);
	const definirProximos = () =>
		tela.rpc('definir_proximos', { p_comite: comite, p_delegacoes: escolhidos }).then(() => (escolhidos = []));
	let pedidoDe = $state('');
	// Passo 41: a fila de placas também ganha o filtro quando passa de 12 delegações.
	let buscaFila = $state('');
	const filaVisivel = $derived(buscaFila.trim() ? fila.filter((p) => p.delegacao && filtrarDelegacoes([p.delegacao], buscaFila).length) : fila);
</script>

{#if lista.length}
	<section class="cartao" aria-labelledby="t-lista">
		<h2 id="t-lista">{emDiscussao ? t('Lista especial') : t('Lista de oradores')}</h2>
		<ol class="lista">
			{#each lista as inscricao (inscricao.id)}
				<li aria-current={inscricao.id === proximo?.id ? 'step' : undefined}>
					<NomeDelegacao ficha sigla={data.comite.sigla} delegacao={inscricao.delegacao} />
					{#if inscricao.lado}<span class="selo">{inscricao.lado === 'a_favor' ? t('A favor') : t('Contra')}</span>{/if}
					{#if inscricao.falou}<span class="selo selo--ok">{t('Falou')}</span>{/if}
				</li>
			{/each}
		</ol>
		{#if proximo}
			<button class="botao" type="button" onclick={() => darPalavra(proximo.delegacao!.id)} {@attach dica(t('Esta delegação passa a falar, e o cronômetro começa.'))}>
				{t('Dar a palavra a {delegacao}', { delegacao: proximo.delegacao?.nome ?? '' })}
			</button>
		{/if}
	</section>
{/if}

{#if proximos.length}
	<section class="cartao" aria-labelledby="t-proximos">
		<h2 id="t-proximos">{t('Próximos')}</h2>
		<ol class="lista">
			{#each proximos as p (p.delegacao?.id)}
				<li><NomeDelegacao ficha sigla={data.comite.sigla} delegacao={p.delegacao} /></li>
			{/each}
		</ol>
		<button class="botao" type="button" onclick={() => darPalavra(proximos[0].delegacao!.id)} {@attach dica(t('Esta delegação passa a falar, e o cronômetro começa.'))}>
			{t('Dar a palavra a {delegacao}', { delegacao: proximos[0].delegacao?.nome ?? '' })}
		</button>
	</section>
{/if}

<section class="cartao" aria-labelledby="t-fila">
	<h2 id="t-fila">{porLista ? t('Lista de oradores, pela ordem das placas') : t('Placas levantadas')}</h2>
	{#if porLista && fila[0]?.delegacao}
		<button class="botao" type="button" onclick={() => darPalavra(fila[0].delegacao!.id)} {@attach dica(t('No debate por lista, a palavra segue a ordem das placas.'))}>
			{t('Dar a palavra a {delegacao}', { delegacao: fila[0].delegacao.nome })}
		</button>
	{/if}
	{#if fila.length > LISTA_LONGA}
		<label class="campo">{t('Filtrar')} <input type="search" bind:value={buscaFila} /></label>
	{/if}
	<ul class="lista">
		{#each filaVisivel as pedido, i (pedido.id)}
			{@const ordem = escolhidos.indexOf(pedido.delegacao?.id ?? '')}
			<li>
				<span>
					<NomeDelegacao ficha sigla={data.comite.sigla} delegacao={pedido.delegacao} />
					{#if pedido.pela_mesa}<span class="selo">{t('pela mesa')}</span>{/if}
					{#if semVoz(data.incidentes, pedido.delegacao?.id, instante)}<span class="selo selo--alerta">{t('impedida')}</span>{/if}
				</span>
				{#if porLista}
					<span class="selo">{i + 1}º</span>
				{:else}
				<span class="acoes">
					<button
						class="botao botao--secundario botao--pequeno"
						type="button"
						aria-pressed={ordem >= 0}
						aria-label={t('Escolher para a lista curta: {delegacao}', { delegacao: pedido.delegacao?.nome ?? '' })}
						{@attach dica(t('Põe a delegação na lista curta dos próximos, até quatro.'))}
						onclick={() => escolher(pedido.delegacao!.id)}>{ordem >= 0 ? `${ordem + 1}º` : t('Escolher')}</button
					>
					<button
						class="botao botao--pequeno"
						type="button"
						aria-label={`Dar a palavra a ${pedido.delegacao?.nome}`}
						{@attach dica(t('Esta delegação passa a falar, e o cronômetro começa.'))}
						onclick={() => darPalavra(pedido.delegacao!.id)}>{t('Dar a palavra')}</button
					>
				</span>
				{/if}
			</li>
		{:else}
			<li class="suave">{fila.length ? t('Nenhuma delegação encontrada.') : t('Nenhuma placa levantada.')}</li>
		{/each}
	</ul>
	{#if fila.length}
		<div class="acoes">
			{#if !porLista}
			<button class="botao botao--secundario botao--pequeno" type="button" onclick={definirProximos}
				{@attach dica(
					escolhidos.length ? t('Os escolhidos passam a ser os próximos, nesta ordem.') : t('Escolha pelo menos uma delegação entre as placas.'),
					!escolhidos.length
				)}
				>{t('Definir os próximos ({n})', { n: escolhidos.length })}</button
			>
			{/if}
			<button class="botao botao--secundario botao--pequeno" type="button" onclick={baixarTodas} {@attach dica(t('Abaixa as placas de todas as delegações (atalho: B).'))}>{t('Baixar todas as placas')}</button>
		</div>
	{/if}
	{#if ehMesa && data.comite.tecnologia_restrita}
		<form
			class="acoes"
			aria-label={t('Registrar pedido de fala')}
			onsubmit={(e) => {
				e.preventDefault();
				if (pedidoDe) void tela.rpc('registrar_pedido_fala', { p_comite: comite, p_delegacao: pedidoDe });
			}}
		>
			<ListaEscolha unica rotulo={t('Delegação que levantou a placa')} botao={t('Escolher')} opcoes={data.delegacoes} bind:valor={pedidoDe} />
			<button class="botao botao--secundario botao--pequeno" {@attach dica(t('A mesa levanta a placa pela delegação, na tecnologia restrita.'))}>{t('Registrar pedido de fala')}</button>
		</form>
	{/if}
</section>
