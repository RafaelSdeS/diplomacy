<script lang="ts">
	import CircleUser from '@lucide/svelte/icons/circle-user';
	import Languages from '@lucide/svelte/icons/languages';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Moon from '@lucide/svelte/icons/moon';
	import Sun from '@lucide/svelte/icons/sun';
	import { page } from '$app/state';
	import { dica } from '#lib/dica.ts';
	import { idioma, t } from '#lib/i18n.svelte.ts';
	import { alternarTema, TROCAR_IDIOMA } from '#lib/preferencias.svelte.ts';

	// Passo 107: Perfil, tema, idioma e Sair num botão só, no notebook (no celular, ficam em "Mais").
	// O `popover` nativo já fecha com Esc e com um clique fora, e devolve o foco ao botão.
	type Props = { nome: string | null; quem: string; escuro: boolean; aoTrocarIdioma: () => void; aoSair: () => void };
	let { nome, quem, escuro, aoTrocarIdioma, aoSair }: Props = $props();
	let botao = $state<HTMLButtonElement>();
	let caixa = $state<HTMLDivElement>();
	const fechar = () => caixa?.hidePopover();
	// Embaixo do botão, alinhado à direita dele. Na página (e não na janela): rola junto com o cabeçalho.
	function posicionar(evento: ToggleEvent) {
		if (evento.newState !== 'open' || !botao || !caixa) return;
		const r = botao.getBoundingClientRect();
		caixa.style.top = `${r.bottom + scrollY + 6}px`;
		caixa.style.right = `${document.documentElement.clientWidth - r.right}px`;
	}
</script>

<button
	bind:this={botao}
	class="botao botao--secundario botao--pequeno botao--icone so-largo"
	type="button"
	popovertarget="menu-conta"
	aria-label={t('Conta')}
	{@attach dica(t('Seu perfil, o tema, o idioma e a saída.'))}
>
	<CircleUser aria-hidden="true" size={16} strokeWidth={1.75} />
</button>
<div bind:this={caixa} id="menu-conta" class="menu-conta" popover role="group" aria-label={t('Conta')} onbeforetoggle={posicionar}>
	<p class="menu-conta-quem">
		<strong>{nome}</strong>
		<span class="suave">{quem}</span>
	</p>
	<a href="/perfil" aria-current={page.url.pathname === '/perfil' ? 'page' : undefined} onclick={fechar} {@attach dica(t('Seus dados, seus papéis no evento e suas preferências.'))}>
		<CircleUser aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Perfil')}
	</a>
	<button type="button" onclick={alternarTema} {@attach dica(t('Troca as cores da tela entre claro e escuro.'))}>
		{#if escuro}<Sun aria-hidden="true" size={18} strokeWidth={1.75} />{:else}<Moon aria-hidden="true" size={18} strokeWidth={1.75} />{/if}
		{escuro ? t('Usar o tema claro') : t('Usar o tema escuro')}
	</button>
	<!-- Na língua para onde leva: quem não lê a atual acha o caminho. -->
	<button type="button" aria-label={idioma.atual === 'en' ? TROCAR_IDIOMA.pt : TROCAR_IDIOMA.en} onclick={aoTrocarIdioma} {@attach dica(t('Muda o idioma do app entre português e inglês.'))}>
		<Languages aria-hidden="true" size={18} strokeWidth={1.75} />
		<span lang={idioma.atual === 'en' ? 'pt-BR' : 'en'}>{idioma.atual === 'en' ? 'Português' : 'English'}</span>
	</button>
	<button
		class="menu-conta-sair"
		type="button"
		onclick={() => {
			fechar();
			aoSair();
		}}
		{@attach dica(t('Sai da sua conta neste aparelho; antes, pede para confirmar.'))}
	>
		<LogOut aria-hidden="true" size={18} strokeWidth={1.75} /> {t('Sair')}
	</button>
</div>
