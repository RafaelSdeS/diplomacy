import type { Attachment } from 'svelte/attachments';

/**
 * Passo 95: na lista ao lado do texto, avisa o lugar (`data-lugar`) da linha sob o mouse ou no foco do
 * teclado, para o texto pôr a cláusula ou o item em destaque. `undefined`: nenhuma linha.
 * Escuta `mousemove`, e não `mouseenter`: trazer a cláusula à vista rola a página, e o que passa sob o
 * mouse parado não pode trocar o destaque (nem rolar de volta).
 */
export const realcar =
	(definir: (lugar?: string) => void): Attachment<HTMLElement> =>
	(el) => {
		const de = (e: Event) => (e.target as Element).closest<HTMLElement>('[data-lugar]')?.dataset.lugar;
		const mover = (e: Event) => definir(de(e));
		const focar = (e: Event) => (e.target as Element).matches(':focus-visible') && definir(de(e));
		const sair = () => definir();
		el.addEventListener('mousemove', mover);
		el.addEventListener('mouseleave', sair);
		el.addEventListener('focusin', focar);
		el.addEventListener('focusout', sair);
		return () => {
			el.removeEventListener('mousemove', mover);
			el.removeEventListener('mouseleave', sair);
			el.removeEventListener('focusin', focar);
			el.removeEventListener('focusout', sair);
		};
	};

/** Traz à vista a linha em destaque, se ela estiver fora da tela, um instante depois (só passar o mouse não rola). */
export const aVista =
	(ligado: boolean): Attachment<HTMLElement> =>
	(el) => {
		if (!ligado) return;
		const espera = setTimeout(
			() => el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }),
			250
		);
		return () => clearTimeout(espera);
	};
