<script lang="ts">
	import type { Snippet } from 'svelte';
	import type House from '@lucide/svelte/icons/house';
	import { dica } from '#lib/dica.ts';
	import Modal from './Modal.svelte';

	// Passo 51 (lote 0): criar algo é um botão com ícone e verbo, e o formulário abre num
	// modal no centro, com título e explicação. A tela fica com o conteúdo dela. Quem usa
	// fecha com `fechar()` (bind:this) depois de salvar; o rascunho continua guardado.
	type Props = {
		rotulo: string;
		icone: typeof House;
		titulo?: string;
		descricao?: string;
		secundario?: boolean;
		/** O botão pequeno, numa barra de botões pequenos (a da presidência). */
		pequeno?: boolean;
		/** A classe do modal (passo 67: o de ponto ou moção é mais largo). */
		classe?: string;
		/** Ao abrir pelo botão (ex.: ler os dados só quando pedidos). */
		aoAbrir?: () => void;
		children: Snippet;
	};
	let { rotulo, icone: Icone, titulo, descricao, secundario = false, pequeno = false, classe = 'modal-acao', aoAbrir, children }: Props = $props();
	let modal = $state<Modal>();
	const id = $props.id();

	export function abrir() {
		aoAbrir?.();
		modal?.abrir();
	}
	export function fechar() {
		modal?.fechar();
	}
</script>

<!-- Passo 62 (lote 6): a explicação do modal é também a dica do botão. -->
<button class={['botao', secundario && 'botao--secundario', pequeno && 'botao--pequeno']} type="button" onclick={abrir} {@attach dica(descricao)}
	><Icone aria-hidden="true" size={18} strokeWidth={1.75} /> {rotulo}</button
>
<Modal bind:this={modal} rotulo={id} {classe}>
	<h3 {id}>{titulo ?? rotulo}</h3>
	{#if descricao}<p class="suave">{descricao}</p>{/if}
	{@render children()}
</Modal>
