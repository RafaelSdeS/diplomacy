import { describe, expect, it } from 'vitest';
import { menu } from './menu.ts';

const hrefs = (ps: Parameters<typeof menu>[0]) => menu(ps).map((m) => m.href);

describe('menu', () => {
	it('secretaria e mesa recebem o comitê e os participantes (passo 54)', () => {
		const m = hrefs([
			{ papel: 'secretaria', comite_sigla: null },
			{ papel: 'mesa', comite_sigla: 'CSNU' }
		]);
		expect(m.slice(0, 6)).toEqual([
			'/',
			'/comite/CSNU/sessao/presidencia',
			'/comite/CSNU/documentos',
			'/comite/CSNU/mensagens',
			'/comite/CSNU',
			'/secretaria'
		]);
	});
	it('a mesa de comitê com crise ligada recebe a Crise (passo 70)', () => {
		expect(hrefs([{ papel: 'mesa', comite_sigla: 'CSNU', crise_ligada: true }])).toContain('/crise/CSNU');
		expect(hrefs([{ papel: 'mesa', comite_sigla: 'AGNU', crise_ligada: false }]).some((h) => h.startsWith('/crise/'))).toBe(false);
		expect(hrefs([{ papel: 'delegado', comite_sigla: 'CSNU', crise_ligada: true }]).some((h) => h.startsWith('/crise/'))).toBe(false);
	});
	it('só secretaria continua sem o comitê', () => {
		const m = hrefs([{ papel: 'secretaria', comite_sigla: null }]);
		// Passo 73: a sala de controle é a primeira tela da secretaria.
		expect(m[1]).toBe('/secretaria');
		expect(m).toContain('/secretaria/participantes');
		expect(m).toContain('/secretaria/comites');
		expect(m.some((h) => h.startsWith('/comite/'))).toBe(false);
	});
});
