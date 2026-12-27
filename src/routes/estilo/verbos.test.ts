import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { iconeDe, SO_TEXTO, VERBOS } from './verbos.ts';

// Passo 106: a mesma aparência quer dizer a mesma coisa. Dois testes sobre o código das telas: todo
// botão de ação tem o ícone do seu verbo, e os tamanhos de letra são os sete de base.css.
const RAIZ = 'src';
const arquivos = (extensao: string) => (readdirSync(RAIZ, { recursive: true }) as string[]).filter((f) => f.endsWith(extensao)).map((f) => join(RAIZ, f));

/** O fim da etiqueta de abertura, pulando as chaves e as aspas dos atributos. */
function fimDaAbertura(s: string, i: number) {
	let chaves = 0;
	let aspas = '';
	for (; i < s.length; i++) {
		const c = s[i];
		if (aspas) aspas = c === aspas ? '' : aspas;
		else if (c === '"' || c === '`' || (c === "'" && chaves)) aspas = c;
		else if (c === '{') chaves++;
		else if (c === '}') chaves--;
		else if (c === '>' && !chaves) return i + 1;
	}
	return i;
}

/** Os botões com texto fixo de um arquivo: os textos e os ícones (os arquivos do Lucide). */
function botoes(arquivo: string) {
	const s = readFileSync(arquivo, 'utf8');
	const importados = new Map([...s.matchAll(/import (\w+) from '@lucide\/svelte\/icons\/([\w-]+)'/g)].map((m) => [m[1], m[2]]));
	return [...s.matchAll(/<(button|a|label|summary)\b/g)].flatMap((m) => {
		const inicio = fimDaAbertura(s, m.index + m[0].length);
		const abertura = s.slice(m.index, inicio);
		if (!/class=(\{\[?\s*)?['"]([^'"]*\s)?botao[\s'"]/.test(abertura) || /botao--(icone|opcao)|aria-pressed/.test(abertura)) return [];
		const corpo = s.slice(inicio, s.indexOf(`</${m[1]}`, inicio));
		const traduzidos = [...corpo.matchAll(/(?<!\w)t\(\s*'([^']*)'/g)].map((x) => x[1]);
		const solto = corpo.replace(/<[^>]*>/g, '').trim();
		const soltos = solto.startsWith('{') ? [...solto.matchAll(/'([^']+)'/g)].map((x) => x[1]) : [solto];
		const textos = (traduzidos.length ? traduzidos : soltos).filter((x) => /^[\p{L}\d]/u.test(x) && !x.endsWith('…'));
		const componentes = [...corpo.matchAll(/<([A-Z]\w*)/g)].map((x) => x[1]);
		return [{ onde: `${arquivo}: ${textos[0]}`, textos, icones: componentes.map((c) => importados.get(c)), dinamico: componentes.some((c) => !importados.has(c)) }];
	});
}

describe('os ícones dos botões', () => {
	it('acha o verbo pelo começo mais longo, em palavras inteiras', () => {
		expect(iconeDe('Retirar a assinatura')).not.toBe(iconeDe('Retirar'));
		expect(iconeDe('Retirar o DPO')).toBe(iconeDe('Retirar'));
		expect(iconeDe('Verbo')).toBeUndefined();
	});
	it('todo botão de ação tem o ícone do seu verbo', () => {
		const tabela = new Map([...readFileSync('src/routes/estilo/verbos.ts', 'utf8').matchAll(/^\t\[(\w+), \[(.*)\]\],?$/gm)].map((m) => [m[1], m[2]]));
		const arquivoDo = new Map(
			[...readFileSync('src/routes/estilo/verbos.ts', 'utf8').matchAll(/import (\w+) from '@lucide\/svelte\/icons\/([\w-]+)'/g)].map((m) => [m[1], m[2]])
		);
		// O nome do arquivo de cada componente da tabela, na mesma ordem em que ela aparece no código.
		const nomes = [...tabela.keys()];
		const doIcone = (texto: string) => {
			const icone = iconeDe(texto);
			const linha = VERBOS.findIndex(([i]) => i === icone);
			return linha < 0 ? undefined : arquivoDo.get(nomes[linha]);
		};
		const erros = arquivos('.svelte')
			.filter((f) => !/routes\/(conheca|estilo)\//.test(f))
			.flatMap(botoes)
			.filter((b) => b.textos.length && !b.dinamico && !b.textos.some((x) => SO_TEXTO.test(x)))
			// "Pausar" e "Retomar" no mesmo botão são dois verbos: cada um com o seu ícone.
			.filter((b) => !b.icones.length || b.textos.some((x) => doIcone(x) && !b.icones.includes(doIcone(x))))
			.map((b) => `${b.onde} (${b.icones.join(', ') || 'sem ícone'}; ${b.textos.map((x) => `${x} → ${doIcone(x)}`).join(' | ')})`);
		expect(erros).toEqual([]);
	});
});

describe('os tamanhos de letra', () => {
	it('são os sete de base.css, fora do telão, dos cronômetros, da apresentação e da impressão', () => {
		const soltos = [...arquivos('.css'), ...arquivos('.svelte')]
			.filter((f) => !/telao|conheca|guia|impressao|imprimir/.test(f))
			.flatMap((f) =>
				[...readFileSync(f, 'utf8').matchAll(/([^{}]*)\{[^{}]*?font-size: *[\d.]+rem/g)]
					.filter((m) => !/cronometro|telao|palco-contagem|palco-nome|\.placa|leitura-fala/.test(m[1]))
					.map((m) => `${f}: ${m[1].trim().split('\n').at(-1)}`)
			);
		expect(soltos).toEqual([]);
	});
});
