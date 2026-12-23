<script lang="ts">
	// Passo 89: a sessão guiada, para qualquer pessoa ver uma sessão do começo ao fim sem conta. Em
	// cada etapa, à esquerda o aparelho de quem age e à direita o telão da sala.
	import '@fontsource/spectral/latin-400.css';
	import { tick } from 'svelte';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { descreverPonto } from '#lib/sessao.ts';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Gavel from '@lucide/svelte/icons/gavel';
	import Mail from '@lucide/svelte/icons/mail';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import Telao from '../Telao.svelte';
	import { contato, pais, RESOLUCAO } from '../exemplo.ts';
	import Aparelho from './Aparelho.svelte';
	import Ata from './Ata.svelte';
	import { contar, ETAPAS, EU, Guia, PRESIDE, relogio, SALA, type Etapa } from './guia.svelte.ts';

	let guia = $state.raw(new Guia());
	let titulo = $state<HTMLElement>();
	let seguinte = $state<HTMLButtonElement>();

	const MESA = $derived({ texto: t('Você é a mesa'), bandeira: null });
	const DELEGACAO = $derived({ texto: t('Você é Moçambique'), bandeira: EU });
	const PRESIDENCIA = $derived({ texto: t('Você é a Noruega, que preside'), bandeira: PRESIDE });
	const SOBRE = $derived<Record<Etapa, { nome: string; papel: { texto: string; bandeira: string | null }; texto: string }>>({
		chamada: { nome: t('A chamada'), papel: MESA, texto: t('A sessão começa pela chamada. Três delegações acabaram de entrar: toque em cada uma para marcar a presença.') },
		placa: { nome: t('A placa'), papel: DELEGACAO, texto: t('O debate começou, e a França discursa. Peça a palavra sem sair da cadeira.') },
		palavra: { nome: t('A palavra'), papel: PRESIDENCIA, texto: t('No debate, preside uma delegação sorteada. Escolha quem fala entre as placas levantadas.') },
		mocao: { nome: t('A moção'), papel: PRESIDENCIA, texto: t('A França pede dez minutos de debate livre. Leve a moção à votação ou diga que está fora de ordem.') },
		crise: { nome: t('A crise'), papel: MESA, texto: t('A mesa deixou uma crise pronta antes da sessão. Agora, basta um toque.') },
		nota: { nome: t('A nota'), papel: DELEGACAO, texto: t('A crise atinge o seu país. Escolha o que ele faz e mande à mesa.') },
		proposta: { nome: t('O texto'), papel: DELEGACAO, texto: t('O Brasil propõe mudar a primeira cláusula. Marque a posição da sua delegação.') },
		votacao: { nome: t('A votação'), papel: DELEGACAO, texto: t('O texto virou projeto de resolução, e a mesa abriu a votação. Vote.') },
		ata: { nome: t('A ata'), papel: MESA, texto: t('A sessão terminou, e a ata já está pronta para imprimir, com tudo o que você fez.') }
	});
	const NOTAS = $derived([t('Manda barcos para retirar as famílias'), t('Pede engenheiros para conter a água'), t('Chama os dois países para uma reunião')]);

	const sobre = $derived(SOBRE[guia.etapa]);
	const ultima = $derived(guia.etapa === 'ata');
	const preside = $derived(['chamada', 'votacao'].includes(guia.etapa) ? t('Mesa') : pais(PRESIDE).nome);
	const faixa = $derived(
		(guia.etapa === 'crise' || guia.etapa === 'nota') && guia.crise
			? { rotulo: t('Urgente'), texto: t('Barragem rompida na fronteira'), relogio: relogio(guia.horas.crise!, 15 * 60) }
			: guia.etapa === 'mocao' && guia.mocao === 'aberta'
				? { rotulo: t('Em análise'), texto: descreverPonto({ tipo: 'informal_informal', minutos: 10 }) }
				: null
	);
	const votacao = $derived(
		guia.etapa === 'votacao'
			? { objeto: RESOLUCAO, votos: guia.votos, aprovada: guia.voto ? contar(guia.votos).aprovada : undefined }
			: guia.etapa === 'mocao' && guia.mocao === 'aceita'
				? { objeto: descreverPonto({ tipo: 'informal_informal', minutos: 10 }), votos: guia.votosDaMocao, aprovada: true }
				: null
	);

	async function ir(n: number) {
		guia.ir(n);
		await tick();
		titulo?.focus();
	}
	// O botão usado pode sair da tela: o foco do teclado passa ao de seguir em frente.
	async function agir(acao: () => void) {
		acao();
		await tick();
		if (document.activeElement === document.body) seguinte?.focus({ preventScroll: true });
	}
	async function recomecar() {
		guia = new Guia();
		await tick();
		titulo?.focus();
	}
</script>

<svelte:head>
	<title>{tituloDaAba(t('Sessão guiada'))}</title>
</svelte:head>

<div class="conheca">
	<div class="guia">
		<header>
			<h1>{t('Uma sessão, do início ao fim')}</h1>
			<p>{t('Em cada etapa, você faz a parte de uma pessoa da sala. Leva uns cinco minutos, e nada é gravado.')}</p>
		</header>

		<nav aria-label={t('Etapas da sessão')}>
			<ol class="guia-etapas">
				{#each ETAPAS as e, n (e)}
					<li>
						<button
							class={['botao botao--pequeno', n !== guia.i && 'botao--secundario']}
							type="button"
							aria-current={n === guia.i ? 'step' : undefined}
							onclick={() => ir(n)}
							{@attach dica(t('Vai direto a esta etapa; o que ficar para trás a sala resolve.'))}
							><span class="numero">{n + 1}</span> <span class="guia-etapa-nome">{SOBRE[e].nome}</span></button
						>
					</li>
				{/each}
			</ol>
		</nav>

		<div class={['guia-palco', ultima && 'guia-palco--ata']}>
			<section class="guia-aparelho" aria-labelledby="t-etapa">
				<p class="guia-papel">
					{#if sobre.papel.bandeira}<Bandeira codigo={sobre.papel.bandeira} />{:else}<Gavel aria-hidden="true" size={18} strokeWidth={1.75} />{/if}
					{sobre.papel.texto}
				</p>
				<h2 id="t-etapa" tabindex="-1" bind:this={titulo}>{sobre.nome}</h2>
				<p>{sobre.texto}</p>
				{#if ultima}
					<p>{t('Com a sua equipe, uma sessão de treino de verdade leva até 2 horas.')}</p>
					<div class="guia-seguir">
						<button class="botao botao--secundario" type="button" onclick={recomecar} {@attach dica(t('Volta à chamada, com tudo do começo.'))}
							><RotateCcw aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Recomeçar')}</button
						>
						<a class="botao" href={contato()} {@attach dica(t('Abre um e-mail já escrito: complete o evento, a data e o número de pessoas.'))}
							><Mail aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Combinar uma sessão de teste')}</a
						>
					</div>
				{:else}
					<Aparelho {guia} {agir} notas={NOTAS} />
					<div class="guia-seguir">
						{#if guia.i}
							<button class="botao botao--secundario" type="button" onclick={() => ir(guia.i - 1)} {@attach dica(t('Volta à etapa anterior, como você a deixou.'))}
								><ArrowLeft aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Voltar')}</button
							>
						{/if}
						<button
							class={['botao', !guia.feita && 'botao--secundario']}
							type="button"
							bind:this={seguinte}
							onclick={() => ir(guia.i + 1)}
							{@attach dica(guia.feita ? t('Segue para a próxima etapa da sessão.') : t('Segue sem fazer: a sala resolve esta etapa.'))}
							>{guia.feita ? t('Seguir: {etapa}', { etapa: SOBRE[ETAPAS[guia.i + 1]].nome }) : t('Pular')} <ArrowRight aria-hidden="true" size={18} strokeWidth={1.75} /></button
						>
					</div>
				{/if}
			</section>

			{#if ultima}
				<Ata {guia} />
			{:else}
				<div>
					<Telao
						momento={guia.etapa === 'chamada' ? t('Chamada') : guia.etapa === 'votacao' ? t('Fase de ação') : t('Debate')}
						{preside}
						orador={guia.etapa === 'placa' ? 'fr' : guia.etapa === 'palavra' ? guia.orador : guia.etapa === 'proposta' ? 'br' : guia.etapa === 'crise' || guia.etapa === 'nota' ? 'jp' : null}
						relogio={guia.etapa === 'palavra' && guia.orador ? relogio(guia.horas.palavra!, 60) : null}
						parado={guia.etapa === 'placa' ? '0:12' : guia.etapa === 'proposta' ? '0:48' : '0:35'}
						placas={guia.etapa === 'placa' || guia.etapa === 'palavra' ? guia.placas : guia.etapa === 'crise' || guia.etapa === 'nota' ? ['ec'] : ['jp', 'ec']}
						eu={EU}
						{faixa}
						{votacao}
						children={guia.etapa === 'chamada' ? presenca : undefined}
					/>
					<p class="experimente-nota">{t('O telão, que a sala inteira vê.')}</p>
				</div>
			{/if}
		</div>
		<p class="conheca-links"><a href="/conheca">{t('Voltar à apresentação')}</a></p>
	</div>
</div>

{#snippet presenca()}
	<div>
		<p class="rotulo">{t('Presença')}</p>
		<p class="cronometro-tempo">{guia.presentes.length}/{SALA.length}</p>
	</div>
	<div class="conheca-telao-fila">
		<p class="rotulo">{t('Presentes')}</p>
		<ol>
			{#each guia.presentes as d (d)}<li><Bandeira codigo={d} /> {pais(d).nome}</li>{/each}
		</ol>
	</div>
{/snippet}
