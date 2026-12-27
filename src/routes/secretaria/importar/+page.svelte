<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Dices from '@lucide/svelte/icons/dices';
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { invalidateAll } from '$app/navigation';
	import {
		adivinharColunas,
		CAMPOS,
		distribuir,
		lerCsv,
		livresAgora,
		montarConvites,
		resumir,
		trocar,
		type Campo,
		type Distribuida,
		type Mapa,
		type Origem
	} from '#lib/importar.ts';
	import { rotuloPapel } from '#lib/papeis.ts';
	import { mensagemDeErro } from '#lib/acoes.svelte.ts';
	import { supabase } from '#lib/supabase.ts';
	import Escolha from '#lib/ui/Escolha.svelte';
	import Modal from '#lib/ui/Modal.svelte';
	import type { PageProps } from './$types';
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';

	let { data }: PageProps = $props();

	const ROTULOS: Record<Campo, string> = {
		nome: 'Nome',
		email: 'E-mail',
		papel: 'Papel (sem coluna: todos delegados)',
		comite: 'Comitê (sigla ou nome)',
		delegacao: 'Delegação já decidida',
		opcao1: '1ª opção de país',
		opcao2: '2ª opção de país',
		opcao3: '3ª opção de país',
		inscricao: 'Carimbo de data/hora (sem coluna: a ordem das linhas)'
	};
	const ORIGEM: Record<Origem, string> = { 1: '1ª opção', 2: '2ª opção', 3: '3ª opção', sobra: 'fora das opções', espera: 'lista de espera' };

	let linhas = $state<string[][]>([]);
	let mapa = $state<Mapa | null>(null);
	let erro = $state('');
	let mensagem = $state('');
	let enviando = $state(false);

	const cabecalho = $derived(linhas[0] ?? []);
	const resultado = $derived(mapa ? montarConvites(linhas.slice(1), mapa, data) : null);
	const nomeDe = (id: string | null) => data.delegacoes.find((d) => d.id === id)?.nome ?? '';
	const siglaDe = (id: string | null) => data.comites.find((c) => c.id === id)?.sigla ?? '';

	// Passo 72: a distribuição pelas três opções. Mudar as colunas desfaz a distribuição.
	let criterio = $state<'ordem' | 'sorteio'>('ordem');
	let distribuicao = $state<Distribuida[] | null>(null);
	function distribuirAgora() {
		if (resultado) distribuicao = distribuir(resultado.pessoas, resultado.vagas, criterio);
	}
	const convites = $derived([
		...(resultado?.convites ?? []),
		...(distribuicao ?? [])
			.filter((l) => l.delegacao_id)
			.map((l) => ({ email: l.email, nome: l.nome, papel: 'delegado' as const, evento_id: data.evento, comite_id: l.comite_id, delegacao_id: l.delegacao_id }))
	]);
	const falta = $derived(
		!convites.length
			? t('Nenhum convite válido na prévia: confira a planilha.')
			: resultado?.pessoas.length && !distribuicao
				? 'Distribua os países antes de criar os convites.'
				: ''
	);

	// A troca à mão: um modal para a linha escolhida, com os países do comitê dela.
	let modalTroca = $state<Modal>();
	let linhaTroca = $state(-1);
	let escolhido = $state('');
	const emTroca = $derived(distribuicao?.[linhaTroca]);
	const paisesDaTroca = $derived.by(() => {
		if (!distribuicao || !emTroca || !resultado) return [];
		return data.delegacoes
			.filter((d) => d.comite_id === emTroca.comite_id && d.id !== emTroca.delegacao_id)
			.map((d) => {
				const livres = livresAgora(distribuicao!, resultado.vagas, d.id);
				const ocupante = distribuicao!.find((l) => l.delegacao_id === d.id);
				const detalhe = livres > 0 ? `${livres} de ${d.vagas} ${livres === 1 ? 'livre' : 'livres'}` : ocupante ? `troca com ${ocupante.nome ?? ocupante.email}` : 'ocupado antes desta importação';
				return { id: d.id, nome: d.nome, detalhe, desabilitada: livres <= 0 && !ocupante };
			});
	});
	function abrirTroca(i: number) {
		linhaTroca = i;
		escolhido = '';
		modalTroca?.abrir();
	}
	function confirmarTroca(evento: SubmitEvent) {
		evento.preventDefault();
		if (!distribuicao || !resultado || !escolhido) return;
		distribuicao = trocar(distribuicao, linhaTroca, escolhido, resultado.vagas);
		modalTroca?.fechar();
	}

	async function abrir(evento: Event) {
		const arquivo = (evento.currentTarget as HTMLInputElement).files?.[0];
		erro = mensagem = '';
		distribuicao = null;
		if (!arquivo) return;
		linhas = lerCsv(await arquivo.text());
		mapa = linhas.length ? adivinharColunas(linhas[0]) : null;
		if (!linhas.length) erro = 'O arquivo está vazio.';
	}

	async function criar() {
		if (falta) return;
		enviando = true;
		erro = mensagem = '';
		const todos = convites;
		const espera = (distribuicao ?? []).filter((l) => l.origem === 'espera');
		// Em lotes de 100: um lote com erro não desfaz os anteriores, e a tela diz quantos foram.
		let criados = 0;
		for (let i = 0; i < todos.length; i += 100) {
			const { error } = await supabase.from('convite').insert(todos.slice(i, i + 100));
			if (error) {
				erro = `Parou depois de ${criados} convites: ${mensagemDeErro(error)}`;
				break;
			}
			criados += Math.min(100, todos.length - i);
		}
		enviando = false;
		if (!erro) {
			mensagem = `${criados} convites criados.`;
			if (espera.length) mensagem += ` Na lista de espera, sem convite: ${espera.map((l) => `${l.nome ?? l.email} (${l.email}, ${siglaDe(l.comite_id)})`).join(', ')}.`;
		}
		linhas = [];
		mapa = null;
		distribuicao = null;
		await invalidateAll();
	}
</script>

<svelte:head>
	<title>{tituloDaAba('Importar inscrições', 'Secretaria')}</title>
</svelte:head>

<p class="rotulo">Secretaria</p>
<h1>Importar inscrições</h1>
<p class="suave">
	Exporte as respostas do Google Forms como CSV. Cada linha vira um convite: quem entrar com o crachá ou o código
	ganha o papel na hora. Com as três opções de país, o app distribui os países antes. Os dados ficam só no projeto do evento.
</p>

<label class="campo">
	Arquivo CSV
	<input type="file" accept=".csv,text/csv" onchange={abrir} />
</label>

{#if erro}
	<p class="erro" role="alert">{erro}</p>
{/if}
{#if mensagem}
	<p class="sucesso" role="status">{mensagem}</p>
{/if}

{#if mapa && resultado}
	<section aria-labelledby="t-colunas">
		<h2 id="t-colunas">Colunas</h2>
		<div class="formulario formulario--largo">
			{#each CAMPOS as campo (campo)}
				<label class="campo">
					{ROTULOS[campo]}
					<select bind:value={mapa[campo]} onchange={() => (distribuicao = null)}>
						<option value={-1}>Nenhuma</option>
						{#each cabecalho as titulo, i (i)}<option value={i}>{titulo}</option>{/each}
					</select>
				</label>
			{/each}
		</div>
	</section>

	{#if resultado.pessoas.length}
		<section aria-labelledby="t-distribuir">
			<h2 id="t-distribuir">Distribuir</h2>
			<p>
				{resultado.pessoas.length}
				{resultado.pessoas.length === 1 ? 'pessoa escolheu' : 'pessoas escolheram'} países pelas opções. Quem já participa e os países já decididos
				na planilha ocupam as vagas antes; cada vaga de um país em dupla conta como um país à parte.
			</p>
			<fieldset class="opcoes">
				<legend>Critério</legend>
				<label class="opcao"><input type="radio" value="ordem" bind:group={criterio} /> Ordem de inscrição</label>
				<label class="opcao"><input type="radio" value="sorteio" bind:group={criterio} /> Sorteio</label>
			</fieldset>
			<div class="acoes">
				<button class="botao" type="button" onclick={distribuirAgora} {@attach dica('Cada pessoa recebe a primeira opção com vaga; quem não conseguir nenhuma recebe uma vaga que sobrou no comitê, ou vai para a espera.')}
					><Dices aria-hidden="true" size={16} strokeWidth={1.75} /> Distribuir</button
				>
				{#if distribuicao && criterio === 'sorteio'}
					<button class="botao botao--secundario" type="button" onclick={distribuirAgora} {@attach dica('Refaz o sorteio do zero; as trocas à mão se perdem.')}><Dices aria-hidden="true" size={16} strokeWidth={1.75} /> Sortear de novo</button>
				{/if}
			</div>
		</section>
	{/if}

	<section aria-labelledby="t-previa">
		<h2 id="t-previa">Prévia</h2>
		<p>{convites.length} convites prontos de {linhas.length - 1} linhas.</p>
		{#if resultado.convites.length}
			<div class="tabela-rolavel">
				<table>
					<thead><tr><th>Nome</th><th>E-mail</th><th>Papel</th><th>Comitê</th><th>Delegação</th></tr></thead>
					<tbody>
						{#each resultado.convites.slice(0, 10) as c (c.email + c.papel + c.comite_id)}
							<tr>
								<td>{c.nome ?? ''}</td>
								<td>{c.email}</td>
								<td>{rotuloPapel(c.papel)}</td>
								<td>{siglaDe(c.comite_id)}</td>
								<td>{nomeDe(c.delegacao_id)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
		{#if distribuicao}
			<h3>Distribuição</h3>
			<p class="resumo-distribuicao">{resumir(distribuicao)}.</p>
			<div class="tabela-rolavel">
				<table aria-label="Distribuição dos países">
					<thead><tr><th>Nome</th><th>E-mail</th><th>Comitê</th><th>Opções</th><th>País</th><th>De onde</th><th><span class="so-leitor">Trocar</span></th></tr></thead>
					<tbody>
						{#each distribuicao as l, i (l.linha)}
							<tr>
								<td>{l.nome ?? ''}</td>
								<td>{l.email}</td>
								<td>{siglaDe(l.comite_id)}</td>
								<td>{l.opcoes.map((o) => nomeDe(o) || '—').join(' / ')}</td>
								<td>{nomeDe(l.delegacao_id) || '—'}</td>
								<td>{ORIGEM[l.origem]}</td>
								<td>
									<button
										class="botao botao--secundario botao--pequeno"
										type="button"
										aria-label={`Trocar o país de ${l.nome ?? l.email}`}
										onclick={() => abrirTroca(i)}
										{@attach dica('Escolhe outro país; se ele estiver cheio, troca com quem o recebeu nesta importação.')}><ArrowLeftRight aria-hidden="true" size={16} strokeWidth={1.75} /> Trocar</button
									>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
		{#if resultado.avisos.length}
			<h3>Avisos ({resultado.avisos.length})</h3>
			<ul class="lista" aria-label="Avisos">
				{#each resultado.avisos as a, i (i)}<li>Linha {a.linha}: {a.mensagem}</li>{/each}
			</ul>
		{/if}
		{#if resultado.problemas.length}
			<h3>Linhas com problema ({resultado.problemas.length}), que ficam de fora</h3>
			<ul class="lista" aria-label="Linhas com problema">
				{#each resultado.problemas as p (p.linha)}<li>Linha {p.linha}: {p.mensagem}</li>{/each}
			</ul>
		{/if}
	</section>

	<!-- Passo 84: a prévia pode ter centenas de linhas; a ação fica sempre à vista. -->
	<div class="acoes publicar presa-ao-pe">
		<button
			class="botao"
			type="button"
			disabled={enviando}
			onclick={criar}
			{@attach dica(falta || t('Cria os convites da prévia; as linhas com problema ficam de fora.'), !!falta)}
		>
			<Plus aria-hidden="true" size={16} strokeWidth={1.75} /> Criar {convites.length} convites
		</button>
	</div>
{/if}

<Modal bind:this={modalTroca} rotulo="t-troca" classe="escolha-modal">
	<h3 id="t-troca">Trocar o país de {emTroca?.nome ?? emTroca?.email}</h3>
	<form class="formulario" aria-labelledby="t-troca" onsubmit={confirmarTroca}>
		{#key linhaTroca}<Escolha unica rotulo={`Países do ${siglaDe(emTroca?.comite_id ?? null)}`} opcoes={paisesDaTroca} bind:valor={escolhido} />{/key}
		<div class="acoes">
			<button class="botao" {@attach dica(escolhido ? 'Dá o país escolhido a esta pessoa.' : 'Escolha um país.', !escolhido)}><ArrowLeftRight aria-hidden="true" size={16} strokeWidth={1.75} /> Trocar</button>
		</div>
	</form>
</Modal>
