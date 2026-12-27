<script lang="ts">
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Plus from '@lucide/svelte/icons/plus';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { contador } from '#lib/contador.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { invalidate } from '$app/navigation';
	import Check from '@lucide/svelte/icons/check';
	import { agruparPorDia, formatarHora, instanteNoFuso, itensAtuais, separarPassados, TIPOS_ITEM } from '#lib/cronograma.ts';
	import TipoItem from '#lib/ui/TipoItem.svelte';
	import { supabase } from '#lib/supabase.ts';
	import AcaoEmModal from '#lib/ui/AcaoEmModal.svelte';
	import { dica } from '#lib/dica.ts';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let novoItem = $state<AcaoEmModal>();

	let agora = $state(new Date());
	$effect(() => {
		const relogio = setInterval(() => (agora = new Date()), 30_000);
		return () => clearInterval(relogio);
	});

	// Passo 83: a tela começa pelo que acontece agora; o que já acabou fica recolhido no alto.
	const partes = $derived(separarPassados(data.itens, agora));
	let passouAberto = $state(false);
	const atuais = $derived(new Set(itensAtuais(data.itens, agora).map((i) => i.id)));
	const siglaDe = (id: string | null) => data.comites.find((c) => c.id === id)?.sigla;

	// Formulário da secretaria.
	let titulo = $state('');
	let local = $state('');
	let inicio = $state('');
	let fim = $state('');
	let comite = $state('');
	let tipo = $state('sessao');
	let erro = $state('');

	async function adicionar(evento: SubmitEvent) {
		evento.preventDefault();
		erro = '';
		const { error } = await supabase.from('cronograma_item').insert({
			evento_id: data.eventoDaSecretaria!,
			comite_id: comite || null,
			titulo: titulo.trim(),
			tipo,
			local: local.trim() || null,
			// O horário digitado é o do evento, mesmo num aparelho em outro fuso.
			inicio: instanteNoFuso(inicio),
			fim: instanteNoFuso(fim)
		});
		if (error) {
			erro =
				error.code === '23514'
					? t('O fim precisa ser depois do início.')
					: error.code === '23505'
						? t('Já existe um item com esse título nesse horário.')
						: t('Não foi possível adicionar o item.');
			return;
		}
		if (Date.parse(instanteNoFuso(fim)) <= Date.now()) passouAberto = true; // o item novo aparece, mesmo já encerrado
		titulo = local = inicio = fim = comite = '';
		novoItem?.fechar();
		tipo = 'sessao';
		await invalidate('app:cronograma');
	}

	async function remover(id: string) {
		erro = '';
		const { error } = await supabase.from('cronograma_item').delete().eq('id', id);
		if (error) {
			erro = t('Não foi possível remover o item.');
			return;
		}
		await invalidate('app:cronograma');
	}
</script>

<svelte:head>
	<title>{tituloDaAba(t('Cronograma'))}</title>
</svelte:head>

<p class="rotulo">{t('Evento')}</p>
<h1>{t('Cronograma')}</h1>

{#snippet dias(itens: typeof data.itens, id: string)}
	{#each agruparPorDia(itens) as grupo (grupo.chave)}
		<section aria-labelledby={`dia-${id}-${grupo.chave}`}>
			<h2 id={`dia-${id}-${grupo.chave}`} class="capitalizar">{grupo.rotulo}</h2>
			<ul class="lista linha-do-tempo">
				{#each grupo.itens as item (item.id)}
					<li aria-current={atuais.has(item.id) ? 'time' : undefined}>
						<span>
							<span class="hora">{formatarHora(item.inicio)}–{formatarHora(item.fim)}</span>
							{item.titulo}
							<TipoItem tipo={item.tipo} />
							{#if atuais.has(item.id)}
								<span class="selo selo--ok"><Check aria-hidden="true" size={14} /> {t('Agora')}</span>
							{/if}
							<span class="detalhe">
								{item.local ?? ''}
								{#if siglaDe(item.comite_id)}<span class="etiqueta">{siglaDe(item.comite_id)}</span>{/if}
							</span>
						</span>
						{#if data.eventoDaSecretaria}
							<button
								class="botao botao--secundario botao--pequeno"
								type="button"
								aria-label={`Remover ${item.titulo}`}
								{@attach dica(t('Tira este horário do cronograma, para todos, na hora.'))}
								onclick={() => remover(item.id)}><Trash2 aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Remover')}</button
							>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/each}
{/snippet}

{#if partes.passou.length}
	<details class="recolhivel" bind:open={passouAberto}>
		<summary>{t('Já passou ({n})', { n: partes.passou.length })}</summary>
		{@render dias(partes.passou, 'passou')}
	</details>
{/if}
{@render dias(partes.resto, 'resto')}
{#if !data.itens.length}<p class="suave">{t('O cronograma ainda está vazio.')}</p>{/if}

{#if data.eventoDaSecretaria}
	<div class="acoes">
		<AcaoEmModal bind:this={novoItem} rotulo={t('Novo item')} icone={CalendarPlus} descricao={t('Um horário do evento: sessão, intervalo, cerimônia ou outro.')}>
			<form aria-label={t('Novo item')} class="formulario" onsubmit={adicionar}>
				<label class="campo">
					{t('Título')}
					<input required maxlength="120" bind:value={titulo} {@attach contador(titulo)} />
				</label>
				<label class="campo">
					{t('Tipo')}
					<select bind:value={tipo}>
						{#each Object.keys(TIPOS_ITEM) as valor (valor)}
							<option value={valor}>{TIPOS_ITEM[valor]}</option>
						{/each}
					</select>
				</label>
				<label class="campo">
					{t('Local')}
					<input maxlength="120" bind:value={local} {@attach contador(local)} />
				</label>
				<label class="campo">
					{t('Início')}
					<input type="datetime-local" required bind:value={inicio} />
				</label>
				<label class="campo">
					{t('Fim')}
					<input type="datetime-local" required bind:value={fim} />
				</label>
				<label class="campo">
					{t('Para')}
					<select bind:value={comite}>
						<option value="">{t('Todos')}</option>
						{#each data.comites as c (c.id)}
							<option value={c.id}>{c.sigla}</option>
						{/each}
					</select>
				</label>
				{#if erro}
					<p class="erro" role="alert">{erro}</p>
				{/if}
				<div class="acoes">
					<button class="botao"><Plus aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Adicionar ao cronograma')}</button>
					<button class="botao botao--secundario" type="button" onclick={() => novoItem?.fechar()}>{t('Cancelar')}</button>
				</div>
			</form>
		</AcaoEmModal>
	</div>
{:else if data.pedirDuasEtapas}
	<p class="acoes">
		<a class="botao botao--secundario" href="/secretaria/duas-etapas?volta=/cronograma" {@attach dica(t('A secretaria edita o cronograma depois de confirmar o código do aplicativo autenticador.'))}
			><ShieldCheck aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Confirmar o código para editar')}</a
		>
	</p>
{/if}
