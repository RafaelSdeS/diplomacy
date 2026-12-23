import { describe, expect, it } from 'vitest';
import { diferencaPorPalavra, encurtar, mudanca } from './diferenca.ts';

describe('diferencaPorPalavra', () => {
	it('marca o que entrou e o que saiu, e junta o resto', () => {
		expect(diferencaPorPalavra('Manhã: tópico 1, depois almoço', 'Manhã: tópico 2, depois almoço longo')).toEqual([
			{ tipo: 'igual', texto: 'Manhã: tópico ' },
			{ tipo: 'saiu', texto: '1' },
			{ tipo: 'entrou', texto: '2' },
			{ tipo: 'igual', texto: ', depois almoço' },
			{ tipo: 'entrou', texto: ' longo' }
		]);
	});
	it('a pontuação do fim não conta como palavra trocada', () => {
		expect(diferencaPorPalavra('com os governos de transição;', 'com os governos de transição e com as vítimas;')).toEqual([
			{ tipo: 'igual', texto: 'com os governos de transição' },
			{ tipo: 'entrou', texto: ' e com as vítimas' },
			{ tipo: 'igual', texto: ';' }
		]);
	});
	it('textos iguais e vazios', () => {
		expect(diferencaPorPalavra('a b', 'a b')).toEqual([{ tipo: 'igual', texto: 'a b' }]);
		expect(diferencaPorPalavra('', 'novo')).toEqual([{ tipo: 'entrou', texto: 'novo' }]);
	});
	it('a frase trocada sai inteira e entra inteira; linhas diferentes não se misturam', () => {
		expect(diferencaPorPalavra('Encoraja projetos locais de saneamento', 'Recomenda um fundo de saneamento')).toEqual([
			{ tipo: 'saiu', texto: 'Encoraja projetos locais' },
			{ tipo: 'entrou', texto: 'Recomenda um fundo' },
			{ tipo: 'igual', texto: ' de saneamento' }
		]);
		expect(diferencaPorPalavra('um\ndois', 'três\nquatro').filter((d) => d.tipo === 'igual')).toEqual([{ tipo: 'igual', texto: '\n' }]);
	});
	it('encurta o que não muda, com algumas palavras em volta de cada mudança', () => {
		const texto = (x: string) => `um dois três quatro cinco ${x} seis sete oito nove dez`;
		expect(encurtar(diferencaPorPalavra(texto('A'), texto('B')), 2)).toEqual([
			{ tipo: 'igual', texto: '… quatro cinco ' },
			{ tipo: 'saiu', texto: 'A' },
			{ tipo: 'entrou', texto: 'B' },
			{ tipo: 'igual', texto: ' seis … ' }
		]);
		expect(encurtar(diferencaPorPalavra('um A', 'um B'))).toEqual(diferencaPorPalavra('um A', 'um B'));
	});
	it('numa proposta que reescreve tudo, o texto sai inteiro; cortar um pedaço não é reescrever', () => {
		const longo = 'Decide, na cláusula 1, que os Estados compartilhem os dados dos rios';
		expect(mudanca(longo, 'Texto novo da 1')).toEqual([
			{ tipo: 'saiu', texto: longo },
			{ tipo: 'entrou', texto: 'Texto novo da 1' }
		]);
		expect(encurtar(mudanca(longo, 'Texto novo da 1'), 3)[0]).toEqual({ tipo: 'saiu', texto: 'Decide, na cláusula … ' });
		expect(mudanca(longo, 'Decide, na cláusula 1').map((d) => d.tipo)).toEqual(['igual', 'saiu']);
	});
	it('reconstrói os dois textos', () => {
		const antes = 'o comitê decide cuidar dos rios e das florestas';
		const depois = 'o comitê recomenda cuidar das florestas e dos mares';
		const d = diferencaPorPalavra(antes, depois);
		expect(d.filter((x) => x.tipo !== 'entrou').map((x) => x.texto).join('')).toBe(antes);
		expect(d.filter((x) => x.tipo !== 'saiu').map((x) => x.texto).join('')).toBe(depois);
	});
});
