<script lang="ts">
	import Siren from '@lucide/svelte/icons/siren';
	import X from '@lucide/svelte/icons/x';
	import Vote from '@lucide/svelte/icons/vote';
	import UserCheck from '@lucide/svelte/icons/user-check';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Hand from '@lucide/svelte/icons/hand';
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import Check from '@lucide/svelte/icons/check';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	// O que espera uma decisão: pontos e moções, o bureau, as chegadas e os projetos de
	// resolução, cada um num modal, e a ficha de cada pedido.
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { t } from '#lib/i18n.svelte.ts';
	import type { Acoes } from '#lib/acoes.svelte.ts';
	import { contador } from '#lib/contador.ts';
	import { dica } from '#lib/dica.ts';
	import { nomeDoDocumento, situacaoDoDocumento } from '#lib/formatacao.ts';
	import { bureauPreside, descreverPonto, ehPonto, MOCOES_COM_LISTA, type TipoPonto } from '#lib/sessao.ts';
	import { supabase } from '#lib/supabase.ts';
	import { assinaturasDesconfianca } from '#lib/votacao.ts';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import FichaPonto from '#lib/ui/FichaPonto.svelte';
	import Modal from '#lib/ui/Modal.svelte';
	import TextoEmDebate from '#lib/ui/TextoEmDebate.svelte';
	import type { PageData } from './$types';

	type Props = {
		data: PageData;
		sessao: NonNullable<NonNullable<PageData['estado']>['sessao']>;
		tela: Acoes;
		ehMesa: boolean;
	};
	let { data, sessao, tela, ehMesa }: Props = $props();
	const comite = $derived(data.comite.id);
	const votacao = $derived(data.votacao);

	const pontosAbertos = $derived(sessao.pontos.filter((p) => !['aceito', 'recusado', 'retirado'].includes(p.status)));
	// Passo 29: com uma delegação presidindo, o bureau aprova antes e a presidência só vê o aprovado.
	const presidePeloBureau = $derived(bureauPreside(data.fase, data.estado?.mesa_assumiu, sessao.presidencia?.id));
	const paraJulgar = $derived(pontosAbertos.filter((p) => p.status === 'aberto' && p.aprovado_bureau == null));
	const paraConceder = $derived(
		presidePeloBureau ? pontosAbertos : pontosAbertos.filter((p) => p.status !== 'aberto' || p.aprovado_bureau)
	);
	const notas = $derived(data.crise?.notas.length ?? 0);
	let motivo = $state<Record<string, string>>({});
	// Passo 47: a ficha do ponto, aberta pelo nome, sem mudar a URL.
	let pontoVisto = $state<string | null>(null);
	const pontoDaFicha = $derived(sessao.pontos.find((p) => p.id === pontoVisto));
	const julgar = (ponto: string, emOrdem: boolean) =>
		tela.rpc('julgar_ponto', { p_ponto: ponto, p_em_ordem: emOrdem, p_motivo: emOrdem ? undefined : motivo[ponto] || undefined });
	let modalPontos = $state<Modal>();
	let modalBureau = $state<Modal>();
	let modalChegadas = $state<Modal>();
	let modalProjetos = $state<Modal>();
	// Passo 64: o projeto na fase de ação leva até aqui com ?projetos, e a lista já abre. Só ao
	// entrar na tela: num $effect, cada evento ao vivo reabria a lista já fechada.
	onMount(() => {
		if (page.url.searchParams.has('projetos')) modalProjetos?.abrir();
	});
	// Passo 51 (lote 1): uma ação dentro do modal fecha ele e volta ao painel (a ficha, não).
	const fecharAoAgir = (m: Modal | undefined) => (e: MouseEvent) => {
		if ((e.target as Element).closest('button:not(.abre-ficha)')) setTimeout(() => m?.fechar(), 400);
	};
	// A divisão da questão: as operativas marcadas para votar em separado.
	let parte = $state<string[]>([]);
	// Abrir, encerrar e aceitar quem chegou depois (passo 21).
	const confirmarPresenca = (delegacao: string) =>
		tela.executar(supabase.from('presenca').upsert({ sessao_id: sessao.id, comite_id: comite, delegacao_id: delegacao }));
</script>

{#if !data.podePresidir}
	<!-- Passo 80: quem é só bureau tem a tela para isto: os pedidos e as chegadas ficam abertos, com a decisão à mão. -->
	<div class="espera-mesa">
		{#if paraJulgar.length}{@render pedidosDoBureau()}{/if}
		{#if sessao.avisos.length}{@render chegadas()}{/if}
		<section class="cartao" aria-labelledby="t-para-decidir">
			<h2 id="t-para-decidir">{t('Para decidir')}</h2>
			<ul class="lista">
				{#if notas}
					<li>
						<a class="botao botao--secundario botao--pequeno" href={`/crise/${data.comite.sigla}`} {@attach dica(t('A fila de notas da crise, para responder às delegações.'))}
							><Siren aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Notas de crise esperando')} <span class="selo selo--alerta">{notas}</span></a
						>
					</li>
				{/if}
				{#if data.projetos.length}<li>{@render botaoProjetos()}</li>{/if}
				{#if !paraJulgar.length && !sessao.avisos.length && !notas}<li class="suave">{t('Nada espera a mesa agora.')}</li>{/if}
				{#if data.texto}<li><TextoEmDebate texto={data.texto} /></li>{/if}
			</ul>
		</section>
	</div>
{:else}
<!-- Passo 51 (lote 1): o que espera uma decisão vira contagem; cada uma abre um modal no centro.
	 Passo 76: uma faixa acima do palco. Com zero, o botão some (menos pontos e moções, a entrada de sempre). -->
<section class="para-decidir" aria-labelledby="t-para-decidir">
	<h2 id="t-para-decidir">{t('Para decidir')}</h2>
	<ul class="lista">
		<li>
			<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => modalPontos?.abrir()}
				{@attach dica(t('Os pedidos das delegações para aceitar, votar ou recusar.'))}
				><Hand aria-hidden="true" size={16} strokeWidth={1.75} /> <span>{t('Pontos e moções')}</span><span class={['selo', paraConceder.length && 'selo--alerta']}>{paraConceder.length}</span></button
			>
		</li>
		{#if ehMesa && !presidePeloBureau && paraJulgar.length}
			<li>
				<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => modalBureau?.abrir()}
					{@attach dica(t('Os pontos e moções que esperam a mesa julgar se estão em ordem.'))}
					><ClipboardList aria-hidden="true" size={16} strokeWidth={1.75} /> <span>{t('Pedidos para a mesa aprovar')}</span><span class={['selo', paraJulgar.length && 'selo--alerta']}>{paraJulgar.length}</span></button
				>
			</li>
		{/if}
		{#if ehMesa && sessao.avisos.length}
			<li>
				<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => modalChegadas?.abrir()}
					{@attach dica(t('As delegações que avisaram que chegaram.'))}
					><UserCheck aria-hidden="true" size={16} strokeWidth={1.75} /> <span>{t('Chegadas')}</span><span class={['selo', sessao.avisos.length && 'selo--alerta']}>{sessao.avisos.length}</span></button
				>
			</li>
		{/if}
		{#if ehMesa && data.projetos.length}<li>{@render botaoProjetos()}</li>{/if}
		<!-- Passo 93: o texto que a sala debate, e as propostas com consenso, que esperam quem preside. -->
		{#if data.texto}<li><TextoEmDebate texto={data.texto} decide /></li>{/if}
	</ul>
</section>
{/if}

<Modal bind:this={modalPontos} nome={t('Pontos e moções')} classe="modal-acao modal-painel">
	<!-- Agir aqui (aceitar, votar, julgar, confirmar) devolve ao painel. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div onclick={fecharAoAgir(modalPontos)}>
		<section class="cartao" aria-labelledby="t-pontos">
			<h2 id="t-pontos">{t('Pontos e moções')}</h2>
			{#if !presidePeloBureau}<p class="suave">{t('A presidência concede os pedidos que a mesa aprovou.')}</p>{/if}
			<ul class="lista">
				{#each paraConceder as ponto (ponto.id)}
					<li>
						<span>
							<button class="abre-ficha" type="button" onclick={() => (pontoVisto = ponto.id)} {@attach dica(t('Ver os detalhes deste pedido.'))}>{descreverPonto(ponto)}</button>
							{#if ponto.aprovado_bureau && ponto.status === 'aberto'}<span class="selo selo--ok">{t('Aprovado pela mesa')}</span>{/if}
							<span class="detalhe"
								>{ponto.delegacao?.nome}{ponto.detalhe ? ` · ${ponto.detalhe}` : ''}{ponto.tipo === 'voto_desconfianca'
									? ` · ${t('{n} de {total} assinaturas', { n: ponto.assinaturas.length, total: assinaturasDesconfianca(data.regras.assinaturas_desconfianca_fracao, data.delegacoes) })}`
									: ''}</span
							>
						</span>
						<span class="acoes">{@render concederPonto(ponto)}</span>
					</li>
				{:else}
					<li class="suave">{t('Nenhum ponto ou moção.')}</li>
				{/each}
			</ul>
		</section>
	</div>
	<div class="acoes"><button class="botao botao--secundario" type="button" onclick={() => modalPontos?.fechar()}>{t('Fechar')}</button></div>
</Modal>
{#if data.podePresidir}
<Modal bind:this={modalBureau} nome={t('Pedidos para a mesa aprovar')} classe="modal-acao modal-painel">
	<!-- Agir aqui (aceitar, votar, julgar, confirmar) devolve ao painel. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div onclick={fecharAoAgir(modalBureau)}>
		{@render pedidosDoBureau()}
	</div>
	<div class="acoes"><button class="botao botao--secundario" type="button" onclick={() => modalBureau?.fechar()}>{t('Fechar')}</button></div>
</Modal>
<Modal bind:this={modalChegadas} nome={t('Chegadas')} classe="modal-acao modal-painel">
	<!-- Agir aqui (aceitar, votar, julgar, confirmar) devolve ao painel. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div onclick={fecharAoAgir(modalChegadas)}>
		{@render chegadas()}
	</div>
	<div class="acoes"><button class="botao botao--secundario" type="button" onclick={() => modalChegadas?.fechar()}>{t('Fechar')}</button></div>
</Modal>
{/if}
<Modal bind:this={modalProjetos} nome={t('Projetos de resolução')} classe="modal-acao modal-painel">
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div onclick={fecharAoAgir(modalProjetos)}>
		<section class="cartao" aria-labelledby="t-projetos">
			<h2 id="t-projetos">{t('Projetos de resolução')}</h2>
			<ul class="lista">
				{#each data.projetos as p (p.id)}
					<li>
						<span>
							{nomeDoDocumento(p)}
							<span class="detalhe">
								<span class="selo {situacaoDoDocumento(p).selo}">{situacaoDoDocumento(p).rotulo}</span>
								{#if p.status === 'aprovado_mesa'}
									<!-- Passo 63: no projeto da sala, ninguém escolhe antes; o consenso vem primeiro. -->
									· {p.aprovacao === 'consenso'
										? t('os signatários pedem consenso')
										: p.aprovacao === 'votacao'
											? t('os signatários pedem votação')
											: t('pergunte se alguma delegação se opõe: sem objeção, consenso; com objeção, votação')}
								{/if}
							</span>
						</span>
						{#if p.status === 'aprovado_mesa' || (p.status === 'em_votacao' && !votacao?.aberta)}
							<span class="acoes">
								{#if p.status === 'aprovado_mesa'}
									<button
										class="botao botao--pequeno"
										type="button"
										aria-label={`Aprovar por consenso: ${nomeDoDocumento(p)}`}
										{@attach dica(t('Sem objeção na sala, o projeto é aprovado sem votação.'))}
										onclick={() => tela.rpc('aprovar_por_consenso', { p_documento: p.id })}><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Aprovar por consenso')}</button
									>
									<button
										class="botao botao--secundario botao--pequeno"
										type="button"
										aria-label={`Iniciar a votação (sala fechada): ${nomeDoDocumento(p)}`}
										{@attach dica(t('Fecha a sala para votar; dá para dividir a questão antes.'))}
										onclick={() => tela.rpc('iniciar_votacao_projeto', { p_documento: p.id })}><Vote aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Iniciar a votação')}</button
									>
								{/if}
								<button
									class={['botao botao--pequeno', p.status === 'aprovado_mesa' && 'botao--secundario']}
									type="button"
									aria-label={`Abrir a votação: ${nomeDoDocumento(p)}`}
									{@attach dica(t('As delegações votam o projeto inteiro agora.'))}
									onclick={() => tela.rpc('abrir_votacao_projeto', { p_documento: p.id })}
									><Vote aria-hidden="true" size={16} strokeWidth={1.75} /> {p.status === 'em_votacao' ? t('Abrir a votação final') : t('Abrir votação')}</button
								>
							</span>
						{/if}
					</li>
					{#if p.status === 'em_votacao' && !votacao?.aberta}
						{@const ops = data.operativas.filter((o) => o.documento_id === p.id)}
						<li>
							<fieldset class="opcoes">
								<legend>{t('Divisão da questão: operativas votadas em separado')}</legend>
								{#each ops as o, i (o.id)}
									<label class="opcao"><input type="checkbox" value={o.id} bind:group={parte} /> {i + 1}. {o.texto}</label>
								{/each}
								<button
									class="botao botao--secundario botao--pequeno"
									type="button"
									{@attach dica(parte.length ? t('As delegações votam só as operativas marcadas.') : t('Marque as operativas desta parte primeiro.'), !parte.length)}
									onclick={() => tela.rpc('abrir_votacao_parte', { p_documento: p.id, p_clausulas: parte }).then(() => (parte = []))}
									><Vote aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Votar esta parte')}</button
								>
							</fieldset>
						</li>
					{/if}
				{/each}
			</ul>
		</section>
	</div>
	<div class="acoes"><button class="botao botao--secundario" type="button" onclick={() => modalProjetos?.fechar()}>{t('Fechar')}</button></div>
</Modal>

{#snippet botaoProjetos()}
	<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => modalProjetos?.abrir()}
		{@attach dica(t('Os projetos na fase de ação, para consenso ou votação.'))}
		><ScrollText aria-hidden="true" size={16} strokeWidth={1.75} /> <span>{t('Projetos de resolução')}</span><span class="selo">{data.projetos.length}</span></button
	>
{/snippet}

{#snippet pedidosDoBureau()}
	<section class="cartao cartao--destaque" aria-labelledby="t-julgar">
		<h2 id="t-julgar">{t('Pedidos para a mesa aprovar')}</h2>
		<ul class="lista">
			{#each paraJulgar as ponto (ponto.id)}
				<li>
					<span
						><button class="abre-ficha" type="button" onclick={() => (pontoVisto = ponto.id)} {@attach dica(t('Ver os detalhes deste pedido.'))}>{descreverPonto(ponto)}</button>
						<span class="detalhe">{ponto.delegacao?.nome}{ponto.detalhe ? ` · ${ponto.detalhe}` : ''}</span></span
					>
					<span class="acoes">{@render julgarPonto(ponto)}</span>
				</li>
			{:else}
				<li class="suave">{t('Nenhum pedido esperando a mesa.')}</li>
			{/each}
		</ul>
	</section>
{/snippet}

{#snippet chegadas()}
	<section class="cartao cartao--destaque" aria-labelledby="t-chegadas">
		<h2 id="t-chegadas">{t('Chegadas')}</h2>
		<ul class="lista">
			{#each sessao.avisos as aviso (aviso.delegacao?.id)}
				<li>
					<NomeDelegacao sigla={data.comite.sigla} delegacao={aviso.delegacao} />
					<button
						class="botao botao--pequeno"
						type="button"
						aria-label={t('Confirmar presença: {delegacao}', { delegacao: aviso.delegacao?.nome ?? '' })}
						{@attach dica(t('A delegação entra na chamada e passa a votar.'))}
						onclick={() => confirmarPresenca(aviso.delegacao!.id)}><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Confirmar presença')}</button
					>
				</li>
			{:else}
				<li class="suave">{t('Ninguém avisou que chegou.')}</li>
			{/each}
		</ul>
	</section>
{/snippet}

{#snippet julgarPonto(ponto: (typeof paraJulgar)[number])}
	{@const nome = descreverPonto(ponto)}
	<button
		class="botao botao--pequeno"
		type="button"
		aria-label={t('Em ordem: {pedido}, {delegacao}', { pedido: nome, delegacao: ponto.delegacao?.nome ?? '' })}
		{@attach dica(t('O pedido segue para a presidência conceder.'))}
		onclick={() => julgar(ponto.id, true)}><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Em ordem')}</button
	>
	<input
		class="motivo"
		maxlength="200"
		placeholder={t('Motivo (opcional)')}
		aria-label={t('Motivo da recusa: {pedido}', { pedido: nome })}
		bind:value={motivo[ponto.id]} {@attach contador(motivo[ponto.id])}
	/>
	<button
		class="botao botao--secundario botao--pequeno"
		type="button"
		aria-label={t('Fora de ordem: {pedido}, {delegacao}', { pedido: nome, delegacao: ponto.delegacao?.nome ?? '' })}
		{@attach dica(t('Recusa o pedido, com o motivo ao lado, se houver.'))}
		onclick={() => julgar(ponto.id, false)}><X aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Fora de ordem')}</button
	>
{/snippet}

{#snippet concederPonto(ponto: (typeof paraConceder)[number])}
	{@const nome = descreverPonto(ponto)}
	{#if ponto.tipo === 'votacao_nominal' && ponto.status === 'aberto'}
		<button
			class="botao botao--pequeno"
			type="button"
			aria-label={`Reconhecer: ${nome}`}
			{@attach dica(t('A votação seguinte será nominal, com chamada em ordem alfabética.'))}
			onclick={() => tela.rpc('responder_ponto', { p_ponto: ponto.id, p_status: 'aceito' })}><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Reconhecer')}</button
		>
	{:else if ehPonto(ponto.tipo)}
		<button
			class="botao botao--pequeno"
			type="button"
			aria-label={`Aceitar: ${nome}, ${ponto.delegacao?.nome}`}
			{@attach dica(t('Concede o ponto, e a delegação é atendida agora.'))}
			onclick={() => tela.rpc('responder_ponto', { p_ponto: ponto.id, p_status: 'aceito' })}><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Aceitar')}</button
		>
	{:else if ponto.status !== 'em_votacao'}
		{#if ponto.status === 'aberto' && MOCOES_COM_LISTA.includes(ponto.tipo as TipoPonto)}
			<button
				class="botao botao--pequeno"
				type="button"
				aria-label={`Abrir lista especial: ${nome}`}
				{@attach dica(t('Abre a lista com até 2 discursos a favor e 2 contra.'))}
				onclick={() => tela.rpc('abrir_lista_especial', { p_ponto: ponto.id })}><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Abrir lista especial')}</button
			>
		{/if}
		<button
			class="botao botao--pequeno"
			type="button"
			aria-label={`Votar: ${nome}`}
			{@attach dica(t('A sala vota esta moção agora.'))}
			onclick={() => tela.rpc('abrir_votacao', { p_ponto: ponto.id })}><Vote aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Votar')}</button
		>
	{/if}
	{#if ponto.status !== 'em_votacao'}
		<button
			class="botao botao--secundario botao--pequeno"
			type="button"
			aria-label={`${ehPonto(ponto.tipo) ? t('Recusar') : t('Fora de ordem')}: ${nome}, ${ponto.delegacao?.nome}`}
			{@attach dica(t('A presidência não concede o pedido.'))}
			onclick={() => tela.rpc('responder_ponto', { p_ponto: ponto.id, p_status: 'recusado' })}
			><X aria-hidden="true" size={16} strokeWidth={1.75} /> {ehPonto(ponto.tipo) ? t('Recusar') : t('Fora de ordem')}</button
		>
	{/if}
{/snippet}

{#snippet acoesDaFicha(ponto: (typeof paraConceder)[number])}
	{#if ehMesa && !presidePeloBureau && paraJulgar.some((p) => p.id === ponto.id)}
		{@render julgarPonto(ponto)}
	{:else if paraConceder.some((p) => p.id === ponto.id)}
		{@render concederPonto(ponto)}
	{/if}
{/snippet}

<FichaPonto
	ponto={pontoDaFicha}
	sigla={data.comite.sigla}
	assinaturas={assinaturasDesconfianca(data.regras.assinaturas_desconfianca_fracao, data.delegacoes)}
	acoes={acoesDaFicha}
	onclose={() => (pontoVisto = null)}
/>
