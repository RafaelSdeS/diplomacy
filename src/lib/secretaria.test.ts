import { describe, expect, it } from 'vitest';
import { eventoDaSecretaria } from './secretaria.ts';

describe('eventoDaSecretaria', () => {
	it('escolhe o evento mais recente da secretaria (passo 71)', () => {
		const p = [
			{ papel: 'secretaria' as const, evento_id: 'e2026', evento_ano: 2026 },
			{ papel: 'mesa' as const, evento_id: 'e2028', evento_ano: 2028 },
			{ papel: 'secretaria' as const, evento_id: 'e2027', evento_ano: 2027 }
		];
		expect(eventoDaSecretaria(p)).toBe('e2027');
	});
	it('recusa quem não é da secretaria', () => {
		expect(() => eventoDaSecretaria([{ papel: 'delegado', evento_id: 'e', evento_ano: 2027 }])).toThrow();
	});
});
