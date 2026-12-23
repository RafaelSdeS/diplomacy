// Passo 58 (e o 49 depois): o que entrou e o que saiu entre dois textos, palavra por palavra.
// Corta o começo e o fim iguais e compara o meio pela maior subsequência comum.
// ponytail: O(n·m) no meio; acima de ~4 milhões de pares, o meio vira "saiu tudo, entrou tudo".

export type Trecho = { tipo: 'igual' | 'entrou' | 'saiu'; texto: string };

const LIMITE = 4_000_000;

/** As palavras, os espaços e a pontuação do fim de cada palavra: trocar "paz;" por "paz e pão;" só acrescenta. */
const palavras = (s: string) => s.split(/(\s+|[.,;:!?)]+(?=\s|$))/).filter(Boolean);

export function diferencaPorPalavra(antes: string, depois: string): Trecho[] {
	const a = palavras(antes);
	const b = palavras(depois);
	let ini = 0;
	while (ini < a.length && ini < b.length && a[ini] === b[ini]) ini++;
	let fim = 0;
	while (fim < a.length - ini && fim < b.length - ini && a[a.length - 1 - fim] === b[b.length - 1 - fim]) fim++;
	const ma = a.slice(ini, a.length - fim);
	const mb = b.slice(ini, b.length - fim);
	const trechos: Trecho[] = [];
	const por = (tipo: Trecho['tipo'], texto: string) => {
		if (!texto) return;
		const ultimo = trechos.at(-1);
		if (ultimo?.tipo === tipo) ultimo.texto += texto;
		else trechos.push({ tipo, texto });
	};
	por('igual', a.slice(0, ini).join(''));
	if (ma.length * mb.length > LIMITE) {
		por('saiu', ma.join(''));
		por('entrou', mb.join(''));
	} else {
		// lcs[i][j]: a maior subsequência comum de ma[i..] e mb[j..].
		const lcs = Array.from({ length: ma.length + 1 }, () => new Uint32Array(mb.length + 1));
		for (let i = ma.length - 1; i >= 0; i--)
			for (let j = mb.length - 1; j >= 0; j--) lcs[i][j] = ma[i] === mb[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
		let i = 0;
		let j = 0;
		while (i < ma.length || j < mb.length) {
			if (i < ma.length && j < mb.length && ma[i] === mb[j]) {
				por('igual', ma[i++]);
				j++;
			} else if (i < ma.length && (j === mb.length || lcs[i + 1][j] >= lcs[i][j + 1])) por('saiu', ma[i++]);
			else por('entrou', mb[j++]);
		}
	}
	por('igual', a.slice(a.length - fim).join(''));
	return juntarTrocas(trechos);
}

// Passo 97: duas mudanças separadas só por um espaço são uma: a frase trocada sai inteira e entra
// inteira, em vez de palavra sim, palavra não. A quebra de linha segura cada mudança na linha dela.
function juntarTrocas(trechos: Trecho[]): Trecho[] {
	const juntos: Trecho[] = [];
	let saiu = '';
	let entrou = '';
	const soltar = () => {
		if (saiu) juntos.push({ tipo: 'saiu', texto: saiu });
		if (entrou) juntos.push({ tipo: 'entrou', texto: entrou });
		saiu = entrou = '';
	};
	trechos.forEach((d, i) => {
		const espaco = (saiu || entrou) && i < trechos.length - 1 && /^[^\S\n]+$/.test(d.texto);
		if (d.tipo === 'saiu' || (d.tipo === 'igual' && espaco)) saiu += d.texto;
		if (d.tipo === 'entrou' || (d.tipo === 'igual' && espaco)) entrou += d.texto;
		if (d.tipo !== 'igual' || espaco) return;
		soltar();
		juntos.push(d);
	});
	soltar();
	return juntos;
}

/** A mudança que uma proposta faz: com quase nada em comum, o texto é outro, e sai inteiro no lugar de pedaços. */
export function mudanca(antes: string, depois: string): Trecho[] {
	const trechos = diferencaPorPalavra(antes, depois);
	const letras = (s: string) => s.replace(/\s/g, '').length;
	const comum = trechos.reduce((n, d) => n + (d.tipo === 'igual' ? letras(d.texto) : 0), 0);
	if (comum >= 0.3 * Math.min(letras(antes), letras(depois))) return trechos;
	return [
		{ tipo: 'saiu', texto: antes },
		{ tipo: 'entrou', texto: depois }
	];
}

/** Só o que muda, com `n` palavras em volta (e o que sai, abreviado): numa lista, a mudança aparece mesmo no fim de um texto longo. */
export const encurtar = (trechos: Trecho[], n = 4): Trecho[] =>
	trechos.map((d, i) => {
		if (d.tipo === 'entrou') return d;
		const p = d.texto.split(/(?<=\s)(?=\S)/);
		const comeco = i > 0 || d.tipo === 'saiu' ? n : 0;
		const fim = i < trechos.length - 1 && d.tipo === 'igual' ? n : 0;
		if (p.length <= comeco + fim) return d;
		return { ...d, texto: `${p.slice(0, comeco).join('')}… ${fim ? p.slice(-fim).join('') : ''}` };
	});
