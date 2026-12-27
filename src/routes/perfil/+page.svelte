<script lang="ts">
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import Save from '@lucide/svelte/icons/save';
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import Bell from '@lucide/svelte/icons/bell';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { tituloDaAba } from '#lib/titulo.svelte.ts';
	import { contador } from '#lib/contador.ts';
	import { t } from '#lib/i18n.svelte.ts';
	import { esquecerConta } from '#lib/conta.ts';
	import { onMount, untrack } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { esquecerLink, linksAssinados, reduzirImagem } from '#lib/imagem.ts';
	import { ativarPush, desativarPush, estadoPush, type EstadoPush } from '#lib/push.ts';
	import { rotuloPapel } from '#lib/papeis.ts';
	import { supabase } from '#lib/supabase.ts';
	import Bandeira from '#lib/ui/Bandeira.svelte';
	import type { PageProps } from './$types';

	import { aparencia, definirAparencia, definirTema, tema } from '#lib/preferencias.svelte.ts';
	import AcaoEmModal from '#lib/ui/AcaoEmModal.svelte';
	import { dica } from '#lib/dica.ts';
	import UserPen from '@lucide/svelte/icons/user-pen';
	let { data }: PageProps = $props();

	let nome = $state(untrack(() => data.pessoa.nome));
	let bio = $state(untrack(() => data.pessoa.bio ?? ''));
	let idiomaEscolhido = $state(untrack(() => data.pessoa.idioma ?? ''));
	// Tema deste aparelho (passo 38): vale na hora, sem salvar o perfil (o mesmo do cabeçalho).
	let fotoUrl = $state(untrack(() => data.fotoUrl));
	let mensagem = $state('');
	let erro = $state('');
	// Passo 51: editar os dados abre num modal; a tela fica com a credencial e os cartões.
	let modalPerfil = $state<AcaoEmModal>();
	let mensagemFoto = $state(''); // dentro do modal, onde a foto é escolhida
	let enviandoFoto = $state(false);
	let push = $state<EstadoPush | null>(null);
	let mudandoPush = $state(false);
	let avisoPush = $state('');
	let erroPush = $state('');

	onMount(() => {
		estadoPush().then(
			(e) => (push = e),
			() => (push = 'indisponivel')
		);
	});

	async function alternarPush() {
		mensagem = erro = avisoPush = erroPush = '';
		mudandoPush = true;
		try {
			if (push === 'ativo') {
				await desativarPush();
				push = 'inativo';
				avisoPush = t('Notificações desativadas neste aparelho.');
			} else {
				push = await ativarPush();
				if (push === 'ativo') avisoPush = t('Notificações ativadas neste aparelho.');
			}
		} catch {
			erroPush = t('Não foi possível mudar as notificações agora. Tente de novo em instantes.');
		} finally {
			mudandoPush = false;
		}
	}

	async function salvar(evento: SubmitEvent) {
		evento.preventDefault();
		mensagem = erro = avisoPush = erroPush = '';
		const { error } = await supabase
			.from('pessoa')
			.update({ nome: nome.trim(), bio: bio.trim() || null, idioma: idiomaEscolhido || null })
			.eq('id', data.usuario!.id);
		if (error) {
			erro = t('Não foi possível salvar o perfil.');
			return;
		}
		mensagem = t('Perfil salvo.');
		modalPerfil?.fechar();
		esquecerConta();
		await invalidate('app:sessao'); // o nome do cabeçalho
	}

	async function enviarFoto(evento: Event & { currentTarget: HTMLInputElement }) {
		const arquivo = evento.currentTarget.files?.[0];
		if (!arquivo) return;
		mensagem = erro = mensagemFoto = '';
		enviandoFoto = true;
		try {
			const imagem = await reduzirImagem(arquivo);
			const caminho = `${data.usuario!.id}/foto`;
			const envio = await supabase.storage
				.from('fotos')
				.upload(caminho, imagem, { upsert: true, contentType: imagem.type });
			if (envio.error) throw envio.error;
			const atualizacao = await supabase.from('pessoa').update({ foto_path: caminho }).eq('id', data.usuario!.id);
			if (atualizacao.error) throw atualizacao.error;
			esquecerLink('fotos', caminho);
			fotoUrl = (await linksAssinados('fotos', [caminho])).get(caminho) ?? null;
			mensagemFoto = t('Foto atualizada.');
		} catch {
			erro = t('Não foi possível enviar a foto. Tente outra imagem.');
		} finally {
			enviandoFoto = false;
		}
	}
</script>

<svelte:head>
	<title>{tituloDaAba(t('Perfil'))}</title>
</svelte:head>

<p class="rotulo">{t('Conta')}</p>
<h1>{t('Perfil')}</h1>

{#if data.participacoes[0]}
	<article class="credencial" aria-label={t('Credencial')}>
		{#if fotoUrl}
			<img class="foto" src={fotoUrl} alt={t('Sua foto')} width="96" height="96" />
		{:else}
			<span class="foto foto--iniciais" aria-hidden="true">{data.pessoa.nome.slice(0, 1).toUpperCase()}</span>
		{/if}
		<div>
			<p class="rotulo">{data.participacoes[0].evento_nome}</p>
			<p class="credencial-nome">{data.pessoa.nome}</p>
			<!-- Passo 99: todas as participações, uma por linha. -->
			{#each data.participacoes as p (p.id)}
				<p class="com-bandeira">
					<Bandeira codigo={p.delegacao_bandeira} />
					{[rotuloPapel(p.papel), p.delegacao_nome, p.comite_sigla].filter(Boolean).join(' · ')}
				</p>
			{/each}
		</div>
	</article>
{/if}
{#if mensagem}
	<p class="sucesso" role="status">{mensagem}</p>
{/if}
<div class="acoes">
	<AcaoEmModal bind:this={modalPerfil} rotulo={t('Editar perfil')} icone={UserPen} descricao={t('Foto, nome, minibiografia e idioma: valem em todo aparelho.')}>
		<form class="formulario" onsubmit={salvar}>
			<label class="campo">
				{t('Foto')}
				<input type="file" accept="image/*" disabled={enviandoFoto} onchange={enviarFoto} />
			</label>
			<label class="campo">
				{t('Nome')}
				<input required maxlength="80" autocomplete="name" bind:value={nome} />
			</label>
			<label class="campo">
				{t('Minibiografia')}
				<textarea maxlength="500" bind:value={bio} {@attach contador(bio)}></textarea>
			</label>
			<label class="campo">
				{t('Idioma do app')}
				<select bind:value={idiomaEscolhido}>
					<option value="">{t('O do meu comitê')}</option>
					<option value="pt">Português</option>
					<option value="en">English</option>
				</select>
			</label>
			{#if mensagemFoto}
				<p class="sucesso" role="status">{mensagemFoto}</p>
			{/if}
			{#if erro}
				<p class="erro" role="alert">{erro}</p>
			{/if}
			<button class="botao"><Save aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Salvar perfil')}</button>
		</form>
	</AcaoEmModal>
	<a class="botao botao--secundario" href="/perfil/meus-dados" {@attach dica(t('Baixe tudo o que o app guarda sobre você ou peça a exclusão da conta.'))}><ShieldCheck aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Meus dados (LGPD)')}</a>
	<a class="botao botao--secundario" href="/pesquisa" {@attach dica(t('Uma pesquisa anônima e curta sobre como o app ajudou no evento.'))}><ClipboardList aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Pesquisa de satisfação')}</a>
</div>

<div class="cartoes">
	<section class="cartao" aria-labelledby="t-participacao">
		<h2 id="t-participacao">{t('Sua participação')}</h2>
		<ul class="lista">
			{#each data.participacoes as p (p.id)}
				<li>
					<span class="com-bandeira">
						<Bandeira codigo={p.delegacao_bandeira} />
						{[rotuloPapel(p.papel), p.delegacao_nome, p.comite_sigla, p.evento_nome].filter(Boolean).join(' · ')}
					</span>
					{#if p.delegacao_id && p.comite_sigla}
						<a class="botao botao--secundario botao--pequeno" href={`/comite/${p.comite_sigla}/delegacao/${p.delegacao_id}`}
							{@attach dica(t('Os delegados e os documentos abertos da sua delegação.'))}><ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} /> {t('Página da delegação')}</a
						>
					{/if}
				</li>
			{/each}
		</ul>
	</section>

	<!-- Passo 51 (preferências): o que vale só neste aparelho. -->
	<section class="cartao" aria-labelledby="t-aparelho">
		<h2 id="t-aparelho">{t('Neste aparelho')}</h2>
		<div class="formulario">
			<label class="campo">
				{t('Tema neste aparelho')}
				<select value={tema.escolhido} onchange={(e) => definirTema(e.currentTarget.value)}>
					<option value="">{t('Automático (o do sistema)')}</option>
					<option value="light">{t('Claro')}</option>
					<option value="dark">{t('Escuro')}</option>
				</select>
			</label>
			<label class="campo">
				{t('Tamanho do texto')}
				<select value={aparencia.texto} onchange={(e) => definirAparencia('texto', e.currentTarget.value)}>
					<option value="">{t('Normal')}</option>
					<option value="grande">{t('Grande')}</option>
					<option value="maior">{t('Maior')}</option>
				</select>
			</label>
			<label class="campo">
				{t('Densidade')}
				<select value={aparencia.densidade} onchange={(e) => definirAparencia('densidade', e.currentTarget.value)}>
					<option value="">{t('A de cada tela')}</option>
					<option value="confortavel">{t('Confortável: mais espaço')}</option>
					<option value="compacta">{t('Compacta: mais coisas à vista')}</option>
				</select>
			</label>
			<p class="suave">{t('Para marcar até cinco telas favoritas, use a estrela no "Ir para…" (a lupa do topo).')}</p>
		</div>
	</section>

	{#if push}
		<section class="cartao" aria-labelledby="t-notificacoes">
			<h2 id="t-notificacoes">{t('Notificações')}</h2>
			<p class="suave">
				{t('Só as importantes: avisos da organização e a resposta da mesa às notas da sua delegação. Tudo continua aparecendo no app.')}
			</p>
			{#if push === 'indisponivel'}
				<p>
					{t('Este navegador não recebe notificações. No iPhone, adicione o app à tela de início (Compartilhar → Adicionar à Tela de Início) e abra por lá.')}
				</p>
			{:else if push === 'bloqueado'}
				<p>{t('As notificações estão bloqueadas nas configurações do navegador para este site.')}</p>
			{:else}
				<button
					class="botao botao--secundario"
					disabled={mudandoPush}
					onclick={alternarPush}
					{@attach dica(push === 'ativo' ? t('Para de receber os avisos fora do app neste aparelho.') : t('Recebe os avisos importantes mesmo com o app fechado.'))}
				>
					<Bell aria-hidden="true" size={16} strokeWidth={1.75} /> {mudandoPush ? t('Aguarde…') : push === 'ativo' ? t('Desativar notificações neste aparelho') : t('Ativar notificações neste aparelho')}
				</button>
			{/if}
			{#if avisoPush}
				<p class="sucesso" role="status">{avisoPush}</p>
			{/if}
			{#if erroPush}
				<p class="erro" role="alert">{erroPush}</p>
			{/if}
		</section>
	{/if}

	{#if data.recortes.length}
		<section class="cartao" aria-labelledby="t-recortes">
			<h2 id="t-recortes">{t('Recortes da sua delegação')}</h2>
			<ul class="lista">
				{#each data.recortes as n (n.id)}
					<li>
						<span>
							<a href={`/press/${n.veiculo?.comite?.sigla}?n=${n.id}`}>{n.titulo}</a>
							<span class="detalhe">{n.veiculo?.nome}</span>
						</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>

<!-- Passo 54: o acesso discreto à página "Sobre". -->
<p class="suave"><a href="/sobre">{t('Sobre o Diplomacy')}</a></p>
