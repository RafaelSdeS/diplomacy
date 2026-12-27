<script lang="ts">
	// Passo 102: a lista da presidência. Passo 77: só presidem as interessadas. A mesa pergunta à sala,
	// marca quem levantou a placa e sorteia; quando a última da lista preside, é hora de perguntar de novo.
	import Eraser from '@lucide/svelte/icons/eraser';
	import Dices from '@lucide/svelte/icons/dices';
	import Check from '@lucide/svelte/icons/check';
	import ArrowDownToLine from '@lucide/svelte/icons/arrow-down-to-line';
	import { t } from '#lib/i18n.svelte.ts';
	import type { Acoes } from '#lib/acoes.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import ListaEscolha from '#lib/ui/Escolha.svelte';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import type { PageData } from './$types';

	type Props = {
		data: PageData;
		tela: Acoes;
		/** Sem lista, ou com ela no fim: a pergunta à sala vem primeiro. */
		perguntar: boolean;
		/** Segue sem sortear (só antes de abrir a sessão). */
		pular?: () => void;
	};
	let { data, tela, perguntar, pular }: Props = $props();

	const membros = $derived(data.delegacoes.filter((d) => d.situacao === 'membro'));
	const naLista = $derived(new Set(data.rodizio.map((v) => v.delegacao?.id)));
	let interessadas = $state<string[]>([]);
	let entra = $state('');
	let outroSorteio = $state(false);
	const marcar = (id: string) => (interessadas = interessadas.includes(id) ? interessadas.filter((d) => d !== id) : [...interessadas, id]);
	async function sortear(evento: SubmitEvent) {
		evento.preventDefault();
		if (await tela.rpc('sortear_presidencia', { p_comite: data.comite.id, p_delegacoes: interessadas })) {
			interessadas = [];
			outroSorteio = false;
		}
	}
	const participar = (delegacao: string, participa: boolean) =>
		tela.rpc('participar_do_rodizio', { p_comite: data.comite.id, p_delegacao: delegacao, p_participa: participa });
</script>

{#if perguntar}{@render sorteio()}{/if}
{#if data.rodizio.length}
	<p class="suave">
		{t('A mesa preside a plenária de abertura e a fase de ação; no debate, preside a próxima da ordem. Para dar espaço a outra, ponha no fim quem já presidiu, ou tire da lista.')}
	</p>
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
	{#if !perguntar}
		<details class="outro-sorteio" bind:open={outroSorteio}>
			<summary>{t('Fazer outro sorteio')}</summary>
			{@render sorteio()}
		</details>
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
			{#if perguntar && pular}
				<button class="botao botao--secundario" type="button" onclick={pular} {@attach dica(t('Segue para abrir a sessão. O sorteio pode ser feito aqui a qualquer momento.'))}
					><Dices aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Sortear depois')}</button
				>
			{/if}
		</div>
	</form>
{/snippet}
