<script lang="ts">
	import Users from '@lucide/svelte/icons/users';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Signature from '@lucide/svelte/icons/signature';
	import Send from '@lucide/svelte/icons/send';
	import Gavel from '@lucide/svelte/icons/gavel';
	import Eye from '@lucide/svelte/icons/eye';
	import Eraser from '@lucide/svelte/icons/eraser';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	// A sessão ao vivo. Passo 78: o palco e as duas ações da delegação ficam em MinhaSessao (a mesma
	// da Agora); aqui, em volta dele, quem preside e o momento, e embaixo os pedidos, as votações e
	// os blocos, recolhidos com o mais recente à vista.
	import RascunhoGuardado from '#lib/ui/RascunhoGuardado.svelte';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { contador } from '#lib/contador.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { ehDaMesa } from '#lib/papeis.ts';
	import { page } from '$app/state';
	import {
		bureauPreside,
		descreverPonto,
		ehPonto,
		FORMAS,
		PARA_QUE_SERVE_PONTO,
		PONTOS,
		pontosEmOrdem,
		situacaoDoPonto,
		type TipoPonto
	} from '#lib/sessao.ts';
	import { Acoes } from '#lib/acoes.svelte.ts';
	import { supabase } from '#lib/supabase.ts';
	import { dica } from '#lib/dica.ts';
	import AoVivo from '#lib/ui/AoVivo.svelte';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import { manterTelaAcesa } from '#lib/aparelho.ts';
	import { guardarRascunho, lerRascunho } from '#lib/rascunho.ts';
	import { onMount, untrack } from 'svelte';
	import ListaVotos from '#lib/ui/ListaVotos.svelte';
	import Modal from '#lib/ui/Modal.svelte';
	import FichaVotacao from '#lib/ui/FichaVotacao.svelte';
	import FichaPonto from '#lib/ui/FichaPonto.svelte';
	import { adiadas, adiar, desfazer } from '#lib/desfazer.svelte.ts';
	import Contagem from '#lib/ui/Contagem.svelte';
	import AlertaCrise from '#lib/ui/AlertaCrise.svelte';
	import { semVoz } from '#lib/crise.ts';
	import NotaRapida from '#lib/ui/NotaRapida.svelte';
	import { assinaturasDesconfianca, FASES, textoResultado } from '#lib/votacao.ts';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import { TABELAS_SESSAO } from '#lib/tempo-real.ts';
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import ListOrdered from '@lucide/svelte/icons/list-ordered';
	import Presentation from '@lucide/svelte/icons/presentation';
	import Siren from '@lucide/svelte/icons/siren';
	import Vote from '@lucide/svelte/icons/vote';
	import MinhaSessao from '#lib/ui/MinhaSessao.svelte';
	import QuemPreside from '#lib/ui/QuemPreside.svelte';
	import OrdemDaPresidencia from '#lib/ui/OrdemDaPresidencia.svelte';
	import LinhaDoComite from '#lib/ui/LinhaDoComite.svelte';
	import TextoEmDebate from '#lib/ui/TextoEmDebate.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let diferenca = $state(0);
	const tela = new Acoes('app:sessao-ao-vivo');
	const { executar } = tela;
	let tipoPonto = $state<TipoPonto>('ponto_duvida');
	let detalhe = $state(lerRascunho(`ponto:${untrack(() => data.comite.sigla)}`));
	let topico = $state(1);
	let minutos = $state(10);

	// Passo 31: a mesa que assumiu uma delegação age como ela nesta tela.
	const representada = $derived(data.representacoes.find((r) => r.pessoa_id === data.usuario?.id)?.delegacao ?? null);
	const eu = $derived(
		data.participacoes.find((p) => p.comite_id === data.comite.id && p.papel === 'delegado') ??
			(representada
				? { delegacao_id: representada.id, delegacao_nome: representada.nome, delegacao_bandeira: representada.bandeira }
				: undefined)
	);
	const ehMesa = $derived(ehDaMesa(data.participacoes, data.comite.id));
	const sessao = $derived(data.estado?.sessao);
	const pontos = $derived(sessao?.pontos ?? []);
	const meusPontos = $derived(pontos.filter((p) => p.delegacao?.id === eu?.delegacao_id));
	const tiposEmOrdem = $derived(pontosEmOrdem(data.fase, data.estado?.etapa_plenaria, data.salaFechada));
	// Passo 67: no modal, os pontos e as moções em grupos, cada um com a frase de quando usar.
	const gruposDePonto = $derived(
		[
			{ titulo: t('Pontos'), tipos: tiposEmOrdem.filter(ehPonto) },
			{ titulo: t('Moções'), tipos: tiposEmOrdem.filter((x) => !ehPonto(x)) }
		].filter((g) => g.tipos.length)
	);
	const presentes = $derived(new Set((sessao?.presenca ?? []).map((p) => p.delegacao_id)));
	let agora = $state(Date.now());
	$effect(() => {
		const relogio = setInterval(() => (agora = Date.now()), 1000);
		return () => clearInterval(relogio);
	});
	// Passo 35: a delegação atingida pela crise fica sem voz.
	const impedida = $derived(semVoz(data.incidentes, eu?.delegacao_id, agora + diferenca));

	// Passo 38: a tela fica acesa, e o rascunho do ponto, guardado.
	$effect(manterTelaAcesa);
	$effect(() => guardarRascunho(`ponto:${data.comite.sigla}`, detalhe));
	// Passo 51: o ponto ou moção abre no modal, com o foco já no tipo.
	// Passo 59: a Agora leva direto ao ponto ou moção (?ponto). Só ao entrar na tela: num $effect,
	// cada evento ao vivo reabria o modal já fechado.
	onMount(() => {
		if (page.url.searchParams.has('ponto')) irAoPonto();
	});
	function irAoPonto() {
		modalPonto?.abrir();
		document.querySelector<HTMLInputElement>('input[name="tipo-ponto"]:checked')?.focus();
	}
	// Passo 47: as fichas da votação e do ponto, abertas pelo nome, sem mudar a URL.
	let verVotacao = $state(false);
	let pontoVisto = $state<string | null>(null);
	let modalPonto = $state<Modal>();
	const pontoDaFicha = $derived(data.estado?.sessao?.pontos.find((p) => p.id === pontoVisto));
	// Tecnologia restrita: durante a sessão, a mesa opera o app; o delegado acompanha.
	const restrita = $derived(!!data.comite.tecnologia_restrita && !!data.estado);
	const desconfiancas = $derived(
		(data.estado?.sessao?.pontos ?? []).filter((p) => p.tipo === 'voto_desconfianca' && p.status === 'aberto')
	);
	// No celular, os blocos começam recolhidos; no notebook, há lugar para eles ao lado.
	const largo = matchMedia('(min-width: 1024px)').matches;
	const ultimoPonto = $derived(meusPontos.at(-1));
	// Um pedido à espera abre a lista; a resposta não a fecha enquanto a pessoa lê.
	const pontoEspera = $derived(meusPontos.some((p) => p.status === 'aberto'));
	let pontosAbertos = $state(false);
	$effect(() => {
		if (pontoEspera) pontosAbertos = true;
	});
	const seloDoPonto = (p: { status: string }) => (p.status === 'aceito' ? 'selo--ok' : p.status === 'recusado' ? 'selo--erro' : 'selo--info');

	// Se o tipo escolhido sai de ordem (a fase mudou), volta ao ponto de dúvida.
	$effect(() => {
		if (!tiposEmOrdem.includes(tipoPonto)) tipoPonto = 'ponto_duvida';
	});

	async function enviarPonto(evento: SubmitEvent) {
		evento.preventDefault();
		const ok = await executar(
			supabase.rpc('enviar_ponto', {
				p_comite: data.comite.id,
				p_tipo: tipoPonto,
				p_detalhe: detalhe,
				p_topico: tipoPonto === 'topico_no_topo' ? topico : undefined,
				p_minutos: tipoPonto === 'informal_informal' ? minutos : undefined
			}),
			t('{pedido}: enviado à mesa.', { pedido: PONTOS[tipoPonto] })
		);
		if (ok) {
			detalhe = '';
			modalPonto?.fechar();
		}
	}
</script>

<svelte:head>
	<title>{tituloDaAba(t('Sessão'), data.comite.sigla)}</title>
</svelte:head>

<div class="sessao-topo">
	<p class="rotulo">
		{t('Comitê')} · {data.comite.sigla}{data.estado ? ` · ${FASES[data.fase]}` : ''}{#if data.estado}<span class="so-largo">{` · ${FORMAS[data.estado.forma]}`}</span>{/if}
		<AoVivo comiteId={data.comite.id} tabelas={[...TABELAS_SESSAO, 'bloco', 'bloco_membro']} bind:diferenca />
	</p>
	<h1>{sessao ? t('Sessão {n}', { n: sessao.numero }) : t('Sessão')}</h1>

	<!-- Passo 43: só o que é da sessão, no topo (documentos e mensagens estão no menu). -->
	<nav class="nesta-sessao" aria-label={t('Telas da sessão')}>
		{#if data.podePresidir}
			<a class="botao" href={`/comite/${data.comite.sigla}/sessao/presidencia`} {@attach dica(t('Dar a palavra, decidir pontos e moções e conduzir as votações.'))}
				><Gavel aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Painel')}</a
			>
		{/if}
		<!-- Passo 51: botões com ícone, não links soltos. Passo 62 (lote 6): à vista, só o principal de
			 cada papel; o resto em "Mais opções". -->
		{#if ehMesa}<a
				class="botao botao--secundario botao--pequeno"
				href={`/comite/${data.comite.sigla}/sessao/chamada`}
				{@attach dica(t('Confirmar as chegadas e ver a ordem da presidência.'))}
				><ClipboardCheck aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Chamada e rodízio')}</a
			>{/if}
		<details class="mais-opcoes">
			<summary class="botao botao--secundario botao--pequeno" {@attach dica(t('Outras telas da sessão, como a agenda, as votações e o telão.'))}><Ellipsis aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Mais opções')}</summary>
			<div class="mais-opcoes-corpo">
				<a class="botao botao--secundario botao--pequeno" href={`/comite/${data.comite.sigla}/sessao/agenda`} {@attach dica(t('Os itens do tópico e as propostas.'))}
					><ListOrdered aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Agenda')}</a
				>
				<a class="botao botao--secundario botao--pequeno" href={`/comite/${data.comite.sigla}/votacoes`} {@attach dica(t('Os resultados das votações do comitê.'))}
					><Vote aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Votações')}</a
				>
				<OrdemDaPresidencia
					comite={data.comite}
					preside={sessao && !bureauPreside(data.fase, data.estado?.mesa_assumiu, sessao.presidencia?.id) ? sessao.presidencia?.id : null}
				/>
				{#if data.comite.crise_ligada && eu}<a
						class="botao botao--secundario botao--pequeno"
						href={`/comite/${data.comite.sigla}/crise`}
						{@attach dica(t('Mandar notas de crise à mesa e ler as respostas.'))}
						><Siren aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Notas de crise')}</a
					>{/if}
				<a class="botao botao--secundario botao--pequeno" href={`/telao/${data.comite.sigla}`} {@attach dica(t('A tela do projetor, para a sala.'))}
					><Presentation aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Telão')}</a
				>
			</div>
		</details>
		<!-- Passo 46: anotar sem sair da sessão. Passo 54: na barra, não no meio dos cartões. -->
		{#if eu && data.estado && !restrita && !representada}
			<NotaRapida comite={data.comite} estado={data.estado} onresultado={(r) => Object.assign(tela, r)} />
		{/if}
	</nav>
</div>

{#if !data.estado || !sessao}
	<p class="suave">{t('Nenhuma sessão aberta. A mesa abre a sessão.')}</p>
{:else}
	<!-- Quem preside e o momento do comitê. Para a delegação, uma linha cada: o caminho inteiro
	     (passo 61) abre num clique. A mesa e a press o veem aberto. -->
	<div class="sessao-contexto">
		<QuemPreside
			fase={data.fase}
			mesaAssumiu={data.estado.mesa_assumiu}
			motivo={data.estado.motivo_mesa}
			presidencia={sessao.presidencia}
			minhaDelegacao={eu?.delegacao_id}
			sigla={data.comite.sigla}
		/>
		<LinhaDoComite
			recolhida={!!eu}
			sigla={data.comite.sigla}
			estado={{ fase: data.fase, etapa_plenaria: data.estado.etapa_plenaria, topico_atual: data.estado.topico_atual }}
			papel={ehMesa ? 'mesa' : eu ? 'delegacao' : 'outro'}
			ordem={data.ordem}
			topicos={data.comite.topicos}
		/>
		{#if data.texto}<TextoEmDebate texto={data.texto} />{/if}
	</div>

	{#if tela.erro}
		<p class="erro" role="alert">{tela.erro}</p>
	{/if}
	{#if tela.mensagem}
		<p class="sucesso" role="status">{tela.mensagem}</p>
	{/if}

	{#if representada}
		<p class="telegrama" role="note">{t('Pela mesa: você está no lugar de {delegacao}.', { delegacao: representada.nome })}</p>
	{/if}
	{#if restrita}
		<p class="telegrama" role="note">{t('Tecnologia restrita: durante a sessão, a mesa registra as falas e os votos.')}</p>
	{/if}

	{#if page.url.searchParams.has('fim-da-presidencia')}<p class="telegrama" role="status">{t('A presidência da sua delegação terminou.')}</p>{/if}

	<div class="sessao-palavra">
		<AlertaCrise incidentes={data.incidentes} {diferenca} />
		<article class="cartao cartao--ao-vivo a-palavra" aria-labelledby="c-palavra">
			<h2 id="c-palavra">{t('A palavra')}</h2>
			<MinhaSessao
				comite={data.comite}
				dados={data}
				estado={data.estado}
				ordem={data.ordem}
				instante={agora + diferenca}
				{diferenca}
				delegacao={eu?.delegacao_id ? { id: eu.delegacao_id, nome: eu.delegacao_nome ?? '', bandeira: eu.delegacao_bandeira } : null}
				representada={!!representada}
				{restrita}
				{impedida}
				aoPonto={irAoPonto}
			/>
		</article>
	</div>

	<!-- Passo 43: no notebook, o que é da delegação à esquerda e a sala à direita. -->
	<div class="sessao-colunas">
		<div class="cartoes sessao-acao">
			{#each desconfiancas as p (p.id)}
				{@const assinou = p.assinaturas.some((a) => a.delegacao_id === eu?.delegacao_id)}
				<article class="cartao" aria-labelledby={`c-desconfianca-${p.id}`}>
					<h2 id={`c-desconfianca-${p.id}`}>{t('Pedido de não-confiança')}</h2>
					<p>
						{p.delegacao?.nome} ·
						<Contagem
							rotulo={t('{n} de {total} assinaturas para ir a voto', {
								n: p.assinaturas.length,
								total: assinaturasDesconfianca(data.regras.assinaturas_desconfianca_fracao, data.delegacoes)
							})}
							itens={p.assinaturas.map((a) => ({
								texto: data.delegacoes.find((d) => d.id === a.delegacao_id)?.nome ?? '',
								href: `/comite/${data.comite.sigla}/delegacao/${a.delegacao_id}`
							}))}
						/>
					</p>
					{#if eu && !restrita && !assinou}
						<button
							class="botao"
							type="button"
							onclick={() => executar(supabase.rpc('assinar_mocao', { p_ponto: p.id }))}
							{@attach dica(t('Sua assinatura ajuda o pedido de não-confiança a ir a voto.'))}
							><Signature aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Assinar o pedido')}</button
						>
					{:else if assinou}
						<p class="suave">{t('Sua delegação assinou.')}</p>
					{/if}
				</article>
			{/each}
			<!-- Passo 78: recolhido, o resumo já traz o pedido mais recente e a resposta dele. -->
			{#if ultimoPonto}
				<details class="cartao recolhivel" bind:open={pontosAbertos} aria-labelledby="t-ponto">
					<summary>
						<h2 id="t-ponto">{t('Seus pontos e moções')}</h2>
						<span class="selo">{meusPontos.length}</span>
						<span class="recolhivel-ultimo">{descreverPonto(ultimoPonto)} <span class="selo {seloDoPonto(ultimoPonto)}">{situacaoDoPonto(ultimoPonto)}</span></span>
					</summary>
					<ul class="lista" aria-label={t('Seus pontos e moções')}>
						{#each meusPontos as ponto (ponto.id)}
							<li>
								<button class="abre-ficha" type="button" onclick={() => (pontoVisto = ponto.id)} {@attach dica(t('Ver os detalhes deste pedido.'))}>{descreverPonto(ponto)}</button>
								<span class="selo {seloDoPonto(ponto)}">{situacaoDoPonto(ponto)}</span>
								{@render retirar(ponto)}
							</li>
						{/each}
					</ul>
				</details>
			{/if}
			{#if data.votacoes.length}
				<details class="cartao recolhivel" aria-labelledby="t-votacoes">
					<summary>
						<h2 id="t-votacoes">{t('Votações desta sessão')}</h2>
						<span class="selo">{data.votacoes.length}</span>
						<span class="recolhivel-ultimo">{data.votacoes[0].objeto} {@render resultado(data.votacoes[0].aprovada)}</span>
					</summary>
					{#each data.votacoes as v, i (v.id)}
						<details class="votacao-historico" open={i === 0}>
							<summary>{v.objeto} {@render resultado(v.aprovada)}</summary>
							<p>{textoResultado(v)}</p>
							<ListaVotos sigla={data.comite.sigla} delegacoes={data.delegacoes} votos={v.votos} tipo={v.tipo} {presentes} />
							{#if v.id === data.votacao?.id}
								<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => (verVotacao = true)} {@attach dica(t('Ver os detalhes e os votos desta votação.'))}
									><Eye aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Ver a ficha da votação')}</button
								>
							{/if}
						</details>
					{/each}
				</details>
			{/if}
		</div>
		<div class="cartoes sessao-sala">
			<!-- Passo 67: os blocos do comitê, à vista na sessão (o da sua delegação em destaque).
			     Passo 78: no celular, começam recolhidos. -->
			<details class="cartao recolhivel blocos-da-sessao" open={largo}>
				<summary><h2>{t('Blocos')} <span class="selo">{data.blocos.length}</span></h2></summary>
				<ul class="lista lista--compacta" aria-label={t('Blocos do comitê')}>
					{#each data.blocos as b (b.id)}
						<li class={[b.membros.some((m) => m.delegacao?.id === eu?.delegacao_id) && 'lista-minha']}>
							<strong>{b.nome}</strong>
							<span class="bloco-membros">
								{#each b.membros as m (m.delegacao?.id)}
									<span class="bloco-membro"
										><NomeDelegacao ficha sigla={data.comite.sigla} delegacao={m.delegacao} />{#if m.redator}<PenLine aria-label={t('redator')} size={14} strokeWidth={2} />{/if}</span
									>
								{/each}
							</span>
						</li>
					{:else}
						<li class="suave">{t('Nenhum bloco ainda.')}</li>
					{/each}
				</ul>
				<a class="botao botao--secundario botao--pequeno" href={`/comite/${data.comite.sigla}#blocos`} {@attach dica(t('Formar um bloco, entrar num bloco e ver quem propõe por cada um.'))}
					><Users aria-hidden="true" size={16} strokeWidth={1.75} /> {eu ? t('Criar um bloco ou entrar num') : t('Ver os blocos no Comitê')}</a
				>
			</details>
		</div>
	</div>
{/if}

{#snippet resultado(aprovada: boolean | null)}
	<span class="selo {aprovada ? 'selo--ok' : 'selo--erro'}">{aprovada ? t('Aprovada') : t('Rejeitada')}</span>
{/snippet}

<!-- Passo 47: retirar tem volta (dá para pedir de novo), então desfaz em vez de confirmar. -->
{#snippet retirar(ponto: NonNullable<typeof pontoDaFicha>)}
	{#if ponto.status === 'aberto' && ponto.delegacao?.id === eu?.delegacao_id}
		{#if adiadas[ponto.id]}
			<span class="suave">{t('Retirando…')}</span>
			<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => desfazer(ponto.id)} {@attach dica(t('Cancela a retirada: o pedido continua com a mesa.'))}><Undo2 aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Desfazer')}</button>
		{:else}
			<button
				class="botao botao--secundario botao--pequeno"
				type="button"
				onclick={() => adiar(ponto.id, () => executar(supabase.rpc('retirar_ponto', { p_ponto: ponto.id }), t('Pedido retirado.')))}
				{@attach dica(t('Tira o pedido da mesa; dá para desfazer logo em seguida.'))}
				><Eraser aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Retirar')}</button
			>
		{/if}
	{/if}
{/snippet}

{#if eu && data.estado && !restrita && !impedida}
	<Modal bind:this={modalPonto} nome={t('Ponto ou moção')} classe="modal-largo">
		<h3>{t('Ponto ou moção')}</h3>
		<p class="suave">{t('O pedido vai à mesa, que julga se está em ordem.')}</p>
		<form class="formulario" onsubmit={enviarPonto} aria-label={t('Ponto ou moção')}>
			{#each gruposDePonto as grupo (grupo.titulo)}
				<fieldset class="opcoes opcoes--cartoes">
					<legend>{grupo.titulo}</legend>
					{#each grupo.tipos as tipo (tipo)}
						<label class="opcao">
							<input type="radio" name="tipo-ponto" value={tipo} bind:group={tipoPonto} />
							<span><strong>{PONTOS[tipo]}</strong><span class="detalhe">{PARA_QUE_SERVE_PONTO[tipo]}</span></span>
						</label>
					{/each}
				</fieldset>
			{/each}
			{#if tipoPonto === 'topico_no_topo'}
				<label class="campo">
					{t('Tópico')}
					<select bind:value={topico}>
						{#each data.comite.topicos as tp, i (tp)}
							<option value={i + 1}>{i + 1}. {tp}</option>
						{/each}
					</select>
				</label>
			{:else if tipoPonto === 'informal_informal'}
				<label class="campo campo--curto">
					{t('Minutos (até {n} por sessão)', { n: data.regras.informal_informal_max_min })}
					<input type="number" min="1" max={data.regras.informal_informal_max_min} required bind:value={minutos} />
				</label>
			{/if}
			<label class="campo">
				{t('Detalhe (opcional)')}
				<textarea maxlength="300" rows="2" placeholder={t('O que a mesa precisa saber, se houver.')} bind:value={detalhe} {@attach contador(detalhe)}></textarea>
			</label>
			<RascunhoGuardado texto={detalhe} />
			{#if tela.erro}<p class="erro">{tela.erro}</p>{/if}
			<div class="acoes">
				<button class="botao"><Send aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Enviar à mesa')}</button>
				<button class="botao botao--secundario" type="button" onclick={() => modalPonto?.fechar()}>{t('Cancelar')}</button>
			</div>
		</form>
	</Modal>
{/if}

<FichaVotacao
	votacao={verVotacao ? data.votacao : null}
	sigla={data.comite.sigla}
	delegacoes={data.delegacoes}
	{presentes}
	onclose={() => (verVotacao = false)}
/>
<FichaPonto ponto={pontoDaFicha} sigla={data.comite.sigla} acoes={retirar} onclose={() => (pontoVisto = null)} />
