import { describe, expect, it } from 'vitest';
import { acompanha, ehDaMesa, meusComites, noComite, PAPEIS, papelPrincipal, telaDoPapel } from './papeis.ts';

describe('papelPrincipal', () => {
	it('escolhe o papel mais amplo da pessoa', () => {
		expect(papelPrincipal([{ papel: 'delegado' }])).toBe('delegado');
		expect(papelPrincipal([{ papel: 'delegado' }, { papel: 'mesa' }])).toBe('mesa');
		expect(papelPrincipal([{ papel: 'press' }, { papel: 'mesa' }])).toBe('mesa');
		expect(papelPrincipal([{ papel: 'mesa' }, { papel: 'secretaria' }])).toBe('secretaria');
		expect(papelPrincipal([])).toBeNull();
	});
	it('não oferece mais o papel crise: a mesa conduz a crise (passo 70)', () => {
		expect(PAPEIS.map((p) => p.valor)).not.toContain('crise');
	});
});

describe('o comitê da tela (passo 99)', () => {
	const nos = [
		{ papel: 'delegado', comite_sigla: 'ARF' },
		{ papel: 'mesa', comite_sigla: 'CSNU' },
		{ papel: 'mesa', comite_sigla: 'OEA' },
		{ papel: 'press', comite_sigla: 'OEA' },
		{ papel: 'secretaria', comite_sigla: null }
	] as const;
	it('a sigla da tela vence; sem ela, ou fora dos comitês da pessoa, vale a ordem de sempre', () => {
		expect(noComite([...nos], 'ARF')).toEqual(nos[0]);
		expect(noComite([...nos], 'OEA')).toEqual(nos[2]);
		for (const sigla of [undefined, '', 'UNOCT']) expect(noComite([...nos], sigla)).toEqual(nos[1]);
	});
	it('um por comitê, cada um com a tela principal do papel', () => {
		expect(meusComites([...nos]).map(telaDoPapel)).toEqual(['/comite/ARF/sessao', '/comite/CSNU/sessao/presidencia', '/comite/OEA/sessao/presidencia']);
		expect(telaDoPapel({ papel: 'press', comite_sigla: 'OEA' })).toBe('/comite/OEA');
	});
});

describe('ehDaMesa e acompanha (passo 100)', () => {
	const em = (papel: 'mesa' | 'secretaria' | 'delegado', comite_id: string | null) => [{ papel, comite_id }];
	it('só a mesa do próprio comitê age; ela e a secretaria veem', () => {
		expect(ehDaMesa(em('mesa', 'a'), 'a')).toBe(true);
		expect(ehDaMesa(em('mesa', 'a'), 'b')).toBe(false);
		expect(ehDaMesa(em('secretaria', null), 'a')).toBe(false);
		expect(acompanha(em('secretaria', null), 'a')).toBe(true);
		expect(acompanha(em('mesa', 'a'), 'b')).toBe(false);
		expect(acompanha(em('delegado', 'a'), 'a')).toBe(false);
	});
});
