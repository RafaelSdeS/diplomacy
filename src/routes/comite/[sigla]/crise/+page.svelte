<script lang="ts">
	import SpellCheck from '@lucide/svelte/icons/spell-check';
	import Signature from '@lucide/svelte/icons/signature';
	import Send from '@lucide/svelte/icons/send';
	import RascunhoGuardado from '#lib/ui/RascunhoGuardado.svelte';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import Quando from '#lib/ui/Quando.svelte';
	import { contador } from '#lib/contador.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { untrack } from 'svelte';
	import { guardarRascunho, lerRascunho } from '#lib/rascunho.ts';
	import { invalidate } from '$app/navigation';
	import { caixa, mensagemDoEnvio } from '#lib/caixa.ts';
	import { esperando, formatarEspera, minutosDesde, SELO_NOTA, STATUS_NOTA, type StatusNota } from '#lib/crise.ts';
	import { Acoes, mensagemDeErro } from '#lib/acoes.svelte.ts';
	import { supabase } from '#lib/supabase.ts';
	import { TABELAS_CRISE } from '#lib/tempo-real.ts';
	import AoVivo from '#lib/ui/AoVivo.svelte';
	import FichaNota from '#lib/ui/FichaNota.svelte';
	import AcaoEmModal from '#lib/ui/AcaoEmModal.svelte';
	import Escolha from '#lib/ui/Escolha.svelte';
	import Modal from '#lib/ui/Modal.svelte';
	import { dica } from '#lib/dica.ts';
	import Siren from '@lucide/svelte/icons/siren';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const eu = $derived(data.participacoes.find((p) => p.comite_id === data.comite.id && p.papel === 'delegado'));
	const minha = $derived(eu?.delegacao_id ?? null);
	type Nota = (typeof data.notas)[number];
	let tipo = $state<'nota' | 'diretiva'>('nota');
	let titulo = $state('');
	const RASCUNHO = `nota-crise:${untrack(() => data.comite.sigla)}`;
	let texto = $state(lerRascunho(RASCUNHO));
	$effect(() => guardarRascunho(RASCUNHO, texto));
	// Passo 69: a diretiva conjunta convida outras delegações, que assinam junto.
	let coautoras = $state<string[]>([]);
	const outras = $derived(data.delegacoes.filter((d) => d.id !== minha));
	let erro = $state('');
	const tela = new Acoes('app:crise');
	const { executar } = tela;
	// Passo 47: a nota inteira (texto e resposta) na ficha, sem sair da página.
	let notaVista = $state<string | null>(null);
	let escrever = $state<AcaoEmModal>();
	let enviando = $state(false);
	// O id nasce com o rascunho: se a rede cair no envio, reenviar não duplica a nota.
	let id = $state(crypto.randomUUID());
	// O tempo de espera anda sozinho.
	let agora = $state(Date.now());
	$effect(() => {
		const relogio = setInterval(() => (agora = Date.now()), 30_000);
		return () => clearInterval(relogio);
	});

	// As notas da delegação e as diretivas conjuntas que ela assinou; os convites ainda sem assinatura.
	const coautoraDe = (n: Nota) => n.coautoras.find((c) => c.delegacao_id === minha);
	const notas = $derived(data.notas.filter((n) => n.delegacao_id === minha || coautoraDe(n)?.assinou_em));
	const convites = $derived(data.notas.filter((n) => n.delegacao_id !== minha && esperando(n.status) && coautoraDe(n) && !coautoraDe(n)?.assinou_em));

	async function enviar(evento: SubmitEvent) {
		evento.preventDefault();
		erro = tela.mensagem = '';
		enviando = true;
		// Pela caixa de saída: sem internet, a nota fica no aparelho e vai sozinha depois.
		const resultado = await caixa.enviar({
			id,
			rpc: 'enviar_nota',
			args: { p_id: id, p_comite: data.comite.id, p_tipo: tipo, p_titulo: titulo, p_texto: texto, p_coautoras: tipo === 'diretiva' ? coautoras : [] },
			rotulo: `${tipo === 'nota' ? t('Nota') : t('Diretiva')}: ${titulo}`
		});
		enviando = false;
		({ erro, mensagem: tela.mensagem } = mensagemDoEnvio(resultado, tipo === 'nota' ? t('Nota enviada à mesa.') : t('Diretiva enviada à mesa.')));
		if (erro) return;
		titulo = texto = '';
		coautoras = [];
		id = crypto.randomUUID();
		escrever?.fechar();
		await invalidate('app:crise');
	}

	// Passo 69: "pede ajuste" reabre a mesma nota, que a delegação corrige e reenvia.
	let ajuste = $state<{ id: string; titulo: string; texto: string; resposta: string | null } | null>(null);
	let erroAjuste = $state('');
	async function reenviar(evento: SubmitEvent) {
		evento.preventDefault();
		if (!ajuste) return;
		erroAjuste = '';
		const { error } = await supabase.rpc('reenviar_nota', { p_id: ajuste.id, p_titulo: ajuste.titulo, p_texto: ajuste.texto });
		if (error) erroAjuste = mensagemDeErro(error);
		else {
			ajuste = null;
			tela.mensagem = t('Nota corrigida e reenviada: ela voltou à fila.');
		}
		await invalidate('app:crise');
	}
</script>

<svelte:head>
	<title>{tituloDaAba(t('Crise'), data.comite.sigla)}</title>
</svelte:head>

<AoVivo
	comiteId={data.comite.id}
	canais={eu?.delegacao_id ? [`delegacao:${eu.delegacao_id}`] : []}
	tabelas={TABELAS_CRISE}
	dependencia="app:crise"
/>
<h1>{t('Crise')}</h1>

{#if !data.comite.crise_ligada}
	<p class="suave">{t('Este comitê não tem crise.')}</p>
{:else}
	{#if eu}
		{#if tela.erro}
			<p class="erro" role="alert">{tela.erro}</p>
		{/if}
		{#if tela.mensagem}
			<p class="sucesso" role="status">{tela.mensagem}</p>
		{/if}
		<div class="acoes">
			<AcaoEmModal bind:this={escrever} rotulo={t('Escrever nota ou diretiva')} icone={Siren} descricao={t('Uma nota (pergunta ou pedido) ou uma diretiva (ação da sua delegação) para a mesa, que conduz a crise.')}>
				<form class="formulario formulario--largo" onsubmit={enviar}>
					<fieldset class="opcoes">
						<legend>{t('Tipo')}</legend>
						<label class="opcao"><input type="radio" value="nota" bind:group={tipo} /> {t('Nota (pergunta ou pedido)')}</label>
						<label class="opcao"><input type="radio" value="diretiva" bind:group={tipo} /> {t('Diretiva (ação da delegação)')}</label>
					</fieldset>
					<label class="campo">
						{t('Título')}
						<input required maxlength="120" bind:value={titulo} {@attach contador(titulo)} />
					</label>
					<label class="campo">
						{t('Texto')}
						<textarea required maxlength="2000" rows="6" bind:value={texto} {@attach contador(texto)}></textarea>
					</label>
					<RascunhoGuardado texto={texto} />
					{#if tipo === 'diretiva'}
						<Escolha
							rotulo={t('Delegações coautoras (opcional)')}
							botao={t('Escolher coautoras')}
							vazio={t('Só a sua delegação')}
							opcoes={outras}
							bind:escolhidos={coautoras}
						/>
						<p class="suave">{t('Cada coautora recebe o convite e assina a diretiva junto; a resposta da mesa chega a todas.')}</p>
					{/if}
					{#if erro}
						<p class="erro" role="alert">{erro}</p>
					{/if}
					<div class="acoes">
						<button class="botao" disabled={enviando}><Send aria-hidden="true" size={16} strokeWidth={1.75} /> {enviando ? t('Enviando…') : t('Enviar à mesa')}</button>
						<button class="botao botao--secundario" type="button" onclick={() => escrever?.fechar()}>{t('Cancelar')}</button>
					</div>
				</form>
				<p class="suave">
					{t('Cada delegação pode ter até {n} notas esperando resposta. Só a sua delegação e a mesa leem as suas notas.', {
						n: data.regras.limite_notas_pendentes
					})}
				</p>
			</AcaoEmModal>
		</div>

		{#if convites.length}
			<section aria-labelledby="t-convites">
				<h2 id="t-convites">{t('Convites para assinar')}</h2>
				<ul class="lista">
					{#each convites as nota (nota.id)}
						<li>
							<span>
								<strong>{nota.titulo}</strong>
								<span class="detalhe">{t('Diretiva conjunta de {autora}', { autora: nota.delegacao?.nome ?? '' })}</span>
								<span class="texto-nota">{nota.texto}</span>
							</span>
							<button
								class="botao botao--pequeno"
								type="button"
								{@attach dica(t('Sua delegação assina junto: a diretiva e a resposta da mesa passam a ser também dela.'))}
								onclick={() => executar(supabase.rpc('assinar_diretiva', { p_nota: nota.id }), t('Diretiva assinada.'))}><Signature aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Assinar a diretiva')}</button
							>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		<section aria-labelledby="t-minhas">
			<h2 id="t-minhas">{t('Notas de {delegacao}', { delegacao: eu.delegacao_nome ?? '' })}</h2>
			{#if data.notasSemRede}
				<p class="vazio">{t('Sem conexão: por segurança, as notas não ficam guardadas no aparelho. Elas aparecem quando a internet voltar.')}</p>
			{/if}
			<ul class="lista">
				{#each notas as nota (nota.id)}
					{@const status = nota.status as StatusNota}
					<li class="nota">
						<span>
							<span class="selo {SELO_NOTA[status]}">{STATUS_NOTA[status]}</span>
							{#if nota.posicao}<span class="selo">{t('{n}ª na fila', { n: nota.posicao })}</span>{/if}
							<strong
								><button class="abre-ficha" type="button" onclick={() => (notaVista = nota.id)} {@attach dica(t('Mostra a nota e a resposta da mesa.'))}
									>{nota.titulo}</button
								></strong
							>
							<span class="detalhe"
								>{nota.tipo === 'nota' ? t('Nota') : t('Diretiva')} · {formatarEspera(minutosDesde(nota.criado_em, agora))}</span
							>
							{#if nota.delegacao_id !== minha}
								<span class="detalhe">{t('Diretiva conjunta de {autora}', { autora: nota.delegacao?.nome ?? '' })}</span>
							{:else if nota.coautoras.length}
								<span class="detalhe"
									>{t('Conjunta com: {quem}', {
										quem: nota.coautoras.map((c) => (c.assinou_em ? c.delegacao?.nome : t('{nome} (convidada)', { nome: c.delegacao?.nome ?? '' }))).join(', ')
									})}</span
								>
							{/if}
							{#if nota.resposta}
								<span class="telegrama" role="note" aria-label={t('Resposta da crise')}>{nota.resposta}</span>
							{/if}
						</span>
						{#if status === 'pede_ajuste' && nota.delegacao_id === minha}
							<button
								class="botao botao--pequeno"
								type="button"
								{@attach dica(t('Abre a nota para você mudar o que a mesa pediu; ela volta ao fim da fila.'))}
								onclick={() => {
									erroAjuste = '';
									ajuste = { id: nota.id, titulo: nota.titulo, texto: nota.texto, resposta: nota.resposta };
								}}><SpellCheck aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Corrigir e reenviar')}</button
							>
						{/if}
					</li>
				{:else}
					<li class="suave">{t('Nenhuma nota ainda.')}</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if data.linha.length}
		<!-- Passo 69: a linha do tempo junta as crises lançadas e as atualizações (os desfechos chegam como atualização). -->
		<section aria-labelledby="t-linha">
			<h2 id="t-linha">{t('Linha do tempo da crise')}</h2>
			<ul class="lista">
				{#each data.linha as item (`${item.tipo}:${item.id}`)}
					<li>
						<span>
							{#if item.tipo === 'crise'}
								<span class="selo selo--erro">{t('Crise lançada')}</span> <strong>{item.titulo}</strong>
							{:else}
								{item.texto}
							{/if}
							<span class="detalhe"><Quando iso={item.quando} /></span>
						</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
{/if}

<FichaNota nota={data.notas.find((n) => n.id === notaVista)} onclose={() => (notaVista = null)} />

<Modal aberto={!!ajuste} rotulo="t-ajuste" classe="modal-acao" onclose={() => (ajuste = null)}>
	{#if ajuste}
		<form class="formulario formulario--largo" onsubmit={reenviar}>
			<h3 id="t-ajuste">{t('Corrigir e reenviar')}</h3>
			{#if ajuste.resposta}<p class="telegrama" role="note" aria-label={t('Resposta da crise')}>{ajuste.resposta}</p>{/if}
			<label class="campo">
				{t('Título')}
				<input required maxlength="120" bind:value={ajuste.titulo} {@attach contador(ajuste.titulo)} />
			</label>
			<label class="campo">
				{t('Texto')}
				<textarea required maxlength="2000" rows="6" bind:value={ajuste.texto} {@attach contador(ajuste.texto)}></textarea>
			</label>
			{#if erroAjuste}<p class="erro" role="alert">{erroAjuste}</p>{/if}
			<div class="acoes">
				<button class="botao"><Send aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Reenviar à mesa')}</button>
				<button class="botao botao--secundario" type="button" onclick={() => (ajuste = null)}>{t('Cancelar')}</button>
			</div>
		</form>
	{/if}
</Modal>
