<script lang="ts">
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { bilingue, t } from '#lib/i18n.svelte.ts';
	import { acompanha, ehDaMesa } from '#lib/papeis.ts';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import { abrirFicha } from '#lib/ficha.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import Presentation from '@lucide/svelte/icons/presentation';
	import Scale from '@lucide/svelte/icons/scale';
	import Siren from '@lucide/svelte/icons/siren';
	import Vote from '@lucide/svelte/icons/vote';
	import GradeAtalhos, { type Atalho } from '#lib/ui/GradeAtalhos.svelte';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import { lerLidas, seloDaPublicacao } from '#lib/nao-lidas.ts';
	import { doTopico } from '#lib/ordem.ts';
	import { TABELAS_BLOCOS } from '#lib/tempo-real.ts';
	import AoVivo from '#lib/ui/AoVivo.svelte';
	import TrilhaDoTopico from '#lib/ui/TrilhaDoTopico.svelte';
	import Blocos from './Blocos.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const SITUACOES = bilingue({ membro: '', observadora: 'Observadora', suspensa: 'Suspensa' } as const);
	const sigla = $derived(data.comite.sigla);
	const ehMesa = $derived(ehDaMesa(data.participacoes, data.comite.id));
	const vejoTudo = $derived(acompanha(data.participacoes, data.comite.id)); // o telão e as atas
	// Passo 58: "Novo" e "Alterado" pela publicação lida neste aparelho, como em Documentos.
	const lidas = $derived(lerLidas(data.comite.id));
	const SELO = (): Record<string, string> => ({ novo: t('Novo'), alterado: t('Alterado') });
	const minha = $derived(data.participacoes.find((p) => p.papel === 'delegado' && p.comite_id === data.comite.id)?.delegacao_id);

	// Passo 81: só o que não está no menu, nos tópicos ou em Documentos.
	const atalhos = $derived(
		[
			// Passo 61: o caminho do comitê explicado, para quem chega.
			{ href: `/comite/${sigla}/como-funciona`, rotulo: t('Como funciona'), descricao: t('A ordem do comitê e o que cada um faz'), icone: CircleHelp },
			data.comite.crise_ligada && minha
				? { href: `/comite/${sigla}/crise`, rotulo: t('Notas de crise'), descricao: t('Notas da sua delegação à mesa, sobre a crise'), icone: Siren }
				: null,
			{ href: `/comite/${sigla}/votacoes`, rotulo: t('Votações'), descricao: t('Quem votou como, em cada votação'), icone: Vote },
			{ href: `/comite/${sigla}/regras`, rotulo: t('Regras de procedimento'), descricao: t('Quórum, maiorias, tempos e moções'), icone: Scale },
			vejoTudo ? { href: `/telao/${sigla}`, rotulo: t('Telão'), descricao: t('Para o projetor da sala'), icone: Presentation } : null,
			// Passo 65: a ata de cada sessão é da mesa.
			vejoTudo ? { href: `/imprimir/ata/${sigla}`, rotulo: t('Atas das sessões'), descricao: t('A ata de cada sessão, pronta para imprimir'), icone: ClipboardCheck } : null,
			data.comite.guia_url
				? { href: data.comite.guia_url, rotulo: t('Guia de estudos'), descricao: t('O guia do comitê (abre em outra aba)'), icone: BookOpen, externo: true }
				: null
		].filter((a): a is Atalho => !!a)
	);
</script>

<svelte:head>
	<title>{tituloDaAba(data.comite.sigla)}</title>
</svelte:head>

<p class="rotulo">
	{t('Comitê')} · {data.comite.sigla}
	<AoVivo comiteId={data.comite.id} tabelas={TABELAS_BLOCOS} dependencia="app:blocos" />
</p>
<h1>{data.comite.nome}</h1>

<section aria-labelledby="t-topicos">
	<h2 id="t-topicos">{t('Tópicos')}</h2>
	<ol class="topicos">
		{#each data.comite.topicos as topico, i (topico)}
			<li>
				{topico}
				<!-- Passo 81: a trilha do tópico leva à agenda, aos working papers e ao projeto. -->
				<TrilhaDoTopico compacta {sigla} mesa={ehMesa} emDebate={i + 1 === data.topicoAtual} {...doTopico(data.ordem, i + 1)} />
			</li>
		{/each}
	</ol>
</section>

<Blocos {data} />

<GradeAtalhos nome={t('Atalhos do comitê')} {atalhos} />

<section aria-labelledby="t-delegacoes">
	<h2 id="t-delegacoes">{t('Delegações')} ({data.delegacoes.length})</h2>
	<ul class="grade-delegacoes">
		{#each data.delegacoes as d (d.id)}
			<!-- O cartão todo é clicável (o botão cobre o cartão), mas o nome do botão é só o país.
			     Passo 55: abre a ficha, como o país em qualquer tela; a página fica a um clique dela. -->
			<li class:minha={d.id === minha}>
				<Bandeira codigo={d.bandeira} />
				<button class="grade-delegacoes-nome" type="button" onclick={() => abrirFicha(data.comite.sigla, d.id)} {@attach dica(t('Abre a ficha da delegação: delegados, votos, documentos e anotações.'))}
					>{d.nome}</button
				>
				<span class="detalhe"><span class="so-largo">{d.nome_oficial}{SITUACOES[d.situacao] ? ' · ' : ''}</span>{SITUACOES[d.situacao]}</span>
			</li>
		{/each}
	</ul>
</section>

<section aria-labelledby="t-mesa">
	<h2 id="t-mesa">{t('Mesa')}</h2>
	<ul class="mesa-do-comite">
		{#each data.mesa as membro (membro.id)}
			<li>{membro.pessoa?.nome}</li>
		{:else}
			<li class="suave">{t('A mesa ainda não foi definida.')}</li>
		{/each}
	</ul>
</section>

{#if data.daMesa.length}
	<section aria-labelledby="t-da-mesa">
		<h2 id="t-da-mesa">{t('Documentos da mesa')}</h2>
		<ul class="lista">
			{#each data.daMesa as d (d.id)}
				{@const selo = seloDaPublicacao(lidas, d.id, d.versao)}
				<li>
					<span>
						<a href={`/comite/${data.comite.sigla}/documentos/mesa/${d.id}`}>{d.titulo}</a>
						{#if selo}<span class="selo selo--info">{SELO()[selo]}</span>{/if}
						{#if d.fixado}<span class="detalhe">{t('fixado')}</span>{/if}
					</span>
				</li>
			{/each}
		</ul>
	</section>
{/if}
