<script lang="ts" module>
	import type { PageData } from './$types';
	export type Ponto = NonNullable<NonNullable<PageData['estado']>['sessao']>['pontos'][number];
</script>

<script lang="ts">
	// Os pedidos das delegações com as ações de cada um (passo 101): no modal, abertos acima do palco,
	// na pausa e na tela da mesa que só acompanha.
	import { t } from '#lib/i18n.svelte.ts';
	import type { Acoes } from '#lib/acoes.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { descreverPonto } from '#lib/sessao.ts';
	import { assinaturasDesconfianca } from '#lib/votacao.ts';
	import AcoesDoPedido from './AcoesDoPedido.svelte';

	type Props = {
		data: PageData;
		pontos: Ponto[];
		tela: Acoes;
		/** A mesa julga se está em ordem, em vez de conceder. */
		julga?: boolean;
		vazio: string;
		aoVer: (ponto: string) => void;
	};
	let { data, pontos, tela, julga = false, vazio, aoVer }: Props = $props();
</script>

<ul class="lista">
	{#each pontos as ponto (ponto.id)}
		<li>
			<span>
				<button class="abre-ficha" type="button" onclick={() => aoVer(ponto.id)} {@attach dica(t('Ver os detalhes deste pedido.'))}>{descreverPonto(ponto)}</button>
				{#if !julga && ponto.aprovado_bureau && ponto.status === 'aberto'}<span class="selo selo--ok">{t('Aprovado pela mesa')}</span>{/if}
				<span class="detalhe"
					>{ponto.delegacao?.nome}{ponto.detalhe ? ` · ${ponto.detalhe}` : ''}{ponto.tipo === 'voto_desconfianca' && !julga
						? ` · ${t('{n} de {total} assinaturas', { n: ponto.assinaturas.length, total: assinaturasDesconfianca(data.regras.assinaturas_desconfianca_fracao, data.delegacoes) })}`
						: ''}</span
				>
			</span>
			<span class="acoes"><AcoesDoPedido {ponto} {julga} {tela} /></span>
		</li>
	{:else}
		<li class="suave">{vazio}</li>
	{/each}
</ul>
