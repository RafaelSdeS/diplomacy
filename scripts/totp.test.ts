import { describe, expect, it } from 'vitest';
import { codigoTotp } from './totp.ts';

describe('codigoTotp', () => {
	it('bate com os vetores da RFC 6238 (SHA-1, últimos 6 dígitos)', () => {
		const segredo = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // "12345678901234567890" em base32
		expect(codigoTotp(segredo, 59_000)).toBe('287082');
		expect(codigoTotp(segredo, 1_111_111_109_000)).toBe('081804');
		expect(codigoTotp(segredo, 2_000_000_000_000)).toBe('279037');
	});
});
