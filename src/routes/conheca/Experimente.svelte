<script lang="ts">
	// Passo 87: o teste de 1 minuto da apresentação. A pessoa é a delegação de Moçambique: levanta a
	// placa, recebe a palavra e vota. Tudo fica nesta tela: sem conta, sem banco, nada é gravado. As
	// frases são as do app (#lib/situacao.ts), e nada anda sozinho antes do primeiro clique.
	import { tick } from 'svelte';
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { situacaoDaDelegacao } from '#lib/situacao.ts';
	import { ESCOLHAS, type Escolha } from '#lib/votacao.ts';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Check from '@lucide/svelte/icons/check';
	import Hand from '@lucide/svelte/icons/hand';
	import Presentation from '@lucide/svelte/icons/presentation';
	import Minus from '@lucide/svelte/icons/minus';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import X from '@lucide/svelte/icons/x';
	import Telao from './Telao.svelte';
	import { pais, RESOLUCAO } from './exemplo.ts';

	const EU = 'mz';
	const FALA_SEG = 60;
	const OUTROS: Record<string, Escolha> = { br: 'a_favor', fr: 'a_favor', jp: 'a_favor', no: 'abstencao', ec: 'a_favor' };

	let passo = $state<'inicio' | 'placa' | 'fala' | 'votacao' | 'resultado'>('inicio');
	let voto = $state<Escolha>();
	let inicioDaFala = $state<string | null>(null);
	let celular = $state<HTMLElement>();

	const orador = $derived(passo === 'fala' ? EU : 'fr');
	const placas = $derived(['jp', 'ec', ...(passo === 'placa' ? [EU] : [])]);
	const votos = $derived({ ...OUTROS, ...(voto && { [EU]: voto }) });
	const aFavor = $derived(Object.values(votos).filter((v) => v === 'a_favor').length);
	const minha = $derived(
		passo === 'resultado'
			? { tom: 'calmo', texto: t('Aprovada com {n} votos a favor', { n: aFavor }), detalhe: `${t('Voto da sua delegação:')} ${ESCOLHAS[voto!]}` }
			: situacaoDaDelegacao({
					fase: 'debate',
					noComite: { etapa: t('Debate'), agora: t('A França discursa. Você quer falar em seguida.') },
					placa: passo === 'placa',
					comAPalavra: passo === 'fala',
					votacao: passo === 'votacao' ? { pode: true } : null
				})
	);

	// A presidência escolhe entre as placas: aqui, dois segundos depois. Baixar a placa cancela.
	$effect(() => {
		if (passo !== 'placa') return;
		const vez = setTimeout(() => {
			inicioDaFala = new Date().toISOString();
			void ir('fala');
		}, 2000);
		return () => clearTimeout(vez);
	});

	// O botão usado pode sair da tela: o foco do teclado passa ao primeiro que ficou no lugar.
	async function ir(novo: typeof passo) {
		const comFoco = celular?.contains(document.activeElement);
		passo = novo;
		await tick();
		if (comFoco && !celular?.contains(document.activeElement)) celular?.querySelector('button')?.focus({ preventScroll: true });
	}
	function votar(escolha: Escolha) {
		voto = escolha;
		void ir('resultado');
	}
	function recomecar() {
		voto = undefined;
		void ir('inicio');
	}

	const VOTAR = $derived([
		{ escolha: 'a_favor' as const, icone: Check, dica: t('Registra o voto da delegação a favor da proposta.') },
		{ escolha: 'contra' as const, icone: X, dica: t('Registra o voto da delegação contra a proposta.') },
		{ escolha: 'abstencao' as const, icone: Minus, dica: t('Registra que a delegação não vota nem a favor nem contra.') }
	]);
</script>

<section class="experimente" id="experimente" tabindex="-1" aria-labelledby="t-experimente">
	<h2 id="t-experimente">{t('Experimente: você é {delegacao}', { delegacao: pais(EU).nome })}</h2>

	<Telao
		preside={pais('no').nome}
		{orador}
		relogio={passo === 'fala' && inicioDaFala ? { cronometro_inicio: inicioDaFala, cronometro_duracao_seg: FALA_SEG, cronometro_pausado_restante_seg: null } : null}
		parado="0:12"
		{placas}
		eu={EU}
		votacao={passo === 'votacao' || passo === 'resultado' ? { objeto: RESOLUCAO, votos, aprovada: passo === 'resultado' || undefined } : null}
	/>

	<div class={['conheca-celular', `minha-vez--${minha.tom}`]} bind:this={celular}>
		<div aria-live="polite">
			<p class="minha-vez-frase">{minha.texto}</p>
			<p class="suave">{minha.detalhe ?? (passo === 'fala' ? t('O telão mostra o seu país, e o relógio anda.') : t('Cada delegação vota no próprio celular.'))}</p>
		</div>
		<div class="acoes-da-delegacao">
			{#if passo === 'votacao'}
				{#each VOTAR as v (v.escolha)}
					<button class="botao" type="button" onclick={() => votar(v.escolha)} {@attach dica(v.dica)}
						><v.icone aria-hidden="true" size={18} strokeWidth={2} /> {ESCOLHAS[v.escolha]}</button
					>
				{/each}
			{:else if passo === 'resultado'}
				<button class="botao botao--secundario" type="button" onclick={recomecar} {@attach dica(t('Volta ao começo do teste.'))}
					><RotateCcw aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Recomeçar')}</button
				>
				<a class="botao" href="/conheca/sessao" {@attach dica(t('Da chamada à ata, em uns cinco minutos, sem conta.'))}
					><Presentation aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Ver uma sessão inteira')}</a
				>
			{:else if passo === 'fala'}
				<button class="botao" type="button" onclick={() => ir('votacao')} {@attach dica(t('Encerra a fala e abre a votação do projeto.'))}
					>{t('Seguir para a votação')} <ArrowRight aria-hidden="true" size={18} strokeWidth={1.75} /></button
				>
			{:else}
				<!-- Como no app: um botão só nos dois estados, que não perde o foco ao mudar. -->
				<button
					class={['botao', passo === 'placa' && 'botao--secundario']}
					type="button"
					onclick={() => ir(passo === 'placa' ? 'inicio' : 'placa')}
					{@attach dica(passo === 'placa' ? t('Retira o pedido de palavra da delegação.') : t('Pede a palavra; a presidência escolhe quem fala entre as placas.'))}
					><Hand aria-hidden="true" size={20} strokeWidth={1.75} /> {passo === 'placa' ? t('Baixar placa') : t('Levantar placa')}</button
				>
			{/if}
		</div>
	</div>
	<p class="experimente-nota">{t('Em cima, o telão da sala. Embaixo, o seu celular. É um exemplo: nada é gravado.')}</p>
</section>
