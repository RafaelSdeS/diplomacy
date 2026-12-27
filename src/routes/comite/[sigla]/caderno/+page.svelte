<script lang="ts">
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Save from '@lucide/svelte/icons/save';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { contador } from '#lib/contador.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { invalidate } from '$app/navigation';
	import { caixa, mensagemDoEnvio } from '#lib/caixa.ts';
	import { estimarDuracao } from '#lib/caderno.ts';
	import { formatarTempo } from '#lib/cronometro.ts';
	import { formatarQuando } from '#lib/cronograma.ts';
	import { Acoes } from '#lib/acoes.svelte.ts';
	import { supabase } from '#lib/supabase.ts';
	import AoVivo from '#lib/ui/AoVivo.svelte';
	import Modal from '#lib/ui/Modal.svelte';
	import NomeDelegacao from '#lib/ui/NomeDelegacao.svelte';
	import Escolha from '#lib/ui/Escolha.svelte';
	import AcaoEmModal from '#lib/ui/AcaoEmModal.svelte';
	import { dica } from '#lib/dica.ts';
	import Mic from '@lucide/svelte/icons/mic';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import { semAcento } from '#lib/filtro.ts';
	import type { PageProps, Snapshot } from './$types';

	let { data }: PageProps = $props();
	const agora = new Date();

	const eu = $derived(data.participacoes.find((p) => p.comite_id === data.comite.id && p.papel === 'delegado'));
	const minhas = $derived(data.anotacoes.filter((a) => a.delegacao_id === eu?.delegacao_id));
	const recebidas = $derived(data.anotacoes.filter((a) => a.delegacao_id !== eu?.delegacao_id));
	const nomeDe = (id: string | null) => data.delegacoes.find((d) => d.id === id)?.nome ?? '';
	const outras = $derived(data.delegacoes.filter((d) => d.id !== eu?.delegacao_id));
	const ABAS = [
		{ chave: 'nota', rotulo: t('Anotações'), dica: t('Anotações livres da sua delegação.') },
		{ chave: 'sobre', rotulo: t('Sobre as delegações'), dica: t('O que vocês anotaram sobre cada delegação.') },
		{ chave: 'fala', rotulo: t('Falas'), dica: t('Discursos escritos antes, com o tempo estimado de fala.') }
	] as const;
	let aba = $state<'nota' | 'sobre' | 'fala'>('nota');

	// Passo 66: com muitas anotações, a busca acha a que se quer sem rolar (no texto, no título e
	// na delegação, sem acento); cada uma mostra três linhas e abre inteira em "Ler".
	let busca = $state('');
	type Anotacao = (typeof data.anotacoes)[number];
	const casa = (a: Anotacao) =>
		semAcento([a.texto, a.titulo ?? '', nomeDe(a.sobre_delegacao_id), a.orador?.nome ?? '', nomeDe(a.delegacao_id)].join(' ')).includes(semAcento(busca.trim()));
	const daAba = $derived(minhas.filter((a) => a.tipo === aba));
	const achadas = $derived(daAba.filter(casa));
	const recebidasAchadas = $derived(recebidas.filter(casa));

	const tela = new Acoes('app:caderno');
	const { executar } = tela;
	let texto = $state('');
	let titulo = $state('');
	let sobre = $state('');
	let compartilhar = $state<Record<string, string[]>>({});
	let lendo = $state<{ titulo: string | null; texto: string } | null>(null);
	let nova = $state<AcaoEmModal>();
	let leitura = $state<Modal>();

	async function salvar(evento: SubmitEvent) {
		evento.preventDefault();
		tela.erro = tela.mensagem = '';
		const id = crypto.randomUUID();
		const resultado = await caixa.enviar({
			id,
			rpc: 'salvar_anotacao',
			args: {
				p_id: id,
				p_comite: data.comite.id,
				p_tipo: aba,
				p_texto: texto,
				p_titulo: aba === 'fala' ? titulo : undefined,
				p_sobre: aba === 'sobre' ? sobre : undefined
			},
			rotulo: t('Anotação')
		});
		Object.assign(tela, mensagemDoEnvio(resultado, t('Anotação salva.')));
		if (!tela.erro) {
			texto = titulo = '';
			nova?.fechar();
		}
		await invalidate('app:caderno');
	}

	let lendoFala = $state(false);
	function usarNaFala(a: { titulo: string | null; texto: string; tipo?: string }) {
		lendoFala = a.tipo === 'fala';
		lendo = a;
		leitura?.abrir();
	}

	// O "Voltar" devolve a aba (snapshot do SvelteKit).
	export const snapshot: Snapshot<'nota' | 'sobre' | 'fala'> = { capture: () => aba, restore: (v) => (aba = v) };
</script>

<svelte:head>
	<title>{tituloDaAba(t('Caderno'), data.comite.sigla)}</title>
</svelte:head>

{#if eu?.delegacao_id}
	<AoVivo canais={[`delegacao:${eu.delegacao_id}`]} tabelas={['anotacao', 'anotacao_compartilhada']} dependencia="app:caderno" />
{/if}
<h1>{t('Caderno da delegação')}</h1>

{#if !eu}
	<p class="suave">{t('O caderno é das delegações. A mesa não lê o caderno.')}</p>
{:else}
	<p class="suave">{t('Só a sua delegação lê. Cada anotação pode ser compartilhada, só para leitura, com as delegações que você escolher.')}</p>
	{#if tela.erro}<p class="erro" role="alert">{tela.erro}</p>{/if}
	{#if tela.mensagem}<p class="sucesso" role="status">{tela.mensagem}</p>{/if}

	<div class="abas" role="tablist" aria-label={t('Partes do caderno')}>
		{#each ABAS as a (a.chave)}
			<button class="aba" type="button" role="tab" aria-selected={aba === a.chave} onclick={() => (aba = a.chave)} {@attach dica(a.dica)}>{a.rotulo}</button>
		{/each}
	</div>

	<div role="tabpanel" aria-label={ABAS.find((a) => a.chave === aba)?.rotulo}>
		<!-- Passo 51: a aba mostra o que já foi anotado; escrever abre um modal. -->
		<div class="acoes">
			<AcaoEmModal
				bind:this={nova}
				rotulo={aba === 'fala' ? t('Escrever fala') : t('Nova anotação')}
				icone={aba === 'fala' ? Mic : NotebookPen}
				descricao={t('Só a sua delegação lê, a menos que você compartilhe.')}
			>
				<form class="formulario formulario--largo" onsubmit={salvar} aria-label={t('Nova anotação')}>
					{#if aba === 'sobre'}
						<Escolha unica rotulo={t('Sobre a delegação')} botao={t('Escolher')} opcoes={outras} bind:valor={sobre} />
					{:else if aba === 'fala'}
						<label class="campo">{t('Título da fala')} <input maxlength="120" bind:value={titulo} {@attach contador(titulo)} /></label>
					{/if}
					<label class="campo">
						{aba === 'fala' ? t('Texto da fala') : t('Anotação')}
						<textarea required rows={aba === 'fala' ? 8 : 3} maxlength="4000" bind:value={texto} {@attach contador(texto)}></textarea>
					</label>
					{#if aba === 'fala'}
						{@const seg = estimarDuracao(texto)}
						<p class={seg > data.tempoFalaSeg ? 'erro' : 'suave'} aria-live="polite">
							{t('~{tempo} de {limite} de tempo de fala', { tempo: formatarTempo(seg), limite: formatarTempo(data.tempoFalaSeg) })}
						</p>
					{/if}
					{#if tela.erro}<p class="erro">{tela.erro}</p>{/if}
					<div class="acoes">
						<button class="botao"><Save aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Salvar no caderno')}</button>
						<button class="botao botao--secundario" type="button" onclick={() => nova?.fechar()}>{t('Cancelar')}</button>
					</div>
				</form>
			</AcaoEmModal>
		</div>

		{#if daAba.length > 3 || busca}
			<p class="busca-caderno">
				<label class="so-leitor" for="busca-caderno">{t('Buscar no caderno')}</label>
				<input id="busca-caderno" type="search" placeholder={t('Buscar no caderno')} bind:value={busca} />
				{#if busca.trim()}<span class="suave">{t('{n} de {total}', { n: achadas.length, total: daAba.length })}</span>{/if}
			</p>
		{/if}
		<ul class="lista anotacoes">
			{#each achadas as a (a.id)}
				<li>
					<div>
						{#if a.tipo === 'sobre'}<NomeDelegacao sigla={data.comite.sigla} delegacao={data.delegacoes.find((d) => d.id === a.sobre_delegacao_id)} />{/if}
						{#if a.titulo}<strong>{a.titulo}</strong>{/if}
						<p class="texto-nota">{a.texto}</p>
						<span class="detalhe">
							{formatarQuando(a.criado_em, agora)}
							{#if a.topico}· {t('Tópico')} {a.topico}{/if}
							{#if a.orador?.nome}· {t('falava {delegacao}', { delegacao: a.orador.nome })}{/if}
							{#if a.tipo === 'fala'}· {t('~{tempo}', { tempo: formatarTempo(estimarDuracao(a.texto)) })}{/if}
							{#if a.compartilhada.length}· {t('compartilhada com {delegacoes}', { delegacoes: a.compartilhada.map((c) => nomeDe(c.delegacao_id)).join(', ') })}{/if}
						</span>
					</div>
					<div class="acoes">
						{#if a.tipo === 'fala'}
							<button class="botao botao--pequeno" type="button" onclick={() => usarNaFala(a)} {@attach dica(t('Abre o texto num quadro grande, para ler enquanto fala.'))}><Mic aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Usar na próxima fala')}</button>
						{:else}
							<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => usarNaFala(a)} {@attach dica(t('Abre a anotação inteira.'))}><BookOpen aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Ler')}</button>
						{/if}
						<!-- Passo 51: com bandeiras e modal, como o "Para" do bilhete; salva ao fechar a lista. -->
						<Escolha
							rotulo={t('Compartilhada com')}
							botao={t('Compartilhar')}
							vazio={t('Só a sua delegação')}
							opcoes={outras.map((d) => ({ ...d, detalhe: d.id === a.sobre_delegacao_id ? t('é sobre ela') : undefined }))}
							bind:escolhidos={
								() => compartilhar[a.id] ?? a.compartilhada.map((c) => c.delegacao_id),
								(v) => (compartilhar[a.id] = v)
							}
							onpronto={() =>
								compartilhar[a.id] &&
								executar(supabase.rpc('compartilhar_anotacao', { p_id: a.id, p_delegacoes: compartilhar[a.id] }), t('Compartilhamento salvo.'))}
						/>
						<button
							class="botao botao--secundario botao--pequeno"
							type="button"
							{@attach dica(t('Tira a anotação do caderno de vez.'))}
							onclick={() => confirm(t('Apagar esta anotação?')) && executar(supabase.rpc('apagar_anotacao', { p_id: a.id }), t('Anotação apagada.'))}
							><Trash2 aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Apagar')}</button
						>
					</div>
				</li>
			{:else}
				<li class="suave">{busca.trim() ? t('Nada encontrado com essa busca.') : t('Nada anotado aqui ainda.')}</li>
			{/each}
		</ul>
	</div>

	{#if recebidas.length}
		<section aria-labelledby="t-recebidas">
			<h2 id="t-recebidas">{t('Compartilhadas com a sua delegação')}</h2>
			<ul class="lista anotacoes">
				{#each recebidasAchadas as a (a.id)}
					<li>
						<div>
							<span class="rotulo">{t('De {delegacao}', { delegacao: nomeDe(a.delegacao_id) })}</span>
							{#if a.titulo}<strong>{a.titulo}</strong>{/if}
							<p class="texto-nota">{a.texto}</p>
						</div>
						<div class="acoes">
							<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => usarNaFala(a)} {@attach dica(t('Abre a anotação inteira.'))}><BookOpen aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Ler')}</button>
						</div>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<Modal classe="leitura-fala" bind:this={leitura} nome={lendoFala ? t('Texto da fala') : t('Anotação')}>
		{#if lendo}
			{#if lendo.titulo}<h2>{lendo.titulo}</h2>{/if}
			<p>{lendo.texto}</p>
		{/if}
		<form method="dialog"><button class="botao botao--secundario">{t('Fechar')}</button></form>
	</Modal>
{/if}
