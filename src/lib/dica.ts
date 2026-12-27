// Passo 62 (lote 6): a dica de uma ação, ao passar o mouse e no foco do teclado (o `title`
// nativo não aparece no foco nem no celular). Um balão ligado por aria-describedby, fora do
// nome do botão. Uso: <button {@attach dica(texto)}>, com o texto traduzido.
//
// A ação indisponível por um motivo: <button {@attach dica(motivo ?? texto, !!motivo)}>. Em vez
// de `disabled` (que não recebe o mouse, o foco nem o toque), fica com aria-disabled, o clique e o
// envio do formulário não fazem nada, e a dica diz o porquê. O `disabled` fica só para o instante
// de um envio, com o rótulo dizendo "Enviando…".

let proximo = 0;

export function dica(texto: string | null | undefined, indisponivel = false) {
	return (alvo: HTMLElement) => {
		if (!texto) return;
		const balao = document.createElement('span');
		balao.id = `dica-${++proximo}`;
		balao.className = 'dica';
		balao.setAttribute('role', 'tooltip');
		balao.hidden = true;
		balao.textContent = texto;
		// No modal ou num popover (camada de cima), o balão fica dentro dele; senão, no fim da página.
		(alvo.closest('dialog, [popover]') ?? document.body).append(balao);
		const descricao = alvo.getAttribute('aria-describedby');
		alvo.setAttribute('aria-describedby', [descricao, balao.id].filter(Boolean).join(' '));

		const mostrar = () => {
			balao.hidden = false;
			const r = alvo.getBoundingClientRect();
			balao.style.left = `${Math.max(8, Math.min(r.left, innerWidth - balao.offsetWidth - 8))}px`;
			// Passo 97: sem espaço embaixo (a barra presa ao pé, o fim de um painel), o balão fica em cima.
			const embaixo = r.bottom + 6 + balao.offsetHeight <= innerHeight;
			balao.style.top = `${embaixo ? r.bottom + 6 : Math.max(8, r.top - balao.offsetHeight - 6)}px`;
		};
		// Passo 64: no foco, só quando ele vem do teclado. O foco que o modal põe no primeiro
		// botão ao abrir, depois de um clique, não cobre o conteúdo com o balão.
		const noFoco = () => {
			if (alvo.matches(':focus-visible, :has(:focus-visible)')) mostrar();
		};
		const esconder = () => (balao.hidden = true);
		const tecla = (e: KeyboardEvent) => {
			if (e.key === 'Escape') esconder();
		};
		// Indisponível: o clique (também o do Enter e do Espaço) não chega a quem trata, e no
		// celular o toque mostra a dica com o motivo.
		const barrar = (e: Event) => {
			e.preventDefault();
			e.stopImmediatePropagation();
			mostrar();
		};
		const eventos: [string, EventListener][] = [
			['pointerenter', mostrar],
			['pointerleave', esconder],
			['focusin', noFoco],
			['focusout', esconder],
			['keydown', tecla as EventListener]
		];
		if (indisponivel) {
			alvo.setAttribute('aria-disabled', 'true');
			eventos.push(['click', barrar]);
		} else {
			// Passo 81: feito o clique, a dica sai da frente do que ele abriu (um menu, por exemplo).
			eventos.push(['click', esconder]);
		}
		for (const [nome, f] of eventos) alvo.addEventListener(nome, f);
		return () => {
			for (const [nome, f] of eventos) alvo.removeEventListener(nome, f);
			balao.remove();
			if (indisponivel) alvo.removeAttribute('aria-disabled');
			if (descricao) alvo.setAttribute('aria-describedby', descricao);
			else alvo.removeAttribute('aria-describedby');
		};
	};
}
