<script lang="ts">
	// Passo 87: o teste de 1 minuto da apresentação. A pessoa é a delegação de Moçambique: levanta a
	// placa, recebe a palavra e vota. Tudo fica nesta tela: sem conta, sem banco, nada é gravado. As
	// frases são as do app (#lib/situacao.ts), e nada anda sozinho antes do primeiro clique.
	import { tick } from 'svelte';
	import { locale, t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { situacaoDaDelegacao } from '#lib/situacao.ts';
	import { ESCOLHAS, type Escolha } from '#lib/votacao.ts';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import Cronometro from '#lib/ui/Cronometro.svelte';
	import GradeVotos from '#lib/ui/GradeVotos.svelte';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Check from '@lucide/svelte/icons/check';
	import Gavel from '@lucide/svelte/icons/gavel';
	import Hand from '@lucide/svelte/icons/hand';
	import Mail from '@lucide/svelte/icons/mail';
	import Minus from '@lucide/svelte/icons/minus';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import X from '@lucide/svelte/icons/x';

	let { contato }: { contato: string } = $props();

	const EU = 'mz';
	const RESOLUCAO = 'CSNU/RES/3';
	const FALA_SEG = 60;
	const OUTROS: Record<string, Escolha> = { br: 'a_favor', fr: 'a_favor', jp: 'a_favor', no: 'abstencao', ec: 'a_favor' };
	const regioes = $derived(new Intl.DisplayNames([locale()], { type: 'region' }));
	const pais = (codigo: string) => ({ id: codigo, nome: regioes.of(codigo.toUpperCase()) ?? codigo, bandeira: codigo });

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

	<div class="conheca-telao">
		<div class="conheca-telao-topo">
			<p><strong>{t('Conselho de Segurança')}</strong><br />{t('Sessão {n}', { n: 3 })}</p>
			<p><Gavel aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Preside')}: {pais('no').nome}</p>
		</div>
		{#if passo === 'votacao' || passo === 'resultado'}
			<div class="conheca-telao-votacao">
				<p class="conheca-telao-objeto">
					<span><span class="rotulo">{passo === 'votacao' ? t('Votação aberta') : t('Resultado')}</span> <span class="codigo-doc">{RESOLUCAO}</span></span>
					{#if passo === 'resultado'}<span class="carimbo">{t('Aprovada')}</span>{/if}
				</p>
				<GradeVotos
					delegacoes={['br', 'fr', 'jp', EU, 'no', 'ec'].map(pais)}
					votos={Object.entries(votos).map(([delegacao_id, escolha]) => ({ delegacao_id, escolha }))}
					compacta
				/>
			</div>
		{:else}
			<div>
				<p class="rotulo">{t('Com a palavra')}</p>
				<p class="conheca-telao-nome"><Bandeira codigo={orador} /> {pais(orador).nome}</p>
				{#if passo === 'fala'}
					<Cronometro cronometro={{ cronometro_inicio: inicioDaFala, cronometro_duracao_seg: FALA_SEG, cronometro_pausado_restante_seg: null }} avisoSeg={10} diferenca={0} />
				{:else}
					<div class="cronometro"><span class="cronometro-tempo">0:12</span></div>
				{/if}
			</div>
			<div class="conheca-telao-fila">
				<p class="rotulo">{t('Placas levantadas')}</p>
				<ol>
					{#each placas as codigo (codigo)}
						<li class:conheca-telao-eu={codigo === EU}><Bandeira {codigo} /> {pais(codigo).nome}</li>
					{/each}
				</ol>
			</div>
		{/if}
	</div>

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
				<a class="botao" href={contato} {@attach dica(t('Abre um e-mail para quem faz o Diplomacy.'))}
					><Mail aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Levar para o meu evento')}</a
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
