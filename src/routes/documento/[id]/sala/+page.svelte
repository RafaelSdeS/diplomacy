<script lang="ts">
	import Vote from '@lucide/svelte/icons/vote';
	import Signature from '@lucide/svelte/icons/signature';
	import Save from '@lucide/svelte/icons/save';
	import FileText from '@lucide/svelte/icons/file-text';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { ehDaMesa } from '#lib/papeis.ts';
	import { afterNavigate, goto } from '$app/navigation';
	import { Acoes, mensagemDeErro } from '#lib/acoes.svelte.ts';
	import { supabase } from '#lib/supabase.ts';
	import { formatarDocumento } from '#lib/formatacao.ts';
	import { doTopico } from '#lib/ordem.ts';
	import { aVista, foraDaTela, movimento, realcar } from '#lib/realce.ts';
	import { guardarRascunho, lerCampos } from '#lib/rascunho.ts';
	import { DESFECHO, temConsenso, type Posicao } from '#lib/propostas.ts';
	import { dica } from '#lib/dica.ts';
	import { sugerirVerbos } from '#lib/verbos.ts';
	import AlertaCrise from '#lib/ui/AlertaCrise.svelte';
	import AoVivo from '#lib/ui/AoVivo.svelte';
	import Confirmar from '#lib/ui/Confirmar.svelte';
	import Modal from '#lib/ui/Modal.svelte';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import ItemProposta from '#lib/ui/Proposta.svelte';
	import PropostasAbertas from '#lib/ui/PropostasAbertas.svelte';
	import ProximaProposta from '#lib/ui/ProximaProposta.svelte';
	import RascunhoGuardado from '#lib/ui/RascunhoGuardado.svelte';
	import TrilhaDoTopico from '#lib/ui/TrilhaDoTopico.svelte';
	import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
	import Crosshair from '@lucide/svelte/icons/crosshair';
	import Eraser from '@lucide/svelte/icons/eraser';
	import Gavel from '@lucide/svelte/icons/gavel';
	import ListPlus from '@lucide/svelte/icons/list-plus';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import Printer from '@lucide/svelte/icons/printer';
	import SpellCheck from '@lucide/svelte/icons/spell-check';
	import type { PageProps } from './$types';

	// Passo 63: o documento da sala. No working paper de cada item da agenda, os redatores dos
	// blocos (ou a delegação sem bloco) propõem; todas as delegações marcam posição num toque; quem
	// preside a sessão aceita ou rejeita depois do debate, como na agenda. A mesa transforma os
	// working papers em projeto, que nasce fechado (só correções de forma) e vai à fase de ação.
	// Passo 64: o texto limpo à esquerda e o resumo à direita; cada cláusula abre um painel.
	// Passo 69: a resposta à crise é da sala também. Aberta como o working paper enquanto a crise
	// dura, ela vai direto à fase de ação com as assinaturas do projeto.
	let { data }: PageProps = $props();

	type Proposta = (typeof data.propostas)[number];
	type Acao = 'alterar' | 'incluir' | 'retirar' | 'mover';
	const TIPO: Record<string, string> = { preambular: t('Preambular'), operativa: t('Operativa'), subitem: t('Subitem'), texto: t('Texto livre') };

	const d = $derived(data.documento);
	const sigla = $derived(data.comite.sigla);
	const ehWp = $derived(d.tipo === 'working_paper');
	const ehCrise = $derived(d.tipo === 'resolucao_crise');
	// A crise desta resposta, enquanto dura (e o desfecho, por um minuto).
	const crises = $derived(data.incidentes.filter((i) => i.id === d.incidente_id));
	const criseAberta = $derived(crises.some((i) => !i.encerrado_em));
	const aberto = $derived((ehWp || (ehCrise && criseAberta)) && d.status === 'rascunho');
	let diferenca = $state(0);
	const ehMesa = $derived(ehDaMesa(data.participacoes, d.comite_id));
	// Quem entra num bloco passa a escrita ao redator; sem bloco, a delegação é a própria redatora.
	const possoPropor = $derived(aberto && !!data.eu && (!data.meuBloco || data.meuBloco.redator));
	// Passo 92: quem não é redator vê quem propõe por ele, em vez de só não ver o botão.
	const redatores = $derived(aberto && data.meuBloco && !data.meuBloco.redator ? (data.meuBloco.bloco?.membros ?? []).filter((m) => m.redator).map((m) => m.delegacao?.nome) : []);
	const possoFocar = $derived(aberto && (data.podePresidir || ehMesa));
	const decido = $derived(aberto && data.podePresidir);
	const corrijo = $derived(ehMesa && d.tipo === 'projeto' && (d.status === 'enviado' || d.status === 'aprovado_mesa'));
	// A cláusula abre o painel quando há o que fazer nela: propor, marcar posição, decidir ou corrigir.
	const interativo = $derived(aberto || corrijo);
	const emAcao = $derived(!ehWp && (d.status === 'aprovado_mesa' || d.status === 'em_votacao'));
	const projeto = $derived(data.irmaos.find((x) => x.tipo === 'projeto'));
	const titulo = $derived(
		ehWp
			? d.titulo
			: ehCrise
				? t('Resposta à crise: {titulo}', { titulo: d.titulo })
				: d.status === 'aprovado'
					? t('Resolução do tópico {n}', { n: d.topico ?? 0 })
					: t('Projeto de resolução')
	);

	const formatado = $derived(formatarDocumento(data.clausulas, data.comite, data.assinaturas.map((a) => a.nome_oficial)));
	// O nome de cada cláusula ("Operativa 2", "Subitem 2.a"), para o painel.
	const nomes = $derived(
		new Map<string, string>([
			...formatado.textos.map((x) => [x.id, TIPO.texto] as const),
			...formatado.preambulares.map((x) => [x.id, TIPO.preambular] as const),
			...formatado.operativas.flatMap((o) => [
				[o.id, `${TIPO.operativa} ${o.numero}`] as const,
				...o.subitens.map((s) => [s.id, `${TIPO.subitem} ${o.numero}.${s.letra}`] as const)
			])
		])
	);
	const trecho = (id: string | null) => {
		const c = data.clausulas.find((x) => x.id === id);
		return !c ? t('(cláusula retirada)') : c.texto.length > 60 ? `${c.texto.slice(0, 60)}…` : c.texto;
	};

	// As propostas: abertas no painel da cláusula; as decididas no histórico.
	const consenso = (p: Proposta) => temConsenso(p.posicoes, data.totalDelegacoes);
	const minha = (p: Proposta) => p.posicoes.find((q) => q.delegacao_id === data.eu)?.posicao;
	const abertas = $derived(data.propostas.filter((p) => p.status === 'aberta'));
	const decididas = $derived(
		data.propostas.filter((p) => p.status !== 'aberta').sort((a, b) => (b.decidida_em ?? '').localeCompare(a.decidida_em ?? ''))
	);
	// As propostas de uma cláusula (null: as cláusulas novas no fim do texto).
	const lugar = (p: Proposta) => (p.acao === 'incluir' ? p.depois_de : p.clausula_id);
	const daClausula = (id: string | null) => abertas.filter((p) => lugar(p) === id);
	const novasNoFim = $derived(daClausula(null));
	const descrever = (p: Proposta) =>
		p.acao === 'alterar'
			? t('Mudar para: "{texto}"', { texto: p.texto_novo ?? '' })
			: p.acao === 'retirar'
				? t('Retirar a cláusula')
				: p.acao === 'mover'
					? p.depois_de
						? t('Mover para depois de "{outra}"', { outra: trecho(p.depois_de) })
						: t('Mover para o começo')
					: t('Incluir ({tipo}): "{texto}"', { tipo: TIPO[p.tipo ?? 'operativa'], texto: p.texto_novo ?? '' });

	// Passo 97: numa mudança de texto, o de hoje e o proposto, para mostrar só o que muda.
	const muda = (p: Proposta) => {
		const c = p.acao === 'alterar' ? data.clausulas.find((x) => x.id === p.clausula_id) : undefined;
		return c && { antes: c.texto, depois: p.texto_novo ?? '' };
	};

	const tela = new Acoes('app:sala');
	const { executar } = tela;
	const marcar = (p: Proposta, x: Posicao | null) => executar(supabase.rpc('marcar_posicao_proposta', { p_proposta: p.id, p_posicao: x as string }));
	const decidir = (p: Proposta, aceitar: boolean) =>
		executar(
			supabase.rpc('decidir_proposta', { p_proposta: p.id, p_aceitar: aceitar }),
			aceitar ? t('Proposta aceita: o texto mudou.') : t('Proposta rejeitada.')
		);

	// Passo 64: o painel à direita. A cláusula abre com o texto, os verbos (cada um troca o
	// painel pelo formulário dele) e as propostas; sem cláusula, as cláusulas novas do fim.
	type Modo = 'ver' | 'corrigir' | Acao;
	let painelAberto = $state(false);
	let alvoId = $state<string | null>(null);
	let modo = $state<Modo>('ver');
	const alvo = $derived(alvoId ? data.clausulas.find((c) => c.id === alvoId) : undefined);
	// Passo 95: a cláusula da linha sob o mouse, ao lado, ou a do painel aberto ('': as novas no fim).
	let apontada = $state<string>();
	const destaque = $derived(painelAberto ? (alvoId ?? '') : apontada);
	// Passo 97: o sentido contrário, a cláusula sob o mouse no texto: a lista destaca as propostas dela.
	let noTexto = $state<string>();
	// A próxima proposta sem a posição de quem lê, fora da cláusula aberta (as dela já estão à vista).
	const proxima = $derived(data.eu && aberto ? abertas.find((p) => !minha(p) && lugar(p) !== alvoId) : undefined);
	let texto = $state('');
	let tipo = $state<'preambular' | 'operativa'>('operativa');
	let depois = $state('');
	let motivo = $state('');
	let correcao = $state('');
	function abrir(id: string | null, novoModo: Modo = 'ver') {
		alvoId = id;
		tela.mensagem = '';
		irPara(novoModo);
		painelAberto = true;
	}
	function irPara(novoModo: Modo) {
		modo = novoModo;
		tela.erro = '';
		const r = lerCampos<{ texto: string; tipo: typeof tipo; depois: string; motivo: string }>(chaveDoRascunho(novoModo));
		original = novoModo === 'alterar' ? (alvo?.texto ?? '') : '';
		texto = r.texto ?? original;
		tipo = r.tipo ?? (alvo?.tipo === 'preambular' ? 'preambular' : 'operativa');
		depois = data.clausulas.some((c) => c.id === r.depois) ? r.depois! : '';
		motivo = r.motivo ?? '';
		correcao = alvo?.texto ?? '';
	}
	// Passo 97: o que foi escrito numa proposta fica no aparelho até ela ser feita ou descartada: o Escape,
	// o "Voltar" e recarregar a página não o perdem.
	const chaveDoRascunho = (m: Modo) => `proposta:${d.id}:${m}:${alvoId ?? 'fim'}`;
	let original = $state('');
	const escrito = $derived((!!texto.trim() && texto !== original) || !!motivo.trim() || !!depois);
	$effect(() => {
		if (!painelAberto || modo === 'ver' || modo === 'corrigir') return;
		guardarRascunho(chaveDoRascunho(modo), escrito ? JSON.stringify({ texto, tipo, depois, motivo }) : '');
	});
	function descartar() {
		guardarRascunho(chaveDoRascunho(modo), '');
		irPara(modo);
	}

	// Passo 97: o texto abre na cláusula em foco, e um botão volta a ela quando sai da tela. Com a página
	// já aberta, a tela não pula sozinha.
	let focoFora = $state(false);
	const emFoco = () => document.getElementById('clausula-em-foco');
	function irAoFoco() {
		emFoco()?.scrollIntoView({ block: 'center', behavior: movimento() });
		emFoco()?.focus({ preventScroll: true });
	}
	afterNavigate(({ type }) => {
		// Ao voltar, vale a rolagem de antes; com um filtro no endereço, quem chega veio pela lista.
		// Rola só o que falta: num texto curto, o topo com as ações continua à vista.
		if (!aberto || type === 'popstate' || location.search) return;
		const rolar = () => emFoco()?.scrollIntoView({ block: 'nearest' });
		rolar();
		// A letra do documento chega depois, o texto cresce e a cláusula sairia da tela: rola de novo, se
		// a pessoa ainda não rolou.
		const y = scrollY;
		void document.fonts.ready.then(() => scrollY === y && rolar());
	});
	const TITULO = $derived<Record<Acao, string>>({
		alterar: t('Mudar o texto'),
		incluir: alvoId ? t('Incluir uma cláusula depois desta') : t('Propor uma cláusula nova'),
		mover: t('Mudar de lugar'),
		retirar: t('Retirar do texto')
	});
	async function propor(evento: SubmitEvent) {
		evento.preventDefault();
		const acao = modo as Acao;
		const ok = await executar(
			supabase.rpc('propor_no_documento', {
				p_documento: d.id,
				p_acao: acao,
				p_clausula: acao === 'incluir' ? undefined : (alvoId ?? undefined),
				p_texto: acao === 'alterar' || acao === 'incluir' ? texto : undefined,
				p_tipo: acao === 'incluir' ? tipo : undefined,
				p_depois: acao === 'incluir' ? (alvoId ?? undefined) : acao === 'mover' ? depois || undefined : undefined,
				p_motivo: motivo || undefined
			}),
			t('Proposta feita, já com o apoio da sua delegação. A sala debate e marca a posição; quem preside decide.')
		);
		// Feita, o painel volta à cláusula, com a proposta na lista; a cláusula nova do fim fecha.
		if (ok) {
			guardarRascunho(chaveDoRascunho(acao), '');
			if (alvoId) modo = 'ver';
			else painelAberto = false;
		}
	}
	const vizinhas = $derived(alvo ? data.clausulas.filter((c) => c.id !== alvo.id && c.tipo === alvo.tipo && c.pai_id === alvo.pai_id) : []);

	// A mesa faz as correções de forma no projeto.
	async function salvarCorrecao(evento: SubmitEvent) {
		evento.preventDefault();
		if (!alvo) return;
		const ok = await executar(
			supabase.rpc('corrigir_clausula', { p_clausula: alvo.id, p_texto: correcao, p_versao: alvo.versao }),
			t('Correção salva.')
		);
		if (ok) modo = 'ver';
	}

	// Assinaturas: o working paper e a resposta à crise abertos, qualquer delegação; o projeto, as
	// membros, até a fase de ação.
	const assinei = $derived(data.assinaturas.some((a) => a.id === data.eu));
	const possoAssinar = $derived(!!data.eu && (d.tipo === 'projeto' ? d.status === 'enviado' && !data.observadora : aberto));
	const minimo = $derived(data.regras.assinaturas_projeto_min);
	const assinaturasQueContam = $derived(data.assinaturas.filter((a) => a.situacao === 'membro').length);
	// A mesa leva à fase de ação o projeto fechado, ou a resposta à crise ainda aberta.
	const levoAAcao = $derived(ehMesa && (d.tipo === 'projeto' ? d.status === 'enviado' : ehCrise && aberto));

	async function transformar() {
		tela.erro = tela.mensagem = '';
		const { data: id, error } = await supabase.rpc('transformar_em_projeto', { p_comite: d.comite_id, p_topico: d.topico ?? 0 });
		if (error) tela.erro = mensagemDeErro(error);
		else await goto(`/documento/${id}/sala`);
	}
	const situacao = $derived(
		ehCrise
			? d.status === 'rascunho'
				? aberto
					? t('Aberta a propostas enquanto a crise dura. Os redatores dos blocos (ou a delegação sem bloco) propõem; toda delegação marca a posição; quem preside aceita ou rejeita. Com {n} assinaturas de membros, a mesa a leva à fase de ação.', { n: minimo })
					: t('A crise terminou: a resposta fica só para leitura.')
				: d.status === 'aprovado'
					? t('Aprovada: é a resolução de crise do comitê.')
					: t('Na fase de ação: a mesa pergunta se alguma delegação se opõe; com objeção, vai a voto.')
			: ehWp
				? aberto
					? t('Aberto a propostas. Os redatores dos blocos (ou a delegação sem bloco) propõem; toda delegação marca a posição; quem preside a sessão aceita ou rejeita depois do debate.')
					: t('Este working paper virou o projeto do tópico e fica só para leitura.')
				: d.status === 'enviado'
					? t('O texto está fechado: só a mesa faz correções de forma. Com {n} assinaturas, a mesa o leva à fase de ação.', { n: minimo })
					: d.status === 'aprovado'
						? t('Aprovado: é a resolução do tópico.')
						: d.status === 'rejeitado'
							? t('Rejeitado na votação. Os working papers do tópico reabriram para propostas.')
							: t('Na fase de ação: a mesa pergunta se alguma delegação se opõe; com objeção, vai a voto.')
	);
</script>

{#snippet avisos()}
	{#if tela.erro}<p class="erro" role="alert">{tela.erro}</p>{/if}
	{#if tela.mensagem}<p class="sucesso" role="status">{tela.mensagem}</p>{/if}
{/snippet}

{#snippet proposta(p: Proposta)}
	<ItemProposta
		{sigla}
		texto={descrever(p)}
		muda={muda(p)}
		quando={p.criado_em}
		autor={p.delegacao}
		bloco={p.bloco?.nome}
		motivo={p.motivo}
		posicoes={p.posicoes}
		delegacoes={data.totalDelegacoes}
		minha={minha(p)}
		onmarcar={data.eu && aberto ? (x) => marcar(p, x) : undefined}
		ondecidir={decido ? (aceitar) => decidir(p, aceitar) : undefined}
		onretirar={aberto && data.eu && p.delegacao?.id === data.eu ? () => executar(supabase.rpc('retirar_proposta', { p_proposta: p.id }), t('Proposta retirada.')) : undefined}
	/>
{/snippet}

<!-- Passo 92: quem propõe pela delegação, e onde levar a sugestão. -->
{#snippet quemPropoe()}
	<p class="quem-propoe">
		<span>{t('Quem propõe pelo bloco {bloco}: {redatores}.', { bloco: data.meuBloco?.bloco?.nome ?? '', redatores: redatores.join(', ') })}</span>
		<a class="botao botao--secundario botao--pequeno" href={`/comite/${sigla}/mensagens?conversa=bl:${data.meuBloco?.bloco?.id}`} {@attach dica(t('Leve a sua sugestão ao redator na conversa do bloco.'))}
			><MessagesSquare aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Conversa do bloco')}</a
		>
	</p>
{/snippet}

<!-- Passo 64: a cláusula é uma linha limpa, com no máximo dois selos; clicar abre o painel. -->
{#snippet linha(textoFormatado: string, numero: string, propostas: Proposta[], foco: boolean)}
	<span class="clausula-sala-texto">{#if numero}<span class="numero">{numero}</span>{/if}{textoFormatado}</span>
	{#if foco || propostas.length}
		<span class="linha-item-selos">
			{#if foco}<span class="selo selo--info">{t('em foco')}</span>{/if}
			{#if propostas.length}
				<span class={['selo', propostas.some(consenso) && 'selo--ok']}>{propostas.length === 1 ? t('1 proposta') : t('{n} propostas', { n: propostas.length })}</span>
			{/if}
		</span>
	{/if}
{/snippet}

{#snippet bloco(id: string, textoFormatado: string, numero = '')}
	{@const foco = d.clausula_em_foco_id === id}
	{#if interativo}
		<button
			class={['linha-item', foco && 'linha-item--foco', destaque === id && 'linha-item--realce']}
			type="button"
			aria-haspopup="dialog"
			id={foco ? 'clausula-em-foco' : undefined}
			data-lugar={id}
			onclick={() => abrir(id)}
			{@attach aVista(destaque === id)}
			{@attach foco && foraDaTela((x) => (focoFora = x))}
		>
			{@render linha(textoFormatado, numero, daClausula(id), foco)}
		</button>
	{:else}
		<p class={['linha-item', foco && 'linha-item--foco', destaque === id && 'linha-item--realce']} {@attach aVista(destaque === id)}>{@render linha(textoFormatado, numero, [], foco)}</p>
	{/if}
{/snippet}

<svelte:head>
	<title>{tituloDaAba(titulo, sigla)}</title>
</svelte:head>

<p class="rotulo">
	{[ehWp && t('Working paper'), d.topico && t('Tópico {n}', { n: d.topico })].filter(Boolean).join(' · ')}
	<AoVivo comiteId={d.comite_id} documentoId={d.id} dependencia="app:sala" bind:diferenca />
</p>
<h1>{titulo}</h1>
{#if ehCrise}<AlertaCrise incidentes={crises} {diferenca} compacta naResposta />{/if}
{#if d.topico}<TrilhaDoTopico {sigla} mesa={ehMesa} compacta emDebate={d.topico === data.comite.estado?.topico_atual} aqui={ehWp ? 'working_papers' : d.status === 'aprovado' ? 'resolucao' : 'projeto'} {...doTopico(data.ordem, d.topico)} />{/if}

{#if !painelAberto}{@render avisos()}{/if}

<!-- A ação principal de cada papel, sem rolar. -->
<div class="acoes">
	<!-- Passo 82: no celular, as duas ações da delegação ficam presas ao pé: o texto é comprido. -->
	{#if possoPropor || possoAssinar}
		<div class="sala-acoes presa-ao-pe">
			{#if possoPropor}
				<button class="botao" type="button" aria-haspopup="dialog" onclick={() => abrir(null, 'incluir')} {@attach dica(t('Sugerir um texto novo, que a sala debate antes de entrar.'))}
					><ListPlus aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Propor uma cláusula nova')}</button
				>
			{/if}
			{#if possoAssinar}
				<button
					class={['botao', assinei && 'botao--secundario']}
					type="button"
					{@attach dica(assinei ? t('Sua delegação deixa de apoiar o documento.') : t('Sua delegação mostra acordo com o texto e apoia o documento.'))}
					onclick={() =>
						executar(supabase.rpc('assinar', { p_documento: d.id, p_assinar: !assinei }), assinei ? t('Assinatura retirada.') : t('Documento assinado.'))}
					><Signature aria-hidden="true" size={16} strokeWidth={1.75} /> {assinei ? t('Retirar a assinatura') : t('Assinar')}</button
				>
			{/if}
		</div>
	{/if}
	{#if redatores.length}{@render quemPropoe()}{/if}
	{#if ehMesa && ehWp && aberto}
		<Confirmar
			classe="botao botao--secundario"
			rotulo={t('Transformar em projeto')}
			icone={ScrollText}
			pergunta={t('Transformar os working papers do tópico {n} em projeto?', { n: d.topico ?? 0 })}
			explicacao={t('O app junta os working papers do tópico: primeiro os preâmbulos, depois as operativas, na ordem dos itens. As assinaturas passam junto, e as propostas ainda em debate ficam de fora.')}
			acao={transformar}
		/>
	{/if}
	{#if levoAAcao}
		{#if assinaturasQueContam >= minimo}
			<Confirmar
				classe="botao"
				rotulo={t('Levar à fase de ação')}
				icone={Gavel}
				pergunta={ehCrise ? t('Levar a resposta à crise à fase de ação?') : t('Levar o projeto à fase de ação?')}
				explicacao={ehCrise
					? t('O texto e as assinaturas deixam de mudar, e as propostas ainda em debate ficam de fora. A mesa pergunta se alguma delegação se opõe; com objeção, vai a voto.')
					: t('As assinaturas deixam de mudar. Um signatário lê o projeto, e a mesa pergunta se alguma delegação se opõe.')}
				acao={() =>
					executar(
						supabase.rpc('aprovar_documento', { p_documento: d.id, p_aprovar: true }),
						ehCrise ? t('A resposta à crise está na fase de ação.') : t('O projeto está na fase de ação.')
					)}
			/>
		{:else}
			<button class="botao" type="button" {@attach dica(t('Faltam assinaturas: {n} de {min}.', { n: assinaturasQueContam, min: minimo }), true)}
				><Gavel aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Levar à fase de ação')}</button
			>
		{/if}
	{/if}
	<!-- Passo 64: da fase de ação à resolução, a um clique. -->
	{#if emAcao && ehMesa}
		<a class="botao" href={`/comite/${sigla}/sessao/presidencia?projetos`} {@attach dica(t('Abre os projetos no Painel: consenso ou votação.'))}
			><Gavel aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Conduzir a fase de ação')}</a
		>
	{:else if emAcao}
		<a class="botao botao--secundario" href={`/comite/${sigla}/sessao`} {@attach dica(t('A fase de ação acontece na sessão.'))}><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Acompanhar na Sessão')}</a>
	{/if}
	{#if d.status === 'aprovado'}
		<a class="botao" href={`/imprimir/documento/${d.id}`} {@attach dica(t('O documento formatado, pronto para imprimir ou guardar.'))}
			><Printer aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Imprimir ou salvar como PDF')}</a
		>
		<a class="botao botao--secundario" href={`/comite/${sigla}/votacoes`} {@attach dica(t('Abre os resultados das votações do comitê.'))}><Vote aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Votações')}</a>
	{/if}
	{#if ehWp && !aberto && projeto}
		<a class="botao" href={`/documento/${projeto.id}/sala`} {@attach dica(t('Este working paper já virou projeto: o debate segue lá.'))}><ScrollText aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Abrir o projeto do tópico')}</a>
	{/if}
	<!-- Passo 66: os outros documentos do tópico ficam num menu, sem disputar a atenção com o texto. -->
	{#if data.irmaos.length > 1}
		<details class="mais-opcoes documentos-do-topico">
			<summary class="botao botao--secundario botao--pequeno" {@attach dica(t('Os outros working papers e o projeto deste tópico.'))}
				><FileText aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Documentos do tópico ({n})', { n: data.irmaos.length })}</summary
			>
			<nav class="mais-opcoes-corpo" aria-label={t('Documentos do tópico')}>
				{#each data.irmaos as x (x.id)}
					<a class="botao botao--opcao botao--pequeno" href={`/documento/${x.id}/sala`} aria-current={x.id === d.id ? 'page' : undefined}
						><ScrollText aria-hidden="true" size={16} strokeWidth={1.75} /> {x.tipo === 'projeto' ? t('Projeto') : x.titulo}</a
					>
				{/each}
			</nav>
		</details>
	{/if}
</div>

<div class="editor-topico">
	<article class="cartao folha documento-sala" aria-label={t('Texto do documento')} {@attach realcar((x) => (noTexto = x))}>
		{#each formatado.textos as x (x.id)}{@render bloco(x.id, x.texto)}{/each}
		{#each formatado.preambulares as x (x.id)}{@render bloco(x.id, x.texto)}{/each}
		{#if formatado.preambulares.length || formatado.operativas.length}<p class="linha-do-comite">{formatado.linhaDoComite}</p>{/if}
		{#each formatado.operativas as o (o.id)}
			{@render bloco(o.id, o.texto, `${o.numero}.`)}
			{#each o.subitens as s (s.id)}{@render bloco(s.id, s.texto, `${s.letra})`)}{/each}
		{/each}
		{#if !data.clausulas.length}
			<p class="suave">{aberto ? t('Nenhuma cláusula ainda. Os redatores propõem as primeiras.') : t('Nenhuma cláusula.')}</p>
		{/if}
		{#if novasNoFim.length}
			<button
				class={['linha-item linha-item--novas', destaque === '' && 'linha-item--realce']}
				type="button"
				aria-haspopup="dialog"
				data-lugar=""
				onclick={() => abrir(null)}
				{@attach aVista(destaque === '')}
			>
				<span>{novasNoFim.length === 1 ? t('1 cláusula nova proposta') : t('{n} cláusulas novas propostas', { n: novasNoFim.length })}</span>
				{#if novasNoFim.some(consenso)}<span class="selo selo--ok">{t('consenso')}</span>{/if}
			</button>
		{/if}
		{#if formatado.signatarios}<p class="signatarios">{formatado.signatarios}</p>{/if}
		{#if focoFora}
			<div class="ir-ao-foco">
				<button class="botao botao--pequeno" type="button" onclick={irAoFoco} {@attach dica(t('Rola o texto até a cláusula que a sala debate agora.'))}
					><Crosshair aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Ir para a cláusula em foco')}</button
				>
			</div>
		{/if}
	</article>

	<aside class="editor-lado" aria-label={t('Resumo do documento')} {@attach realcar((x) => (apontada = x))}>
		<p class="suave">{situacao}</p>
		{#if aberto}
			{#key d.id}
				<PropostasAbertas
					itens={abertas.map((p) => ({ ...p, texto: descrever(p), muda: muda(p), onde: p.acao === 'incluir' ? undefined : nomes.get(p.clausula_id ?? ''), lugar: lugar(p) }))}
					delegacoes={data.totalDelegacoes}
					comite={d.comite_id}
					documento={d.id}
					eu={data.eu}
					realce={noTexto}
					onabrir={abrir}
					onmarcar={(id, x) => executar(supabase.rpc('marcar_posicao_proposta', { p_proposta: id, p_posicao: x as string }))}
				/>
			{/key}
		{/if}
		{#if decididas.length}
			<details>
				<summary>{t('Decididas ({n})', { n: decididas.length })}</summary>
				<ul class="lista lista--compacta">
					{#each decididas as p (p.id)}
						<li data-lugar={lugar(p) ?? undefined}>
							<span>
								{descrever(p)}
								<span class="detalhe">{#if p.delegacao}<NomeDelegacao {sigla} delegacao={p.delegacao} />{/if}</span>
							</span>
							<span class={['selo', DESFECHO()[p.status].selo]}>{DESFECHO()[p.status].nome}</span>
						</li>
					{/each}
				</ul>
			</details>
		{/if}
		<section aria-labelledby="t-assinaturas">
			<h2 id="t-assinaturas">{t('Assinaturas')} <span class="selo">{data.assinaturas.length}</span></h2>
			<p class="suave">
				{ehWp
					? t('Assinar mostra acordo com o texto. Quando o working paper vira projeto, as assinaturas passam junto (menos as das observadoras).')
					: ehCrise
						? t('A resposta precisa de {n} assinaturas de delegações membros para ir à fase de ação. As observadoras assinam, mas não contam.', { n: minimo })
						: t('O projeto precisa de {n} assinaturas de delegações membros para ir à fase de ação.', { n: minimo })}
			</p>
			{#if data.assinaturas.length}
				<ul class="lista lista--compacta">
					{#each data.assinaturas as a (a.id)}<li><NomeDelegacao {sigla} delegacao={a} /></li>{/each}
				</ul>
			{/if}
		</section>
		{#if d.status !== 'aprovado'}
			<p><a class="botao botao--secundario botao--pequeno" href={`/imprimir/documento/${d.id}`} {@attach dica(t('O documento formatado, pronto para imprimir ou guardar.'))}><Printer aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Imprimir ou salvar como PDF')}</a></p>
		{/if}
	</aside>
</div>

<!-- Passo 69: os verbos sugeridos (do editor do bloco, que saiu); cada um troca a primeira palavra. -->
{#snippet verbos(tipoDaClausula: string)}
	{@const lista = sugerirVerbos(texto, tipoDaClausula, data.comite.idioma)}
	{#if lista.length}
		<div class="acoes" role="group" aria-label={t('Verbos sugeridos')}>
			{#each lista as verbo (verbo)}
				<button
					class="botao botao--secundario botao--pequeno"
					type="button"
					{@attach dica(t('Troca a primeira palavra da cláusula por este verbo.'))}
					onclick={() => (texto = `${verbo} ${texto.trimStart().split(/\s+/).slice(1).join(' ')}`.trimEnd() + ' ')}>{verbo}</button
				>
			{/each}
		</div>
	{/if}
{/snippet}

<!-- Passo 64: o painel da cláusula, à direita (no celular, a tela toda). Cobre o resumo e deixa o texto à vista. -->
<Modal lateral aberto={painelAberto} onclose={() => (painelAberto = false)} rotulo="painel-titulo">
	{#if modo === 'ver'}
		<h3 id="painel-titulo">{alvoId ? (nomes.get(alvoId) ?? t('(cláusula retirada)')) : t('Cláusulas novas propostas')}</h3>
		{#if alvo}<p class="painel-texto">{alvo.texto}</p>{/if}
		{@render avisos()}
		{#if alvo && (possoPropor || possoFocar || corrijo)}
			<div class="acoes" role="group" aria-label={t('O que fazer nesta cláusula')}>
				{#if possoPropor}
					<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => irPara('alterar')} {@attach dica(t('Propõe um texto novo para esta cláusula.'))}
						><PencilLine aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Mudar o texto')}</button
					>
					<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => irPara('incluir')} {@attach dica(t('Propõe uma cláusula nova logo depois desta.'))}
						><ListPlus aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Incluir depois')}</button
					>
					<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => irPara('mover')} {@attach dica(t('Propõe outra posição para esta cláusula.'))}
						><ArrowUpDown aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Mudar de lugar')}</button
					>
					<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => irPara('retirar')} {@attach dica(t('Propõe tirar esta cláusula do texto.'))}
						><Eraser aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Retirar')}</button
					>
				{/if}
				{#if possoFocar}
					{@const emFoco = d.clausula_em_foco_id === alvo.id}
					<!-- Passo 66: em foco, o mesmo botão tira do foco (a função aceita "nenhuma cláusula"). -->
					<button
						class="botao botao--secundario botao--pequeno"
						type="button"
						aria-pressed={emFoco}
						{@attach dica(emFoco ? t('A cláusula deixa de estar marcada.') : ehCrise ? t('A sala e o telão passam a debater esta cláusula.') : t('A cláusula fica marcada no texto, para a sala saber qual se debate.'))}
						onclick={() =>
							executar(supabase.rpc('focar_clausula', { p_documento: d.id, p_clausula: (emFoco ? null : alvo.id) as string }))}
						><Crosshair aria-hidden="true" size={16} strokeWidth={1.75} /> {emFoco ? t('Tirar do foco') : t('Pôr em foco')}</button
					>
				{/if}
				{#if corrijo}
					<button class="botao botao--secundario botao--pequeno" type="button" {@attach dica(t('Só correções de forma: gramática e digitação.'))} onclick={() => irPara('corrigir')}
						><SpellCheck aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Corrigir')}</button
					>
				{/if}
			</div>
		{/if}
		{#if aberto}
			<h4>{t('Propostas abertas')}</h4>
			<ul class="lista" aria-label={t('Propostas para esta cláusula')}>
				{#each daClausula(alvoId) as p (p.id)}{@render proposta(p)}{:else}<li class="suave">{t('Nenhuma proposta aberta.')}</li>{/each}
			</ul>
		{/if}
		<form method="dialog" class="acoes">
			{#if proxima}<ProximaProposta onclick={() => abrir(lugar(proxima))} />{/if}
			<button class="botao botao--secundario">{t('Fechar')}</button>
		</form>
	{:else if modo === 'corrigir'}
		<form class="formulario" onsubmit={salvarCorrecao}>
			<p class="rotulo">{nomes.get(alvoId ?? '')}</p>
			<h3 id="painel-titulo">{t('Correção de forma')}</h3>
			<p class="suave">{t('Só gramática e digitação: o conteúdo do projeto não muda.')}</p>
			<label class="campo">
				{t('Texto')}
				<textarea required maxlength="2000" rows="6" bind:value={correcao}></textarea>
			</label>
			{@render avisos()}
			<div class="acoes">
				<button class="botao"><Save aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Salvar a correção')}</button>
				<button class="botao botao--secundario" type="button" onclick={() => irPara('ver')}>{t('Voltar')}</button>
			</div>
		</form>
	{:else}
		<form class="formulario" onsubmit={propor}>
			{#if alvoId}<p class="rotulo">{nomes.get(alvoId)}</p>{/if}
			<h3 id="painel-titulo">{TITULO[modo as Acao]}</h3>
			{#if alvo && modo !== 'alterar'}<p class="painel-texto">{alvo.texto}</p>{/if}
			{#if data.meuBloco}<p class="suave">{t('Em nome do bloco {nome}.', { nome: data.meuBloco.bloco?.nome ?? '' })}</p>{/if}
			{#if modo === 'incluir'}
				<fieldset class="opcoes">
					<legend>{t('Tipo da cláusula nova')}</legend>
					<label class="opcao"><input type="radio" value="preambular" bind:group={tipo} /> {TIPO.preambular}</label>
					<label class="opcao"><input type="radio" value="operativa" bind:group={tipo} /> {TIPO.operativa}</label>
				</fieldset>
			{/if}
			{#if modo === 'alterar' || modo === 'incluir'}
				<label class="campo">
					{modo === 'alterar' ? t('Texto novo') : t('Texto da cláusula')}
					<textarea required maxlength="2000" rows="6" bind:value={texto}></textarea>
				</label>
				{@render verbos(modo === 'incluir' ? tipo : (alvo?.tipo ?? 'operativa'))}
			{:else if modo === 'mover'}
				<label class="campo">
					{t('Para depois de')}
					<select bind:value={depois}>
						<option value="">{t('Para o começo')}</option>
						{#each vizinhas as c (c.id)}<option value={c.id}>{trecho(c.id)}</option>{/each}
					</select>
				</label>
			{/if}
			<label class="campo">
				{t('Por quê (opcional)')}
				<input maxlength="280" bind:value={motivo} />
			</label>
			<div class="rascunho-da-proposta"><RascunhoGuardado texto={escrito ? texto || motivo || depois : ''} ondescartar={descartar} /></div>
			{@render avisos()}
			<div class="acoes">
				<button class="botao"><ListPlus aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Propor')}</button>
				<button class="botao botao--secundario" type="button" onclick={() => (alvoId ? irPara('ver') : (painelAberto = false))}>{alvoId ? t('Voltar') : t('Cancelar')}</button>
			</div>
		</form>
	{/if}
</Modal>
