<script lang="ts">
	import Save from '@lucide/svelte/icons/save';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { invalidate } from '$app/navigation';
	import { supabase } from '#lib/supabase.ts';
	import { mensagemDeErro } from '#lib/acoes.svelte.ts';
	import { dica } from '#lib/dica.ts';
	import { nomeDoPais, PAISES } from '#lib/paises.ts';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import Confirmar from '#lib/ui/Confirmar.svelte';
	import Escolha from '#lib/ui/Escolha.svelte';
	import Modal from '#lib/ui/Modal.svelte';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import CalendarCheck from '@lucide/svelte/icons/calendar-check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import X from '@lucide/svelte/icons/x';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	type Comite = (typeof data.comites)[number];
	type Delegacao = (typeof data.delegacoes)[number];

	// Um aviso de erro por lugar: cada modal mostra só o seu.
	let erro = $state({ onde: '', texto: '' });
	let ok = $state('');
	const falhou = (onde: string, texto: string) => (erro = { onde, texto });
	async function recarregar() {
		erro = { onde: '', texto: '' };
		await invalidate('app:comites');
	}

	// O comitê aberto no painel (passo 84) e nos modais que saem dele.
	let atualId = $state('');
	let noPainel = $state(false);
	const atual = $derived(data.comites.find((c) => c.id === atualId));
	const paisesDe = (id: string) => data.delegacoes.filter((d) => d.comite_id === id);
	const resumoDe = (id: string) => data.resumo.find((r) => r.id === id);
	const pessoas = (id: string, papel: string) => data.participacoes.filter((p) => p.comite_id === id && p.papel === papel);
	const convitesDe = (id: string) => data.convites.filter((c) => c.comite_id === id);

	function mesaDe(id: string) {
		const nomes = pessoas(id, 'mesa').map((p) => p.pessoa?.nome ?? '');
		const convidados = (resumoDe(id)?.mesa_pendente ?? []).map((n) => `${n} (convite)`);
		return [...nomes, ...convidados].join(', ');
	}
	const vagasDe = (id: string) => paisesDe(id).reduce((soma, d) => soma + d.vagas, 0);
	// O que o banco recusaria nem aparece (apagar_comite e remover_delegacao dizem o motivo).
	const apagavel = (id: string) => !data.participacoes.some((p) => p.comite_id === id) && !convitesDe(id).length && !resumoDe(id)?.teve_sessao;
	const removivel = (d: Delegacao) =>
		!data.participacoes.some((p) => p.delegacao_id === d.id) && !data.convites.some((c) => c.delegacao_id === d.id) && !resumoDe(d.comite_id)?.teve_sessao;

	// Novo comitê e editar: o mesmo formulário.
	let modalComite = $state<Modal>();
	const VAZIO = { id: '', sigla: '', nome: '', nome_oficial: '', idioma: 'pt', crise_ligada: false, tecnologia_restrita: false, topicos: [] as string[] };
	let form = $state({ ...VAZIO });
	const topicosEmUso = $derived(!!form.id && !!resumoDe(form.id)?.topicos_em_uso);
	function abrirComite(c?: Comite) {
		form = c ? { ...c, topicos: [...c.topicos] } : { ...VAZIO, topicos: [] };
		erro = { onde: '', texto: '' };
		modalComite?.abrir();
	}
	function subir(i: number) {
		[form.topicos[i - 1], form.topicos[i]] = [form.topicos[i], form.topicos[i - 1]];
	}
	async function salvarComite(evento: SubmitEvent) {
		evento.preventDefault();
		const topicos = form.topicos.map((t) => t.trim());
		// O campo novo deixado em branco no fim não conta; um em branco no meio, o banco recusa.
		while (topicos.length && !topicos.at(-1)) topicos.pop();
		const linha = {
			sigla: form.sigla.trim(),
			nome: form.nome.trim(),
			nome_oficial: form.nome_oficial.trim(),
			idioma: form.idioma,
			crise_ligada: form.crise_ligada,
			tecnologia_restrita: form.tecnologia_restrita,
			topicos
		};
		const { error } = form.id
			? await supabase.from('comite').update(linha).eq('id', form.id)
			: await supabase.from('comite').insert({ ...linha, evento_id: data.evento });
		if (error) {
			const texto =
				error.code === '23505'
					? 'Já existe um comitê com esta sigla.'
					: error.code === '23514'
						? 'Cada tópico precisa de um título, sem repetir.'
						: error.message;
			return falhou('comite', texto);
		}
		ok = form.id ? `${linha.sigla} salvo.` : `${linha.sigla} criado. Agora, os países e a mesa.`;
		modalComite?.fechar();
		await recarregar();
	}
	async function apagarComite(c: Comite) {
		const { error } = await supabase.rpc('apagar_comite', { p_id: c.id });
		if (error) return falhou('painel', error.message);
		ok = `${c.sigla} apagado.`;
		painel?.fechar();
		await recarregar();
	}

	// O painel do comitê: a mesa, os tópicos, as ações e os países.
	let painel = $state<Modal>();
	function abrirPainel(c: Comite) {
		atualId = c.id;
		noPainel = true;
		ok = '';
		erro = { onde: '', texto: '' };
		painel?.abrir();
	}
	async function mudarPais(d: Delegacao, mudanca: { vagas?: number; situacao?: Delegacao['situacao'] }) {
		const { error } = await supabase.from('delegacao').update(mudanca).eq('id', d.id);
		if (error) return falhou('painel', `Não foi possível mudar ${d.nome}.`);
		await recarregar();
	}
	async function removerPais(d: Delegacao) {
		const { error } = await supabase.rpc('remover_delegacao', { p_id: d.id });
		if (error) return falhou('painel', error.message);
		await recarregar();
	}

	// O catálogo: os países da ONU, com os que já estão no comitê desabilitados.
	let modalCatalogo = $state<Modal>();
	let marcados = $state<string[]>([]);
	let emDupla = $state(false);
	let aberturas = $state(0); // cada abertura começa sem filtro
	const catalogo = $derived.by(() => {
		const ja = atual ? paisesDe(atual.id) : [];
		return PAISES.map(([codigo, oficial]) => {
			const nome = nomeDoPais(codigo);
			const tem = ja.some((d) => d.bandeira === codigo || d.nome === nome);
			return { id: codigo, nome, nome_oficial: oficial, bandeira: codigo, desabilitada: tem, detalhe: tem ? 'já no comitê' : undefined };
		}).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
	});
	function abrirCatalogo() {
		marcados = [];
		emDupla = false;
		aberturas++;
		erro = { onde: '', texto: '' };
		modalCatalogo?.abrir();
	}
	async function adicionarPaises(evento: SubmitEvent) {
		evento.preventDefault();
		if (!atual || !marcados.length) return;
		const linhas = catalogo
			.filter((p) => marcados.includes(p.id))
			.map((p) => ({ comite_id: atual.id, nome: p.nome, nome_oficial: p.nome_oficial, bandeira: p.id, vagas: emDupla ? 2 : 1 }));
		const { error } = await supabase.from('delegacao').insert(linhas);
		if (error) return falhou('catalogo', error.code === '23505' ? 'Um dos países já está no comitê.' : 'Não foi possível adicionar os países.');
		modalCatalogo?.fechar();
		await recarregar();
	}

	// Outra delegação: organização, personagem, sem bandeira.
	let modalOutra = $state<Modal>();
	let outra = $state({ nome: '', nome_oficial: '', dupla: false });
	function abrirOutra() {
		outra = { nome: '', nome_oficial: '', dupla: false };
		erro = { onde: '', texto: '' };
		modalOutra?.abrir();
	}
	async function adicionarOutra(evento: SubmitEvent) {
		evento.preventDefault();
		if (!atual) return;
		const { error } = await supabase
			.from('delegacao')
			.insert({ comite_id: atual.id, nome: outra.nome.trim(), nome_oficial: outra.nome_oficial.trim(), vagas: outra.dupla ? 2 : 1 });
		if (error) return falhou('outra', error.code === '23505' ? 'Já há uma delegação com este nome no comitê.' : 'Não foi possível adicionar a delegação.');
		modalOutra?.fechar();
		await recarregar();
	}

	// Passo 74: o último dia do evento. O crachá entra até o fim dele, e os dados pessoais
	// só podem ser apagados depois. Pelo app, só dá para adiar (o banco recusa antecipar).
	let modalFim = $state<Modal>();
	let fim = $state('');
	const diaFim = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('pt-BR');
	function abrirFim() {
		fim = data.terminaEm ?? '';
		erro = { onde: '', texto: '' };
		modalFim?.abrir();
	}
	async function salvarFim(evento: SubmitEvent) {
		evento.preventDefault();
		const { error } = await supabase.from('evento').update({ termina_em: fim }).eq('id', data.evento);
		if (error) return falhou('fim', mensagemDeErro(error));
		ok = `O evento termina em ${diaFim(fim)}.`;
		modalFim?.fechar();
		await recarregar();
	}

	// Convidar para a mesa: o convite com o papel e o comitê preenchidos.
	let modalMesa = $state<Modal>();
	let convidado = $state({ nome: '', email: '' });
	function abrirMesa() {
		convidado = { nome: '', email: '' };
		erro = { onde: '', texto: '' };
		modalMesa?.abrir();
	}
	async function convidarMesa(evento: SubmitEvent) {
		evento.preventDefault();
		if (!atual) return;
		const email = convidado.email.trim().toLowerCase();
		const { error } = await supabase
			.from('convite')
			.insert({ email, nome: convidado.nome.trim(), evento_id: data.evento, papel: 'mesa', comite_id: atual.id });
		if (error) return falhou('mesa', error.code === '23505' ? 'Este convite já existe.' : 'Não foi possível criar o convite. Confira o e-mail.');
		ok = `Convite para a mesa do ${atual.sigla} criado para ${email}.`;
		modalMesa?.fechar();
		await recarregar();
	}
</script>

<svelte:head>
	<title>{tituloDaAba('Comitês')}</title>
</svelte:head>

{#snippet aviso(onde: string)}
	{#if erro.onde === onde}<p class="erro" role="alert">{erro.texto}</p>{/if}
{/snippet}

<p class="rotulo">Secretaria</p>
<h1>Comitês</h1>
<div class="acoes">
	<button class="botao" type="button" onclick={() => abrirComite()} {@attach dica('Cria um comitê da edição; os países e a mesa vêm depois.')}
		><Plus aria-hidden="true" size={18} strokeWidth={1.75} /> Novo comitê</button
	>
	<button
		class="botao botao--secundario"
		type="button"
		onclick={abrirFim}
		{@attach dica('O crachá entra até o fim deste dia; os dados pessoais só podem ser apagados depois dele.')}
		><CalendarCheck aria-hidden="true" size={18} strokeWidth={1.75} />
		{data.terminaEm ? `Último dia: ${diaFim(data.terminaEm)}` : 'Definir o último dia do evento'}</button
	>
</div>
<!-- Com o painel aberto, o aviso aparece nele. -->
{#if ok && !noPainel}<p class="sucesso" role="status">{ok}</p>{/if}

<ul class="lista comites">
	{#each data.comites as c (c.id)}
		{@const paises = paisesDe(c.id).length}
		{@const inscritos = pessoas(c.id, 'delegado').length}
		{@const mesa = mesaDe(c.id)}
		<li>
			<button class="comite-linha" type="button" onclick={() => abrirPainel(c)} {@attach dica('Abre o comitê: a mesa, os tópicos e os países.')}>
				<span>
					<strong>{c.sigla}</strong> · {c.nome}
					{#if !paises}<span class="selo selo--alerta">sem países</span>{/if}
					{#if !mesa}<span class="selo selo--alerta">sem mesa</span>{/if}
					{#if !c.topicos.length}<span class="selo selo--alerta">sem tópicos</span>{/if}
					<span class="detalhe">
						{paises} {paises === 1 ? 'país' : 'países'} · {inscritos} {inscritos === 1 ? 'inscrito' : 'inscritos'}{#if mesa}<span class="mesa-na-linha">{' '}· Mesa: {mesa}</span>{/if}
					</span>
				</span>
				<ChevronRight aria-hidden="true" size={18} />
			</button>
		</li>
	{:else}
		<li class="suave">Nenhum comitê ainda: use "Novo comitê".</li>
	{/each}
</ul>

<Modal bind:this={modalComite} rotulo="t-comite" classe="modal-acao">
	<h3 id="t-comite">{form.id ? `Editar ${form.sigla}` : 'Novo comitê'}</h3>
	<form class="formulario" aria-labelledby="t-comite" onsubmit={salvarComite}>
		<label class="campo">Sigla <input required maxlength="20" autocomplete="off" bind:value={form.sigla} /></label>
		<label class="campo">Nome <input required maxlength="120" autocomplete="off" bind:value={form.nome} /></label>
		<label class="campo"
			>Nome oficial, a linha das resoluções <input required maxlength="200" autocomplete="off" bind:value={form.nome_oficial} /></label
		>
		<fieldset class="opcoes">
			<legend>Idioma</legend>
			<label class="opcao"><input type="radio" value="pt" bind:group={form.idioma} /> Português</label>
			<label class="opcao"><input type="radio" value="en" bind:group={form.idioma} /> English</label>
		</fieldset>
		<label class="opcao"><input type="checkbox" bind:checked={form.crise_ligada} /> Crise ligada</label>
		<label class="opcao"><input type="checkbox" bind:checked={form.tecnologia_restrita} /> Tecnologia restrita</label>
		<fieldset class="opcoes editor-topicos">
			<legend>Tópicos</legend>
			{#if topicosEmUso}
				<p class="suave">O comitê já usa os tópicos: dá para renomear e acrescentar no fim, mas não reordenar nem remover.</p>
			{/if}
			<ol>
				{#each form.topicos as _, i (i)}
					<li>
						<input aria-label={`Tópico ${i + 1}`} maxlength="200" autocomplete="off" bind:value={form.topicos[i]} />
						{#if !topicosEmUso}
							{#if i > 0}
								<button class="botao botao--secundario botao--pequeno" type="button" aria-label={`Subir o tópico ${i + 1}`} onclick={() => subir(i)} {@attach dica('Passa o tópico para antes do anterior.')}
									><ArrowUp aria-hidden="true" size={16} /></button
								>
							{/if}
							<button
								class="botao botao--secundario botao--pequeno"
								type="button"
								aria-label={`Remover o tópico ${i + 1}`}
								onclick={() => form.topicos.splice(i, 1)}
								{@attach dica('Tira o tópico da lista.')}><X aria-hidden="true" size={16} /></button
							>
						{/if}
					</li>
				{/each}
			</ol>
			<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => form.topicos.push('')} {@attach dica('Acrescenta um tópico no fim.')}
				><Plus aria-hidden="true" size={16} /> Acrescentar tópico</button
			>
		</fieldset>
		{@render aviso('comite')}
		<div class="acoes"><button class="botao">{#if form.id}<Save aria-hidden="true" size={16} strokeWidth={1.75} />{:else}<Plus aria-hidden="true" size={16} strokeWidth={1.75} />{/if} {form.id ? 'Salvar' : 'Criar comitê'}</button></div>
	</form>
</Modal>

<Modal lateral bind:this={painel} rotulo="t-painel" onclose={() => (noPainel = false)}>
	{#if atual}
		{@const c = atual}
		{@const paises = paisesDe(c.id)}
		<h3 id="t-painel">{c.sigla} · {c.nome}</h3>
		{#if ok}<p class="sucesso" role="status">{ok}</p>{/if}
		{@render aviso('painel')}
		<dl class="ficha ficha-do-painel">
			<div><dt>Mesa</dt><dd>{mesaDe(c.id) || 'Ninguém ainda'}</dd></div>
			<div>
				<dt>{c.topicos.length === 1 ? '1 tópico' : `${c.topicos.length} tópicos`}</dt>
				<dd>{#each c.topicos as topico, i (i)}<span class="topico">{i + 1}. {topico}</span>{:else}Nenhum ainda{/each}</dd>
			</div>
		</dl>
		<div class="acoes">
			<button class="botao botao--secundario botao--pequeno" type="button" aria-label={`Editar ${c.sigla}`} onclick={() => abrirComite(c)} {@attach dica('Muda o nome, o idioma, a crise e os tópicos.')}
				><Pencil aria-hidden="true" size={16} /> Editar</button
			>
			<button
				class="botao botao--secundario botao--pequeno"
				type="button"
				aria-label={`Convidar para a mesa do ${c.sigla}`}
				onclick={abrirMesa}
				{@attach dica('Cria o convite com o papel de mesa deste comitê.')}><UserPlus aria-hidden="true" size={16} /> Convidar para a mesa</button
			>
			{#if apagavel(c.id)}
				<Confirmar
					rotulo="Apagar"
					icone={Trash2}
					classe="botao botao--secundario botao--pequeno"
					pergunta={`Apagar o comitê ${c.sigla}?`}
					explicacao="Os países e os tópicos dele saem junto. Só aparece enquanto o comitê não tem participantes, convites nem sessões."
					acao={() => apagarComite(c)}
				/>
			{/if}
		</div>
		<h4>Países</h4>
		<p class="suave">
			{paises.length}
			{paises.length === 1 ? 'país' : 'países'}, {vagasDe(c.id)} {vagasDe(c.id) === 1 ? 'vaga' : 'vagas'}. O país em dupla recebe duas pessoas, que dividem o voto e o DPO.
		</p>
		<div class="acoes">
			<button class="botao" type="button" onclick={abrirCatalogo} {@attach dica('Abre os 193 Estados-membros e os 2 observadores da ONU, para marcar vários de uma vez.')}
				><Plus aria-hidden="true" size={18} strokeWidth={1.75} /> Adicionar países</button
			>
			<button class="botao botao--secundario" type="button" onclick={abrirOutra} {@attach dica('Uma organização, um personagem ou outro caso, sem bandeira.')}
				><Plus aria-hidden="true" size={18} strokeWidth={1.75} /> Outra delegação</button
			>
		</div>
		<ul class="lista" aria-label="Países">
			{#each paises as d (d.id)}
				<li>
					<span class="com-bandeira"
						><Bandeira codigo={d.bandeira} />
						<span>{d.nome}<span class="detalhe">{d.nome_oficial}</span></span></span
					>
					<span class="acoes">
						<select class="situacao" aria-label={`Situação: ${d.nome}`} value={d.situacao} onchange={(e) => mudarPais(d, { situacao: e.currentTarget.value as Delegacao['situacao'] })}>
							<option value="membro">Membro</option>
							<option value="observadora">Observadora</option>
							<option value="suspensa">Suspensa</option>
						</select>
						<label class="opcao"
							><input type="checkbox" aria-label={`Dupla: ${d.nome}`} checked={d.vagas === 2} onchange={(e) => mudarPais(d, { vagas: e.currentTarget.checked ? 2 : 1 })} /> Dupla</label
						>
						{#if removivel(d)}
							<Confirmar
								rotulo="Remover"
								icone={Trash2}
								classe="botao botao--secundario botao--pequeno"
								pergunta={`Remover ${d.nome} do ${atual.sigla}?`}
								explicacao="Só aparece enquanto ninguém representa o país e o comitê não teve sessão. Depois, o caminho é a situação Suspensa."
								acao={() => removerPais(d)}
							/>
						{/if}
					</span>
				</li>
			{:else}
				<li class="suave">Nenhum país ainda: use "Adicionar países".</li>
			{/each}
		</ul>
	{/if}
</Modal>

<Modal bind:this={modalCatalogo} rotulo="t-catalogo" classe="escolha-modal">
	<h3 id="t-catalogo">Adicionar países ao {atual?.sigla}</h3>
	<form class="formulario" aria-labelledby="t-catalogo" onsubmit={adicionarPaises}>
		{#key aberturas}<Escolha rotulo="Estados-membros e observadores da ONU" opcoes={catalogo} bind:escolhidos={marcados} />{/key}
		<label class="opcao"><input type="checkbox" bind:checked={emDupla} /> Adicionar em dupla</label>
		{@render aviso('catalogo')}
		<div class="acoes">
			<button class="botao" {@attach dica(marcados.length ? 'Adiciona os países marcados ao comitê.' : 'Marque pelo menos um país.', !marcados.length)}
				><Plus aria-hidden="true" size={16} strokeWidth={1.75} /> {marcados.length === 0 ? 'Adicionar países' : marcados.length === 1 ? 'Adicionar 1 país' : `Adicionar ${marcados.length} países`}</button
			>
		</div>
	</form>
</Modal>

<Modal bind:this={modalOutra} rotulo="t-outra" classe="modal-acao">
	<h3 id="t-outra">Outra delegação no {atual?.sigla}</h3>
	<p class="suave">Para organizações, personagens e casos parecidos. Fica sem bandeira.</p>
	<form class="formulario" aria-labelledby="t-outra" onsubmit={adicionarOutra}>
		<label class="campo">Nome <input required maxlength="120" autocomplete="off" bind:value={outra.nome} /></label>
		<label class="campo">Nome oficial <input required maxlength="200" autocomplete="off" bind:value={outra.nome_oficial} /></label>
		<label class="opcao"><input type="checkbox" bind:checked={outra.dupla} /> Dupla</label>
		{@render aviso('outra')}
		<div class="acoes"><button class="botao"><Plus aria-hidden="true" size={16} strokeWidth={1.75} /> Adicionar a delegação</button></div>
	</form>
</Modal>

<Modal bind:this={modalFim} rotulo="t-fim" classe="modal-acao">
	<h3 id="t-fim">Último dia do evento</h3>
	<p class="suave">
		O crachá entra no app até o fim deste dia, e os dados pessoais só podem ser apagados depois dele. Depois de salvo, só dá para
		adiar.
	</p>
	<form class="formulario" aria-labelledby="t-fim" onsubmit={salvarFim}>
		<label class="campo campo--curto">Último dia <input type="date" required min={data.terminaEm} bind:value={fim} /></label>
		{@render aviso('fim')}
		<div class="acoes"><button class="botao"><Save aria-hidden="true" size={16} strokeWidth={1.75} /> Salvar</button></div>
	</form>
</Modal>

<Modal bind:this={modalMesa} rotulo="t-mesa" classe="modal-acao">
	<h3 id="t-mesa">Convidar para a mesa do {atual?.sigla}</h3>
	<p class="suave">Quem já tem conta com este e-mail vira mesa do comitê na hora; quem ainda não tem, quando criar a conta.</p>
	<form class="formulario" aria-labelledby="t-mesa" onsubmit={convidarMesa}>
		<label class="campo">Nome <input required maxlength="120" autocomplete="off" bind:value={convidado.nome} /></label>
		<label class="campo">E-mail <input type="email" required autocomplete="off" bind:value={convidado.email} /></label>
		{@render aviso('mesa')}
		<div class="acoes"><button class="botao"><UserPlus aria-hidden="true" size={16} strokeWidth={1.75} /> Convidar</button></div>
	</form>
</Modal>

<style>
	/* O painel é estreito: o valor embaixo do rótulo. */
	.ficha-do-painel div {
		grid-template-columns: minmax(0, 1fr);
	}
	/* Passo 84: a linha inteira abre o painel do comitê. */
	.comites li {
		padding: 0;
	}
	.comite-linha {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		width: 100%;
		padding: 0.55rem 0.25rem;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		line-height: 1.35;
		text-align: left;
		cursor: pointer;
	}
	.comite-linha:hover {
		background: var(--cor-marinho-suave);
	}
	.comite-linha > :global(svg) {
		flex: none;
		color: var(--cor-marinho);
	}
	/* No celular, uma linha de detalhe: quem é a mesa está no painel, e a falta dela, no selo. */
	@media (max-width: 639px) {
		.mesa-na-linha {
			display: none;
		}
	}
	.topico {
		display: block;
	}
	.situacao {
		min-height: 2.75rem;
		padding: 0.5rem 2.25rem 0.5rem 0.75rem;
		font: inherit;
	}
	.editor-topicos legend {
		margin-bottom: 0.5rem;
	}
	.editor-topicos ol {
		display: grid;
		gap: 0.5rem;
		margin: 0 0 0.75rem;
		padding-left: 1.5rem;
	}
	.editor-topicos li {
		display: flex;
		gap: 0.5rem;
		align-items: center;
	}
	.editor-topicos li input {
		flex: 1;
	}
</style>
