import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nomeDoPais, PAISES } from './paises.ts';

describe('PAISES (passo 71)', () => {
	it('tem os 193 membros e os 2 observadores, sem repetir', () => {
		expect(PAISES).toHaveLength(195);
		expect(new Set(PAISES.map(([c]) => c)).size).toBe(195);
	});
	it('cada um tem bandeira no flag-icons e nome em português', () => {
		for (const [codigo, oficial] of PAISES) {
			expect(existsSync(`node_modules/flag-icons/flags/4x3/${codigo}.svg`), codigo).toBe(true);
			expect(nomeDoPais(codigo), codigo).not.toBe(codigo.toUpperCase());
			expect(oficial.trim(), codigo).not.toBe('');
		}
		expect(nomeDoPais('va')).toBe('Santa Sé');
		expect(nomeDoPais('br')).toBe('Brasil');
	});
});
