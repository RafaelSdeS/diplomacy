<script lang="ts">
	import RascunhoGuardado from '#lib/ui/RascunhoGuardado.svelte';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { contador } from '#lib/contador.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { page } from '$app/state';
	import {
		descreverPonto,
		ehPonto,
		FORMAS,
		PARA_QUE_SERVE_PONTO,
		PONTOS,
		pontosEmOrdem,
		situacaoDoPonto,
		momentoDoDebate,
		type TipoPonto,
		bureauPreside
	} from '#lib/sessao.ts';
	import { Acoes } from '#lib/acoes.svelte.ts';
	import { supabase } from '#lib/supabase.ts';
	import { dica } from '#lib/dica.ts';
	import AoVivo from '#lib/ui/AoVivo.svelte';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import Cronometro from '#lib/ui/Cronometro.svelte';
	import { fase, relogioDebate, restanteSeg, temDebate } from '#lib/cronometro.ts';
	import { chamarAtencao, manterTelaAcesa, vibrar } from '#lib/aparelho.ts';
	import { guardarRascunho, lerRascunho } from '#lib/rascunho.ts';
	import { onMount, untrack } from 'svelte';
	import ListaVotos from '#lib/ui/ListaVotos.svelte';
	import Modal from '#lib/ui/Modal.svelte';
	import FichaVotacao from '#lib/ui/FichaVotacao.svelte';
	import FichaPonto from '#lib/ui/FichaPonto.svelte';
	import { adiadas, adiar, desfazer } from '#lib/desfazer.svelte.ts';
	import Contagem from '#lib/ui/Contagem.svelte';
	import BotaoPlaca from '#lib/ui/BotaoPlaca.svelte';
	import Votar from '#lib/ui/Votar.svelte';
	import AlertaCrise from '#lib/ui/AlertaCrise.svelte';
	import { semVoz } from '#lib/crise.ts';
	import NotaRapida from '#lib/ui/NotaRapida.svelte';
	import { assinaturasDesconfianca, escolhasPermitidas, ETAPAS, FASES, listaAtiva, textoResultado } from '#lib/votacao.ts';
	import AcaoEmModal from '#lib/ui/AcaoEmModal.svelte';
	import Hand from '@lucide/svelte/icons/hand';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import { TABELAS_SESSAO } from '#lib/tempo-real.ts';
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import ListOrdered from '@lucide/svelte/icons/list-ordered';
	import Presentation from '@lucide/svelte/icons/presentation';
	import Siren from '@lucide/svelte/icons/siren';
	import Vote from '@lucide/svelte/icons/vote';
	import QuemPreside from '#lib/ui/QuemPreside.svelte';
	import OrdemDaPresidencia from '#lib/ui/OrdemDaPresidencia.svelte';
	import LinhaDoComite from '#lib/ui/LinhaDoComite.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let diferenca = $state(0);
	const tela = new Acoes('app:sessao-ao-vivo');
	const { executar } = tela;
	let tipoPonto = $state<TipoPonto>('ponto_duvida');
	let detalhe = $state(lerRascunho(`ponto:${untrack(() => data.comite.sigla)}`));
	let topico = $state(1);
	let minutos = $state(10);
	let placa = $state<Modal>();

	// Passo 31: a mesa que assumiu uma delegação age como ela nesta tela.
	const representada = $derived(data.representacoes.find((r) => r.pessoa_id === data.usuario?.id)?.delegacao ?? null);
	const eu = $derived(
		data.participacoes.find((p) => p.comite_id === data.comite.id && p.papel === 'delegado') ??
			(representada
				? { delegacao_id: representada.id, delegacao_nome: representada.nome, delegacao_bandeira: representada.bandeira }
				: undefined)
	);
	const ehMesa = $derived(
		data.participacoes.some((p) => (p.papel === 'mesa' && p.comite_id === data.comite.id) || p.papel === 'secretaria')
	);
	const sessao = $derived(data.estado?.sessao);
	const fila = $derived(sessao?.pedidos ?? []);
	const posicao = $derived(fila.findIndex((p) => p.delegacao?.id === eu?.delegacao_id));
	const pontos = $derived(sessao?.pontos ?? []);
	const meusPontos = $derived(pontos.filter((p) => p.delegacao?.id === eu?.delegacao_id));
	const emDiscussao = $derived(pontos.find((p) => p.status === 'em_discussao'));
	const lista = $derived(listaAtiva(data.lista, emDiscussao?.id, data.fase));
	const tiposEmOrdem = $derived(pontosEmOrdem(data.fase, data.estado?.etapa_plenaria, data.salaFechada));
	// Passo 67: no modal, os pontos e as moções em grupos, cada um com a frase de quando usar.
	const gruposDePonto = $derived(
		[
			{ titulo: t('Pontos'), tipos: tiposEmOrdem.filter(ehPonto) },
			{ titulo: t('Moções'), tipos: tiposEmOrdem.filter((x) => !ehPonto(x)) }
		].filter((g) => g.tipos.length)
	);
	const minhaSituacao = $derived(data.delegacoes.find((d) => d.id === eu?.delegacao_id)?.situacao);
	const presentes = $derived(new Set((sessao?.presenca ?? []).map((p) => p.delegacao_id)));
	// Debate rápido (passo 30): a pausa para pontos e moções e a lista curta.
	let agora = $state(Date.now());
	$effect(() => {
		const relogio = setInterval(() => (agora = Date.now()), 1000);
		return () => clearInterval(relogio);
	});
	const momento = $derived(data.estado ? momentoDoDebate(data.estado, agora + diferenca) : null);
	// Passo 35: a delegação atingida pela crise fica sem voz.
	const impedida = $derived(semVoz(data.incidentes, eu?.delegacao_id, agora + diferenca));

	// Passo 38: tela acesa, rascunho do ponto, "a palavra é sua" e a votação que abre.
	$effect(manterTelaAcesa);
	$effect(() => guardarRascunho(`ponto:${data.comite.sigla}`, detalhe));
	const minhaVez = $derived(!!eu?.delegacao_id && data.estado?.orador?.id === eu.delegacao_id);
	const fimDaFala = $derived(
		minhaVez && data.estado ? fase(data.estado, restanteSeg(data.estado, agora + diferenca), data.regras.aviso_fala_seg) === 'aviso' : false
	);
	$effect(() => {
		if (minhaVez) vibrar(200);
	});
	$effect(() => {
		if (fimDaFala) vibrar(80);
	});
	// A votação que já estava aberta ao entrar não puxa a tela; a que abre depois, sim.
	let votacaoVista = untrack(() => (data.votacao?.aberta ? data.votacao.id : ''));
	$effect(() => {
		const id = data.votacao?.aberta ? data.votacao.id : '';
		if (!id || id === votacaoVista) return;
		votacaoVista = id;
		setTimeout(() => chamarAtencao('c-votacao'));
	});
	// Passo 54: a posição da delegação entre quem ainda não falou ("Você é a 3ª").
	const minhaNaLista = $derived(eu ? lista.filter((i) => !i.falou).findIndex((i) => i.delegacao?.id === eu.delegacao_id) : -1);
	let modalPlacas = $state<Modal>();
	const naListaCurta = $derived((sessao?.proximos ?? []).findIndex((p) => p.delegacao?.id === eu?.delegacao_id));
	// Passo 51: o ponto ou moção abre no modal, com o foco já no tipo.
	// Passo 59: a Agora leva direto ao ponto ou moção (?ponto). Só ao entrar na tela: num $effect,
	// cada evento ao vivo reabria o modal já fechado.
	onMount(() => {
		if (page.url.searchParams.has('ponto')) irAoPonto();
	});
	function irAoPonto() {
		novoPonto?.abrir();
		document.querySelector<HTMLInputElement>('input[name="tipo-ponto"]:checked')?.focus();
	}
	const minhaPresenca = $derived(sessao?.presenca.find((p) => p.delegacao_id === eu?.delegacao_id)?.situacao);
	// Passo 47: as fichas da votação e do ponto, abertas pelo nome, sem mudar a URL.
	let verVotacao = $state(false);
	let pontoVisto = $state<string | null>(null);
	let novoPonto = $state<AcaoEmModal>();
	const pontoDaFicha = $derived(data.estado?.sessao?.pontos.find((p) => p.id === pontoVisto));
	const meuVoto = $derived(data.votacao?.votos.find((v) => v.delegacao_id === eu?.delegacao_id)?.escolha);
	// Tecnologia restrita: durante a sessão, a mesa opera o app; o delegado acompanha.
	const restrita = $derived(!!data.comite.tecnologia_restrita && !!data.estado);
	const posso = $derived(
		data.votacao && !restrita ? escolhasPermitidas(data.votacao.tipo, minhaSituacao, minhaPresenca) : []
	);
	const desconfiancas = $derived(
		(data.estado?.sessao?.pontos ?? []).filter((p) => p.tipo === 'voto_desconfianca' && p.status === 'aberto')
	);
	const topicoAtual = $derived(data.estado?.topico_atual ? data.comite.topicos[data.estado.topico_atual - 1] : null);

	// Se o tipo escolhido sai de ordem (a fase mudou), volta ao ponto de dúvida.
	$effect(() => {
		if (!tiposEmOrdem.includes(tipoPonto)) tipoPonto = 'ponto_duvida';
	});

	const inscrever = (lado: 'a_favor' | 'contra') =>
		executar(supabase.rpc('inscrever_lista', { p_ponto: emDiscussao!.id, p_lado: lado }), t('Sua delegação entrou na lista.'));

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
			novoPonto?.fechar();
		}
	}
</script>

<svelte:head>
	<title>{tituloDaAba(t('Sessão'), data.comite.sigla)}</title>
</svelte:head>

<p class="rotulo">{t('Comitê')} · {data.comite.sigla} <AoVivo comiteId={data.comite.id} tabelas={[...TABELAS_SESSAO, 'bloco', 'bloco_membro']} bind:diferenca /></p>
<h1>{sessao ? t('Sessão {n}', { n: sessao.numero }) : t('Sessão')}</h1>

<!-- Passo 43: só o que é da sessão, no topo (documentos e mensagens estão no menu). -->
<nav class="nesta-sessao" aria-label={t('Telas da sessão')}>
	<!-- Passo 59: ponto ou moção é de alta prioridade: o primeiro botão da sessão. -->
	{#if eu && data.estado && !restrita && !impedida}
		<AcaoEmModal
			bind:this={novoPonto}
			classe="modal-largo"
			rotulo={t('Fazer um ponto ou moção')}
			icone={Hand}
			titulo={t('Ponto ou moção')}
			descricao={t('O pedido vai à mesa, que julga se está em ordem.')}
		>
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
					<button class="botao">{t('Enviar à mesa')}</button>
					<button class="botao botao--secundario" type="button" onclick={() => novoPonto?.fechar()}>{t('Cancelar')}</button>
				</div>
			</form>
		</AcaoEmModal>
	{/if}
	{#if data.podePresidir}
		<a class="botao" href={`/comite/${data.comite.sigla}/sessao/presidencia`} {@attach dica(t('Dar a palavra, decidir pontos e moções e conduzir as votações.'))}
			>{t('Painel da presidência')}</a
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
		<summary class="botao botao--secundario botao--pequeno" {@attach dica(t('Outras telas da sessão, como a agenda, as votações e o telão.'))}>{t('Mais opções')}</summary>
		<div class="mais-opcoes-corpo">
			<a class="botao botao--secundario botao--pequeno" href={`/comite/${data.comite.sigla}/sessao/agenda`} {@attach dica(t('Os itens do tópico e as alterações propostas.'))}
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

{#if !data.estado || !sessao}
	<p class="suave">{t('Nenhuma sessão aberta. A mesa abre a sessão.')}</p>
{:else}
	<QuemPreside
		fase={data.fase}
		mesaAssumiu={data.estado.mesa_assumiu}
		motivo={data.estado.motivo_mesa}
		presidencia={sessao.presidencia}
		minhaDelegacao={eu?.delegacao_id}
		sigla={data.comite.sigla}
	/>
	<p class="suave">
		{FASES[data.fase]}{data.fase === 'plenaria' ? ` · ${ETAPAS[data.estado.etapa_plenaria].rotulo}` : ''} ·
		{FORMAS[data.estado.forma]}
	</p>
	<!-- Passo 61: o caminho inteiro do comitê, da plenária ao tópico, com o "Agora" e o "Depois". -->
	<LinhaDoComite
		sigla={data.comite.sigla}
		estado={{ fase: data.fase, etapa_plenaria: data.estado.etapa_plenaria, topico_atual: data.estado.topico_atual }}
		papel={ehMesa ? 'mesa' : eu ? 'delegacao' : 'outro'}
		ordem={data.ordem}
		topicos={data.comite.topicos}
	/>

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

	{#if impedida}
		<p class="erro" role="alert">{t('Sua delegação está impedida pela crise: {motivo}', { motivo: impedida })}</p>
	{/if}

	{#if minhaVez}<p class="sua-vez" role="status">{t('A palavra é sua')}</p>{/if}
	{#if page.url.searchParams.has('fim-da-presidencia')}<p class="telegrama" role="status">{t('A presidência da sua delegação terminou.')}</p>{/if}

	<!-- Passo 43: no notebook, o que a delegação faz à esquerda e o que acontece na sala à
	     direita; no celular, a ação vem primeiro. Passo 54: sem delegação (mesa, crise, press),
	     uma coluna, com "A palavra" largo no topo. -->
	<div class={['sessao-colunas', !eu && 'sessao-colunas--uma']}>
		<!-- Passo 67: "A palavra" na largura toda, acima das colunas (no celular, depois da ação). -->
		<div class="sessao-palavra">{@render aPalavra(data.estado)}</div>
		<div class="cartoes sessao-acao">
			<AlertaCrise incidentes={data.incidentes} {diferenca} />
			{#if momento === 'pausa' && eu && !restrita && !impedida}
				<article class="cartao cartao--destaque pausa-pontos" aria-labelledby="c-pausa">
					<h2 id="c-pausa">{t('Há pontos ou moções?')}</h2>
					<button class="botao" type="button" onclick={irAoPonto} {@attach dica(t('Abre o pedido de ponto ou moção enquanto a pausa dura.'))}>{t('Fazer agora')}</button>
				</article>
			{/if}
			{#if eu && !minhaPresenca && minhaSituacao !== 'suspensa'}
				{@const avisei = sessao.avisos.some((a) => a.delegacao?.id === eu.delegacao_id)}
				<article class="cartao cartao--destaque" aria-labelledby="c-chegada">
					<h2 id="c-chegada">{t('Sua delegação está ausente na chamada')}</h2>
					{#if avisei}
						<p>{t('Aguardando a mesa confirmar a presença.')}</p>
					{:else}
						<p class="suave">{t('Chegou agora? Avise a mesa para entrar na chamada e votar.')}</p>
						<button
							class="botao"
							type="button"
							onclick={() => executar(supabase.rpc('avisar_chegada', { p_comite: data.comite.id }), t('A mesa foi avisada.'))}
							{@attach dica(t('A mesa confirma a presença, e sua delegação passa a votar.'))}
							>{t('Cheguei')}</button
						>
					{/if}
				</article>
			{/if}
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
							>{t('Assinar o pedido')}</button
						>
					{:else if assinou}
						<p class="suave">{t('Sua delegação assinou.')}</p>
					{/if}
				</article>
			{/each}
			{#if data.votacao}
				<article class="cartao cartao--destaque" aria-labelledby="c-votacao">
					<h2 id="c-votacao" tabindex="-1">{data.votacao.aberta ? t('Votação aberta') : t('Última votação')}</h2>
					{#if !data.votacao.aberta}
						<!-- Passo 67: encerrada, a votação recolhe; o resumo diz o objeto e o resultado. -->
						<details class="recolhivel" open>
							<summary>
								<strong>{data.votacao.objeto}</strong>
								<span class="selo {data.votacao.aprovada ? 'selo--ok' : 'selo--erro'}">{data.votacao.aprovada ? t('Aprovada') : t('Rejeitada')}</span>
							</summary>
							<p>{textoResultado(data.votacao)}</p>
							<ListaVotos sigla={data.comite.sigla} delegacoes={data.delegacoes} votos={data.votacao.votos} tipo={data.votacao.tipo} {presentes} />
							<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => (verVotacao = true)} {@attach dica(t('Ver os detalhes e os votos desta votação.'))}
								>{t('Ver a ficha da votação')}</button
							>
						</details>
					{:else}
					<p class="destaque"><button class="abre-ficha" type="button" onclick={() => (verVotacao = true)} {@attach dica(t('Ver os detalhes e os votos desta votação.'))}>{data.votacao.objeto}</button></p>
					{#if data.votacao.nominal}<p><strong>{t('Votação nominal:')}</strong> {t('a mesa chama as delegações em ordem alfabética.')}</p>{/if}
					{#if impedida}
						<p class="suave">{t('Sua delegação está impedida pela crise.')}</p>
					{:else if meuVoto || posso.length}
						<Votar votacaoId={data.votacao.id} escolhas={posso} {meuVoto} representada={representada?.id} onerro={(m) => (tela.erro = m)} />
					{:else if eu}
						<p class="suave">{t('Sua delegação não vota nesta questão (ausente na chamada, observadora ou suspensa).')}</p>
					{/if}
					{/if}
				</article>
			{/if}
		{#if eu && !restrita && !impedida}
			<!-- Passo 59: fazer um ponto ou moção fica no topo (barra da sessão); aqui, só os pedidos. -->
			{#if meusPontos.length}
			<section class="cartao" aria-labelledby="t-ponto">
				<h2 id="t-ponto">{t('Seus pontos e moções')}</h2>
					<ul class="lista" aria-label={t('Seus pontos e moções')}>
						{#each meusPontos as ponto (ponto.id)}
							<li>
								<button class="abre-ficha" type="button" onclick={() => (pontoVisto = ponto.id)} {@attach dica(t('Ver os detalhes deste pedido.'))}>{descreverPonto(ponto)}</button>
								<span
									class="selo {ponto.status === 'aceito' ? 'selo--ok' : ponto.status === 'recusado' ? 'selo--erro' : 'selo--info'}"
									>{situacaoDoPonto(ponto)}</span
								>
								{@render retirar(ponto)}
							</li>
						{/each}
					</ul>
			</section>
			{/if}

			<Modal classe="placa" bind:this={placa} nome="Placa de {eu.delegacao_nome}">
				<Bandeira codigo={eu.delegacao_bandeira} />
				<p>{eu.delegacao_nome}</p>
				<form method="dialog"><button class="botao botao--secundario">{t('Fechar')}</button></form>
			</Modal>
		{/if}
		</div>
		<div class="cartoes sessao-sala">

			{#if emDiscussao && eu && !restrita}
				<article class="cartao" aria-labelledby="c-inscricao">
					<h2 id="c-inscricao">{t('Lista especial aberta')}</h2>
					<p>{descreverPonto(emDiscussao)}. {t('Até 2 discursos a favor e 2 contra.')}</p>
					<div class="acoes">
						<button class="botao" type="button" onclick={() => inscrever('a_favor')} {@attach dica(t('Inscreve sua delegação para discursar a favor desta moção.'))}>{t('Falar a favor')}</button>
						<button class="botao botao--secundario" type="button" onclick={() => inscrever('contra')} {@attach dica(t('Inscreve sua delegação para discursar contra esta moção.'))}>{t('Falar contra')}</button>
					</div>
				</article>
			{/if}
			<!-- Passo 67: os blocos do comitê, à vista na sessão (o da sua delegação em destaque). -->
			<details class="cartao recolhivel blocos-da-sessao" open>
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
				<a class="botao botao--secundario botao--pequeno" href={`/comite/${data.comite.sigla}/blocos`} {@attach dica(t('Formar um bloco, entrar num bloco e ver os documentos de cada um.'))}
					>{t('Abrir a aba Blocos')}</a
				>
			</details>
		{#if data.votacoes.length}
			<section aria-labelledby="t-votacoes">
				<h2 id="t-votacoes">{t('Votações desta sessão')}</h2>
				{#each data.votacoes as v (v.id)}
					<details class="votacao-historico">
						<summary>
							{v.objeto}
							<span class="selo {v.aprovada ? 'selo--ok' : 'selo--erro'}">{v.aprovada ? t('Aprovada') : t('Rejeitada')}</span>
						</summary>
						<p>{textoResultado(v)}</p>
						<ListaVotos sigla={data.comite.sigla} delegacoes={data.delegacoes} votos={v.votos} tipo={v.tipo} {presentes} />
					</details>
				{/each}
			</section>
		{/if}
		</div>
	</div>
{/if}

<!-- Passo 47: retirar tem volta (dá para pedir de novo), então desfaz em vez de confirmar. -->
{#snippet retirar(ponto: NonNullable<typeof pontoDaFicha>)}
	{#if ponto.status === 'aberto' && ponto.delegacao?.id === eu?.delegacao_id}
		{#if adiadas[ponto.id]}
			<span class="suave">{t('Retirando…')}</span>
			<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => desfazer(ponto.id)} {@attach dica(t('Cancela a retirada: o pedido continua com a mesa.'))}>{t('Desfazer')}</button>
		{:else}
			<button
				class="botao botao--secundario botao--pequeno"
				type="button"
				onclick={() => adiar(ponto.id, () => executar(supabase.rpc('retirar_ponto', { p_ponto: ponto.id }), t('Pedido retirado.')))}
				{@attach dica(t('Tira o pedido da mesa; dá para desfazer logo em seguida.'))}
				>{t('Retirar')}</button
			>
		{/if}
	{/if}
{/snippet}

<!-- Passo 54: quem fala, quem vem a seguir e as placas levantadas num cartão só, como no painel
     e no telão; a placa da delegação fica embaixo, onde está o efeito. -->
{#snippet aPalavra(estado: NonNullable<typeof data.estado>)}
	<article class="cartao cartao--ao-vivo a-palavra" aria-labelledby="c-palavra">
		<h2 id="c-palavra">{t('A palavra')}</h2>
		<!-- Passo 67: no notebook, três partes lado a lado: quem fala, quem vem a seguir e a placa. -->
		<div class="a-palavra-grade">
		<div class="a-palavra-agora">
		{#if estado.orador}
			<p class="destaque"><NomeDelegacao sigla={data.comite.sigla} delegacao={estado.orador} /></p>
		{:else}
			<p class="suave">{t('Ninguém com a palavra.')}</p>
		{/if}
		<Cronometro cronometro={estado} avisoSeg={data.regras.aviso_fala_seg} {diferenca} />
		{#if temDebate(estado)}
			<p class="rotulo">{FORMAS[estado.forma]} · {t('tempo do debate')}</p>
			<Cronometro cronometro={relogioDebate(estado)} avisoSeg={60} {diferenca} />
		{/if}
		</div>
		<div class="a-palavra-seguir">
		{#if lista.length}
			<h3>{emDiscussao ? t('Lista especial') : t('A seguir')}</h3>
			{#if emDiscussao}<p>{descreverPonto(emDiscussao)}</p>{/if}
			{#if minhaNaLista >= 0}<p class="sucesso">{t('Você é a {n}ª', { n: minhaNaLista + 1 })}</p>{/if}
			<ol class="lista" aria-label={emDiscussao ? t('Lista especial') : t('Lista de oradores')}>
				{#each lista as inscricao (inscricao.id)}
					<li class={[eu && inscricao.delegacao?.id === eu.delegacao_id && 'lista-minha']}>
						<NomeDelegacao ficha sigla={data.comite.sigla} delegacao={inscricao.delegacao} />
						{#if inscricao.lado}<span class="selo">{inscricao.lado === 'a_favor' ? t('A favor') : t('Contra')}</span>{/if}
						{#if inscricao.falou}<span class="selo selo--ok">{t('Falou')}</span>{/if}
					</li>
				{/each}
			</ol>
		{:else if sessao?.proximos.length}
			<!-- No debate, quem vem a seguir é a lista curta da presidência. -->
			<h3>{t('A seguir')}</h3>
			{#if naListaCurta >= 0}
				<p class="sucesso" role="status">{t('Sua delegação é a {n}ª da lista curta.', { n: naListaCurta + 1 })}</p>
			{/if}
			<ol class="lista" aria-label={t('Próximos')}>
				{#each sessao.proximos as p, i (p.delegacao?.id ?? i)}
					<li class={[eu && p.delegacao?.id === eu.delegacao_id && 'lista-minha']}>
						<NomeDelegacao ficha sigla={data.comite.sigla} delegacao={p.delegacao} />
					</li>
				{/each}
			</ol>
		{/if}
		</div>
		<div class="a-palavra-placa">
		{#if data.fase !== 'plenaria'}
			<p>
				<button
					class="botao botao--secundario botao--pequeno"
					type="button"
					onclick={() => modalPlacas?.abrir()}
					{@attach dica(t('Ver quais delegações estão com a placa levantada.'))}
					>{t('Placas levantadas')} <span class="selo">{fila.length}</span></button
				>
			</p>
		{/if}
		{#if eu && !restrita && !impedida && data.fase !== 'plenaria'}
			<BotaoPlaca compacto comiteId={data.comite.id} {posicao} nome={eu.delegacao_nome ?? ''} onerro={(m) => (tela.erro = m)} />
			<p>
				<button
					class="botao botao--secundario botao--pequeno"
					type="button"
					onclick={() => placa?.abrir()}
					{@attach dica(t('Para erguer o celular ou o notebook como placa na sala.'))}
				>
					{t('Mostrar placa em tela cheia')}
				</button>
			</p>
		{/if}
		</div>
		</div>
	</article>
{/snippet}

<Modal bind:this={modalPlacas} nome={t('Placas levantadas')} classe="modal-acao">
	<h3>{t('Placas levantadas')}</h3>
	<!-- Passo 59: as placas não são uma ordem; quem fala é a presidência que escolhe. -->
	<ul class="lista">
		{#each [...fila].sort((a, b) => (a.delegacao?.nome ?? '').localeCompare(b.delegacao?.nome ?? '')) as pedido (pedido.id)}
			<li><NomeDelegacao sigla={data.comite.sigla} delegacao={pedido.delegacao} /></li>
		{:else}
			<li class="suave">{t('Nenhuma placa levantada.')}</li>
		{/each}
	</ul>
	<form method="dialog" class="acoes"><button class="botao botao--secundario">{t('Fechar')}</button></form>
</Modal>

<FichaVotacao
	votacao={verVotacao ? data.votacao : null}
	sigla={data.comite.sigla}
	delegacoes={data.delegacoes}
	{presentes}
	onclose={() => (verVotacao = false)}
/>
<FichaPonto ponto={pontoDaFicha} sigla={data.comite.sigla} acoes={retirar} onclose={() => (pontoVisto = null)} />
