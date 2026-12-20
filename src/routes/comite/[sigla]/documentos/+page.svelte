<script lang="ts">
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { abrirPrevia } from '#lib/ficha.svelte.ts';
	import { lerLidas, seloDaPublicacao } from '#lib/nao-lidas.ts';
	import { goto } from '$app/navigation';
	import { mensagemDeErro } from '#lib/acoes.svelte.ts';
	import { supabase } from '#lib/supabase.ts';
	import { formatarHora } from '#lib/cronograma.ts';
	import { nomeDoDocumento, STATUS_DOCUMENTO } from '#lib/formatacao.ts';
	import { STATUS_DPO } from '#lib/impressao.ts';
	import { doTopico } from '#lib/ordem.ts';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import GradeAtalhos, { type Atalho } from '#lib/ui/GradeAtalhos.svelte';
	import Modal from '#lib/ui/Modal.svelte';
	import { dica } from '#lib/dica.ts';
	import TrilhaDoTopico from '#lib/ui/TrilhaDoTopico.svelte';
	import Mail from '@lucide/svelte/icons/mail';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Users from '@lucide/svelte/icons/users';
	import type { PageProps } from './$types';

	// Passo 56: a aba Documentos pela ordem do tópico, sem rolar. Em cima, só o que espera a
	// pessoa ("Para você"); depois, cada tópico com a trilha e uma linha por etapa, que abre a
	// lista num modal; por fim, os DPOs e as cartas, uma linha cada.
	let { data }: PageProps = $props();

	const sigla = $derived(data.comite.sigla);
	type Documento = (typeof data.documentos)[number];
	const meusDpos = $derived(data.dpos.filter((d) => d.delegacao?.id === data.minha));
	// Passo 69: os documentos da sala que a delegação assinou, e os antigos dos blocos dela.
	const assinadoPorMim = (d: Documento) => !!data.minha && d.assinaturas.some((a) => a.delegacao?.id === data.minha);
	const seus = $derived(data.documentos.filter((d) => (!!d.bloco_id && data.meusBlocos.includes(d.bloco_id)) || (!d.bloco_id && assinadoPorMim(d))));
	// Passo 69: as respostas à crise, da sala; aberta enquanto a crise dura e o texto não vai à fase de ação.
	const respostas = $derived(data.documentos.filter((d) => d.tipo === 'resolucao_crise' && !d.bloco_id));
	const aberta = (d: Documento) => d.status === 'rascunho' && !!d.incidente && !d.incidente.encerrado_em;
	const paraAvaliar = $derived(
		// Passo 69: os documentos antigos dos blocos ficaram só para leitura; esperam a mesa só os da sala.
		data.ehMesa ? data.documentos.filter((d) => !d.bloco_id && d.status === 'enviado').length : 0
	);
	// O que espera a delegação: o DPO por fazer e a assinatura que falta (na resposta à crise aberta).
	const dposPorFazer = $derived(
		data.minha
			? data.comite.topicos
					.map((_, i) => ({ topico: i + 1, dpo: meusDpos.find((d) => d.topico === i + 1) }))
					.filter(({ dpo }) => dpo?.status !== 'enviado' && dpo?.status !== 'aprovado')
			: []
	);
	const semMinhaAssinatura = $derived(data.minha ? respostas.filter((d) => aberta(d) && !assinadoPorMim(d)) : []);
	const nadaParaVoce = $derived(!paraAvaliar && !dposPorFazer.length && !semMinhaAssinatura.length);
	// Passo 53: enviado, o DPO é do comitê.
	const dposVisiveis = $derived(data.dpos.filter((d) => d.status === 'enviado' || d.status === 'aprovado'));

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
	let modalAvaliar = $state<Modal>();
	let modalDpos = $state<Modal>();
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
	// Passo 63: os documentos da sala de cada tópico, à vista: o projeto primeiro, depois os
	// working papers na ordem dos itens da agenda.
	const salaDoTopico = (topico: number) =>
		data.documentos
			.filter((d) => !d.bloco_id && d.topico === topico && d.status !== 'rejeitado')
			.sort((a, b) => (a.tipo === 'projeto' ? -1 : b.tipo === 'projeto' ? 1 : (a.ponto_pauta?.ordem ?? 0) - (b.ponto_pauta?.ordem ?? 0)));
	function abrirLista(topico: number, etapa: Etapa) {
		lista = { topico, etapa };
		modalLista?.abrir();
	}

	// Passo 51: as ações da área em cartões, como na aba Comitê.
	const atalhos = $derived(
		[
			{ href: `/comite/${sigla}/dpo`, rotulo: t('DPO'), descricao: data.minha ? t('Enviar o seu DPO e ler os do comitê') : t('Ler os DPOs do comitê'), icone: ScrollText },
			{ href: `/comite/${sigla}/blocos`, rotulo: t('Blocos'), descricao: t('Formar blocos e escrever documentos'), icone: Users },
			{ href: `/comite/${sigla}/cartas`, rotulo: t('Cartas'), descricao: t('Ler e escrever cartas diplomáticas'), icone: Mail },
			data.minha ? { href: `/comite/${sigla}/caderno`, rotulo: t('Caderno'), descricao: t('Suas anotações sobre as outras delegações e o debate'), icone: NotebookPen } : null
		].filter((a): a is Atalho => !!a)
	);
</script>

{#snippet documento(d: Documento)}
	<li>
		<span>
			<button class="abre-ficha" type="button" onclick={() => abrirPrevia('documento', d.id)} {@attach dica(t('Uma prévia ao lado, sem sair desta tela.'))}>{nomeDoDocumento(d)}</button>
			<span class="detalhe">
				{d.bloco?.nome}
				{#if d.assinaturas.length}
					· <span class="bandeiras" aria-label={t('Signatários: {nomes}', { nomes: d.assinaturas.map((a) => a.delegacao?.nome).join(', ') })}
						>{#each d.assinaturas as a (a.delegacao?.id)}<Bandeira codigo={a.delegacao?.bandeira} />{/each}</span
					>
				{/if}
			</span>
		</span>
		{#if STATUS_DOCUMENTO[d.status]}<span class="selo {STATUS_DOCUMENTO[d.status].selo}">{STATUS_DOCUMENTO[d.status].rotulo}</span>{/if}
		{#if data.minha && d.assinaturas.some((a) => a.delegacao?.id === data.minha)}<span class="selo selo--ok">{t('assinado por você')}</span>{/if}
	</li>
{/snippet}

<svelte:head>
	<title>{tituloDaAba(t('Documentos'), sigla)}</title>
</svelte:head>

<p class="rotulo">{t('Comitê')} · {sigla}</p>
<h1>{t('Documentos')}</h1>

<GradeAtalhos nome={t('Atalhos de documentos')} {atalhos} />

<div class="cartoes">
	{#if data.ehMesa || data.minha}
		<section class={['cartao', !nadaParaVoce && 'cartao--destaque']} aria-labelledby="t-para-voce">
			<h2 id="t-para-voce">{t('Para você')}</h2>
			<ul class="lista lista--compacta">
				{#if paraAvaliar}
					<li>
						<span>{paraAvaliar === 1 ? t('1 documento espera a avaliação da mesa') : t('{n} documentos esperam a avaliação da mesa', { n: paraAvaliar })}</span>
						<button
							class="botao botao--pequeno"
							type="button"
							{@attach dica(t('Os documentos que as delegações enviaram e esperam a decisão da mesa.'))}
							onclick={() => modalAvaliar?.abrir()}>{t('Ler e avaliar')}</button>
					</li>
				{/if}
				{#if dposPorFazer.length}
					<li>
						<span>{t('Seu DPO')} <span class="suave">· {t('Tópico')} {dposPorFazer.map((d) => d.topico).join(', ')}</span></span>
						<a class="botao botao--secundario botao--pequeno" href={`/comite/${sigla}/dpo`} {@attach dica(t('Enviar ou trocar o PDF do DPO da sua delegação.'))}>{t('Abrir')}</a>
					</li>
				{/if}
				{#if semMinhaAssinatura.length === 1}
					<li>
						<span>{nomeDoDocumento(semMinhaAssinatura[0])} <span class="detalhe">{t('falta a assinatura da sua delegação')}</span></span>
						<a
							class="botao botao--secundario botao--pequeno"
							href={`/documento/${semMinhaAssinatura[0].id}/sala`}
							{@attach dica(t('O documento que espera a assinatura da sua delegação.'))}>{t('Abrir')}</a>
					</li>
				{:else if semMinhaAssinatura.length}
					<!-- Uma linha só, para não rolar: a lista abre num modal. -->
					<li>
						<span>{t('{n} documentos sem a sua assinatura', { n: semMinhaAssinatura.length })}</span>
						<button class="botao botao--secundario botao--pequeno" type="button" {@attach dica(t('As respostas à crise do comitê, cada uma com o seu prazo.'))} onclick={() => modalRespostas?.abrir()}
							>{t('Abrir')}</button
						>
					</li>
				{/if}
				{#if nadaParaVoce}<li class="suave">{t('Nada esperando você agora.')}</li>{/if}
			</ul>
		</section>
	{/if}

	<section class="cartao no-evento" aria-label={t('Seus documentos, DPOs e cartas')}>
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
						<span class="selo {STATUS_DOCUMENTO[ultima.status].selo}">{STATUS_DOCUMENTO[ultima.status].rotulo}</span>
					</p>
				</div>
				<button
					class="botao botao--secundario botao--pequeno"
					type="button"
					{@attach dica(t('As respostas à crise do comitê, cada uma com o seu prazo.'))}
					onclick={() => modalRespostas?.abrir()}>{t('Ver todas')}</button>
			</article>
		{/if}
		<article class="linha-evento" aria-labelledby="t-dpos">
			<h3 id="t-dpos">{t('DPOs')} <span class="selo">{t('{n} de {total}', { n: dposVisiveis.length, total: data.totalDelegacoes })}</span></h3>
			<div class="linha-evento-resumo"></div>
			<button
				class="botao botao--secundario botao--pequeno"
				type="button"
				{@attach dica(t('Os DPOs que as delegações já enviaram.'))}
				onclick={() => modalDpos?.abrir()}>{t('Ver todos')}</button>
		</article>
		<article class="linha-evento" aria-labelledby="t-cartas">
			<h3 id="t-cartas">{t('Cartas')} <span class="selo">{data.cartas.length}</span></h3>
			<div class="linha-evento-resumo">
				{#if data.cartas[0]}
					<p class="linha-evento-texto">
						<button class="abre-ficha" type="button" onclick={() => abrirPrevia('carta', data.cartas[0].id)} {@attach dica(t('Uma prévia ao lado, sem sair desta tela.'))}>{data.cartas[0].titulo}</button>
						<span class="detalhe">{data.cartas[0].remetente?.nome}</span>
					</p>
				{:else}
					<p class="suave">{t('Nenhuma carta ainda.')}</p>
				{/if}
			</div>
			<a class="botao botao--secundario botao--pequeno" href={`/comite/${sigla}/cartas`} {@attach dica(t('A tela das cartas, para ler e escrever.'))}>{t('Ver todas')}</a>
		</article>
	</section>

	{#each data.comite.topicos as titulo, i (titulo)}
		{@const topico = i + 1}
		{@const resumo = doTopico(data.ordem, topico)}
		{@const daSala = salaDoTopico(topico)}
		{@const wps = daSala.filter((d) => d.tipo === 'working_paper')}
		<article class="cartao" aria-labelledby={`t-topico-${topico}`}>
			<h2 id={`t-topico-${topico}`}>{t('Tópico {n}', { n: topico })} <span class="detalhe">{titulo}</span></h2>
			<!-- Cada etapa da trilha abre a lista dela; a agenda leva à aba Agenda. -->
			<TrilhaDoTopico {sigla} mesa={data.ehMesa} {...resumo} onetapa={(etapa) => {
					// Passo 63: com documentos da sala, a etapa leva direto a eles (a tela de cada um tem
					// as abas dos outros); sem eles, abre a lista num modal.
					const daSalaNaEtapa =
						etapa === 'working_papers' ? wps[0] : etapa === 'projeto' || etapa === 'acao' ? daSala.find((d) => d.tipo === 'projeto') : undefined;
					if (daSalaNaEtapa) void goto(`/documento/${daSalaNaEtapa.id}/sala`);
					else abrirLista(topico, etapa === 'working_papers' ? 'working_paper' : etapa === 'acao' ? 'projeto' : etapa);
				}} />
		</article>
	{/each}

</div>

<Modal bind:this={modalLista} nome={lista ? `${ROTULO()[lista.etapa]} · ${t('Tópico {n}', { n: lista.topico })}` : ''} classe="modal-acao">
	{#if lista}
		<h3>{ROTULO()[lista.etapa]} · {t('Tópico {n}', { n: lista.topico })}</h3>
		<ul class="lista">
			{#each daEtapa(lista.topico, lista.etapa) as d (d.id)}{@render documento(d)}{:else}<li class="suave">{t('Nada nesta etapa ainda.')}</li>{/each}
		</ul>
	{/if}
	<form method="dialog" class="acoes"><button class="botao botao--secundario">{t('Fechar')}</button></form>
</Modal>

<Modal bind:this={modalAvaliar} nome={t('Para avaliar')} classe="modal-acao">
	<h3>{t('Para avaliar')}</h3>
	<ul class="lista">
		{#each data.documentos.filter((d) => !d.bloco_id && d.status === 'enviado') as d (d.id)}
			<li>
				<span>{nomeDoDocumento(d)} <span class="detalhe">{d.bloco?.nome}</span></span>
				<a
					class="botao botao--secundario botao--pequeno"
					href={`/documento/${d.id}`}
					{@attach dica(t('O documento inteiro, com as decisões da mesa.'))}>{t('Ler e avaliar')}</a
				>
			</li>
		{/each}
	</ul>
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
				<span>
					<a href={`/documento/${d.id}/sala`}>{d.titulo}</a>
					{#if aberta(d)}<span class="detalhe">{t('aberta a propostas')}</span>{/if}
				</span>
				<span class="selo {STATUS_DOCUMENTO[d.status].selo}">{STATUS_DOCUMENTO[d.status].rotulo}</span>
				{#if assinadoPorMim(d)}<span class="selo selo--ok">{t('assinado por você')}</span>{/if}
			</li>
		{/each}
	</ul>
	<form method="dialog" class="acoes"><button class="botao botao--secundario">{t('Fechar')}</button></form>
</Modal>

<Modal bind:this={modalDpos} nome={t('DPOs')} classe="modal-acao">
	<h3>{t('DPOs')}</h3>
	<ul class="lista">
		{#each dposVisiveis as dpo (dpo.id)}
			<li>
				<span><NomeDelegacao {sigla} delegacao={dpo.delegacao} /> · {t('Tópico')} {dpo.topico} <span class="selo {STATUS_DPO[dpo.status].selo}">{STATUS_DPO[dpo.status].rotulo}</span></span>
				<button
					class="botao botao--secundario botao--pequeno"
					type="button"
					aria-label={`${t('Ler')}: ${t('DPO de {delegacao}', { delegacao: dpo.delegacao?.nome ?? '' })}, ${t('Tópico')} ${dpo.topico}`}
					{@attach dica(t('Uma prévia ao lado, sem sair desta tela.'))}
					onclick={() => abrirPrevia('dpo', dpo.id)}>{t('Ler')}</button
				>
			</li>
		{:else}
			<li class="suave">{t('Nenhum DPO enviado ainda.')}</li>
		{/each}
	</ul>
	<form method="dialog" class="acoes"><button class="botao botao--secundario">{t('Fechar')}</button></form>
</Modal>
