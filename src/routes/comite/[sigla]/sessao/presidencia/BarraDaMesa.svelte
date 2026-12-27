<script lang="ts">
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import LogOut from '@lucide/svelte/icons/log-out';
	import ListOrdered from '@lucide/svelte/icons/list-ordered';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import Gavel from '@lucide/svelte/icons/gavel';
	import FlagOff from '@lucide/svelte/icons/flag-off';
	// A barra da sessão no topo do painel: quem está presente, as telas da mesa, a crise, os
	// casos excepcionais (a mesa assume, ou age no lugar de quem faltou) e encerrar a sessão.
	import { t } from '#lib/i18n.svelte.ts';
	import type { Acoes } from '#lib/acoes.svelte.ts';
	import { bureauPreside, FORMAS } from '#lib/sessao.ts';
	import { FASES, maiorias } from '#lib/votacao.ts';
	import { resumoDaFila } from '#lib/crise.ts';
	import { dica } from '#lib/dica.ts';
	import Contagem from '#lib/ui/Contagem.svelte';
	import Confirmar from '#lib/ui/Confirmar.svelte';
	import OrdemDaPresidencia from '#lib/ui/OrdemDaPresidencia.svelte';
	import AcaoEmModal from '#lib/ui/AcaoEmModal.svelte';
	import LancarCrise from '#lib/ui/LancarCrise.svelte';
	import ListaEscolha from '#lib/ui/Escolha.svelte';
	import Siren from '@lucide/svelte/icons/siren';
	import type { PageData } from './$types';

	type Estado = NonNullable<PageData['estado']>;
	type Props = {
		data: PageData;
		estado: Estado;
		sessao: NonNullable<Estado['sessao']>;
		tela: Acoes;
		ehMesa: boolean;
		/** Agora, no relógio do servidor. */
		instante: number;
	};
	let { data, estado, sessao, tela, ehMesa, instante }: Props = $props();
	const comite = $derived(data.comite.id);

	// Passo 70: a mesa lança a crise daqui; os comitês em que é mesa permitem a crise conjunta.
	let modalCrise = $state<AcaoEmModal>();
	const meusComites = $derived(
		data.participacoes.filter((p) => p.papel === 'mesa' && p.comite_id && p.crise_ligada).map((p) => ({ id: p.comite_id!, sigla: p.comite_sigla! }))
	);
	const notasEsperando = $derived(data.crise ? resumoDaFila(data.crise.notas, instante) : null);
	// Passo 31: a mesa assume a delegação de quem faltou.
	const representada = $derived(data.representacoes.find((r) => r.pessoa_id === data.usuario?.id)?.delegacao ?? null);
	const ausentes = $derived(new Set(data.delegacoes.filter((d) => !sessao.presenca.some((p) => p.delegacao_id === d.id)).map((d) => d.id)));
	const paraAssumir = $derived([...data.delegacoes].sort((a, b) => Number(ausentes.has(b.id)) - Number(ausentes.has(a.id))));
	let assumir = $state('');
	// Passo 43: o raro fica recolhido (assumir delegação, ajustes de tempo e forma), e o
	// estado aberto sobrevive às recargas ao vivo.
	let menuAberto = $state(false);
	let menu = $state<HTMLDetailsElement>();
	// Passo 59: o motivo de a mesa assumir (caso excepcional).
	let motivoMesa = $state('');
	// Passo 33: os números abrem o que contam.
	const paginaDe = (id: string) => `/comite/${data.comite.sigla}/delegacao/${id}`;
	const chamada = $derived(
		data.delegacoes
			.filter((d) => d.situacao !== 'suspensa')
			.map((d) => ({ d, presente: !ausentes.has(d.id) }))
			.sort((a, b) => Number(b.presente) - Number(a.presente))
			.map(({ d, presente }) => ({ texto: `${d.nome} · ${presente ? t('presente') : t('ausente')}`, href: paginaDe(d.id) }))
	);
	const presentesN = $derived(chamada.length - [...ausentes].filter((id) => data.delegacoes.find((d) => d.id === id)?.situacao !== 'suspensa').length);
	const maioria = $derived(maiorias(presentesN));
	const encerrarSessao = () => tela.rpc('encerrar_sessao', { p_comite: comite });
</script>

<!-- O menu cobre o palco: um clique fora fecha. -->
<svelte:window onclick={(e) => menuAberto && menu && !e.composedPath().includes(menu) && (menuAberto = false)} />

<div class="barra-painel">
	<p class="suave">
		<Contagem rotulo={t('Presentes: {n} de {total}', { n: presentesN, total: chamada.length })} itens={chamada} />
		<!-- Passo 76: na barra, porque é com a votação aberta que estes números mais importam. -->
		<span class="maiorias" {@attach dica(t('Nas votações procedimentais. Nas substantivas, as observadoras não contam, e o comitê pode ter regra própria.'))}
			>{t('Maioria: {n}', { n: maioria.simples })} · {t('Dois terços: {n}', { n: maioria.doisTercos })}</span
		>
		· {t('Sessão {n}', { n: sessao.numero })} · {FASES[data.fase]} · {FORMAS[estado.forma]}
	</p>
	<div class="acoes">
		{#if ehMesa}
			<a
				class="botao botao--secundario botao--pequeno"
				href={`/comite/${data.comite.sigla}/sessao/chamada`}
				{@attach dica(t('Confirmar as chegadas e ver a ordem da presidência.'))}><ClipboardCheck aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Chamada')}</a
			>
			<a
				class="botao botao--secundario botao--pequeno"
				href={`/comite/${data.comite.sigla}/sessao/agenda`}
				{@attach dica(t('Os itens do tópico e as propostas.'))}><ListOrdered aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Agenda')}</a
			>
			{#if data.crise}
				<AcaoEmModal
					bind:this={modalCrise}
					pequeno
					secundario
					rotulo={t('Lançar crise')}
					titulo={t('Lançar uma crise')}
					icone={Siren}
					descricao={t('Lance uma crise preparada com um toque, ou escreva uma agora.')}
				>
					<LancarCrise
						comite={data.comite}
						delegacoes={data.delegacoes}
						comites={meusComites}
						preparadas={data.crise.preparadas}
						dependencia="app:sessao-ao-vivo"
						aoLancar={() => modalCrise?.fechar()}
					/>
				</AcaoEmModal>
				{#if notasEsperando?.pendentes && data.podePresidir}
					<a
						class="botao botao--secundario botao--pequeno"
						href={`/crise/${data.comite.sigla}`}
						{@attach dica(t('A fila de notas da crise, para responder às delegações.'))}
						><Siren aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Notas de crise esperando')} <span class={['selo', notasEsperando.alerta ? 'selo--erro' : 'selo--alerta']}>{notasEsperando.pendentes}</span></a
					>
				{/if}
			{/if}
		{/if}
		<!-- Passo 101: acontece em toda sessão, então fica à vista. -->
		{#if ehMesa}
			<Confirmar
				classe="botao botao--secundario botao--pequeno"
				rotulo={t('Encerrar sessão')}
				icone={FlagOff}
				pergunta={t('Encerrar a sessão {n}?', { n: sessao.numero })}
				explicacao={data.votacao?.aberta
					? t('Há uma votação aberta: ela fecha sem resultado (um projeto volta a esperar a mesa). Para ter o resultado, encerre a votação antes.')
					: t('O cronômetro para e a presidência passa à próxima delegação na sessão seguinte.')}
				acao={encerrarSessao}
			/>
		{/if}
		<!-- Passo 76: o raro num menu só: os casos excepcionais, a ordem da presidência e as teclas. -->
		<details class="menu-painel" bind:this={menu} bind:open={menuAberto}>
			<summary class="botao botao--secundario botao--pequeno" {@attach dica(t('O que se usa pouco: assumir, a ordem da presidência e os atalhos do teclado.'))}
				><Ellipsis aria-hidden="true" size={16} strokeWidth={1.75} /> {representada ? t('No lugar de {delegacao}', { delegacao: representada.nome }) : t('Mais opções')}</summary
			>
			<div class="cartao">
				{#if ehMesa}
					{#if data.fase === 'debate' && sessao.presidencia}
						<!-- Passo 59: a mesa assume só em caso excepcional, com motivo; devolver volta à mesma delegação. -->
						<section aria-label={t('Caso excepcional')}>
							{#if estado.mesa_assumiu}
								<button
									class="botao botao--secundario botao--pequeno"
									type="button"
									{@attach dica(t('A delegação da vez volta a conduzir o debate.'))}
									onclick={() => tela.rpc('assumir_presidencia', { p_comite: comite, p_assumir: false })}
									><Undo2 aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Devolver a presidência a {delegacao}', { delegacao: sessao.presidencia.nome })}</button
								>
							{:else}
								<label class="campo">
									{t('Motivo (caso excepcional)')}
									<input maxlength="200" bind:value={motivoMesa} />
								</label>
								<Confirmar
									classe="botao botao--secundario botao--pequeno"
									rotulo={t('Mesa assume a presidência')}
									icone={Gavel}
									pergunta={t('A mesa assume a presidência desta sessão?')}
									explicacao={t('Só em caso excepcional. A delegação da vez fica sem os controles até a mesa devolver.')}
									acao={() => tela.rpc('assumir_presidencia', { p_comite: comite, p_assumir: true, p_motivo: motivoMesa })}
								/>
							{/if}
						</section>
					{/if}
					<section aria-labelledby="t-representar">
						<h2 id="t-representar">{t('Assumir uma delegação')}</h2>
						{#if representada}
							<p>{t('Você está no lugar de {delegacao}.', { delegacao: representada.nome })}</p>
							<div class="acoes">
								<a class="botao botao--secundario botao--pequeno" href={`/comite/${data.comite.sigla}/sessao`} {@attach dica(t('Vai à tela da sessão para pedir a palavra e votar por ela.'))}><Gavel aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Agir pela delegação')}</a>
								<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => tela.rpc('representar', { p_comite: comite, p_delegacao: null as unknown as string })}
									{@attach dica(t('Você deixa de agir no lugar desta delegação.'))}
									><LogOut aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Deixar')}</button
								>
							</div>
						{:else}
							<form
								class="acoes"
								aria-label={t('Assumir uma delegação')}
								onsubmit={(e) => {
									e.preventDefault();
									if (assumir) void tela.rpc('representar', { p_comite: comite, p_delegacao: assumir });
								}}
							>
								<ListaEscolha
									unica
									rotulo={t('Delegação')}
									botao={t('Escolher')}
									opcoes={paraAssumir.map((d) => ({ ...d, detalhe: ausentes.has(d.id) ? t('ausente') : undefined }))}
									bind:valor={assumir}
								/>
								<button class="botao botao--secundario botao--pequeno" {@attach dica(t('Você passa a agir pela delegação escolhida nesta sessão.'))}><Gavel aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Assumir')}</button>
							</form>
						{/if}
					</section>
				{/if}
				<OrdemDaPresidencia
					comite={data.comite}
					preside={bureauPreside(data.fase, estado.mesa_assumiu, sessao.presidencia?.id) ? null : sessao.presidencia?.id}
				/>
				<section aria-labelledby="t-atalhos">
					<h2 id="t-atalhos">{t('Atalhos')}</h2>
					<p class="atalhos-ajuda">
						<kbd>{t('Espaço')}</kbd> {t('pausa ou retoma;')} <kbd>{t('Enter')}</kbd> {t('dá a palavra a quem está no botão;')} <kbd>B</kbd> {t('baixa todas as placas.')}
					</p>
				</section>
			</div>
		</details>
	</div>
</div>
