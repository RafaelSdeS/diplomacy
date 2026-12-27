<script lang="ts">
	import Printer from '@lucide/svelte/icons/printer';
	import Eye from '@lucide/svelte/icons/eye';
	import Download from '@lucide/svelte/icons/download';
	import Copy from '@lucide/svelte/icons/copy';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import AcaoEmModal from '#lib/ui/AcaoEmModal.svelte';
	import Confirmar from '#lib/ui/Confirmar.svelte';
	import CopyPlus from '@lucide/svelte/icons/copy-plus';
	import Eraser from '@lucide/svelte/icons/eraser';
	import { contador } from '#lib/contador.ts';
	import { invalidate } from '$app/navigation';
	import { rotuloPapel } from '#lib/papeis.ts';
	import { mensagemDeErro } from '#lib/acoes.svelte.ts';
	import { supabase, todasAsLinhas } from '#lib/supabase.ts';
	import type { PageProps } from './$types';
	import { t } from '#lib/i18n.svelte.ts';
	import { dica } from '#lib/dica.ts';

	let { data }: PageProps = $props();
	let erro = $state('');
	let mensagem = $state('');
	let confirmacao = $state('');
	let novoNome = $state('');
	let novoAno = $state(new Date().getFullYear() + 1);

	const falhar = (e: { code?: string; message?: string }) => ((erro = mensagemDeErro(e)), false);

	function baixar(nome: string, conteudo: unknown) {
		const link = document.createElement('a');
		link.href = URL.createObjectURL(new Blob([JSON.stringify(conteudo, null, 2)], { type: 'application/json' }));
		link.download = nome;
		link.click();
		setTimeout(() => URL.revokeObjectURL(link.href), 1000);
	}

	// As fotos ficam no Storage, que só apaga pela API: saem antes das contas.
	async function apagarFotos(caminhos: string[]) {
		if (!caminhos.length) return true;
		const { error } = await supabase.storage.from('fotos').remove(caminhos);
		return error ? falhar(error) : true;
	}

	async function apagarPessoa(pessoa: string, nome: string) {
		erro = mensagem = '';
		const foto = (await supabase.from('pessoa').select('foto_path').eq('id', pessoa).maybeSingle()).data?.foto_path;
		if (!(await apagarFotos(foto ? [foto] : []))) return;
		const { error } = await supabase.rpc('apagar_pessoa', { p_pessoa: pessoa });
		if (error) return falhar(error);
		mensagem = `A conta de ${nome} foi apagada.`;
		await invalidate('app:dados');
	}

	async function apagarEvento(evento: SubmitEvent) {
		evento.preventDefault();
		erro = mensagem = '';
		let fotos: string[];
		try {
			fotos = await todasAsLinhas((de, ate) => supabase.rpc('fotos_do_evento', { p_evento: data.evento }).range(de, ate));
		} catch (e) {
			return falhar(e as { message: string });
		}
		for (let i = 0; i < fotos.length; i += 500) if (!(await apagarFotos(fotos.slice(i, i + 500)))) return;
		const { data: contas, error } = await supabase.rpc('apagar_dados_pessoais', { p_evento: data.evento });
		if (error) return falhar(error);
		mensagem = `Dados pessoais apagados: ${contas} contas. Ficaram os documentos públicos e os certificados.`;
		confirmacao = '';
		modalApagar?.fechar();
		await invalidate('app:dados');
	}

	async function baixarArquivo() {
		erro = '';
		const { data: arquivo, error } = await supabase.rpc('arquivo_publico', { p_evento: data.evento });
		if (error) return falhar(error);
		baixar(`arquivo-${data.nomeEvento.replace(/\s+/g, '-')}.json`, arquivo);
	}

	async function copiar(evento: SubmitEvent) {
		evento.preventDefault();
		erro = mensagem = '';
		const { error } = await supabase.rpc('copiar_evento', { p_origem: data.evento, p_nome: novoNome, p_ano: novoAno });
		if (error) return falhar(error);
		mensagem = `Evento ${novoNome} ${novoAno} criado com os comitês, as regras, as delegações e os veículos.`;
		modalProxima?.fechar();
	}
	// Passo 51 (lote da secretaria): as duas ações raras e longas abrem num modal.
	let modalProxima = $state<AcaoEmModal>();
	let modalApagar = $state<AcaoEmModal>();

	// Passo 74: apagar o evento só depois do último dia (o banco recusa antes).
	const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
	const diaFim = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('pt-BR');
	const motivoApagar = $derived(
		!data.terminaEm
			? 'Defina antes o último dia do evento, na tela Comitês.'
			: hoje <= data.terminaEm
				? `O evento termina em ${diaFim(data.terminaEm)}: os dados pessoais só podem ser apagados depois.`
				: ''
	);

	// Crachás e códigos (passo 74): as operações, uma linha por chamada (as linhas de uma
	// chamada têm o mesmo instante, o da transação), e o histórico de uma pessoa.
	const ACOES: Record<string, string> = {
		emitir_cracha: 'Crachá emitido',
		emitir_codigo: 'Código gerado',
		revogar_credencial: 'Crachá e códigos revogados',
		entrar_cracha: 'Entrou pelo crachá',
		entrar_codigo: 'Entrou pelo código'
	};
	type Linha = (typeof data.credenciais)[number];
	const quando = (em: string) => new Date(em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
	const lotes = $derived(
		data.credenciais
			.reduce<(Linha & { n: number })[]>((grupos, r) => {
				const ultimo = grupos.at(-1);
				if (ultimo && ultimo.acao === r.acao && ultimo.em === r.em) ultimo.n++;
				else grupos.push({ ...r, n: 1 });
				return grupos;
			}, [])
			.slice(0, 20)
	);
	let emailHistorico = $state('');
	let historico = $state<Linha[] | null>(null);
	async function verHistorico(evento: SubmitEvent) {
		evento.preventDefault();
		erro = '';
		const { data: linhas, error } = await supabase
			.from('registro')
			.select('acao, detalhe, em, pessoa(nome)')
			.eq('evento_id', data.evento)
			.eq('detalhe', emailHistorico.trim().toLowerCase())
			.in('acao', Object.keys(ACOES))
			.order('em', { ascending: false });
		if (error) return falhar(error);
		historico = linhas;
	}

	const resumo = $derived(
		[...new Set(data.pesquisa.map((r) => r.papel))].map((papel) => {
			const respostas = data.pesquisa.filter((r) => r.papel === papel);
			return { papel, n: respostas.length, media: respostas.reduce((s, r) => s + r.nota, 0) / respostas.length };
		})
	);
</script>

<svelte:head>
	<title>{tituloDaAba('Dados e arquivo', 'Secretaria')}</title>
</svelte:head>

<p class="rotulo">Secretaria · {data.nomeEvento}</p>
<h1>Dados e arquivo</h1>

{#if erro}
	<p class="erro" role="alert">{erro}</p>
{/if}
{#if mensagem}
	<p class="sucesso" role="status">{mensagem}</p>
{/if}

<div class="cartoes">
	<section class="cartao" aria-labelledby="t-pedidos">
		<h2 id="t-pedidos">Pedidos de exclusão</h2>
		{#if data.pedidos.length}
			<ul class="lista">
				{#each data.pedidos as p (p.id)}
					<li>
						<span>{p.nome} <span class="detalhe">pedido em {new Date(p.criado_em).toLocaleDateString('pt-BR')}</span></span>
						{#if p.pessoa_id}
							<Confirmar
								rotulo={`Apagar a conta de ${p.nome}`}
								icone={Trash2}
								classe="botao botao--secundario botao--pequeno"
								pergunta={`Apagar a conta de ${p.nome}?`}
								explicacao="A conta e os dados pessoais de quem pediu a exclusão são apagados agora. Não dá para desfazer."
								acao={() => apagarPessoa(p.pessoa_id!, p.nome)}
							/>
						{/if}
					</li>
				{/each}
			</ul>
		{:else}
			<p class="suave">Nenhum pedido. Quem pede a exclusão no Perfil aparece aqui.</p>
		{/if}
	</section>

	<section class="cartao" aria-labelledby="t-arquivo">
		<h2 id="t-arquivo">Arquivo da edição</h2>
		<p>Os documentos públicos para a organização: agenda aprovada, resoluções, atualizações de crise e notícias, com as regras de cada comitê.</p>
		<p class="acoes">
			<a class="botao" href="/imprimir/arquivo" {@attach dica(t('Abre o arquivo da edição para imprimir ou salvar em PDF.'))}><Printer aria-hidden="true" size={16} strokeWidth={1.75} /> Imprimir o arquivo (PDF)</a>
			<button class="botao botao--secundario" type="button" onclick={baixarArquivo} {@attach dica(t('Salva os documentos públicos da edição num arquivo JSON.'))}><Download aria-hidden="true" size={16} strokeWidth={1.75} /> Baixar os dados públicos (JSON)</button>
		</p>
	</section>

	<section class="cartao" aria-labelledby="t-pesquisa">
		<h2 id="t-pesquisa">Pesquisa de satisfação</h2>
		<ul class="lista">
			{#each resumo as r (r.papel)}
				<li><span>{rotuloPapel(r.papel)}: {r.n} {r.n === 1 ? 'resposta' : 'respostas'}, nota média {r.media.toFixed(1)}</span></li>
			{:else}
				<li class="suave">Nenhuma resposta ainda. A pesquisa aparece no Perfil de cada pessoa.</li>
			{/each}
		</ul>
		{#if data.pesquisa.length}
			<button class="botao botao--secundario" type="button" onclick={() => baixar('pesquisa.json', data.pesquisa)} {@attach dica(t('Salva as respostas da pesquisa num arquivo JSON.'))}><Download aria-hidden="true" size={16} strokeWidth={1.75} /> Baixar as respostas</button>
		{/if}
	</section>

	<section class="cartao" aria-labelledby="t-credenciais">
		<h2 id="t-credenciais">Crachás e códigos</h2>
		<p>Quem emitiu e revogou crachás e códigos. Nem a secretaria apaga este registro.</p>
		<form class="formulario" onsubmit={verHistorico}>
			<label class="campo">
				Histórico de uma pessoa (e-mail)
				<input type="email" required autocomplete="off" bind:value={emailHistorico} />
			</label>
			<button class="botao botao--secundario" {@attach dica('Mostra os crachás, os códigos e as entradas no app deste e-mail.')}><Eye aria-hidden="true" size={16} strokeWidth={1.75} /> Ver o histórico</button>
		</form>
		{#if historico}
			<ul class="lista" aria-label="Histórico">
				{#each historico as h, i (i)}
					<li>
						<span>{ACOES[h.acao]} <span class="detalhe">{h.pessoa?.nome ?? ''}{h.pessoa ? ' · ' : ''}{quando(h.em)}</span></span>
					</li>
				{:else}
					<li class="suave">Nada registrado para este e-mail.</li>
				{/each}
			</ul>
		{/if}
		<details class="recolhivel emissoes">
			<summary>Últimas emissões ({lotes.length})</summary>
			<ul class="lista">
				{#each lotes as l, i (i)}
					<li>
						<span>
							{ACOES[l.acao]}{l.n > 1 ? ` (${l.n})` : `: ${l.detalhe ?? 'e-mail apagado'}`}
							<span class="detalhe">{l.pessoa?.nome ?? 'conta apagada'} · {quando(l.em)}</span>
						</span>
					</li>
				{:else}
					<li class="suave">Nenhum crachá emitido ainda.</li>
				{/each}
			</ul>
		</details>
	</section>

	<section class="cartao" aria-labelledby="t-fim">
		<h2 id="t-fim">Depois do evento</h2>
		<div class="acoes">
			<AcaoEmModal
				bind:this={modalProxima}
				secundario
				rotulo="Preparar a próxima edição"
				icone={CopyPlus}
				descricao="Cria um evento novo com os comitês, as regras, as delegações e os veículos deste. Ninguém é convidado."
			>
				<form class="formulario" onsubmit={copiar}>
					<label class="campo">
						Nome do evento novo
						<input required maxlength="120" bind:value={novoNome} {@attach contador(novoNome)} />
					</label>
					<label class="campo campo--curto">
						Ano
						<input type="number" required min="2020" max="2100" bind:value={novoAno} />
					</label>
					{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
					<button class="botao" {@attach dica(t('Cria o evento novo com o nome e o ano escritos acima.'))}><Copy aria-hidden="true" size={16} strokeWidth={1.75} /> Copiar comitês, regras e delegações</button>

				</form>
			</AcaoEmModal>
			{#if motivoApagar}
				<button class="botao botao--secundario" type="button" {@attach dica(motivoApagar, true)}
					><Trash2 aria-hidden="true" size={18} strokeWidth={1.75} /> Apagar os dados pessoais</button
				>
			{:else}
			<AcaoEmModal
				bind:this={modalApagar}
				secundario
				rotulo="Apagar os dados pessoais"
				icone={Eraser}
				descricao="No prazo combinado com a organização: apaga as contas, os e-mails, as mensagens, as notas de crise e os rascunhos. Ficam os documentos públicos e os certificados. Não dá para desfazer. Antes, imprima e baixe o arquivo da edição."
			>
				<form class="formulario" onsubmit={apagarEvento}>
					<label class="campo">
						Para confirmar, escreva o nome do evento ({data.nomeEvento})
						<input autocomplete="off" bind:value={confirmacao} />
					</label>
					{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
					<button
						class="botao"
						{@attach dica(
							confirmacao.trim() !== data.nomeEvento ? t('Digite o nome do evento, exatamente como aparece, para confirmar.') : t('Apaga os dados pessoais do evento; não tem volta.'),
							confirmacao.trim() !== data.nomeEvento
						)}><Trash2 aria-hidden="true" size={16} strokeWidth={1.75} /> Apagar os dados pessoais</button
					>
				</form>
			</AcaoEmModal>
			{/if}
		</div>
	</section>
</div>
