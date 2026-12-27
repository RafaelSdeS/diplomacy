<script lang="ts">
	import Save from '@lucide/svelte/icons/save';
	import Plus from '@lucide/svelte/icons/plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import Eraser from '@lucide/svelte/icons/eraser';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Siren from '@lucide/svelte/icons/siren';
	import { untrack } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { t } from '#lib/i18n.svelte.ts';
	import { contador } from '#lib/contador.ts';
	import { dica } from '#lib/dica.ts';
	import { mensagemDeErro } from '#lib/acoes.svelte.ts';
	import { pedirNotificacao } from '#lib/push.ts';
	import { supabase } from '#lib/supabase.ts';
	import Confirmar from './Confirmar.svelte';
	import Escolha from './Escolha.svelte';
	import Modal from './Modal.svelte';

	// Passo 70: a mesa lança a crise na hora, ou a guarda para lançar com um toque durante a
	// sessão. Serve ao console da crise e à presidência, dentro de um AcaoEmModal: quem usa fecha
	// o modal em `aoLancar`.
	type Efeito = { delegacao_id: string; texto: string; minutos: number | null };
	export type Preparada = { id: string; titulo: string; texto: string; minutos: number; efeitos: unknown };
	type Props = {
		comite: { id: string; sigla: string };
		delegacoes: { id: string; nome: string }[];
		/** Os comitês em que a pessoa é mesa: com mais de um, a crise pode ser conjunta. */
		comites?: { id: string; sigla: string }[];
		preparadas: Preparada[];
		dependencia: `${string}:${string}`;
		aoLancar: (mensagem: string) => void;
	};
	let { comite, delegacoes, comites = [], preparadas, dependencia, aoLancar }: Props = $props();

	const vazia = () => ({ id: null as string | null, titulo: '', texto: '', minutos: 20 });
	let crise = $state(vazia());
	let efeitos = $state<Efeito[]>([]);
	let comitesDaCrise = $state<string[]>(untrack(() => [comite.id]));
	let erro = $state('');
	let ok = $state('');
	let confirmacao = $state<Modal>();
	const conjunta = $derived(comitesDaCrise.length > 1);

	const efeitosValidos = () =>
		efeitos
			.filter((e) => e.delegacao_id && e.texto)
			.map((e) => ({ delegacao_id: e.delegacao_id, texto: e.texto, ...(e.minutos ? { minutos: e.minutos } : {}) }));

	function limpar() {
		crise = vazia();
		efeitos = [];
		comitesDaCrise = [comite.id];
	}

	function editar(p: Preparada) {
		erro = ok = '';
		crise = { id: p.id, titulo: p.titulo, texto: p.texto, minutos: p.minutos };
		efeitos = (p.efeitos as Partial<Efeito>[]).map((e) => ({ delegacao_id: e.delegacao_id ?? '', texto: e.texto ?? '', minutos: e.minutos ?? null }));
		comitesDaCrise = [comite.id];
	}

	// Os dois botões enviam o formulário (o navegador confere os campos); lançar ainda pede confirmação.
	async function enviar(evento: SubmitEvent) {
		evento.preventDefault();
		erro = ok = '';
		if ((evento.submitter as HTMLButtonElement | null)?.value === 'guardar') await guardar();
		else confirmacao?.abrir();
	}

	async function guardar() {
		const linha = { comite_id: comite.id, titulo: crise.titulo, texto: crise.texto, minutos: crise.minutos, efeitos: efeitosValidos() };
		const { error } = crise.id
			? await supabase.from('crise_preparada').update(linha).eq('id', crise.id)
			: await supabase.from('crise_preparada').insert(linha);
		if (error) {
			erro = mensagemDeErro(error);
			return;
		}
		ok = crise.id ? t('Crise preparada atualizada.') : t('Crise guardada para depois.');
		limpar();
		await invalidate(dependencia);
	}

	async function lancarAgora() {
		erro = ok = '';
		const { data: id, error } = await supabase.rpc('lancar_incidente', {
			p_comites: comitesDaCrise,
			p_titulo: crise.titulo,
			p_texto: crise.texto,
			p_minutos: crise.minutos,
			p_efeitos: efeitosValidos()
		});
		if (error) {
			erro = mensagemDeErro(error);
			return;
		}
		// A preparada aberta para editar foi lançada com o que está no formulário: sai da lista.
		if (crise.id) await supabase.from('crise_preparada').delete().eq('id', crise.id);
		await lancada(id);
	}

	async function lancarPreparada(p: Preparada) {
		erro = ok = '';
		const { data: id, error } = await supabase.rpc('lancar_crise_preparada', { p_id: p.id });
		if (error) {
			erro = mensagemDeErro(error);
			return;
		}
		await lancada(id);
	}

	async function lancada(id: string) {
		pedirNotificacao('crise', [id]);
		limpar();
		await invalidate(dependencia);
		aoLancar(t('Crise lançada.'));
	}

	async function apagar(p: Preparada) {
		erro = ok = '';
		const { error } = await supabase.from('crise_preparada').delete().eq('id', p.id);
		if (error) erro = mensagemDeErro(error);
		else if (crise.id === p.id) limpar();
		await invalidate(dependencia);
	}
</script>

{#if preparadas.length}
	<section class="preparadas" aria-labelledby="t-preparadas">
		<h4 id="t-preparadas">{t('Crises preparadas')}</h4>
		<ul class="lista">
			{#each preparadas as p (p.id)}
				<li>
					<span><strong>{p.titulo}</strong> <span class="detalhe">{t('Prazo de {n} min', { n: p.minutos })}</span></span>
					<span class="acoes">
						<Confirmar
							classe="botao botao--pequeno"
							rotulo={t('Lançar')}
							icone={Siren}
							pergunta={t('Lançar agora: {crise}?', { crise: p.titulo })}
							explicacao={t('O comitê vê o briefing e o prazo na hora, no telão e na sessão. Não tem volta.')}
							acao={() => lancarPreparada(p)}
						/>
						<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => editar(p)}
							{@attach dica(t('Abre a crise no formulário abaixo para mudar o texto, o prazo ou as delegações atingidas.'))}><Pencil aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Editar')}</button
						>
						<Confirmar
							classe="botao botao--secundario botao--pequeno"
							rotulo={t('Apagar')}
							icone={Trash2}
							pergunta={t('Apagar a crise preparada {crise}?', { crise: p.titulo })}
							explicacao={t('Ela sai da lista sem ter sido lançada.')}
							acao={() => apagar(p)}
						/>
					</span>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<form class="formulario formulario--largo" onsubmit={enviar} aria-label={t('Lançar uma crise')}>
	{#if crise.id}
		<p class="aviso">
			{t('Editando uma crise preparada.')}
			<button class="botao botao--secundario botao--pequeno" type="button" onclick={limpar} {@attach dica(t('Limpa o formulário para escrever uma crise nova.'))}><PenLine aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Escrever outra')}</button>
		</p>
	{/if}
	<label class="campo">{t('Título')} <input required maxlength="120" bind:value={crise.titulo} {@attach contador(crise.titulo)} /></label>
	<label class="campo">
		{t('Briefing')}
		<textarea required rows="4" maxlength="3000" bind:value={crise.texto} {@attach contador(crise.texto)}></textarea>
	</label>
	<label class="campo campo--curto">
		{t('Prazo (minutos)')}
		<input type="number" required min="1" max="240" bind:value={crise.minutos} />
	</label>
	{#if comites.length > 1 && !crise.id}
		<fieldset class="opcoes">
			<legend>{t('Comitês (crise conjunta)')}</legend>
			{#each comites as c (c.id)}
				<label class="opcao"><input type="checkbox" value={c.id} bind:group={comitesDaCrise} /> {c.sigla}</label>
			{/each}
		</fieldset>
	{/if}
	<fieldset class="opcoes">
		<legend>{t('Delegações atingidas (ficam sem voz)')}</legend>
		{#each efeitos as e, i (i)}
			<div class="acoes efeito">
				<Escolha unica rotulo={t('Delegação')} botao={t('Escolher')} opcoes={delegacoes} bind:valor={e.delegacao_id} />
				<label class="campo">{t('O que aconteceu com ela')} <input required maxlength="200" bind:value={e.texto} {@attach contador(e.texto)} /></label>
				<label class="campo campo--curto">
					{t('Minutos (vazio: até o fim)')}
					<input type="number" min="1" max="240" bind:value={e.minutos} />
				</label>
				<button class="botao botao--secundario botao--pequeno" type="button" onclick={() => (efeitos = efeitos.filter((_, j) => j !== i))}
					{@attach dica(t('Tira esta delegação da lista das atingidas.'))}
					><Eraser aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Tirar')}</button
				>
			</div>
		{/each}
		<button
			class="botao botao--secundario botao--pequeno"
			type="button"
			onclick={() => (efeitos = [...efeitos, { delegacao_id: '', texto: '', minutos: null }])}
			{@attach dica(t('Escolha uma delegação que fica sem voz por causa da crise.'))}><Plus aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Adicionar uma delegação atingida')}</button
		>
	</fieldset>
	{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
	{#if ok}<p class="sucesso" role="status">{ok}</p>{/if}
	<div class="acoes">
		<button class="botao" value="lancar" {@attach dica(t('O comitê vê o briefing e o prazo na hora, no telão e na sessão.'))}><Siren aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Lançar agora')}</button>
		<button
			class="botao botao--secundario"
			value="guardar"
			{@attach dica(
				conjunta ? t('A crise preparada é de um comitê só. Para guardar, deixe marcado só este comitê.') : t('Fica pronta na lista, para lançar com um toque durante a sessão.'),
				conjunta
			)}><Save aria-hidden="true" size={16} strokeWidth={1.75} /> {crise.id ? t('Salvar a preparada') : t('Guardar para depois')}</button
		>
	</div>
</form>

<Modal bind:this={confirmacao} rotulo="t-lancar-agora">
	<h3 id="t-lancar-agora">{t('Lançar agora: {crise}?', { crise: crise.titulo })}</h3>
	<p>{t('O comitê vê o briefing e o prazo na hora, no telão e na sessão. Não tem volta.')}</p>
	<form method="dialog" class="acoes">
		<button class="botao" onclick={() => lancarAgora()}><Siren aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Lançar agora')}</button>
		<button class="botao botao--secundario">{t('Cancelar')}</button>
	</form>
</Modal>

