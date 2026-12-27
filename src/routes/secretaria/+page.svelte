<script lang="ts">
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { segundosAtePrazo } from '#lib/crise.ts';
	import { formatarQuando, proximoItem } from '#lib/cronograma.ts';
	import { agrupar, TABELAS_SALA, type ComiteNaSala } from '#lib/sala-de-controle.ts';
	import { bureauPreside } from '#lib/sessao.ts';
	import { FASES, type Fase } from '#lib/votacao.ts';
	import AoVivo from '#lib/ui/AoVivo.svelte';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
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
	// Passo 84: só o comitê parado ganha um cartão; os outros são uma linha cada.
	const grupos = $derived(agrupar(comites, agora));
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

{#snippet dados(c: ComiteNaSala)}
	{#if c.numero !== null}
		<span class="sala-dado">
			<span class="suave">Preside</span>
			{#if bureauPreside(c.fase, c.mesa_assumiu, c.presidencia?.id)}Mesa{c.mesa_assumiu && c.fase === 'debate' ? ' (excepcional)' : ''}{:else}<NomeDelegacao sigla={c.sigla} delegacao={c.presidencia} link={false} />{/if}
		</span>
		{#if c.orador}
			<span class="sala-dado"><span class="suave">Fala</span> <NomeDelegacao sigla={c.sigla} delegacao={c.orador} link={false} /></span>
		{/if}
	{/if}
	{#if c.numero !== null || c.presentes}
		<span class="sala-dado">{c.presentes} de {c.delegacoes} <span class="suave">{c.numero === null ? 'na última sessão' : 'presentes'}</span></span>
	{/if}
	{#if c.votacao}<span class="selo">Em votação: {c.votacao}</span>{/if}
	{#if c.enviados}<span class="selo">{c.enviados} {c.enviados === 1 ? 'documento enviado' : 'documentos enviados'}</span>{/if}
	{#if c.crise || c.notas}
		{@const resta = c.crise ? segundosAtePrazo(c.crise.prazo, agora) : 0}
		<a class="botao botao--secundario botao--pequeno" href={`/crise/${c.sigla}`} {@attach dica('Abre a fila de notas e as crises do comitê.')}
			><Siren aria-hidden="true" size={16} />
			<span
				><span class="so-leitor">{c.sigla}: </span>{[
					c.crise && `${c.crise.titulo}: ${resta ? `faltam ${minutos(Math.ceil(resta / 60))}` : 'prazo esgotado'}`,
					c.notas && `${c.notas} ${c.notas === 1 ? 'nota esperando' : 'notas esperando'}`
				]
					.filter(Boolean)
					.join(' · ')}</span
			></a
		>
	{/if}
{/snippet}

{#snippet fase(c: ComiteNaSala)}{c.numero === null ? 'Sem sessão aberta' : `Sessão ${c.numero} · ${FASES[c.fase as Fase] ?? c.fase}${c.topico ? ` · Tópico ${c.topico_atual}: ${c.topico}` : ''}`}{/snippet}

{#snippet linha(c: ComiteNaSala)}
	<li class="sala-comite sala-linha" data-sigla={c.sigla}>
		<a class="sala-comite-link" href={`/comite/${c.sigla}/sessao`} {@attach dica(`Abre a sessão do comitê: ${c.nome}.`)}>{c.sigla}</a>
		<span class="sala-fase">{#if c.numero === null}{c.nome}{:else}{@render fase(c)}{/if}</span>
		{@render dados(c)}
	</li>
{/snippet}

{#if !comites.length}
	<p class="suave">Nenhum comitê ainda: monte a edição em Comitês.</p>
{:else}
<h2 id="t-ajuda">Precisam de ajuda ({grupos.ajuda.length})</h2>
{#if !grupos.ajuda.length}
	<p class="suave">Nenhum comitê parado.</p>
{:else}
<ul class="cartoes sala" aria-labelledby="t-ajuda">
	{#each grupos.ajuda as { c, parado } (c.id)}
		<li class="cartao sala-comite sala-comite--parado" data-sigla={c.sigla}>
			<h3>
				<a class="sala-comite-link" href={`/comite/${c.sigla}/sessao`} {@attach dica('Abre a sessão do comitê.')}>{c.sigla}</a>
				<span class="suave">{c.nome}</span>
			</h3>
			<ul class="sala-alertas" aria-label={`O que está parado no ${c.sigla}`}>
				{#each parado as a (a)}<li class="selo selo--erro">{a}</li>{/each}
			</ul>
			<p class="sala-fase">{@render fase(c)}</p>
			<div class="sala-dados">{@render dados(c)}</div>
		</li>
	{/each}
</ul>
{/if}

{#if grupos.emSessao.length}
	<h2 id="t-em-sessao">Em sessão ({grupos.emSessao.length})</h2>
	<ul class="lista" aria-labelledby="t-em-sessao">
		{#each grupos.emSessao as c (c.id)}{@render linha(c)}{/each}
	</ul>
{/if}

{#if grupos.semSessao.length}
	<!-- Sem nenhum comitê em sessão (antes do evento), a lista já vem aberta. -->
	<details class="recolhivel" open={!emSessao}>
		<summary><h2 id="t-sem-sessao">Sem sessão aberta ({grupos.semSessao.length})</h2></summary>
		<ul class="lista" aria-labelledby="t-sem-sessao">
			{#each grupos.semSessao as c (c.id)}{@render linha(c)}{/each}
		</ul>
	</details>
{/if}
{/if}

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
	   dele (a crise) fica por cima. */
	.sala-comite {
		position: relative;
		min-width: 0;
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
	.sala-comite h3 {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.5rem;
	}
	/* Uma linha por comitê: a sigla e a fase, e os dados lado a lado. */
	.sala-linha {
		justify-content: flex-start;
		gap: 0.15rem 0.9rem;
		padding: 0.6rem 0;
	}
	.sala-linha .sala-comite-link {
		font-weight: 600;
	}
	.sala-dado {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		font-size: var(--letra-p);
	}
	@media (max-width: 639px) {
		.sala-evento ul {
			display: grid;
			grid-template-columns: 1fr 1fr;
			width: 100%;
		}
		/* A sigla e a fase na primeira linha, os dados na segunda. O tópico comprido corta: o resto
		   está na sessão. */
		.sala-fase {
			flex: 1 1 65%;
			min-width: 0;
			overflow: hidden;
			white-space: nowrap;
			text-overflow: ellipsis;
		}
	}
	@media (min-width: 640px) {
		.sala-fase {
			flex: 1 1 18rem;
		}
	}
	.sala-comite--parado {
		border-color: var(--cor-erro);
		border-top-width: 3px;
	}
	.sala-alertas {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin: 0 0 0.5rem;
		padding: 0;
		list-style: none;
	}
	.sala-comite--parado .sala-fase {
		margin: 0 0 0.5rem;
	}
	.sala-dados {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem 0.9rem;
	}
</style>
