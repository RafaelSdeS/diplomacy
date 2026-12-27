import { describe, expect, it } from 'vitest';
import { menu, telaMarcada } from './menu.ts';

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
	it('a mesa: a Crise depois de Mensagens, a barra do celular não muda, e dois grupos (passo 107)', () => {
		const m = menu([{ papel: 'mesa', comite_sigla: 'CSNU', crise_ligada: true }]);
		expect(m.map((x) => x.href)).toEqual([
			'/',
			'/comite/CSNU/sessao/presidencia',
			'/comite/CSNU/documentos',
			'/comite/CSNU/mensagens',
			'/crise/CSNU',
			'/comite/CSNU',
			'/press',
			'/cronograma',
			'/avisos'
		]);
		expect(m.filter((x) => !x.mais).map((x) => x.href)).toEqual(m.slice(0, 4).map((x) => x.href));
		expect(m.slice(1).map((x) => x.grupo)).toEqual([...Array(5).fill('comite'), ...Array(3).fill('evento')]);
	});
	it('segue o comitê da tela, e a Crise é a do mesmo comitê (passo 99)', () => {
		const nos: Parameters<typeof menu>[0] = [
			{ papel: 'mesa', comite_sigla: 'CSNU', crise_ligada: true },
			{ papel: 'mesa', comite_sigla: 'OEA', crise_ligada: false }
		];
		expect(menu(nos, 'OEA').map((m) => m.href)).toContain('/comite/OEA/documentos');
		expect(menu(nos, 'OEA').some((m) => m.href.startsWith('/crise/'))).toBe(false);
		expect(menu(nos, 'CSNU').map((m) => m.href)).toContain('/crise/CSNU');
		expect(menu(nos)).toEqual(menu(nos, 'CSNU'));
	});
	it('a secretaria dentro de um comitê vê as telas dele, sem Painel nem Mensagens (passo 100)', () => {
		const acompanha = (crise: boolean) => menu([{ papel: 'secretaria', comite_sigla: null }], '', { sigla: 'CSNU', crise }).map((m) => m.href);
		expect(acompanha(true).slice(0, 6)).toEqual(['/', '/comite/CSNU/sessao', '/comite/CSNU/documentos', '/comite/CSNU', '/crise/CSNU', '/secretaria']);
		expect(acompanha(false)).not.toContain('/crise/CSNU');
		// Mesa de outro comitê: o menu é o do comitê aberto.
		const nos: Parameters<typeof menu>[0] = [
			{ papel: 'secretaria', comite_sigla: null },
			{ papel: 'mesa', comite_sigla: 'OEA', crise_ligada: false }
		];
		expect(menu(nos, 'OEA', { sigla: 'CSNU', crise: false })[1].href).toBe('/comite/CSNU/sessao');
	});
	it('marca o item em que a tela mora, como na trilha (passo 79)', () => {
		const mesa = menu([{ papel: 'mesa', comite_sigla: 'CSNU' }]);
		const onde = (caminho: string) => telaMarcada(mesa, caminho);
		for (const p of ['/comite/CSNU/dpo', '/comite/CSNU/cartas', '/comite/CSNU/caderno', '/documento/1/sala'])
			expect(onde(p)).toBe('/comite/CSNU/documentos');
		expect(onde('/comite/CSNU/sessao/chamada')).toBe('/comite/CSNU/sessao/presidencia');
		expect(onde('/comite/CSNU/regras')).toBe('/comite/CSNU');
		expect(onde('/perfil')).toBeUndefined();
		const secretaria = menu([{ papel: 'secretaria', comite_sigla: null }]);
		expect(telaMarcada(secretaria, '/secretaria/checkin')).toBe('/secretaria/participantes');
		expect(telaMarcada(secretaria, '/secretaria')).toBe('/secretaria');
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
