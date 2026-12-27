<script lang="ts">
	import Eraser from '@lucide/svelte/icons/eraser';
	import Dices from '@lucide/svelte/icons/dices';
	import Check from '@lucide/svelte/icons/check';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import ArrowDownToLine from '@lucide/svelte/icons/arrow-down-to-line';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { ehDaMesa } from '#lib/papeis.ts';
	import { untrack } from 'svelte';
	import { filtrarDelegacoes, LISTA_LONGA } from '#lib/filtro.ts';
	import { Acoes } from '#lib/acoes.svelte.ts';
	import { supabase } from '#lib/supabase.ts';
	import { dica } from '#lib/dica.ts';
	import { FASES, presidenciaEmVigor } from '#lib/votacao.ts';
	import AoVivo from '#lib/ui/AoVivo.svelte';
	import ListaEscolha from '#lib/ui/Escolha.svelte';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import type { PageProps, Snapshot } from './$types';

	let { data }: PageProps = $props();
	let busca = $state('');

	const tela = new Acoes('app:sessao-ao-vivo');
	const { executar } = tela;
	// A preparação (sorteio do rodízio) fica recolhida depois que a ordem existe.
	let preparacaoAberta = $state(untrack(() => !data.rodizio.length));

	// Passo 77: só presidem as interessadas. A mesa pergunta à sala, marca quem levantou a placa e
	// sorteia; quando a última da lista preside, é hora de perguntar de novo.
	const membros = $derived(data.delegacoes.filter((d) => d.situacao === 'membro'));
	const naLista = $derived(new Set(data.rodizio.map((v) => v.delegacao?.id)));
	const listaAcabou = $derived(data.rodizio.length > 0 && data.rodizio.every((v) => v.presidiu_em));
	let interessadas = $state<string[]>([]);
	let entra = $state('');
	const marcar = (id: string) => (interessadas = interessadas.includes(id) ? interessadas.filter((d) => d !== id) : [...interessadas, id]);
	async function sortear(evento: SubmitEvent) {
		evento.preventDefault();
		if (await tela.rpc('sortear_presidencia', { p_comite: data.comite.id, p_delegacoes: interessadas })) {
			interessadas = [];
			outroSorteio = false;
		}
	}
	let outroSorteio = $state(false);
	const participar = (delegacao: string, participa: boolean) =>
		tela.rpc('participar_do_rodizio', { p_comite: data.comite.id, p_delegacao: delegacao, p_participa: participa });

	const ehMesa = $derived(ehDaMesa(data.participacoes, data.comite.id));
	const previstas = $derived(data.delegacoes.filter((d) => d.situacao !== 'suspensa'));
	const presentes = $derived(new Set((data.sessao?.presenca ?? []).map((p) => p.delegacao_id)));
	const haQuorum = $derived(presentes.size >= data.quorum);

	// Um toque alterna entre ausente e presente (no UFRGSMUN, "presente e votando" é o mesmo).
	function alternar(delegacao: string) {
		const sessao = data.sessao!.id;
		return executar(
			presentes.has(delegacao)
				? supabase.from('presenca').delete().eq('sessao_id', sessao).eq('delegacao_id', delegacao)
				: supabase.from('presenca').upsert({ sessao_id: sessao, comite_id: data.comite.id, delegacao_id: delegacao }),
			'',
			t('Não foi possível marcar a presença.')
		);
	}

	// O "Voltar" devolve a busca (snapshot do SvelteKit).
	export const snapshot: Snapshot<string> = { capture: () => busca, restore: (v) => (busca = v) };
</script>

<svelte:head>
	<title>{tituloDaAba(t('Chamada'), data.comite.sigla)}</title>
</svelte:head>

<AoVivo comiteId={data.comite.id} />
<h1>{t('Chamada')}</h1>

{#if !ehMesa}
	<p class="suave">{t('Só a mesa faz a chamada.')}</p>
{:else}
	<p class="suave">{t('Abra a sessão, faça a chamada e conclua: o resto se conduz no painel.')}</p>
	{#if tela.erro}
		<p class="erro" role="alert">{tela.erro}</p>
	{/if}

	{#if listaAcabou}
		<p class="telegrama" role="status">
			{t('A lista da presidência chegou ao fim. Antes da próxima sessão, pergunte de novo quem quer presidir e faça outro sorteio, na preparação.')}
		</p>
	{/if}

	<details class="preparacao" bind:open={preparacaoAberta}>
		<summary>{t('Preparação: rodízio da presidência')}</summary>
		<section aria-labelledby="t-rodizio">
			<h2 id="t-rodizio">{t('Rodízio da presidência')}</h2>
			<p class="suave">
				{t('A ordem é sorteada entre as delegações que querem presidir (observadoras não presidem). A mesa preside a plenária de abertura e a fase de ação; no debate, preside a próxima da ordem. Para dar espaço a outra, ponha no fim quem já presidiu, ou tire da lista.')}
			</p>
			{#if data.rodizio.length}
				<ol class="lista" aria-label={t('Ordem sorteada')}>
					{#each data.rodizio as vez, i (vez.ordem)}
						<li>
							<span class="vez"><strong>{i + 1}ª</strong> <NomeDelegacao sigla={data.comite.sigla} delegacao={vez.delegacao} /></span>
							<span class="acoes">
								{#if vez.vezes}<span class="selo">{vez.vezes === 1 ? t('Presidiu 1 sessão') : t('Presidiu {n} sessões', { n: vez.vezes })}</span>{/if}
								{#if i < data.rodizio.length - 1}
									<button
										class="botao botao--secundario botao--pequeno"
										type="button"
										aria-label={t('Pôr no fim da lista: {delegacao}', { delegacao: vez.delegacao?.nome ?? '' })}
										onclick={() => participar(vez.delegacao!.id, true)}
										{@attach dica(t('Dá espaço às outras: a delegação passa para o fim da ordem.'))}><ArrowDownToLine aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Pôr no fim')}</button
									>
								{/if}
								<button
									class="botao botao--secundario botao--pequeno"
									type="button"
									aria-label={t('Tirar da lista: {delegacao}', { delegacao: vez.delegacao?.nome ?? '' })}
									onclick={() => participar(vez.delegacao!.id, false)}
									{@attach dica(t('A delegação não quer mais presidir. As outras mantêm a ordem.'))}><Eraser aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Tirar')}</button
								>
							</span>
						</li>
					{/each}
				</ol>
				<form
					class="acoes"
					aria-label={t('Pôr uma delegação no fim da lista')}
					onsubmit={(e) => {
						e.preventDefault();
						if (entra) void participar(entra, true).then((ok) => ok && (entra = ''));
					}}
				>
					<ListaEscolha unica rotulo={t('Mudou de ideia e quer presidir')} botao={t('Escolher')} opcoes={membros.filter((d) => !naLista.has(d.id))} bind:valor={entra} />
					<button
						class="botao botao--secundario botao--pequeno"
						{@attach dica(entra ? t('Entra depois de todas as que já estão na lista.') : t('Escolha a delegação primeiro.'), !entra)}
						><ArrowDownToLine aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Pôr no fim da lista')}</button
					>
				</form>
				<details class="outro-sorteio" bind:open={outroSorteio}>
					<summary>{t('Fazer outro sorteio')}</summary>
					{@render sorteio()}
				</details>
			{:else}
				{@render sorteio()}
			{/if}
		</section>
	</details>

	<section aria-labelledby="t-sessao">
		<h2 id="t-sessao">{t('Sessão')}</h2>
		{#if data.sessao}
			<p>
				{t('Sessão {n} aberta', { n: data.sessao.numero })} · {FASES[data.fase]} · {t('Presidência')}: {presidenciaEmVigor(
					data.fase,
					false,
					data.sessao.presidencia?.nome
				)}.
			</p>
		{:else}
			<p>{t('Nenhuma sessão aberta.')}</p>
			<button
				class="botao"
				type="button"
				onclick={() => executar(supabase.rpc('abrir_sessao', { p_comite: data.comite.id }), '', t('Não foi possível abrir a sessão.'))}
				{@attach dica(t('Começa uma nova sessão; em seguida, faça a chamada aqui.'))}
				><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Abrir sessão')}</button
			>
		{/if}
	</section>

	{#if data.sessao}
		<section aria-labelledby="t-chamada">
			<h2 id="t-chamada">{t('Presença')}</h2>
			<!-- Passo 80: a contagem e "Concluir" sempre à vista: no alto da lista ou, no celular, presas ao pé. -->
			<div class="quorum presa-ao-pe">
				<p aria-live="polite">
					{t('Presentes: {n} de {total}', { n: presentes.size, total: previstas.length })} · {t('Quórum')}: {data.quorum}
					<span class="selo {haQuorum ? 'selo--ok' : 'selo--alerta'}">{haQuorum ? t('Há quórum') : t('Sem quórum')}</span>
				</p>
				<a
					class="botao"
					href={`/comite/${data.comite.sigla}/sessao/presidencia`}
					{@attach dica(t('Vai ao painel, de onde se conduz o resto da sessão.'))}><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Concluir chamada')}</a>
			</div>
			<p class="suave">{t('Quem chegar depois avisa pelo app, e a mesa confirma no painel. Esta tela continua aberta para correções.')}</p>
			<div class="chamada-ferramentas">
				<button
					class="botao botao--secundario botao--pequeno"
					type="button"
					onclick={() =>
						executar(supabase.rpc('marcar_todas_presentes', { p_comite: data.comite.id }), '', t('Não foi possível marcar a presença.'))}
					{@attach dica(t('Para começar rápido; depois, toque nas que faltaram.'))}
					><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Marcar todas como presentes')}</button
				>
				{#if previstas.length > LISTA_LONGA}
					<label class="campo">{t('Filtrar')} <input type="search" bind:value={busca} /></label>
				{/if}
			</div>
			<ul class="chamada">
				{#each filtrarDelegacoes(previstas, busca) as d (d.id)}
					{@const presente = presentes.has(d.id)}
					<li>
						<button
							class="chamada-item"
							type="button"
							aria-pressed={presente}
							onclick={() => alternar(d.id)}
							{@attach dica(t('Um toque alterna entre presente e ausente.'))}
						>
							<span class="com-bandeira"><Bandeira codigo={d.bandeira} /> {d.nome}</span>
							<span class="selo {presente ? 'selo--ok' : ''}" aria-hidden="true">{presente ? t('Presente') : t('Ausente')}</span>
						</button>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
{/if}

{#snippet sorteio()}
	<form aria-label={t('Quem quer presidir?')} onsubmit={sortear}>
		<h3>{t('Quem quer presidir?')}</h3>
		<p class="suave">{t('Pergunte à sala e marque as delegações que levantarem a placa. Só elas entram no sorteio.')}</p>
		<ul class="chamada">
			{#each membros as d (d.id)}
				{@const quer = interessadas.includes(d.id)}
				<li>
					<button class="chamada-item" type="button" aria-pressed={quer} onclick={() => marcar(d.id)}>
						<span class="com-bandeira"><Bandeira codigo={d.bandeira} /> {d.nome}</span>
						{#if quer}<span class="selo selo--ok" aria-hidden="true">{t('Quer presidir')}</span>{/if}
					</button>
				</li>
			{/each}
		</ul>
		<div class="acoes">
			<button
				class="botao"
				{@attach dica(
					interessadas.length
						? data.rodizio.length
							? t('Troca a lista atual por uma nova ordem. Quem já presidiu continua com a conta de sessões.')
							: t('Sorteia a ordem em que as marcadas presidem as sessões.')
						: t('Marque pelo menos uma delegação que queira presidir.'),
					!interessadas.length
				)}><Dices aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Sortear a ordem ({n})', { n: interessadas.length })}</button
			>
			<button class="botao botao--secundario" type="button" onclick={() => (interessadas = membros.map((d) => d.id))} {@attach dica(t('Se todas quiserem; depois, toque nas que não querem.'))}
				><Check aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Marcar todas')}</button
			>
		</div>
	</form>
{/snippet}
