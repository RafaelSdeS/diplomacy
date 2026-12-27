<script lang="ts">
	import FileText from '@lucide/svelte/icons/file-text';
	import UserCheck from '@lucide/svelte/icons/user-check';
	import Siren from '@lucide/svelte/icons/siren';
	import Signature from '@lucide/svelte/icons/signature';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Reply from '@lucide/svelte/icons/reply';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import Mic from '@lucide/svelte/icons/mic';
	import Megaphone from '@lucide/svelte/icons/megaphone';
	import Eye from '@lucide/svelte/icons/eye';
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import Check from '@lucide/svelte/icons/check';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { t, traduzirMensagem } from '#lib/i18n.svelte.ts';
	import { abrirPrevia } from '#lib/ficha.svelte.ts';
	import { formatarDia, formatarHora, formatarQuando, itensAtuais, proximoItem } from '#lib/cronograma.ts';
	import { FASES } from '#lib/votacao.ts';
	import { SELO_NOTA, semVoz, STATUS_NOTA, type StatusNota } from '#lib/crise.ts';
	import { textoEmDebate } from '#lib/ordem.ts';
	import { pendenciasDaDelegacao, pendenciasDaMesa } from '#lib/pendencias.ts';
	import { FORMAS } from '#lib/sessao.ts';
	import { meusComites, rotuloPapel, telaDoPapel } from '#lib/papeis.ts';
	import { agrupar, TABELAS_SALA } from '#lib/sala-de-controle.ts';
	import { dica } from '#lib/dica.ts';
	import AoVivo from '#lib/ui/AoVivo.svelte';
	import TipoItem from '#lib/ui/TipoItem.svelte';
	import AlertaCrise from '#lib/ui/AlertaCrise.svelte';
	import FichaNota from '#lib/ui/FichaNota.svelte';
	import MinhaSessao from '#lib/ui/MinhaSessao.svelte';
	import QuemPreside from '#lib/ui/QuemPreside.svelte';
	import LinhaDoComite from '#lib/ui/LinhaDoComite.svelte';
	import Modal from '#lib/ui/Modal.svelte';
	import Pendencias from '#lib/ui/Pendencias.svelte';
	import Quando from '#lib/ui/Quando.svelte';
	import ResponderEntrevista from '#lib/ui/ResponderEntrevista.svelte';
	import { invalidateAll } from '$app/navigation';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// O relógio da tela anda sozinho, para o cartão "Acontecendo agora" virar na hora certa.
	let agora = $state(new Date());
	$effect(() => {
		const relogio = setInterval(() => (agora = new Date()), 30_000);
		return () => clearInterval(relogio);
	});

	const atuais = $derived(itensAtuais(data.cronograma, agora));
	const proximo = $derived(proximoItem(data.cronograma, agora));
	const vistosEm = $derived(data.avisosVistosEm ? new Date(data.avisosVistosEm) : null);
	const novos = $derived(data.avisos.filter((a) => !vistosEm || new Date(a.criado_em) > vistosEm));
	const junto = (...partes: (string | null | undefined)[]) => partes.filter(Boolean).join(' · ');

	// Passo 32: a sessão ao vivo para o delegado e a mesa.
	let diferenca = $state(0);
	let agoraMs = $state(Date.now());
	$effect(() => {
		if (!data.aoVivo) return;
		const relogio = setInterval(() => (agoraMs = Date.now()), 1000);
		return () => clearInterval(relogio);
	});
	const sigla = $derived(data.minha?.comite_sigla ?? '');
	const estado = $derived(data.aoVivo?.estado ?? null);
	const sessao = $derived(estado?.sessao ?? null);
	const minhaDelegacao = $derived(data.papel === 'delegado' ? (data.minha?.delegacao_id ?? null) : null);
	const preside = $derived(!!minhaDelegacao && sessao?.presidencia?.id === minhaDelegacao && data.aoVivo?.fase === 'debate');
	// Passo 99: para quem está em mais de um comitê, o estado dos outros.
	const outrosComites = $derived(
		meusComites(data.participacoes)
			.filter((p) => p.comite_id !== data.minha?.comite_id)
			.map((p) => ({ ...p, estado: data.comitesAoVivo.find((c) => c.comite_id === p.comite_id && c.sessao_id) }))
	);
	// Passo 107: o evento agora, para a secretaria: a mesma conta da Sala de controle.
	const comitesDoEvento = $derived(data.eventoAgora?.sala.comites ?? []);
	const precisamDeAjuda = $derived(agrupar(comitesDoEvento, agora.getTime() + diferenca).ajuda);
	const NO_CARTAO = 3;
	// Passo 35: a delegação atingida pela crise fica sem voz.
	const impedida = $derived(semVoz(data.aoVivo?.incidentes ?? [], minhaDelegacao, agoraMs + diferenca));
	// Passo 47: a ficha da nota, sem sair da Agora.
	let notaVista = $state<string | null>(null);
	let modalAgora = $state<Modal>();
	let modalAvisos = $state<Modal>();
	let modalCrise = $state<Modal>();
	let modalPress = $state<Modal>();
	// Tecnologia restrita: durante a sessão, a mesa opera o app (a placa fica com ela).
	const restrita = $derived(!!data.aoVivo?.restrita && !!estado);
	const paraJulgar = $derived(
		(sessao?.pontos ?? []).filter((p) => p.status === 'aberto' && p.aprovado_bureau == null).length
	);
	// Passo 46: o que a sala espera da delegação, sem abrir a sessão para descobrir.
	const meusPontos = $derived(
		(sessao?.pontos ?? []).filter((p) => p.status === 'aberto' && p.delegacao?.id === minhaDelegacao).length
	);
	// Passo 63: os working papers da sala. Quem preside vê as propostas com consenso para decidir; o
	// redator, as suas em debate; a mesa, os documentos do tópico atual.
	const topicoAtual = $derived(estado?.topico_atual ?? null);
	const emDebate = $derived(data.aoVivo ? textoEmDebate(data.aoVivo.ordem, topicoAtual) : undefined);
	// Passo 90: a mesma conta do "Para você" de Documentos. Sem rede, sem os documentos da sala, ela não aparece.
	const nosDocumentos = $derived(
		minhaDelegacao && data.aoVivo && data.sala
			? pendenciasDaDelegacao({
					sigla,
					delegacao: { id: minhaDelegacao, situacao: data.aoVivo.delegacoes.find((d) => d.id === minhaDelegacao)?.situacao ?? 'membro' },
					topicos: data.aoVivo.topicos,
					dpos: data.dpos.filter((d) => d.comite_id === data.minha?.comite_id),
					documentos: data.sala.documentos,
					propostas: data.sala.propostas,
					restrita,
					emDebate: emDebate?.id
				})
			: []
	);
	const daMesa = $derived(
		data.papel === 'mesa' && data.sala && data.aoVivo ? pendenciasDaMesa(data.sala.documentos, data.aoVivo.regras.assinaturas_projeto_min) : []
	);
	const minhasPropostas = $derived((data.sala?.propostas ?? []).filter((p) => p.delegacao_id === minhaDelegacao));
	// O sinal de consenso, como na agenda: ninguém contra e o apoio de pelo menos metade das delegações.
	const metade = $derived(Math.ceil((data.aoVivo?.delegacoes.length ?? 0) / 2));
	const paraDecidir = $derived(
		(data.sala?.propostas ?? []).filter(
			(p) => !p.posicoes.some((x) => x.posicao === 'contra') && p.posicoes.filter((x) => x.posicao === 'apoio').length >= metade
		)
	);
	const mesaPreside = $derived(!!data.aoVivo && (data.aoVivo.fase !== 'debate' || !!estado?.mesa_assumiu || !sessao?.presidencia));
	const nadaParaDelegacao = $derived(
		!data.pedidosEntrevista.length && !data.chamadaColetiva && !nosDocumentos.length && !data.bilhetes.length && !meusPontos && !minhasPropostas.length
	);
</script>

<svelte:head>
	<title>{tituloDaAba(t('Agora'))}</title>
</svelte:head>

<p class="rotulo">
	{data.participacoes[0]?.evento_nome} · {formatarDia(new Date().toISOString())}
	{#if data.aoVivo && data.minha?.comite_id}<AoVivo comiteId={data.minha.comite_id} bind:diferenca />{:else if data.eventoAgora}<AoVivo canais={[`secretaria:${data.eventoAgora.id}`]} tabelas={TABELAS_SALA} bind:diferenca />{/if}
</p>
<h1>{t('Agora')}</h1>

{#snippet decidir()}
	<a class="botao botao--pequeno" href={`/documento/${(paraDecidir.find((p) => p.documento.id === emDebate?.id) ?? paraDecidir[0]).documento.id}/sala`} {@attach dica(t('Abre o documento para decidir as propostas que já têm consenso.'))}
		><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {paraDecidir.length === 1 ? t('1 proposta com consenso para decidir') : t('{n} propostas com consenso para decidir', { n: paraDecidir.length })}</a
	>
{/snippet}

<!-- Passo 62 (lote 3): por ordem de importância; duas colunas só quando as duas têm conteúdo. -->
<div class="cartoes cartoes--agora">
	{#if data.aoVivo}<AlertaCrise incidentes={data.aoVivo.incidentes} {diferenca} />{/if}
	{#if preside && sessao}
		<article class="cartao cartao--presidencia" aria-labelledby="c-preside">
			<h2 id="c-preside">{t('Você preside a sessão {n}', { n: sessao.numero })}</h2>
			<a class="botao" href={`/comite/${sigla}/sessao/presidencia`} {@attach dica(t('Dar a palavra, decidir pontos e moções e conduzir as votações.'))}
				><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Abrir o painel')}</a
			>
			{#if paraDecidir.length}
				{@render decidir()}
			{/if}
		</article>
	{/if}

	{#if data.papel === 'delegado' && data.aoVivo}
		<article class="cartao cartao--ao-vivo cartao--largo" aria-labelledby="c-ao-vivo">
			<h2 id="c-ao-vivo">{t('Sessão ao vivo')} · {sigla}</h2>
			{#if !sessao || !estado}
				<p class="suave">{t('Nenhuma sessão aberta.')}</p>
			{:else}
				<div class="ao-vivo-topo">
					{#if !preside}
						<QuemPreside fase={data.aoVivo.fase} mesaAssumiu={estado.mesa_assumiu} motivo={estado.motivo_mesa} presidencia={sessao.presidencia} {minhaDelegacao} {sigla} />
					{/if}
					<p class="suave">{t('Sessão {n}', { n: sessao.numero })} · {FASES[data.aoVivo.fase]} · {FORMAS[estado.forma]}</p>
					<a class="botao botao--secundario botao--pequeno" href={`/comite/${sigla}/sessao`} {@attach dica(t('A lista de oradores, as placas, os pontos e as votações.'))}><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Abrir a sessão')}</a>
				</div>
				<!-- Passo 78: o mesmo palco, a mesma frase e os mesmos botões da Sessão. -->
				<MinhaSessao
					compacta
					comite={{ id: data.minha!.comite_id!, sigla }}
					dados={data.aoVivo}
					{estado}
					ordem={data.aoVivo.ordem}
					instante={agoraMs + diferenca}
					{diferenca}
					delegacao={minhaDelegacao ? { id: minhaDelegacao, nome: data.minha?.delegacao_nome ?? '', bandeira: data.minha?.delegacao_bandeira ?? null } : null}
					{restrita}
					{impedida}
					preside={preside && !estado.mesa_assumiu}
				/>
			{/if}
		</article>
	{/if}

	<!-- Passo 43: o que espera a delegação, cada item a um clique do lugar exato. -->
	<!-- Passo 51 (lote 2): sem pendências e com a sessão ao vivo à vista, o cartão sai (sem ruído). -->
	{#if data.papel === 'delegado' && !(nadaParaDelegacao && data.aoVivo)}
		<article class={['cartao', 'precisa', nadaParaDelegacao ? 'precisa-vazio' : 'cartao--destaque']} aria-labelledby="c-caixa">
			<h2 id="c-caixa">{t('Precisa de você')}</h2>
			<ul class="lista">
				{#if meusPontos}
					<li>
						<a href={`/comite/${sigla}/sessao`}>{t('Seu ponto ou moção espera a mesa')}</a>
						<span class="selo selo--info">{meusPontos}</span>
					</li>
				{/if}
				{#if minhasPropostas.length}
					<li>
						<a href={`/documento/${minhasPropostas[0].documento.id}/sala`}>{t('Suas propostas em debate')}</a>
						<span class="selo selo--info">{minhasPropostas.length}</span>
					</li>
				{/if}
				{#if data.chamadaColetiva}
					<li>
						<a class="botao botao--pequeno" href="/press/coletiva" {@attach dica(t('Vai à coletiva de imprensa, onde sua delegação deve responder.'))}><Megaphone aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Sua delegação foi chamada na coletiva')}</a>
						<span class="detalhe">{data.chamadaColetiva.veiculo?.nome}</span>
					</li>
				{/if}
				{#each data.pedidosEntrevista as e (e.id)}
					<li>
						<span>{t('Pedido de entrevista de {veiculo}', { veiculo: e.veiculo?.nome ?? '' })} <span class="detalhe">{e.tema}</span></span>
						<ResponderEntrevista entrevista={e} onfeito={() => invalidateAll()} />
					</li>
				{/each}
				<Pendencias itens={nosDocumentos} />
				{#each data.bilhetes as b (b.id)}
					<li><span><strong>{b.de?.nome}</strong> {b.texto}</span> <a class="botao botao--secundario botao--pequeno" href={`/comite/${sigla}/mensagens`} {@attach dica(t('Abre as mensagens do comitê para responder ao bilhete.'))}><Reply aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Responder')}</a></li>
				{/each}
				{#if nadaParaDelegacao}
					<li class="suave">{t('Nada esperando você agora.')}</li>
				{/if}
			</ul>
		</article>
	{/if}

	{#if data.papel === 'mesa'}
		<article class="cartao cartao--destaque" aria-labelledby="c-mesa">
			<h2 id="c-mesa">{t('Mesa')} · {sigla}</h2>
			<p>{sessao ? t('Sessão {n} aberta', { n: sessao.numero }) : t('Nenhuma sessão aberta.')}</p>
			<!-- Passo 61: o momento do comitê e o que a mesa faz agora. -->
			{#if estado && data.aoVivo}<LinhaDoComite compacta {sigla} estado={{ fase: data.aoVivo.fase, etapa_plenaria: estado.etapa_plenaria, topico_atual: estado.topico_atual }} papel="mesa" ordem={data.aoVivo.ordem} />{/if}
			<!-- Passo 80: uma ação principal; o que espera a mesa só aparece quando há algo. -->
			<div class="acoes">
				<a class="botao" href={`/comite/${sigla}/sessao/presidencia`} {@attach dica(t('Acompanhar a sessão, julgar os pedidos e confirmar as chegadas.'))}><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Abrir o painel')}</a>
				{#if paraJulgar}
					<a class="botao botao--secundario" href={`/comite/${sigla}/sessao/presidencia`} {@attach dica(t('Os pontos e moções que esperam a mesa julgar se estão em ordem.'))}
						><ClipboardList aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Pedidos para a mesa')} <span class="selo selo--alerta">{paraJulgar}</span></a
					>
				{/if}
				{#if sessao?.avisos.length}
					<a class="botao botao--secundario" href={`/comite/${sigla}/sessao/presidencia`} {@attach dica(t('As delegações que avisaram que chegaram.'))}
						><UserCheck aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Chegadas a confirmar')} <span class="selo selo--alerta">{sessao.avisos.length}</span></a
					>
				{/if}
				{#if data.notasPendentes}
					<a class="botao botao--secundario" href={`/crise/${sigla}`} {@attach dica(t('As notas das delegações, a responder.'))}
						><Siren aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Notas de crise esperando')} <span class="selo selo--alerta">{data.notasPendentes}</span></a
					>
				{/if}
				{#each daMesa as p (p.chave)}
					<a class="botao botao--secundario" href={p.href} {@attach dica(p.dica)}><Signature aria-hidden="true" size={16} strokeWidth={1.75} /> {p.texto} <span class="selo">{p.conta} {t('assinaturas')}</span></a>
				{/each}
				{#if emDebate && !daMesa.some((p) => p.chave === emDebate.id)}
					<a class="botao botao--secundario" href={`/documento/${emDebate.id}/sala`} {@attach dica(emDebate.titulo)}
						>{#if emDebate.tipo === 'projeto'}<ScrollText aria-hidden="true" size={16} strokeWidth={1.75} />{:else}<FileText aria-hidden="true" size={16} strokeWidth={1.75} />{/if} {emDebate.tipo === 'projeto' ? t('Projeto do tópico {n}', { n: topicoAtual ?? 0 }) : t('Working paper em debate')}</a
					>
				{/if}
				{#if mesaPreside && paraDecidir.length}{@render decidir()}{/if}
			</div>
		</article>
	{/if}

	{#if outrosComites.length}
		<article class="cartao" aria-labelledby="c-outros">
			<h2 id="c-outros">{t('Seus outros comitês')}</h2>
			<ul class="lista">
				{#each outrosComites as p (p.comite_id)}
					<li>
						<span><strong>{p.comite_sigla}</strong> · {p.delegacao_nome ?? rotuloPapel(p.papel)} <span class="detalhe">{p.estado ? FASES[p.estado.fase] : t('Nenhuma sessão aberta.')}</span></span>
						<a class="botao botao--secundario botao--pequeno" href={telaDoPapel(p)} aria-label={t('Abrir {comite}', { comite: p.comite_sigla ?? '' })}><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Abrir')}</a>
					</li>
				{/each}
			</ul>
		</article>
	{/if}

	{#if data.principal === 'press'}
		<article class="cartao cartao--destaque" aria-labelledby="c-press-agora">
			<h2 id="c-press-agora">{t('Press')}</h2>
			<ul class="lista">
				{#each data.entrevistas as e (e.id)}
					<li>
						<span>{e.delegacao?.nome} · {e.tema}</span>
						<span class="detalhe">{e.horario ? formatarQuando(e.horario, agora) : ''}</span>
					</li>
				{:else}
					<li class="suave">{t('Nenhuma entrevista marcada.')}</li>
				{/each}
			</ul>
			<div class="acoes">
				<a class="botao" href="/press/escrever" {@attach dica(t('Escreve uma matéria para o jornal do evento.'))}><PenLine aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Escrever')}</a>
				<a class="botao botao--secundario" href="/press/entrevistas" {@attach dica(t('Marca e acompanha as entrevistas com as delegações.'))}><Mic aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Entrevistas')}</a>
			</div>
		</article>
	{/if}

	<!-- Passo 54: com um comitê (mesa), o bloco dele vem em cima e a secretaria fica compacta. -->
	{#if data.secretaria}
		<article class={['cartao', !data.papel && 'cartao--destaque']} aria-labelledby="c-secretaria">
			<h2 id="c-secretaria">{t('Secretaria')}</h2>
			{#if data.eventoAgora}
				{@const emSessao = comitesDoEvento.filter((c) => c.numero !== null).length}
				{@const crises = comitesDoEvento.filter((c) => c.crise).length}
				{@const checkins = data.eventoAgora.sala.checkins_hoje}
				<ul class="evento-agora">
					<li><strong>{precisamDeAjuda.length}</strong> {precisamDeAjuda.length === 1 ? t('comitê precisa de ajuda') : t('comitês precisam de ajuda')}</li>
					<li><strong>{emSessao}</strong> {emSessao === 1 ? t('comitê em sessão') : t('comitês em sessão')}</li>
					<li><strong>{crises}</strong> {crises === 1 ? t('crise em curso') : t('crises em curso')}</li>
					<li><strong>{checkins}</strong> {checkins === 1 ? t('check-in hoje') : t('check-ins hoje')}</li>
				</ul>
				{#if precisamDeAjuda.length}
					<ul class="lista" aria-label={t('Precisam de ajuda')}>
						{#each precisamDeAjuda.slice(0, NO_CARTAO) as { c, parado } (c.id)}
							<li>
								<span><strong>{c.sigla}</strong> <span class="detalhe">{parado.map(traduzirMensagem).join(' · ')}</span></span>
								<a class="botao botao--secundario botao--pequeno" href={`/comite/${c.sigla}/sessao`} aria-label={t('Abrir {comite}', { comite: c.sigla })}><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Abrir')}</a>
							</li>
						{/each}
						{#if precisamDeAjuda.length > NO_CARTAO}<li class="suave">{t('E mais {n}, na Sala de controle.', { n: precisamDeAjuda.length - NO_CARTAO })}</li>{/if}
					</ul>
				{/if}
			{/if}
			<div class="acoes">
				<!-- Passo 107: só o que o menu não tem à mão; o resto está ao lado. -->
				<a class={['botao', data.papel && 'botao--pequeno']} href="/secretaria" {@attach dica(t('Todos os comitês ao vivo: onde a sessão está parada e o que espera a mesa.'))}><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Abrir a Sala de controle')}</a>
				<a class={['botao botao--secundario', data.papel && 'botao--pequeno']} href="/secretaria/checkin" {@attach dica(t('Registra a chegada dos participantes ao evento.'))}><ClipboardCheck aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Check-in')}</a>
			</div>
		</article>
	{/if}

	<!-- Passo 51 (lote 2): o bloco do papel fica em cima; o resto do evento vira linhas curtas,
		 cada uma com o mais recente, e "Ver tudo" abre o resto num modal. -->
	<section class="cartao cartao--largo no-evento" aria-labelledby="c-no-evento">
		<h2 id="c-no-evento">{t('No evento')}</h2>
		<article class="linha-evento" aria-labelledby="c-agora">
			<h3 id="c-agora">{t('Acontecendo agora')}</h3>
			<div class="linha-evento-resumo">
				{#if atuais[0]}
					<p><strong>{atuais[0].titulo}</strong> <TipoItem tipo={atuais[0].tipo} /></p>
					<p class="suave">{junto(atuais[0].local, `${t('até')} ${formatarHora(atuais[0].fim)}`)}</p>
				{:else}
					<p class="suave">{t('Nada no cronograma neste momento.')}</p>
				{/if}
			</div>
			{#if atuais.length > 1 || data.comitesAoVivo.length}
				<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => modalAgora?.abrir()} {@attach dica(t('Mostra tudo o que acontece agora, inclusive nos comitês.'))}>{t('Ver tudo')}</button>
			{/if}
		</article>
		<article class="linha-evento" aria-labelledby="c-depois">
			<h3 id="c-depois">{t('Depois')}</h3>
			<div class="linha-evento-resumo">
				{#if proximo}
					<p><strong>{proximo.titulo}</strong> <TipoItem tipo={proximo.tipo} /></p>
					<p class="suave">{junto(proximo.local, formatarQuando(proximo.inicio, agora))}</p>
				{:else}
					<p class="suave">{t('Nada mais no cronograma.')}</p>
				{/if}
			</div>
			<a class="botao botao--secundario botao--pequeno" href="/cronograma" {@attach dica(t('Todos os horários do evento.'))}><CalendarDays aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Cronograma')}</a>
		</article>
		<article class="linha-evento" aria-labelledby="c-avisos">
			<h3 id="c-avisos">
				{t('Avisos')}
				{#if novos.length > 0}<span class="selo selo--info">{novos.length === 1 ? t('1 aviso novo') : t('{n} avisos novos', { n: novos.length })}</span>{/if}
			</h3>
			<div class="linha-evento-resumo">
				{#if data.avisos[0]}<p class="linha-evento-texto">{data.avisos[0].texto}</p>{:else}<p class="suave">{t('Nenhum aviso.')}</p>{/if}
			</div>
			<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => modalAvisos?.abrir()} {@attach dica(t('Mostra os avisos mais recentes.'))}>{t('Ver tudo')}</button>
		</article>
		{#if data.respostasCrise.length}
			<article class="linha-evento" aria-labelledby="c-crise">
				<h3 id="c-crise">{t('Respostas da mesa às suas notas')} <span class="selo">{data.respostasCrise.length}</span></h3>
				<div class="linha-evento-resumo">
					<p class="linha-evento-texto">
						<button class="abre-ficha" type="button" onclick={() => (notaVista = data.respostasCrise[0].id)} {@attach dica(t('Mostra a nota e a resposta da mesa.'))}>{data.respostasCrise[0].titulo}</button>
						<span class="detalhe">{data.respostasCrise[0].resposta}</span>
					</p>
				</div>
				<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => modalCrise?.abrir()} {@attach dica(t('Mostra todas as respostas da crise à sua delegação.'))}>{t('Ver tudo')}</button>
			</article>
		{/if}
		{#if data.citacoes.length}
			<article class="linha-evento" aria-labelledby="c-press">
				<h3 id="c-press">{t('Na press')} <span class="selo">{data.citacoes.length}</span></h3>
				<div class="linha-evento-resumo">
					<p class="linha-evento-texto">
						<button class="abre-ficha" type="button" onclick={() => abrirPrevia('noticia', data.citacoes[0].id)} {@attach dica(t('Lê a matéria sem sair desta tela.'))}>{data.citacoes[0].titulo}</button>
						<span class="detalhe">{t('{veiculo} cita a sua delegação', { veiculo: data.citacoes[0].veiculo?.nome ?? '' })}</span>
					</p>
				</div>
				<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => modalPress?.abrir()} {@attach dica(t('Mostra todas as matérias que citam sua delegação.'))}>{t('Ver tudo')}</button>
			</article>
		{/if}
	</section>
</div>

<Modal bind:this={modalAgora} nome={t('Acontecendo agora')} classe="modal-acao">
	<h3>{t('Acontecendo agora')}</h3>
	{#each data.comitesAoVivo as c (c.comite?.sigla)}
		<p class="topico-atual">
			<span class="rotulo">{c.comite?.sigla}</span>
			{c.fase === 'debate' && c.topico_atual ? `${t('Em debate')}: ${c.comite?.topicos[c.topico_atual - 1]}` : FASES[c.fase]}
		</p>
	{/each}
	{#each atuais as item (item.id)}
		<p><strong>{item.titulo}</strong> <TipoItem tipo={item.tipo} /></p>
		<p class="suave">{junto(item.local, `${t('até')} ${formatarHora(item.fim)}`)}</p>
	{/each}
	<form method="dialog" class="acoes"><button class="botao botao--secundario">{t('Fechar')}</button></form>
</Modal>
<Modal bind:this={modalAvisos} nome={t('Avisos')} classe="modal-acao">
	<h3>{t('Avisos')}</h3>
	<ul class="lista">
		{#each data.avisos.slice(0, 5) as aviso (aviso.id)}
			<li><span>{aviso.texto} <span class="detalhe"><Quando iso={aviso.criado_em} /></span></span></li>
		{:else}
			<li class="suave">{t('Nenhum aviso.')}</li>
		{/each}
	</ul>
	<div class="acoes">
		<a class="botao botao--secundario" href="/avisos" {@attach dica(t('Abre a página com todos os avisos.'))}>{t('Ver todos os avisos')}</a>
		<button class="botao botao--secundario" type="button" onclick={() => modalAvisos?.fechar()}>{t('Fechar')}</button>
	</div>
</Modal>
<Modal bind:this={modalCrise} nome={t('Respostas da mesa às suas notas')} classe="modal-acao">
	<h3>{t('Respostas da mesa às suas notas')}</h3>
	<ul class="lista">
		{#each data.respostasCrise as nota (nota.id)}
			<li>
				<span>
					<span class="selo {SELO_NOTA[nota.status as StatusNota]}">{STATUS_NOTA[nota.status as StatusNota]}</span>
					<button class="abre-ficha" type="button" onclick={() => (notaVista = nota.id)} {@attach dica(t('Mostra a nota e a resposta da mesa.'))}>{nota.titulo}</button>
					<span class="detalhe">{nota.resposta}</span>
				</span>
			</li>
		{/each}
	</ul>
	<div class="acoes">
		{#if data.respostasCrise[0]}
			<a class="botao botao--secundario" href={`/comite/${data.participacoes.find((p) => p.comite_id === data.respostasCrise[0].comite_id)?.comite_sigla}/crise`}
				{@attach dica(t('Abre a página de crise do comitê, com todas as notas.'))}
				><Eye aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Ver as notas de crise')}</a
			>
		{/if}
		<button class="botao botao--secundario" type="button" onclick={() => modalCrise?.fechar()}>{t('Fechar')}</button>
	</div>
</Modal>
<Modal bind:this={modalPress} nome={t('Na press')} classe="modal-acao">
	<h3>{t('Na press')}</h3>
	<ul class="lista">
		{#each data.citacoes as n (n.id)}
			<li>
				<span>
					<button class="abre-ficha" type="button" onclick={() => abrirPrevia('noticia', n.id)} {@attach dica(t('Lê a matéria sem sair desta tela.'))}>{n.titulo}</button>
					<span class="detalhe">{t('{veiculo} cita a sua delegação', { veiculo: n.veiculo?.nome ?? '' })}</span>
				</span>
			</li>
		{/each}
	</ul>
	<form method="dialog" class="acoes"><button class="botao botao--secundario">{t('Fechar')}</button></form>
</Modal>

<FichaNota nota={data.respostasCrise.find((n) => n.id === notaVista)} onclose={() => (notaVista = null)} />
