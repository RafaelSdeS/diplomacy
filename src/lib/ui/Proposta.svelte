<script lang="ts">
	// Passo 92: uma proposta no painel (da cláusula ou do item da agenda): o que muda, de quem é, as
	// posições, a posição de quem lê e a decisão. Aceitar sem o sinal de consenso pede confirmação.
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { contar, POSICOES, temConsenso, type Posicao, type Posicoes } from '#lib/propostas.ts';
	import Confirmar from './Confirmar.svelte';
	import NomeDelegacao from './NomeDelegacao.svelte';

	type Props = {
		sigla: string;
		texto: string;
		/** Sem delegação, é da mesa. */
		autor: { id: string; nome: string; bandeira: string | null } | null;
		bloco?: string;
		motivo?: string | null;
		posicoes: Posicoes;
		delegacoes: number;
		/** A posição de quem lê; `undefined` em `onmarcar` esconde os botões. */
		minha?: string;
		onmarcar?: (p: Posicao | null) => void;
		ondecidir?: (aceitar: boolean) => unknown;
	};
	let { sigla, texto, autor, bloco, motivo, posicoes, delegacoes, minha, onmarcar, ondecidir }: Props = $props();

	const P = $derived(Object.entries(POSICOES()) as [Posicao, ReturnType<typeof POSICOES>[Posicao]][]);
	const consenso = $derived(temConsenso(posicoes, delegacoes));
</script>

<li>
	<span>
		<strong>{texto}</strong>
		<span class="detalhe">
			{#if autor}<NomeDelegacao {sigla} delegacao={autor} />{:else}{t('Mesa')}{/if}{#if bloco}{` · ${bloco}`}{/if}{#if motivo}{` · ${motivo}`}{/if}
		</span>
		{#each P as [p, x] (p)}
			{@const n = contar(posicoes, p)}
			{#if n}<span class="selo {x.selo}">{x.nome} {n}</span>{/if}
		{/each}
		{#if consenso}<span class="selo selo--ok">{t('consenso')}</span>{/if}
	</span>
	<span class="acoes">
		{#if onmarcar}
			<span class="acoes" role="group" aria-label={t('Sua posição sobre: {proposta}', { proposta: texto })}>
				{#each P as [p, x] (p)}
					<button
						class={['botao botao--pequeno', minha !== p && 'botao--secundario']}
						type="button"
						aria-pressed={minha === p}
						{@attach dica(x.dica)}
						onclick={() => onmarcar(minha === p ? null : p)}>{x.nome}</button
					>
				{/each}
			</span>
		{/if}
		{#if ondecidir}
			<span class="acoes" role="group" aria-label={t('Decidir: {proposta}', { proposta: texto })}>
				{#if consenso}
					<button class="botao botao--pequeno" type="button" onclick={() => ondecidir(true)} {@attach dica(t('A mudança proposta passa a valer no texto.'))}>{t('Aceitar')}</button>
				{:else}
					<Confirmar
						classe="botao botao--pequeno"
						rotulo={t('Aceitar')}
						pergunta={t('Aceitar sem o sinal de consenso?')}
						explicacao={t('Há delegação contra, ou o apoio não chega à metade. O consenso se forma no debate: aceite se a sala chegou a ele.')}
						acao={() => ondecidir(true)}
					/>
				{/if}
				<button
					class="botao botao--secundario botao--pequeno"
					type="button"
					{@attach dica(t('A proposta sai do debate, e o texto fica como está.'))}
					onclick={() => ondecidir(false)}>{t('Rejeitar')}</button
				>
			</span>
		{/if}
	</span>
</li>
