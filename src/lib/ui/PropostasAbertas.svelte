<script lang="ts">
	// Passo 92: todas as propostas abertas ao lado do texto. Cada linha diz onde é, o que muda e se
	// falta a posição de quem lê, e abre o painel do lugar dela. Passo 95: `data-lugar` põe a cláusula (ou o
	// item) em destaque no texto com o mouse em cima (realce.ts), e a linha diz a posição já marcada.
	import { page } from '$app/state';
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { POSICOES, temConsenso, type Posicao, type Posicoes } from '#lib/propostas.ts';

	type Item = { id: string; texto: string; onde?: string; /** A cláusula ou o item (null: um novo, no fim). */ lugar: string | null; posicoes: Posicoes };
	type Props = { itens: Item[]; delegacoes: number; /** A delegação de quem lê. */ eu?: string | null; onabrir: (lugar: string | null) => void };
	let { itens, delegacoes, eu, onabrir }: Props = $props();

	const consenso = (x: Item) => temConsenso(x.posicoes, delegacoes);
	const minha = (x: Item) => (eu ? (x.posicoes.find((p) => p.delegacao_id === eu)?.posicao as Posicao | undefined) : undefined);
	const falta = (x: Item) => !!eu && !minha(x);
	// Passo 93: o painel traz quem preside direto às que têm consenso (?consenso).
	let filtro = $state<'todas' | 'consenso' | 'falta'>(page.url.searchParams.has('consenso') ? 'consenso' : 'todas');
	const FILTROS = $derived([
		{ valor: 'todas', nome: t('Todas'), n: itens.length, dica: t('Cada proposta ainda em aberto, com ou sem consenso.') },
		{ valor: 'consenso', nome: t('Com consenso'), n: itens.filter(consenso).length, dica: t('Sem delegação contra e com o apoio de pelo menos metade da sala.') },
		...(eu ? [{ valor: 'falta', nome: t('Sem a sua posição'), n: itens.filter(falta).length, dica: t('As propostas em que a sua delegação ainda não marcou apoio, ressalva ou contra.') } as const] : [])
	] as const);
	const visiveis = $derived(itens.filter((x) => filtro === 'todas' || (filtro === 'consenso' ? consenso(x) : falta(x))));
</script>

<section aria-labelledby="t-propostas">
	<h2 id="t-propostas">{t('Propostas abertas')} <span class="selo">{itens.length}</span></h2>
	<!-- Com poucas, a lista inteira já se lê de uma vez. -->
	{#if itens.length > 3 || filtro !== 'todas'}
		<div class="acoes" role="group" aria-label={t('Mostrar as propostas')}>
			{#each FILTROS as f (f.valor)}
				<button class={['botao botao--pequeno', filtro !== f.valor && 'botao--secundario']} type="button" aria-pressed={filtro === f.valor} onclick={() => (filtro = f.valor)} {@attach dica(f.dica)}
					>{f.nome} <span class="selo">{f.n}</span></button
				>
			{/each}
		</div>
	{/if}
	<ul class="lista lista--compacta">
		{#each visiveis as x (x.id)}
			<li>
				<button class="linha-item" type="button" aria-haspopup="dialog" data-lugar={x.lugar ?? ''} onclick={() => onabrir(x.lugar)}>
					<span class="linha-item-resumo">{#if x.onde}<strong>{x.onde}</strong>{' '}{/if}{x.texto}</span>
					{#if consenso(x) || eu}
						<span class="linha-item-selos">
							{#if consenso(x)}<span class="selo selo--ok">{t('consenso')}</span>{/if}
							{#if minha(x)}<span class="detalhe">{t('Sua posição: {posicao}', { posicao: POSICOES()[minha(x)!].nome })}</span>
							{:else if eu}<span class="selo selo--alerta">{t('falta a sua posição')}</span>{/if}
						</span>
					{/if}
				</button>
			</li>
		{:else}
			<li class="suave">{t('Nenhuma proposta aberta.')}</li>
		{/each}
	</ul>
</section>
