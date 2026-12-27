<script lang="ts">
	import Hand from '@lucide/svelte/icons/hand';
	// Passo 76: a coluna das delegações. As placas levantadas em cima: um clique põe a delegação
	// entre os próximos (outro tira), e quem dá a palavra é o botão do palco. As demais, embaixo,
	// são só para consulta: a presidência escolhe entre as placas (docs/regras-de-procedimento.md).
	import { t } from '#lib/i18n.svelte.ts';
	import type { Acoes } from '#lib/acoes.svelte.ts';
	import { semVoz } from '#lib/crise.ts';
	import { dica } from '#lib/dica.ts';
	import { abrirFicha } from '#lib/ficha.svelte.ts';
	import { filtrarDelegacoes, LISTA_LONGA } from '#lib/filtro.ts';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import ListaEscolha from '#lib/ui/Escolha.svelte';
	import IdCard from '@lucide/svelte/icons/id-card';
	import type { PageData } from './$types';

	type Props = {
		data: PageData;
		sessao: NonNullable<NonNullable<PageData['estado']>['sessao']>;
		tela: Acoes;
		ehMesa: boolean;
		/** Agora, no relógio do servidor. */
		instante: number;
		/** Os próximos, na ordem (até quatro). */
		proximos: string[];
		alternarProximo: (delegacao: string) => unknown;
		/** No debate por lista, a ordem é a das placas. */
		porLista: boolean;
		/** Há uma lista de oradores com quem falar: a ordem é a dela, e a linha não escolhe. */
		comLista: boolean;
		baixarTodas: () => unknown;
	};
	let { data, sessao, tela, ehMesa, instante, proximos, alternarProximo, porLista, comLista, baixarTodas }: Props = $props();
	const comite = $derived(data.comite.id);

	type Delegacao = { id: string; nome: string; bandeira: string | null };
	const porNome = (a: Delegacao | null, b: Delegacao | null) => (a?.nome ?? '').localeCompare(b?.nome ?? '');

	// Passo 59: as placas não são uma ordem (ficam em ordem alfabética), menos no debate por lista
	// (passo 66), em que valem na ordem em que subiram.
	const fila = $derived(porLista ? sessao.pedidos : [...sessao.pedidos].sort((a, b) => porNome(a.delegacao, b.delegacao)));
	const presentes = $derived(new Set(sessao.presenca.map((p) => p.delegacao_id)));
	const comPlaca = $derived(new Set(fila.map((p) => p.delegacao?.id)));
	const demais = $derived(
		data.delegacoes
			.filter((d) => d.situacao !== 'suspensa' && !comPlaca.has(d.id))
			.sort((a, b) => Number(presentes.has(b.id)) - Number(presentes.has(a.id)) || porNome(a, b))
	);
	// Quem preside também é delegação e se dá a palavra sem levantar a placa.
	const minhaPresidencia = $derived(
		data.participacoes.find((p) => p.comite_id === comite && p.papel === 'delegado' && p.delegacao_id === sessao.presidencia?.id)?.delegacao_id
	);
	const escolhivel = (id: string) => !porLista && !comLista && (comPlaca.has(id) || proximos.includes(id) || id === minhaPresidencia);
	let busca = $state('');
	const filaVisivel = $derived(fila.filter((p) => p.delegacao && filtrarDelegacoes([p.delegacao], busca).length));
	const demaisVisiveis = $derived(filtrarDelegacoes(demais, busca));
	let pedidoDe = $state('');

	function escolher(evento: MouseEvent & { currentTarget: HTMLButtonElement }, delegacao: string) {
		// Depois de um clique, solta o foco: o Enter seguinte dá a palavra, em vez de desfazer a escolha.
		if (evento.detail) evento.currentTarget.blur();
		alternarProximo(delegacao);
	}
</script>

{#snippet linha(d: Delegacao, pelaMesa: boolean, posicao: number | null)}
	{@const ordem = proximos.indexOf(d.id)}
	{@const ausente = !presentes.has(d.id)}
	{@const cheia = ordem < 0 && proximos.length >= 4}
	<li>
		{#if !escolhivel(d.id)}
			<span class="delegacao-linha" class:delegacao-linha--ausente={ausente}>{@render conteudo(d, pelaMesa, ausente)}{#if posicao}<span class="selo">{posicao}º</span>{/if}</span>
		{:else}
			<button
				class="delegacao-linha"
				class:delegacao-linha--ausente={ausente}
				type="button"
				aria-pressed={ordem >= 0}
				onclick={(e) => escolher(e, d.id)}
				{@attach dica(
					ausente && ordem < 0
						? t('Ausente na chamada: só delegações presentes entram nos próximos.')
						: cheia
							? t('Já há quatro próximos: tire um para pôr outro.')
							: ordem >= 0
								? t('Tira a delegação dos próximos.')
								: t('Põe a delegação entre os próximos, até quatro.'),
					ordem < 0 && (ausente || cheia)
				)}>{@render conteudo(d, pelaMesa, ausente)}{#if ordem >= 0}<span class="selo selo--ordem">{ordem + 1}º</span>{/if}</button
			>
		{/if}
		<button
			class="delegacao-ficha"
			type="button"
			aria-label={t('Abrir a ficha de {delegacao}', { delegacao: d.nome })}
			onclick={() => abrirFicha(data.comite.sigla, d.id)}
			{@attach dica(t('Abre a ficha da delegação por cima da tela, com as suas anotações.'))}><IdCard aria-hidden="true" size={16} strokeWidth={1.75} /></button
		>
	</li>
{/snippet}

{#snippet conteudo(d: Delegacao, pelaMesa: boolean, ausente: boolean)}
	<Bandeira codigo={d.bandeira} />
	<span class="delegacao-nome">{d.nome}</span>
	{#if pelaMesa}<span class="selo">{t('pela mesa')}</span>{/if}
	{#if semVoz(data.incidentes, d.id, instante)}<span class="selo selo--alerta">{t('impedida')}</span>{/if}
	{#if ausente}<span class="detalhe">{t('ausente')}</span>{/if}
{/snippet}

{#if data.delegacoes.length > LISTA_LONGA}
	<label class="campo">{t('Filtrar')} <input type="search" bind:value={busca} /></label>
{/if}

<section aria-labelledby="t-fila">
	<h2 id="t-fila">{porLista ? t('Lista de oradores, pela ordem das placas') : t('Placas levantadas')}</h2>
	<ul class="delegacoes-lista">
		{#each filaVisivel as pedido (pedido.id)}
			{@render linha(pedido.delegacao!, pedido.pela_mesa, porLista ? fila.indexOf(pedido) + 1 : null)}
		{:else}
			<li class="suave">{fila.length ? t('Nenhuma delegação encontrada.') : t('Nenhuma placa levantada.')}</li>
		{/each}
	</ul>
	{#if fila.length}
		<button class="botao botao--secundario botao--pequeno" type="button" onclick={baixarTodas} {@attach dica(t('Abaixa as placas de todas as delegações (atalho: B).'))}><Hand aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Baixar todas as placas')}</button>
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
			<button class="botao botao--secundario botao--pequeno" {@attach dica(t('A mesa levanta a placa pela delegação, na tecnologia restrita.'))}><Hand aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Registrar pedido de fala')}</button>
		</form>
	{/if}
</section>

<section aria-labelledby="t-delegacoes">
	<h2 id="t-delegacoes">{t('Delegações')}</h2>
	<ul class="delegacoes-lista">
		{#each demaisVisiveis as d (d.id)}
			{@render linha(d, false, null)}
		{:else}
			<li class="suave">{demais.length ? t('Nenhuma delegação encontrada.') : t('Todas estão com a placa levantada.')}</li>
		{/each}
	</ul>
</section>
