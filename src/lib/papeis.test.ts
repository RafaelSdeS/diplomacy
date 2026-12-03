import { describe, expect, it } from 'vitest';
import { PAPEIS, papelPrincipal } from './papeis.ts';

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
