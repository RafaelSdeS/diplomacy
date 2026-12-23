import { expect, it } from 'vitest';
import { temConsenso, type Posicao } from './propostas.ts';

const posicoes = (...p: Posicao[]) => p.map((posicao, i) => ({ delegacao_id: `d${i}`, posicao }));

it('há consenso com o apoio de metade das delegações e ninguém contra; a ressalva não impede', () => {
	expect(temConsenso(posicoes('apoio', 'apoio', 'ressalva'), 4)).toBe(true);
	expect(temConsenso(posicoes('apoio', 'apoio'), 5)).toBe(false);
	expect(temConsenso(posicoes('apoio', 'apoio', 'apoio', 'contra'), 4)).toBe(false);
	expect(temConsenso([], 4)).toBe(false);
});
