<script lang="ts">
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { lerLidas, seloDaPublicacao } from '#lib/nao-lidas.ts';
	import { goto } from '$app/navigation';
	import { mensagemDeErro } from '#lib/acoes.svelte.ts';
	import { supabase } from '#lib/supabase.ts';
	import { formatarHora } from '#lib/cronograma.ts';
	import { nomeDoDocumento, situacaoDoDocumento } from '#lib/formatacao.ts';
	import { doTopico, textoEmDebate } from '#lib/ordem.ts';
	import { pendenciasDaDelegacao, pendenciasDaMesa } from '#lib/pendencias.ts';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import GradeAtalhos, { type Atalho } from '#lib/ui/GradeAtalhos.svelte';
	import Modal from '#lib/ui/Modal.svelte';
	import Pendencias from '#lib/ui/Pendencias.svelte';
	import { dica } from '#lib/dica.ts';
	import TrilhaDoTopico from '#lib/ui/TrilhaDoTopico.svelte';
	import Mail from '@lucide/svelte/icons/mail';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Users from '@lucide/svelte/icons/users';
	import type { PageProps } from './$types';

	// Passo 81: primeiro o que espera a pessoa ("Para você"), depois os tópicos (o que está em
	// debate na frente), cada um com a trilha; por fim, o da mesa, os assinados e os atalhos.
	let { data }: PageProps = $props();

	const sigla = $derived(data.comite.sigla);
	type Documento = (typeof data.documentos)[number];
	const meusDpos = $derived(data.dpos.filter((d) => d.delegacao?.id === data.minha));
	// Passo 69: os documentos da sala que a delegação assinou, e os antigos dos blocos dela.
	const assinadoPorMim = (d: Documento) => !!data.minha && d.assinaturas.some((a) => a.delegacao?.id === data.minha);
	const seus = $derived(data.documentos.filter((d) => (!!d.bloco_id && data.meusBlocos.includes(d.bloco_id)) || (!d.bloco_id && assinadoPorMim(d))));
	// Passo 69: as respostas à crise, da sala; aberta enquanto a crise dura e o texto não vai à fase de ação.
	const respostas = $derived(data.documentos.filter((d) => d.tipo === 'resolucao_crise' && !d.bloco_id));
	// Passo 90: a mesma conta do "Precisa de você" da Agora.
	const paraVoce = $derived([
		...(data.ehMesa ? pendenciasDaMesa(data.documentos, data.assinaturasMin) : []),
		...(data.minha
			? pendenciasDaDelegacao({
					sigla,
					delegacao: { id: data.minha, situacao: data.situacao },
					topicos: data.comite.topicos.length,
					dpos: meusDpos,
					documentos: data.documentos,
					propostas: data.propostas,
					restrita: data.comite.tecnologia_restrita && data.sessaoAberta,
					emDebate: textoEmDebate(data.ordem, data.topicoAtual)?.id
				})
			: [])
	]);
	// Passo 53: enviado, o DPO é do comitê. Passo 81: um por delegação e por tópico.
	const dposEnviados = $derived(data.dpos.filter((d) => d.status === 'enviado' || d.status === 'aprovado').length);
	const topicos = $derived(
		data.comite.topicos.map((titulo, i) => ({ titulo, topico: i + 1 })).sort((a, b) => Number(b.topico === data.topicoAtual) - Number(a.topico === data.topicoAtual))
	);

	// As listas de cada etapa, por tópico, num modal.
	type Etapa = 'working_paper' | 'projeto' | 'resolucao';
	const ROTULO = (): Record<Etapa, string> => ({ working_paper: t('Working papers'), projeto: t('Projetos'), resolucao: t('Resoluções') });
	const daEtapa = (topico: number, etapa: Etapa) =>
		data.documentos.filter(
			(d) =>
				d.topico === topico &&
				(etapa === 'resolucao' ? d.tipo === 'projeto' && d.status === 'aprovado' : d.tipo === etapa && !(etapa === 'projeto' && d.status === 'aprovado'))
		);
	let lista = $state<{ topico: number; etapa: Etapa } | null>(null);
	let modalLista = $state<Modal>();
	let modalSeus = $state<Modal>();
	let modalRespostas = $state<Modal>();
	// Passo 58: os documentos da mesa, com "Novo" e "Alterado" pela publicação lida no aparelho.
	let modalDaMesa = $state<Modal>();
	const lidas = $derived(lerLidas(data.comite.id));
	const SELO = (): Record<string, string> => ({ novo: t('Novo'), alterado: t('Alterado') });
	const seloDaMesa = (d: (typeof data.daMesa)[number]) => (d.versao ? seloDaPublicacao(lidas, d.id, d.versao) : null);
	let tituloNovo = $state('');
	let erroNovo = $state('');
	async function criarDaMesa(evento: SubmitEvent) {
		evento.preventDefault();
		const { data: id, error } = await supabase.rpc('criar_documento_mesa', { p_comite: data.comite.id, p_titulo: tituloNovo.trim() });
		if (error) erroNovo = mensagemDeErro(error);
		else await goto(`/comite/${sigla}/documentos/mesa/${id}`);
	}
	function abrirLista(topico: number, etapa: Etapa) {
		lista = { topico, etapa };
		modalLista?.abrir();
	}

	// Passo 51: as ações da área em cartões, como na aba Comitê.
	const atalhos = $derived<Atalho[]>([
		{ href: `/comite/${sigla}/dpo`, rotulo: t('DPO'), conta: t('{n} de {total}', { n: dposEnviados, total: data.totalDelegacoes * data.comite.topicos.length }), descricao: data.minha ? t('Enviar o seu DPO e ler os do comitê') : t('Ler os DPOs do comitê'), icone: ScrollText },
		{ href: `/comite/${sigla}/blocos`, rotulo: t('Blocos'), conta: data.contas.blocos, descricao: t('Negociar em grupo e escolher quem propõe por ele'), icone: Users },
		{ href: `/comite/${sigla}/cartas`, rotulo: t('Cartas'), conta: data.contas.cartas, descricao: t('Ler e escrever cartas diplomáticas'), icone: Mail },
		...(data.minha ? [{ href: `/comite/${sigla}/caderno`, rotulo: t('Caderno'), conta: data.contas.caderno, descricao: t('Suas anotações sobre as outras delegações e o debate'), icone: NotebookPen }] : [])
	]);
</script>

{#snippet situacao(d: Documento)}
	{@const s = situacaoDoDocumento(d)}
	<span class="selo {s.selo}">{s.rotulo}</span>
{/snippet}

{#snippet documento(d: Documento)}
	<li>
		<span>
			<a href={d.bloco_id ? `/documento/${d.id}` : `/documento/${d.id}/sala`}>{nomeDoDocumento(d)}</a>
			<span class="detalhe">
				{d.bloco?.nome}
				{#if d.assinaturas.length}
					· <span class="bandeiras" aria-label={t('Signatários: {nomes}', { nomes: d.assinaturas.map((a) => a.delegacao?.nome).join(', ') })}
						>{#each d.assinaturas as a (a.delegacao?.id)}<Bandeira codigo={a.delegacao?.bandeira} />{/each}</span
					>
				{/if}
			</span>
		</span>
		{@render situacao(d)}
		{#if data.minha && d.assinaturas.some((a) => a.delegacao?.id === data.minha)}<span class="selo selo--ok">{t('assinado por você')}</span>{/if}
	</li>
{/snippet}

<svelte:head>
	<title>{tituloDaAba(t('Documentos'), sigla)}</title>
</svelte:head>

<p class="rotulo">{t('Comitê')} · {sigla}</p>
<h1>{t('Documentos')}</h1>

<div class="cartoes">
	{#if data.ehMesa || data.minha}
		<section class={['cartao', paraVoce.length && 'cartao--destaque']} aria-labelledby="t-para-voce">
			<h2 id="t-para-voce">{t('Para você')}</h2>
			<ul class="lista lista--compacta">
				<Pendencias itens={paraVoce} />
				{#if !paraVoce.length}<li class="suave">{t('Nada esperando você agora.')}</li>{/if}
			</ul>
		</section>
	{/if}

	{#each topicos as { titulo, topico } (topico)}
		{@const resumo = doTopico(data.ordem, topico)}
		<article class="cartao" aria-labelledby={`t-topico-${topico}`}>
			<h2 id={`t-topico-${topico}`}>{t('Tópico {n}', { n: topico })} <span class="detalhe">{titulo}</span>{#if topico === data.topicoAtual}{' '}<span class="selo selo--info">{t('em debate')}</span>{/if}</h2>
			<!-- Cada etapa da trilha abre a lista dela; a agenda leva à aba Agenda. -->
			<TrilhaDoTopico {sigla} mesa={data.ehMesa} {...resumo} onetapa={(etapa) => {
					// Passo 63: com documentos da sala, a etapa leva direto a eles (a tela de cada um tem
					// as abas dos outros); sem eles, abre a lista num modal.
					const daSalaNaEtapa =
						etapa === 'working_papers' ? resumo.workingPaper : resumo.projeto && (etapa !== 'resolucao' || resumo.projeto.status === 'aprovado') ? resumo.projeto : undefined;
					if (daSalaNaEtapa) void goto(`/documento/${daSalaNaEtapa.id}/sala`);
					else abrirLista(topico, etapa === 'working_papers' ? 'working_paper' : etapa === 'acao' ? 'projeto' : etapa);
				}} />
		</article>
	{/each}

	{#if data.ehMesa || data.minha || data.daMesa.length || respostas.length}
		<section class="cartao no-evento" aria-label={t('Da mesa e assinados')}>
			{#if data.ehMesa || data.daMesa.length}
				{@const primeiro = data.daMesa[0]}
				<article class="linha-evento" aria-labelledby="t-da-mesa">
					<h3 id="t-da-mesa">{t('Da mesa')} <span class="selo">{data.daMesa.length}</span></h3>
					<div class="linha-evento-resumo">
						{#if primeiro}
							<p class="linha-evento-texto">
								<a href={`/comite/${sigla}/documentos/mesa/${primeiro.id}`}>{primeiro.titulo}</a>
								{@render seloMesa(primeiro)}
							</p>
						{:else}
							<p class="suave">{t('Nada publicado pela mesa ainda.')}</p>
						{/if}
					</div>
					<button
						class="botao botao--secundario botao--pequeno"
						type="button"
						{@attach dica(t('Tudo o que a mesa publicou para o comitê.'))}
						onclick={() => modalDaMesa?.abrir()}>{t('Ver todos')}</button>
				</article>
			{/if}
			<!-- Passo 61: o que é do bloco não some ao assinar: uma linha fixa, que abre a lista. -->
			{#if data.minha}
				<article class="linha-evento" aria-labelledby="t-seus">
					<h3 id="t-seus">{t('Seus documentos')} <span class="selo">{seus.length}</span></h3>
					<div class="linha-evento-resumo">
						<p class="suave">{t('os que a sua delegação assinou')}</p>
					</div>
					<button
						class="botao botao--secundario botao--pequeno"
						type="button"
						{@attach dica(t('Os documentos da sala que a sua delegação assinou, e os antigos do seu bloco.'))}
						onclick={() => modalSeus?.abrir()}>{t('Ver todos')}</button>
				</article>
			{/if}
			<!-- Passo 69: a resposta à crise é da sala, como o working paper; a mais nova à vista. -->
			{#if respostas.length}
				{@const ultima = respostas[0]}
				<article class="linha-evento" aria-labelledby="t-respostas">
					<h3 id="t-respostas">{t('Resposta à crise')} <span class="selo">{respostas.length}</span></h3>
					<div class="linha-evento-resumo">
						<p class="linha-evento-texto">
							<a href={`/documento/${ultima.id}/sala`}>{ultima.titulo}</a>
							{@render situacao(ultima)}
						</p>
					</div>
					<button
						class="botao botao--secundario botao--pequeno"
						type="button"
						{@attach dica(t('As respostas à crise do comitê, cada uma com o seu prazo.'))}
						onclick={() => modalRespostas?.abrir()}>{t('Ver todas')}</button>
				</article>
			{/if}
		</section>
	{/if}
</div>

<GradeAtalhos nome={t('Atalhos de documentos')} {atalhos} />

<Modal bind:this={modalLista} nome={lista ? `${ROTULO()[lista.etapa]} · ${t('Tópico {n}', { n: lista.topico })}` : ''} classe="modal-acao">
	{#if lista}
		<h3>{ROTULO()[lista.etapa]} · {t('Tópico {n}', { n: lista.topico })}</h3>
		<ul class="lista">
			{#each daEtapa(lista.topico, lista.etapa) as d (d.id)}{@render documento(d)}{:else}<li class="suave">{t('Nada nesta etapa ainda.')}</li>{/each}
		</ul>
	{/if}
	<form method="dialog" class="acoes"><button class="botao botao--secundario">{t('Fechar')}</button></form>
</Modal>

{#snippet seloMesa(d: (typeof data.daMesa)[number])}
	{#if !d.versao}<span class="selo">{t('rascunho')}</span>{:else if seloDaMesa(d)}<span class="selo selo--info">{SELO()[seloDaMesa(d)!]}</span>{/if}
	{#if d.fixado}<span class="detalhe">{t('fixado')}</span>{/if}
{/snippet}

<Modal bind:this={modalDaMesa} nome={t('Da mesa')} classe="modal-acao">
	<h3>{t('Da mesa')}</h3>
	<ul class="lista">
		{#each data.daMesa as d (d.id)}
			<li>
				<span><a href={`/comite/${sigla}/documentos/mesa/${d.id}`}>{d.titulo}</a> {@render seloMesa(d)}</span>
				{#if d.publicado_em}<span class="detalhe">{t('Atualizado às {hora}', { hora: formatarHora(d.publicado_em) })}</span>{/if}
			</li>
		{:else}
			<li class="suave">{t('Nada publicado pela mesa ainda.')}</li>
		{/each}
	</ul>
	{#if data.ehMesa}
		<form class="formulario" aria-label={t('Novo documento da mesa')} onsubmit={criarDaMesa}>
			<label class="campo">{t('Novo documento da mesa')} <input required maxlength="200" placeholder={t('Título')} bind:value={tituloNovo} /></label>
			{#if erroNovo}<p class="erro">{erroNovo}</p>{/if}
			<button class="botao" {@attach dica(t('Abre o editor do novo documento, ainda como rascunho.'))}>{t('Criar e escrever')}</button>
		</form>
	{/if}
	<form method="dialog" class="acoes"><button class="botao botao--secundario">{t('Fechar')}</button></form>
</Modal>

<Modal bind:this={modalSeus} nome={t('Seus documentos')} classe="modal-acao">
	<h3>{t('Seus documentos')}</h3>
	<ul class="lista">
		{#each seus as d (d.id)}
			{@render documento(d)}
		{:else}
			<li class="suave">{t('Sua delegação ainda não assinou nenhum documento.')}</li>
		{/each}
	</ul>
	<form method="dialog" class="acoes"><button class="botao botao--secundario">{t('Fechar')}</button></form>
</Modal>

<Modal bind:this={modalRespostas} nome={t('Resposta à crise')} classe="modal-acao">
	<h3>{t('Resposta à crise')}</h3>
	<ul class="lista">
		{#each respostas as d (d.id)}
			<li>
				<a href={`/documento/${d.id}/sala`}>{d.titulo}</a>
				{@render situacao(d)}
				{#if assinadoPorMim(d)}<span class="selo selo--ok">{t('assinado por você')}</span>{/if}
			</li>
		{/each}
	</ul>
	<form method="dialog" class="acoes"><button class="botao botao--secundario">{t('Fechar')}</button></form>
</Modal>
