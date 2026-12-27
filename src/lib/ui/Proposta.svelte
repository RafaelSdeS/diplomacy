<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Eraser from '@lucide/svelte/icons/eraser';
	import Check from '@lucide/svelte/icons/check';
	// Passo 92: uma proposta no painel (da cláusula ou do item da agenda): o que muda, de quem é, as
	// posições, a posição de quem lê e a decisão. Aceitar sem o sinal de consenso pede confirmação.
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { contar, POSICOES, temConsenso, type Posicao, type Posicoes } from '#lib/propostas.ts';
	import { mudanca } from '#lib/diferenca.ts';
	import Confirmar from './Confirmar.svelte';
	import Diferenca from './Diferenca.svelte';
	import MarcarPosicao from './MarcarPosicao.svelte';
	import NomeDelegacao from './NomeDelegacao.svelte';
	import Quando from './Quando.svelte';

	type Props = {
		sigla: string;
		texto: string;
		/** Passo 97: numa mudança de texto, o de hoje e o proposto, para mostrar só o que muda. */
		muda?: { antes: string; depois: string };
		/** Quando foi proposta. */
		quando: string;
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
		/** Passo 98: só para quem propôs. */
		onretirar?: () => unknown;
	};
	let { sigla, texto, muda, quando, autor, bloco, motivo, posicoes, delegacoes, minha, onmarcar, ondecidir, onretirar }: Props = $props();

	const P = $derived(Object.entries(POSICOES()) as [Posicao, ReturnType<typeof POSICOES>[Posicao]][]);
	const consenso = $derived(temConsenso(posicoes, delegacoes));
</script>

<li>
	<span>
		{#if muda}
			<!-- Quem ouve a tela recebe a frase inteira; quem vê, as palavras que saem e as que entram. -->
			<strong class="so-leitor">{texto}</strong>
			<strong aria-hidden="true">{t('Mudar o texto')}</strong>
			<span class="diferenca proposta-muda" aria-hidden="true"><Diferenca trechos={mudanca(muda.antes, muda.depois)} /></span>
		{:else}
			<strong>{texto}</strong>
		{/if}
		<span class="detalhe">
			{#if autor}<NomeDelegacao {sigla} delegacao={autor} />{:else}{t('Mesa')}{/if}{#if bloco}{` · ${bloco}`}{/if}{#if motivo}{` · ${motivo}`}{/if}{' · '}<Quando iso={quando} />
		</span>
		{#each P as [p, x] (p)}
			{@const n = contar(posicoes, p)}
			{#if n}<span class="selo {x.selo}">{x.nome} {n}</span>{/if}
		{/each}
		{#if consenso}<span class="selo selo--ok">{t('consenso')}</span>{/if}
	</span>
	<span class="acoes">
		{#if onmarcar}
			<MarcarPosicao proposta={texto} {minha} {onmarcar} />
		{/if}
		{#if onretirar}
			<Confirmar
				classe="botao botao--secundario botao--pequeno"
				rotulo={t('Retirar a proposta')}
				icone={Eraser}
				nome={t('Retirar a proposta: {proposta}', { proposta: texto })}
				pergunta={t('Retirar a sua proposta?')}
				explicacao={t('Ela sai do debate, com as posições que a sala já marcou. Para voltar atrás, é preciso propor de novo.')}
				acao={onretirar}
			/>
		{/if}
		{#if ondecidir}
			<span class="acoes" role="group" aria-label={t('Decidir: {proposta}', { proposta: texto })}>
				{#if consenso}
					<button class="botao botao--pequeno" type="button" onclick={() => ondecidir(true)} {@attach dica(t('A mudança proposta passa a valer no texto.'))}><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Aceitar')}</button>
				{:else}
					<Confirmar
						classe="botao botao--pequeno"
						rotulo={t('Aceitar')}
						icone={Check}
						pergunta={t('Aceitar sem o sinal de consenso?')}
						explicacao={t('Há delegação contra, ou o apoio não chega à metade. O consenso se forma no debate: aceite se a sala chegou a ele.')}
						acao={() => ondecidir(true)}
					/>
				{/if}
				<button
					class="botao botao--secundario botao--pequeno"
					type="button"
					{@attach dica(t('A proposta sai do debate, e o texto fica como está.'))}
					onclick={() => ondecidir(false)}><X aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Rejeitar')}</button
				>
			</span>
		{/if}
	</span>
</li>
