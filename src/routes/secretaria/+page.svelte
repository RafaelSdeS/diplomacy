<script lang="ts">
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { minutosDesde, segundosAtePrazo } from '#lib/crise.ts';
	import { formatarQuando, proximoItem } from '#lib/cronograma.ts';
	import { alertas, TABELAS_SALA } from '#lib/sala-de-controle.ts';
	import { FASES, type Fase } from '#lib/votacao.ts';
	import AoVivo from '#lib/ui/AoVivo.svelte';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import QuemPreside from '#lib/ui/QuemPreside.svelte';
	import Megaphone from '@lucide/svelte/icons/megaphone';
	import Siren from '@lucide/svelte/icons/siren';
	import type { PageProps } from './$types';

	// Passo 73: todos os comitês ao vivo numa tela só. Para agir, a secretaria entra no comitê.
	let { data }: PageProps = $props();

	let diferenca = $state(0);
	// Um relógio de 30 s refaz os alertas de tempo sem reler o banco; cada releitura também o acerta.
	let relogio = $state(Date.now());
	$effect(() => {
		void data.sala;
		relogio = Date.now();
		const intervalo = setInterval(() => (relogio = Date.now()), 30_000);
		return () => clearInterval(intervalo);
	});
	const agora = $derived(relogio + diferenca);

	const comites = $derived(data.sala.comites);
	// Os parados primeiro, para a secretaria ver sem rolar; os outros seguem pela sigla.
	const cartoes = $derived(
		comites.map((c) => ({ c, parado: alertas(c, agora) })).sort((a, b) => Number(!!b.parado.length) - Number(!!a.parado.length))
	);
	const emSessao = $derived(comites.filter((c) => c.numero !== null).length);
	const crises = $derived(comites.filter((c) => c.crise).length);
	const proximo = $derived(proximoItem(data.cronograma, new Date(agora)));
	const minutos = (n: number) => `${n} ${n === 1 ? 'minuto' : 'minutos'}`;
</script>

<svelte:head>
	<title>{tituloDaAba('Sala de controle')}</title>
</svelte:head>

<p class="rotulo">Secretaria</p>
<div class="sala-topo">
	<h1>Sala de controle</h1>
	<!-- Um canal só para o evento inteiro (passo 73), que as tabelas da sala avisam. -->
	<AoVivo canais={[`secretaria:${data.evento}`]} tabelas={TABELAS_SALA} dependencia="app:sala" bind:diferenca />
</div>

<section class="cartao cartao--largo sala-evento" aria-label="O evento agora">
	<ul>
		<li><strong>{emSessao}</strong> {emSessao === 1 ? 'comitê em sessão' : 'comitês em sessão'}</li>
		<li><strong>{crises}</strong> {crises === 1 ? 'crise em curso' : 'crises em curso'}</li>
		<li><strong>{data.sala.checkins_hoje}</strong> {data.sala.checkins_hoje === 1 ? 'check-in hoje' : 'check-ins hoje'}</li>
		<li>
			{#if proximo}Próximo: <strong>{proximo.titulo}</strong>, {formatarQuando(proximo.inicio, new Date(agora))}{:else}Nada mais no cronograma{/if}
		</li>
	</ul>
	<a class="botao botao--secundario" href="/avisos" {@attach dica('Publica um aviso para todo o evento.')}
		><Megaphone aria-hidden="true" size={18} strokeWidth={1.75} /> Novo aviso</a
	>
</section>

<ul class="cartoes sala">
	{#each cartoes as { c, parado } (c.id)}
		<li class={['cartao', 'sala-comite', parado.length && 'sala-comite--parado', c.numero !== null && 'cartao--ao-vivo']} data-sigla={c.sigla}>
			<h2>
				<a class="sala-comite-link" href={`/comite/${c.sigla}/sessao`} {@attach dica('Abre a sessão do comitê.')}>{c.sigla}</a>
				<span class="suave">{c.nome}</span>
			</h2>
			{#if parado.length}
				<ul class="sala-alertas" aria-label={`O que está parado no ${c.sigla}`}>
					{#each parado as a (a)}<li class="selo selo--erro">{a}</li>{/each}
				</ul>
			{/if}
			<dl class="ficha">
				<div>
					<dt>Sessão</dt>
					<dd>
						{c.numero !== null ? `Sessão ${c.numero} aberta` : 'Sem sessão aberta'} · {FASES[c.fase as Fase] ?? c.fase}{#if c.topico}
							· Tópico {c.topico_atual}: {c.topico}{/if}
					</dd>
				</div>
				{#if c.numero !== null}
					<div>
						<dt>Presidência</dt>
						<dd><QuemPreside fase={c.fase} mesaAssumiu={c.mesa_assumiu} presidencia={c.presidencia} sigla={c.sigla} motivo={c.motivo_mesa} /></dd>
					</div>
					<div>
						<dt>Com a palavra</dt>
						<dd>{#if c.orador}<NomeDelegacao sigla={c.sigla} delegacao={c.orador} link={false} />{:else}<span class="suave">Ninguém</span>{/if}</dd>
					</div>
				{/if}
				{#if c.votacao}
					<div>
						<dt>Em votação</dt>
						<dd>{c.votacao}</dd>
					</div>
				{/if}
				{#if c.crise || c.notas}
					<div>
						<dt>Crise</dt>
						<dd>
							{#if c.crise}
								{@const resta = segundosAtePrazo(c.crise.prazo, agora)}
								<strong>{c.crise.titulo}</strong> · {resta ? `faltam ${minutos(Math.ceil(resta / 60))}` : 'prazo esgotado'}
							{/if}
							{#if c.notas}
								<span class="detalhe-sala">
									{c.notas}
									{c.notas === 1 ? 'nota esperando' : 'notas esperando'}{c.nota_mais_antiga ? `, a mais antiga há ${minutos(minutosDesde(c.nota_mais_antiga, agora))}` : ''}
								</span>
							{/if}
							<a class="botao botao--secundario botao--pequeno" href={`/crise/${c.sigla}`} {@attach dica('Abre a fila de notas e as crises do comitê.')}
								><Siren aria-hidden="true" size={16} /> Crise do {c.sigla}</a
							>
						</dd>
					</div>
				{/if}
				<div>
					<dt>Presença</dt>
					<dd>
						{#if c.numero === null && !c.presentes}
							<span class="suave">Sem chamada</span>
						{:else}
							{c.presentes} de {c.delegacoes}{c.numero === null ? ' na última sessão' : ''}
						{/if}
					</dd>
				</div>
				{#if c.enviados}
					<div>
						<dt>Documentos</dt>
						<dd>{c.enviados} {c.enviados === 1 ? 'enviado à mesa' : 'enviados à mesa'}</dd>
					</div>
				{/if}
			</dl>
		</li>
	{:else}
		<li class="suave">Nenhum comitê ainda: monte a edição em Comitês.</li>
	{/each}
</ul>

<style>
	.sala-topo {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
	}
	.sala-evento {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
		margin-bottom: 1rem;
	}
	.sala-evento ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.sala {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	/* O cartão inteiro abre a sessão: o link do título cobre o cartão, e o que é ação dentro
	   dele (a crise, a ficha de quem preside) fica por cima. */
	.sala-comite {
		position: relative;
	}
	.sala-comite-link::after {
		content: '';
		position: absolute;
		inset: 0;
	}
	.sala-comite a:not(.sala-comite-link),
	.sala-comite :global(button) {
		position: relative;
		z-index: 1;
	}
	.sala-comite h2 {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.5rem;
	}
	.sala-comite--parado {
		border-color: var(--cor-erro);
		border-top-width: 3px;
	}
	.sala-alertas {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin: 0 0 0.75rem;
		padding: 0;
		list-style: none;
	}
	.sala .ficha {
		margin: 0;
	}
	.sala .ficha div {
		grid-template-columns: 8rem minmax(0, 1fr);
		padding: 0.5rem 0;
	}
	.sala .ficha dd :global(.quem-preside) {
		margin: 0;
	}
	.detalhe-sala {
		display: block;
		margin-bottom: 0.35rem;
	}
</style>
