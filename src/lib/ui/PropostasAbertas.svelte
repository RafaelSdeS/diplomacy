<script lang="ts">
	// Passo 92: todas as propostas abertas ao lado do texto. Cada linha diz onde é, o que muda e se
	// falta a posição de quem lê, e abre o painel do lugar dela. Passo 95: `data-lugar` põe a cláusula (ou o
	// item) em destaque no texto com o mouse em cima (realce.ts).
	// Passo 97: a linha mostra só o que muda, marca a posição sem abrir o painel, diz o que é novo desde a
	// última visita e fica em destaque com o mouse na cláusula. Uma lista por texto: `{#key}` em quem usa.
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { encurtar, mudanca } from '#lib/diferenca.ts';
	import { marcarPropostasVistas, propostasVistasAte } from '#lib/nao-lidas.ts';
	import { temConsenso, type Posicao, type Posicoes } from '#lib/propostas.ts';
	import { aVistaNaColuna } from '#lib/realce.ts';
	import Diferenca from './Diferenca.svelte';
	import MarcarPosicao from './MarcarPosicao.svelte';
	import Quando from './Quando.svelte';

	type Item = {
		id: string;
		texto: string;
		/** Numa mudança de texto, o de hoje e o proposto. */
		muda?: { antes: string; depois: string };
		onde?: string;
		/** A cláusula ou o item (null: um novo, no fim). */
		lugar: string | null;
		posicoes: Posicoes;
		criado_em: string;
		delegacao: { id: string } | null;
	};
	type Props = {
		itens: Item[];
		delegacoes: number;
		/** Onde as propostas vistas ficam guardadas: o comitê e o texto. */
		comite: string;
		documento: string;
		/** A delegação de quem lê. */
		eu?: string | null;
		/** O lugar sob o mouse no texto ('': os novos no fim). */
		realce?: string;
		onabrir: (lugar: string | null) => void;
		onmarcar: (id: string, p: Posicao | null) => void;
	};
	let { itens, delegacoes, comite, documento, eu, realce, onabrir, onmarcar }: Props = $props();

	const consenso = (x: Item) => temConsenso(x.posicoes, delegacoes);
	const minha = (x: Item) => (eu ? x.posicoes.find((p) => p.delegacao_id === eu)?.posicao : undefined);
	const falta = (x: Item) => !!eu && !minha(x);
	// Passo 93: o painel traz quem preside direto às que têm consenso (?consenso).
	let filtro = $state<'todas' | 'consenso' | 'falta'>(page.url.searchParams.has('consenso') ? 'consenso' : 'todas');
	const FILTROS = $derived([
		{ valor: 'todas', nome: t('Todas'), n: itens.length, dica: t('Cada proposta ainda em aberto, com ou sem consenso.') },
		{ valor: 'consenso', nome: t('Com consenso'), n: itens.filter(consenso).length, dica: t('Sem delegação contra e com o apoio de pelo menos metade da sala.') },
		...(eu ? [{ valor: 'falta', nome: t('Sem a sua posição'), n: itens.filter(falta).length, dica: t('As propostas em que a sua delegação ainda não marcou apoio, ressalva ou contra.') } as const] : [])
	] as const);
	// Marcada em "Sem a sua posição", a proposta fica até a próxima escolha do filtro: se saísse na hora, a
	// de baixo subiria para o lugar do mouse, e o segundo clique cairia nela.
	let marcadas = $state<string[]>([]);
	const visiveis = $derived(itens.filter((x) => filtro === 'todas' || (filtro === 'consenso' ? consenso(x) : falta(x) || marcadas.includes(x.id))));
	function marcar(id: string, p: Posicao | null) {
		marcadas.push(id);
		onmarcar(id, p);
	}
	// O que chegou depois da última visita, e não é meu; o que chega com a tela aberta também conta.
	const vistasAte = untrack(() => propostasVistasAte(comite, documento, itens));
	const nova = (x: Item) => Date.parse(x.criado_em) > vistasAte && !(eu && x.delegacao?.id === eu);
	$effect(() => marcarPropostasVistas(comite, documento, itens));
	const primeira = $derived(visiveis.find((x) => (x.lugar ?? '') === realce)?.id);
</script>

<section aria-labelledby="t-propostas">
	<h2 id="t-propostas">{t('Propostas abertas')} <span class="selo">{itens.length}</span></h2>
	<!-- Com poucas, a lista inteira já se lê de uma vez. -->
	{#if itens.length > 3 || filtro !== 'todas'}
		<div class="acoes" role="group" aria-label={t('Mostrar as propostas')}>
			{#each FILTROS as f (f.valor)}
				<button class={['botao botao--pequeno', filtro !== f.valor && 'botao--secundario']} type="button" aria-pressed={filtro === f.valor} onclick={() => ((filtro = f.valor), (marcadas = []))} {@attach dica(f.dica)}
					>{f.nome} <span class="selo">{f.n}</span></button
				>
			{/each}
		</div>
	{/if}
	<ul class="lista lista--compacta">
		{#each visiveis as x (x.id)}
			<li class={['proposta-aberta', (x.lugar ?? '') === realce && 'proposta-aberta--realce']} data-lugar={x.lugar ?? ''} {@attach aVistaNaColuna(x.id === primeira)}>
				<button class="linha-item" type="button" aria-haspopup="dialog" onclick={() => onabrir(x.lugar)}>
					<span class="linha-item-resumo"
						>{#if x.onde}<strong>{x.onde}</strong>{' '}{/if}{#if x.muda}<span class="so-leitor">{x.texto}</span><span class="diferenca" aria-hidden="true"
								><Diferenca trechos={encurtar(mudanca(x.muda.antes, x.muda.depois))} /></span
							>{:else}{x.texto}{/if}</span
					>
					<span class="linha-item-selos">
						{#if nova(x)}<span class="selo selo--info">{t('Nova')}</span>{/if}
						{#if consenso(x)}<span class="selo selo--ok">{t('consenso')}</span>{/if}
						{#if falta(x)}<span class="selo selo--alerta">{t('falta a sua posição')}</span>{/if}
						<span class="detalhe"><Quando iso={x.criado_em} /></span>
					</span>
				</button>
				{#if eu}<MarcarPosicao proposta={x.onde ? `${x.onde}: ${x.texto}` : x.texto} minha={minha(x)} onmarcar={(p) => marcar(x.id, p)} />{/if}
			</li>
		{:else}
			<li class="suave">{t('Nenhuma proposta aberta.')}</li>
		{/each}
	</ul>
</section>
