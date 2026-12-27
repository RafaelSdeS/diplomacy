<script lang="ts">
	// Passo 56: a ordem do tópico, à vista. Passo 62 (lote 5): Agenda → Working papers → Projeto →
	// Fase de ação → Resolução, sempre com os nomes. Cada etapa diz se está feita, é a atual ou vem
	// depois, com a contagem e o lugar de fazer; a atual é o botão principal do papel (o working
	// paper ou o projeto da sala, o painel da mesa, a sessão). Completa (Agenda): com a linha do que
	// fazer agora. Compacta: sem ela, que a tela já diz. Passo 91: cada etapa leva ao mesmo lugar em
	// todas as telas, e a que ainda não existe diz por quê, em vez de levar a uma lista vazia.
	// Passo 95: no tópico em debate, a etapa em que ele está vem preenchida, com "em curso"; a página aberta (`aqui`)
	// ganha o contorno. São duas perguntas: onde a sala trabalha e o que estou lendo.
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { ETAPAS, estadoDaEtapa, etapaAtual, oQueFazer, ROTULO_ETAPA, type Doc, type Etapa } from '#lib/ordem.ts';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import FileText from '@lucide/svelte/icons/file-text';
	import BadgeCheck from '@lucide/svelte/icons/badge-check';
	import Gavel from '@lucide/svelte/icons/gavel';
	import ListOrdered from '@lucide/svelte/icons/list-ordered';
	import ScrollText from '@lucide/svelte/icons/scroll-text';

	type Props = {
		sigla: string;
		topico: number;
		/** O tópico em debate no comitê: só nele a etapa atual está "em curso". */
		emDebate: boolean;
		adotada: boolean;
		propostas: number;
		documentos: Doc[];
		/** O projeto e o working paper em debate da sala (`doTopico`). */
		projeto?: Doc;
		workingPaper?: Doc;
		mesa?: boolean;
		compacta?: boolean;
		/** A etapa da página aberta. */
		aqui?: Etapa;
	};
	let { sigla, topico, emDebate, adotada, propostas, documentos, projeto, workingPaper, mesa = false, compacta = false, aqui }: Props = $props();

	const doTopico = $derived(documentos.filter((d) => d.topico === topico));
	const atual = $derived(etapaAtual({ adotada, documentos: doTopico }));
	const ICONES = { agenda: ListOrdered, working_papers: FileText, projeto: ScrollText, acao: Gavel, resolucao: BadgeCheck };
	const quantos = (tipo: string) => doTopico.filter((d) => d.tipo === tipo).length;
	const contagem = $derived<Record<Etapa, string>>({
		agenda: adotada ? t('adotada') : propostas === 1 ? t('1 proposta') : t('{n} propostas', { n: propostas }),
		working_papers: quantos('working_paper') === 1 ? t('1 working paper') : t('{n} working papers', { n: quantos('working_paper') }),
		projeto: quantos('projeto') === 1 ? t('1 projeto') : t('{n} projetos', { n: quantos('projeto') }),
		acao: atual === 'acao' ? t('consenso ou voto') : '',
		resolucao: atual === 'encerrado' ? t('aprovada') : t('nenhuma ainda')
	});
	// Passo 106: no celular, uma linha ("2 de 5 · Working papers") que abre as cinco etapas.
	let aberta = $state(false);
	const passo = $derived(atual === 'encerrado' ? ETAPAS.length - 1 : ETAPAS.indexOf(atual));
	const resolucao = $derived(projeto?.status === 'aprovado' ? projeto : undefined);
	type Destino = { href: string; dica: string } | { falta: string };
	const destino = $derived<Record<Etapa, Destino>>({
		agenda: { href: `/comite/${sigla}/sessao/agenda?topico=${topico}`, dica: t('Abre a agenda do tópico, com os itens e as propostas.') },
		working_papers: workingPaper
			? { href: `/documento/${workingPaper.id}/sala`, dica: t('Abre o working paper em debate.') }
			: { falta: t('Os working papers aparecem quando a agenda é adotada: um por item.') },
		projeto: projeto
			? { href: `/documento/${projeto.id}/sala`, dica: t('Abre o projeto de resolução da sala.') }
			: { falta: t('O projeto aparece quando a mesa junta os working papers do tópico.') },
		// Aprovado o projeto, a fase de ação é o resultado da votação.
		acao: resolucao
			? { href: `/comite/${sigla}/votacoes`, dica: t('Abre os resultados das votações do comitê.') }
			: !projeto
				? { falta: t('Na fase de ação, o projeto do tópico vai a consenso ou a voto. Ainda não há projeto.') }
				: mesa
					? { href: `/comite/${sigla}/sessao/presidencia`, dica: t('Abre o painel, de onde se conduz a sessão.') }
					: { href: `/comite/${sigla}/sessao`, dica: t('Abre a sessão do comitê.') },
		// Passo 64: aprovado, o projeto é a resolução; a etapa leva ao texto dela.
		resolucao: resolucao
			? { href: `/documento/${resolucao.id}/sala`, dica: t('Abre o texto da resolução aprovada.') }
			: { falta: t('A resolução é o projeto do tópico depois de aprovado.') }
	});
</script>

<nav class={['trilha-topico', compacta && 'trilha-topico--compacta', aberta && 'trilha-topico--aberta']} aria-label={t('Ordem do tópico {n}', { n: topico })}>
	<button class="trilha-resumo" type="button" aria-expanded={aberta} onclick={() => (aberta = !aberta)} {@attach dica(t('As cinco etapas do tópico, da agenda à resolução.'))}>
		<span>{t('{n} de {total}', { n: passo + 1, total: ETAPAS.length })} · <strong>{ROTULO_ETAPA()[ETAPAS[passo]]}</strong></span>
		{#if emDebate && atual !== 'encerrado'}<span class="trilha-em-curso">{t('em curso')}</span>{/if}
		<ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} />
	</button>
	<ol>
		{#each ETAPAS as etapa (etapa)}
			{@const estado = estadoDaEtapa(etapa, atual)}
			{@const lugar = destino[etapa]}
			{@const Icone = estado === 'feita' ? Check : ICONES[etapa]}
			{@const corrente = aqui === etapa ? 'page' : estado === 'atual' ? 'step' : undefined}
			<li class={['trilha-etapa', `trilha-etapa--${estado}`, emDebate && estado === 'atual' && 'trilha-etapa--em-curso', aqui === etapa && 'trilha-etapa--aqui']}>
				{#snippet conteudo()}
					<Icone aria-hidden="true" size={16} strokeWidth={1.75} />
					<span>{ROTULO_ETAPA()[etapa]}</span>
					{#if emDebate && estado === 'atual'}<span class="trilha-em-curso">{t('em curso')}</span>{/if}
					<!-- A contagem só nas etapas feitas e na atual: nas futuras, "0 projetos" é ruído. -->
					{#if !compacta && estado !== 'depois' && contagem[etapa]}<span class="detalhe">{contagem[etapa]}</span>{/if}
				{/snippet}
				{#if 'href' in lugar}
					<a href={lugar.href} aria-current={corrente} {@attach dica(aqui === etapa ? t('Você está nesta etapa.') : lugar.dica)}>{@render conteudo()}</a>
				{:else}
					<button type="button" aria-current={corrente} {@attach dica(lugar.falta, true)}>{@render conteudo()}</button>
				{/if}
			</li>
		{/each}
	</ol>
	{#if !compacta}<p class="trilha-agora">{oQueFazer(atual, mesa)}</p>{/if}
</nav>
