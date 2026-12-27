import { describe, expect, it } from 'vitest';
import { esperaASala, listaEsgotada, momentoDoPainel } from './momento-do-painel.ts';

const nada = { fase: 'debate', votando: false, emDiscussao: false, pausa: false, projeto: false } as const;

describe('momentoDoPainel', () => {
	it('um caso por momento', () => {
		expect(momentoDoPainel({ ...nada, fase: 'plenaria' })).toBe('plenaria');
		expect(momentoDoPainel(nada)).toBe('debate');
		expect(momentoDoPainel({ ...nada, pausa: true })).toBe('pausa');
		expect(momentoDoPainel({ ...nada, emDiscussao: true })).toBe('mocao');
		expect(momentoDoPainel({ ...nada, votando: true })).toBe('votacao');
		expect(momentoDoPainel({ ...nada, fase: 'acao', projeto: true })).toBe('acao');
	});
	it('a votação aberta sempre vence', () => {
		for (const fase of ['plenaria', 'debate', 'acao'] as const)
			expect(momentoDoPainel({ fase, votando: true, emDiscussao: true, pausa: true, projeto: true })).toBe('votacao');
	});
	it('a moção em discussão vence a pausa e a plenária', () => {
		expect(momentoDoPainel({ ...nada, emDiscussao: true, pausa: true })).toBe('mocao');
		expect(momentoDoPainel({ ...nada, fase: 'plenaria', emDiscussao: true })).toBe('mocao');
	});
	it('a fase de ação sem projeto à espera é o palco de sempre', () => {
		expect(momentoDoPainel({ ...nada, fase: 'acao' })).toBe('debate');
	});
});

it('só o projeto aprovado pela mesa, ou com a votação anunciada, espera a sala', () => {
	expect(['aprovado_mesa', 'em_votacao', 'aprovado', 'rejeitado'].filter((status) => esperaASala({ status }))).toEqual(['aprovado_mesa', 'em_votacao']);
});

it('a lista só se esgota depois que alguém falou', () => {
	expect(listaEsgotada([])).toBe(false);
	expect(listaEsgotada([{ falou: true }, { falou: false }])).toBe(false);
	expect(listaEsgotada([{ falou: true }])).toBe(true);
});
