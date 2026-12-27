<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	// Passo 78: a sessão de quem não preside, igual na Sessão e na Agora. O palco diz quem fala e o
	// tempo (ou o que está em votação); ao lado, uma frase diz a situação da delegação, com as duas
	// ações sempre no mesmo lugar. No celular, a frase e elas ficam presas ao pé da tela.
	import { untrack } from 'svelte';
	import { t } from '#lib/i18n.svelte.ts';
	import { Acoes } from '#lib/acoes.svelte.ts';
	import { chamarAtencao, vibrar } from '#lib/aparelho.ts';
	import { fase, relogioDebate, restanteSeg, temDebate } from '#lib/cronometro.ts';
	import { dica } from '#lib/dica.ts';
	import { momentoDoComite } from '#lib/momento.ts';
	import { doTopico, type Ordem } from '#lib/ordem.ts';
	import { descreverPonto, FORMAS, momentoDoDebate, pausaRestanteSeg, type DadosSessao } from '#lib/sessao.ts';
	import { situacaoDaDelegacao } from '#lib/situacao.ts';
	import { escolhasPermitidas, listaAtiva } from '#lib/votacao.ts';
	import Hand from '@lucide/svelte/icons/hand';
	import MessageCircleQuestionMark from '@lucide/svelte/icons/message-circle-question-mark';
	import Bandeira from './Bandeira.svelte';
	import BotaoPlaca from './BotaoPlaca.svelte';
	import Cronometro from './Cronometro.svelte';
	import FichaVotacao from './FichaVotacao.svelte';
	import Modal from './Modal.svelte';
	import NomeDelegacao from './NomeDelegacao.svelte';
	import Votar from './Votar.svelte';

	type Props = {
		comite: { id: string; sigla: string };
		dados: DadosSessao;
		estado: NonNullable<DadosSessao['estado']>;
		ordem: Ordem;
		/** Agora, no relógio do servidor, e a diferença dele para o do aparelho (os cronômetros). */
		instante: number;
		diferenca: number;
		/** A delegação de quem olha, ou a que a mesa assumiu. Sem ela, só o palco. */
		delegacao?: { id: string; nome: string; bandeira: string | null } | null;
		/** A mesa vota pela delegação que assumiu (passo 31). */
		representada?: boolean;
		/** Tecnologia restrita: a mesa opera o app durante a sessão. */
		restrita?: boolean;
		/** O motivo, quando a crise deixou a delegação sem voz (passo 35). */
		impedida?: string | null;
		/** A delegação que preside conduz pelo painel: aqui, só acompanha e vota. */
		preside?: boolean;
		/** Na Agora: sem a fila nem as placas, que estão na Sessão. */
		compacta?: boolean;
		/** Abre o ponto ou moção na própria tela; sem isto, o botão leva à Sessão. */
		aoPonto?: () => void;
	};
	let {
		comite,
		dados,
		estado,
		ordem,
		instante,
		diferenca,
		delegacao = null,
		representada = false,
		restrita = false,
		impedida = null,
		preside = false,
		compacta = false,
		aoPonto
	}: Props = $props();

	const tela = new Acoes('app:sessao-ao-vivo');
	const id = $derived(delegacao?.id);
	const sessao = $derived(estado.sessao);
	const fila = $derived(sessao?.pedidos ?? []);
	const proximos = $derived(sessao?.proximos ?? []);
	const placa = $derived(fila.findIndex((p) => p.delegacao?.id === id));
	const pausa = $derived(momentoDoDebate(estado, instante) === 'pausa');
	const minhaVez = $derived(!!id && estado.orador?.id === id);

	// Quem ainda vai falar: a lista de oradores (ou a especial), as placas no debate por lista, ou
	// a lista curta da presidência.
	const emDiscussao = $derived(sessao?.pontos.find((p) => p.status === 'em_discussao'));
	const lista = $derived(listaAtiva(dados.lista, emDiscussao?.id, dados.fase));
	const porLista = $derived(dados.fase === 'debate' && estado.forma === 'formal_formal');
	const aSeguir = $derived((lista.length ? lista.filter((i) => !i.falou) : porLista ? fila : proximos).filter((i) => i.delegacao?.id !== estado.orador?.id));
	const NA_LINHA = 5;
	const doLado = (lado: string) => lista.filter((i) => i.lado === lado).length;
	const podeInscrever = $derived(
		!!emDiscussao && !restrita && !preside && !lista.some((i) => i.delegacao?.id === id) && (doLado('a_favor') < 2 || doLado('contra') < 2)
	);

	const votacao = $derived(dados.votacao?.aberta ? dados.votacao : null);
	const meuVoto = $derived(votacao?.votos.find((v) => v.delegacao_id === id)?.escolha);
	const presenca = $derived(sessao?.presenca.find((p) => p.delegacao_id === id)?.situacao);
	const situacaoNoComite = $derived(dados.delegacoes.find((d) => d.id === id)?.situacao);
	const posso = $derived(votacao && !restrita && !impedida ? escolhasPermitidas(votacao.tipo, situacaoNoComite, presenca) : []);
	const votando = $derived(posso.length > 0 && !meuVoto);
	let verVotacao = $state(false);

	const ausente = $derived(
		presenca || situacaoNoComite === 'suspensa' ? null : sessao?.avisos.some((a) => a.delegacao?.id === id) ? ('avisou' as const) : ('sem-aviso' as const)
	);
	const minha = $derived(
		situacaoDaDelegacao({
			impedida,
			ausente,
			votacao: votacao && { pode: posso.length > 0, voto: meuVoto, propria: votacao.ponto?.delegacao_id === id },
			comAPalavra: minhaVez,
			listaAberta: podeInscrever ? descreverPonto(emDiscussao!) : null,
			pausa: pausa && !preside,
			vez: aSeguir.findIndex((i) => i.delegacao?.id === id) + 1,
			placa: placa >= 0,
			restrita,
			preside,
			fase: dados.fase,
			noComite: momentoDoComite(
				{ fase: dados.fase, etapa_plenaria: estado.etapa_plenaria, topico_atual: estado.topico_atual },
				'delegacao',
				estado.topico_atual ? doTopico(ordem, estado.topico_atual) : undefined
			)
		})
	);
	const podeAgir = $derived(!restrita && !impedida && !preside);

	// Passo 38: o aparelho avisa da palavra, do fim da fala e da votação que abre depois de a tela
	// estar aberta (a que já estava aberta não puxa a tela).
	const fimDaFala = $derived(minhaVez && fase(estado, restanteSeg(estado, instante), dados.regras.aviso_fala_seg) === 'aviso');
	$effect(() => {
		if (minhaVez) vibrar(200);
	});
	$effect(() => {
		if (fimDaFala) vibrar(80);
	});
	let votacaoVista = untrack(() => votacao?.id ?? '');
	$effect(() => {
		const aberta = votacao?.id ?? '';
		if (!aberta || aberta === votacaoVista) return;
		votacaoVista = aberta;
		setTimeout(() => chamarAtencao('c-votacao'));
	});

	let modalPlacas = $state<Modal>();
	let modalLista = $state<Modal>();
	let modalPlaca = $state<Modal>();
	const inscrever = (lado: 'a_favor' | 'contra') =>
		tela.rpc('inscrever_lista', { p_ponto: emDiscussao!.id, p_lado: lado }, t('Sua delegação entrou na lista.'));
	const LADOS = $derived([
		{ lado: 'a_favor' as const, rotulo: t('Falar a favor'), texto: t('Inscreve sua delegação para discursar a favor desta moção.') },
		{ lado: 'contra' as const, rotulo: t('Falar contra'), texto: t('Inscreve sua delegação para discursar contra esta moção.') }
	]);
	const nomeDaLista = $derived(emDiscussao ? t('Lista especial') : lista.length ? t('Lista de oradores') : t('Próximos'));
</script>

<div class={['minha-sessao', compacta && 'minha-sessao--compacta', !delegacao && 'minha-sessao--so-palco']}>
	<div class="palco">
		{#if votacao}
			<section class="palco-votacao" aria-labelledby="c-votacao">
				<h3 id="c-votacao" tabindex="-1">{t('Votação aberta')}</h3>
				<p class="palco-objeto">
					<button class="abre-ficha" type="button" onclick={() => (verVotacao = true)} {@attach dica(t('Ver os detalhes e os votos desta votação.'))}>{votacao.objeto}</button>
				</p>
				{#if votacao.nominal}<p><strong>{t('Votação nominal:')}</strong> {t('a mesa chama as delegações em ordem alfabética.')}</p>{/if}
			</section>
		{/if}
		{#if estado.orador}
			<p class="palco-nome"><NomeDelegacao sigla={comite.sigla} delegacao={estado.orador} /></p>
			<Cronometro cronometro={estado} avisoSeg={dados.regras.aviso_fala_seg} {diferenca} grande={!compacta} />
		{:else if pausa}
			<p class="palco-nome">{t('Há pontos ou moções?')}</p>
			<p class="palco-contagem">{t('{n} s', { n: pausaRestanteSeg(estado.pausa_ate, instante) })}</p>
		{:else if !votacao}
			<p class="palco-nome palco-nome--vazio">{t('Ninguém com a palavra.')}</p>
		{/if}
		{#if temDebate(estado)}
			<div class="relogio-debate">
				<p class="rotulo">{FORMAS[estado.forma]} · {t('tempo do debate')}</p>
				<Cronometro cronometro={relogioDebate(estado)} avisoSeg={60} {diferenca} />
			</div>
		{/if}
		<!-- Com uma votação aberta, o assunto é um só. -->
		{#if !compacta && !votacao}
			{#if aSeguir.length}
				<div class="palco-seguir">
					<h3>{emDiscussao ? t('Lista especial') : t('A seguir')}</h3>
					<ol aria-label={nomeDaLista}>
						{#each aSeguir.slice(0, NA_LINHA) as i, n (i.delegacao?.id ?? n)}
							<li class={[!!id && i.delegacao?.id === id && 'lista-minha']}>
								<NomeDelegacao sigla={comite.sigla} delegacao={i.delegacao} />
								{#if 'lado' in i && i.lado}<span class="selo">{i.lado === 'a_favor' ? t('A favor') : t('Contra')}</span>{/if}
							</li>
						{/each}
					</ol>
				</div>
			{/if}
			<div class="acoes palco-listas">
				{#if lista.length || aSeguir.length > NA_LINHA}
					<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => modalLista?.abrir()} {@attach dica(t('A lista inteira, com quem já falou.'))}
						>{nomeDaLista} <span class="selo">{lista.length || aSeguir.length}</span></button
					>
				{/if}
				{#if dados.fase !== 'plenaria'}
					<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => modalPlacas?.abrir()} {@attach dica(t('Ver quais delegações estão com a placa levantada.'))}
						><Hand aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Placas levantadas')} <span class="selo">{fila.length}</span></button
					>
				{/if}
			</div>
		{/if}
	</div>

	{#if delegacao}
		<div class="minha-vez minha-vez--{minha.tom}">
			<div class="minha-vez-barra presa-ao-pe">
				<p class="minha-vez-frase" role={impedida ? 'alert' : undefined} aria-live={impedida ? undefined : 'polite'}>{minha.texto}</p>
				{#if tela.erro}<p class="erro" role="alert">{tela.erro}</p>{/if}
				{#if votando}
					<div class="acoes-da-delegacao">
						<Votar votacaoId={votacao!.id} escolhas={posso} {meuVoto} representada={representada ? delegacao.id : null} onerro={(m) => (tela.erro = m)} />
					</div>
				{:else if ausente === 'sem-aviso' && !impedida}
					<!-- Fora da chamada, uma coisa só a fazer; avisada a mesa, voltam as duas ações. -->
					<div class="acoes-da-delegacao">
						<button class="botao" type="button" onclick={() => tela.rpc('avisar_chegada', { p_comite: comite.id }, t('A mesa foi avisada.'))}
							{@attach dica(t('A mesa confirma a presença, e sua delegação passa a votar.'))}><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Cheguei')}</button
						>
					</div>
				{:else if podeAgir}
					<div class="acoes-da-delegacao">
						{#if dados.fase !== 'plenaria'}
							<BotaoPlaca comiteId={comite.id} levantada={placa >= 0} secundario={pausa || minhaVez} onerro={(m) => (tela.erro = m)} />
						{/if}
						{#if aoPonto}
							<button class={['botao', !pausa && 'botao--secundario']} type="button" onclick={aoPonto} {@attach dica(t('O pedido vai à mesa, que julga se está em ordem.'))}
								>{@render ponto()}</button
							>
						{:else}
							<a class={['botao', !pausa && 'botao--secundario']} href={`/comite/${comite.sigla}/sessao?ponto`} {@attach dica(t('O pedido vai à mesa, que julga se está em ordem.'))}
								>{@render ponto()}</a
							>
						{/if}
					</div>
				{/if}
			</div>
			{#if minha.detalhe}<p class="suave minha-vez-detalhe">{minha.detalhe}</p>{/if}
			{#if tela.mensagem}<p class="sucesso" role="status">{tela.mensagem}</p>{/if}
			{#if podeInscrever && !impedida && !votando}
				<div class="acoes">
					{#each LADOS as { lado, rotulo, texto } (lado)}
						{@const cheio = doLado(lado) >= 2}
						<button class="botao" type="button" onclick={() => inscrever(lado)} {@attach dica(cheio ? t('A lista já tem 2 discursos deste lado.') : texto, cheio)}
							>{rotulo}</button
						>
					{/each}
				</div>
			{/if}
			{#if podeAgir && !compacta && !votando && dados.fase !== 'plenaria'}
				<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => modalPlaca?.abrir()}
					{@attach dica(t('Para erguer o celular ou o notebook como placa na sala.'))}
					><Hand aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Mostrar placa em tela cheia')}</button
				>
			{/if}
		</div>
	{/if}
</div>

{#snippet ponto()}<MessageCircleQuestionMark aria-hidden="true" size={20} strokeWidth={1.75} /> {t('Fazer um ponto ou moção')}{/snippet}

{#if !compacta}
	<Modal bind:this={modalLista} nome={nomeDaLista} classe="modal-acao">
		<h3>{nomeDaLista}</h3>
		{#if emDiscussao}<p>{descreverPonto(emDiscussao)}</p>{/if}
		<ol class="lista" aria-label={nomeDaLista}>
			{#each lista.length ? lista : aSeguir as i, n (i.delegacao?.id ?? n)}
				<li class={[!!id && i.delegacao?.id === id && 'lista-minha']}>
					<NomeDelegacao sigla={comite.sigla} delegacao={i.delegacao} />
					{#if 'lado' in i && i.lado}<span class="selo">{i.lado === 'a_favor' ? t('A favor') : t('Contra')}</span>{/if}
					{#if 'falou' in i && i.falou}<span class="selo selo--ok">{t('Falou')}</span>{/if}
				</li>
			{/each}
		</ol>
		<form method="dialog" class="acoes"><button class="botao botao--secundario">{t('Fechar')}</button></form>
	</Modal>
	<Modal bind:this={modalPlacas} nome={t('Placas levantadas')} classe="modal-acao">
		<h3>{t('Placas levantadas')}</h3>
		<!-- Passo 59: as placas não são uma ordem; quem fala é a presidência que escolhe. -->
		<ul class="lista">
			{#each [...fila].sort((a, b) => (a.delegacao?.nome ?? '').localeCompare(b.delegacao?.nome ?? '')) as pedido (pedido.id)}
				<li><NomeDelegacao sigla={comite.sigla} delegacao={pedido.delegacao} /></li>
			{:else}
				<li class="suave">{t('Nenhuma placa levantada.')}</li>
			{/each}
		</ul>
		<form method="dialog" class="acoes"><button class="botao botao--secundario">{t('Fechar')}</button></form>
	</Modal>
	{#if delegacao}
		<Modal classe="placa" bind:this={modalPlaca} nome={t('Placa de {delegacao}', { delegacao: delegacao.nome })}>
			<Bandeira codigo={delegacao.bandeira} />
			<p>{delegacao.nome}</p>
			<form method="dialog"><button class="botao botao--secundario">{t('Fechar')}</button></form>
		</Modal>
	{/if}
{/if}
<FichaVotacao
	votacao={verVotacao ? dados.votacao : null}
	sigla={comite.sigla}
	delegacoes={dados.delegacoes}
	presentes={new Set((sessao?.presenca ?? []).map((p) => p.delegacao_id))}
	onclose={() => (verVotacao = false)}
/>
