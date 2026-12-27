<script lang="ts">
	import Siren from '@lucide/svelte/icons/siren';
	import UserCheck from '@lucide/svelte/icons/user-check';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Hand from '@lucide/svelte/icons/hand';
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import Check from '@lucide/svelte/icons/check';
	// O que espera uma decisão: pontos e moções, o bureau, as chegadas e os projetos de
	// resolução. Passo 101: sem ninguém falando, os pedidos ficam abertos; o resto abre num modal.
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { t } from '#lib/i18n.svelte.ts';
	import type { Acoes } from '#lib/acoes.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { supabase } from '#lib/supabase.ts';
	import { assinaturasDesconfianca } from '#lib/votacao.ts';
	import { esperaASala } from '#lib/momento-do-painel.ts';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import FichaPonto from '#lib/ui/FichaPonto.svelte';
	import Modal from '#lib/ui/Modal.svelte';
	import TextoEmDebate from '#lib/ui/TextoEmDebate.svelte';
	import AcoesDoPedido from './AcoesDoPedido.svelte';
	import FaseDeAcao from './FaseDeAcao.svelte';
	import Pedidos, { type Ponto } from './Pedidos.svelte';
	import type { PageData } from './$types';

	type Props = {
		data: PageData;
		sessao: NonNullable<NonNullable<PageData['estado']>['sessao']>;
		tela: Acoes;
		ehMesa: boolean;
		/** A mesa preside: ela mesma concede, sem julgar antes (passo 29). */
		presidePeloBureau: boolean;
		paraJulgar: Ponto[];
		paraConceder: Ponto[];
		/** Os pedidos abertos na faixa, até dois; vazio, só a contagem. */
		abertos: Ponto[];
		/** Os projetos que esperam a sala já estão no centro. */
		projetosNoCentro: boolean;
	};
	let { data, sessao, tela, ehMesa, presidePeloBureau, paraJulgar, paraConceder, abertos, projetosNoCentro }: Props = $props();
	const comite = $derived(data.comite.id);
	const notas = $derived(data.crise?.notas.length ?? 0);
	const comProjetos = $derived(projetosNoCentro ? data.projetos.some((p) => !esperaASala(p)) : data.projetos.length > 0);
	// Passo 47: a ficha do ponto, aberta pelo nome, sem mudar a URL.
	let pontoVisto = $state<string | null>(null);
	const pontoDaFicha = $derived(sessao.pontos.find((p) => p.id === pontoVisto));
	let modalPontos = $state<Modal>();
	let modalBureau = $state<Modal>();
	let modalChegadas = $state<Modal>();
	let modalProjetos = $state<Modal>();
	/** O palco também abre a lista inteira e a ficha, na pausa. */
	export const verTodos = () => modalPontos?.abrir();
	export const verPonto = (id: string) => (pontoVisto = id);
	// Passo 64: o projeto na fase de ação leva até aqui com ?projetos, e a lista já abre. Só ao
	// entrar na tela: num $effect, cada evento ao vivo reabria a lista já fechada.
	onMount(() => {
		if (page.url.searchParams.has('projetos') && !projetosNoCentro) modalProjetos?.abrir();
	});
	// Passo 51 (lote 1): uma ação dentro do modal fecha ele e volta ao painel (a ficha, não).
	const fecharAoAgir = (m: Modal | undefined) => (e: MouseEvent) => {
		if ((e.target as Element).closest('button:not(.abre-ficha)')) setTimeout(() => m?.fechar(), 400);
	};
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
				{#if comProjetos}<li>{@render botaoProjetos()}</li>{/if}
				{#if !paraJulgar.length && !sessao.avisos.length && !notas}<li class="suave">{t('Nada espera a mesa agora.')}</li>{/if}
				{#if data.texto}<li><TextoEmDebate texto={data.texto} /></li>{/if}
			</ul>
		</section>
	</div>
{:else}
{#if abertos.length}
	<!-- Passo 101: sem ninguém falando, os pedidos ficam abertos, com a decisão à mão. -->
	<section class="cartao cartao--destaque pedidos-abertos" aria-labelledby="t-pedidos">
		<div class="pedidos-topo">
			<h2 id="t-pedidos">{t('Pontos e moções')}</h2>
			{#if paraConceder.length > abertos.length}
				<button class="botao botao--secundario botao--pequeno" type="button" onclick={verTodos} {@attach dica(t('Os pedidos das delegações para aceitar, votar ou recusar.'))}
					>{t('Ver todos ({n})', { n: paraConceder.length })}</button
				>
			{/if}
		</div>
		<Pedidos {data} pontos={abertos} {tela} vazio="" aoVer={verPonto} />
	</section>
{/if}
<!-- Passo 51 (lote 1): o que espera uma decisão vira contagem; cada uma abre um modal no centro.
	 Passo 76: uma faixa acima do palco. Com zero, o botão some, menos o dos pontos e moções: um pedido
	 que chega no meio da fala não pode criar a faixa e empurrar os botões do palco (passo 101). -->
{#if !abertos.length || (ehMesa && ((!presidePeloBureau && paraJulgar.length) || sessao.avisos.length || comProjetos)) || data.texto}
<section class="para-decidir" aria-labelledby="t-para-decidir">
	<h2 id="t-para-decidir">{t('Para decidir')}</h2>
	<ul class="lista">
		{#if !abertos.length}
			<li>
				<button class="botao botao--secundario botao--pequeno" type="button" onclick={verTodos}
					{@attach dica(t('Os pedidos das delegações para aceitar, votar ou recusar.'))}
					><Hand aria-hidden="true" size={16} strokeWidth={1.75} /> <span>{t('Pontos e moções')}</span><span class={['selo', paraConceder.length && 'selo--alerta']}>{paraConceder.length}</span></button
				>
			</li>
		{/if}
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
		{#if ehMesa && comProjetos}<li>{@render botaoProjetos()}</li>{/if}
		<!-- Passo 93: o texto que a sala debate, e as propostas com consenso, que esperam quem preside. -->
		{#if data.texto}<li><TextoEmDebate texto={data.texto} decide /></li>{/if}
	</ul>
</section>
{/if}
{/if}

<Modal bind:this={modalPontos} nome={t('Pontos e moções')} classe="modal-acao modal-painel">
	<!-- Agir aqui (aceitar, votar, julgar, confirmar) devolve ao painel. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div onclick={fecharAoAgir(modalPontos)}>
		<section class="cartao" aria-labelledby="t-pontos">
			<h2 id="t-pontos">{t('Pontos e moções')}</h2>
			{#if !presidePeloBureau}<p class="suave">{t('A presidência concede os pedidos que a mesa aprovou.')}</p>{/if}
			<Pedidos {data} pontos={paraConceder} {tela} vazio={t('Nenhum ponto ou moção.')} aoVer={verPonto} />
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
			<FaseDeAcao {data} projetos={data.projetos} {tela} />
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
		<Pedidos {data} pontos={paraJulgar} {tela} julga vazio={t('Nenhum pedido esperando a mesa.')} aoVer={verPonto} />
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

{#snippet acoesDaFicha(ponto: Ponto)}
	{#if ehMesa && !presidePeloBureau && paraJulgar.some((p) => p.id === ponto.id)}
		<AcoesDoPedido {ponto} julga {tela} />
	{:else if paraConceder.some((p) => p.id === ponto.id)}
		<AcoesDoPedido {ponto} {tela} />
	{/if}
{/snippet}

<FichaPonto
	ponto={pontoDaFicha}
	sigla={data.comite.sigla}
	assinaturas={assinaturasDesconfianca(data.regras.assinaturas_desconfianca_fracao, data.delegacoes)}
	acoes={acoesDaFicha}
	onclose={() => (pontoVisto = null)}
/>
