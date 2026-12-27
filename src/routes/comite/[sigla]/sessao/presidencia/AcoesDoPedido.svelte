<script lang="ts">
	// Os botões de um pedido (passo 101): a mesa julga se está em ordem; quem preside concede, abre a
	// lista especial, põe a voto ou recusa. Servem à lista, à faixa do palco e à ficha.
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Check from '@lucide/svelte/icons/check';
	import Vote from '@lucide/svelte/icons/vote';
	import X from '@lucide/svelte/icons/x';
	import { t } from '#lib/i18n.svelte.ts';
	import type { Acoes } from '#lib/acoes.svelte.ts';
	import { contador } from '#lib/contador.ts';
	import { dica } from '#lib/dica.ts';
	import { descreverPonto, ehPonto, MOCOES_COM_LISTA, type TipoPonto } from '#lib/sessao.ts';
	import type { Ponto } from './Pedidos.svelte';

	type Props = { ponto: Ponto; julga?: boolean; tela: Acoes };
	let { ponto, julga = false, tela }: Props = $props();
	const nome = $derived(descreverPonto(ponto));
	let motivo = $state('');
	const julgar = (emOrdem: boolean) =>
		tela.rpc('julgar_ponto', { p_ponto: ponto.id, p_em_ordem: emOrdem, p_motivo: emOrdem ? undefined : motivo || undefined });
</script>

{#if julga}
	<button
		class="botao botao--pequeno"
		type="button"
		aria-label={t('Em ordem: {pedido}, {delegacao}', { pedido: nome, delegacao: ponto.delegacao?.nome ?? '' })}
		{@attach dica(t('O pedido segue para a presidência conceder.'))}
		onclick={() => julgar(true)}><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Em ordem')}</button
	>
	<input
		class="motivo"
		maxlength="200"
		placeholder={t('Motivo (opcional)')}
		aria-label={t('Motivo da recusa: {pedido}', { pedido: nome })}
		bind:value={motivo} {@attach contador(motivo)}
	/>
	<button
		class="botao botao--secundario botao--pequeno"
		type="button"
		aria-label={t('Fora de ordem: {pedido}, {delegacao}', { pedido: nome, delegacao: ponto.delegacao?.nome ?? '' })}
		{@attach dica(t('Recusa o pedido, com o motivo ao lado, se houver.'))}
		onclick={() => julgar(false)}><X aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Fora de ordem')}</button
	>
{:else}
	{#if ponto.tipo === 'votacao_nominal' && ponto.status === 'aberto'}
		<button
			class="botao botao--pequeno"
			type="button"
			aria-label={`Reconhecer: ${nome}`}
			{@attach dica(t('A votação seguinte será nominal, com chamada em ordem alfabética.'))}
			onclick={() => tela.rpc('responder_ponto', { p_ponto: ponto.id, p_status: 'aceito' })}><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Reconhecer')}</button
		>
	{:else if ehPonto(ponto.tipo)}
		<button
			class="botao botao--pequeno"
			type="button"
			aria-label={`Aceitar: ${nome}, ${ponto.delegacao?.nome}`}
			{@attach dica(t('Concede o ponto, e a delegação é atendida agora.'))}
			onclick={() => tela.rpc('responder_ponto', { p_ponto: ponto.id, p_status: 'aceito' })}><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Aceitar')}</button
		>
	{:else if ponto.status !== 'em_votacao'}
		{#if ponto.status === 'aberto' && MOCOES_COM_LISTA.includes(ponto.tipo as TipoPonto)}
			<button
				class="botao botao--pequeno"
				type="button"
				aria-label={`Abrir lista especial: ${nome}`}
				{@attach dica(t('Abre a lista com até 2 discursos a favor e 2 contra.'))}
				onclick={() => tela.rpc('abrir_lista_especial', { p_ponto: ponto.id })}><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Abrir lista especial')}</button
			>
		{/if}
		<button
			class="botao botao--pequeno"
			type="button"
			aria-label={`Votar: ${nome}`}
			{@attach dica(t('A sala vota esta moção agora.'))}
			onclick={() => tela.rpc('abrir_votacao', { p_ponto: ponto.id })}><Vote aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Votar')}</button
		>
	{/if}
	{#if ponto.status !== 'em_votacao'}
		<button
			class="botao botao--secundario botao--pequeno"
			type="button"
			aria-label={`${ehPonto(ponto.tipo) ? t('Recusar') : t('Fora de ordem')}: ${nome}, ${ponto.delegacao?.nome}`}
			{@attach dica(t('A presidência não concede o pedido.'))}
			onclick={() => tela.rpc('responder_ponto', { p_ponto: ponto.id, p_status: 'recusado' })}
			><X aria-hidden="true" size={16} strokeWidth={1.75} /> {ehPonto(ponto.tipo) ? t('Recusar') : t('Fora de ordem')}</button
		>
	{/if}
{/if}
