import { describe, expect, it } from 'vitest';
import { agrupar, alertas, type ComiteNaSala } from './sala-de-controle.ts';

const AGORA = Date.parse('2027-05-10T12:00:00Z');
const minutosAtras = (min: number) => new Date(AGORA - min * 60_000).toISOString();
const chile = { id: 'd2', nome: 'Chile', bandeira: 'cl' };
const comite = (c: Partial<ComiteNaSala> = {}): ComiteNaSala => ({
	id: 'c1',
	sigla: 'C1',
	nome: 'Comitê 1',
	crise_ligada: true,
	numero: 1,
	fase: 'debate',
	etapa_plenaria: null,
	topico_atual: 1,
	topico: 'Água',
	mesa_assumiu: false,
	motivo_mesa: null,
	orador: null,
	presidencia: null,
	presidencia_ausente: false,
	votacao: null,
	crise: null,
	notas: 0,
	nota_mais_antiga: null,
	presentes: 0,
	delegacoes: 2,
	enviados: 0,
	...c
});

describe('alertas da sala de controle', () => {
	it('nota de 11 minutos alerta, e a de 9 não', () => {
		expect(alertas(comite({ notas: 1, nota_mais_antiga: minutosAtras(11) }), AGORA)).toEqual(['Nota de crise esperando há 11 min']);
		expect(alertas(comite({ notas: 1, nota_mais_antiga: minutosAtras(9) }), AGORA)).toEqual([]);
	});
	it('prazo esgotado alerta; prazo correndo, não', () => {
		expect(alertas(comite({ crise: { titulo: 'Porto', prazo: minutosAtras(1) } }), AGORA)).toEqual(['Prazo da crise esgotado: Porto']);
		expect(alertas(comite({ crise: { titulo: 'Porto', prazo: minutosAtras(-5) } }), AGORA)).toEqual([]);
	});
	it('a delegação que preside fora da chamada alerta só no debate conduzido por ela', () => {
		expect(alertas(comite({ presidencia: chile, presidencia_ausente: true }), AGORA)).toEqual(['Chile preside e não está na chamada']);
		expect(alertas(comite({ presidencia: chile, presidencia_ausente: true, fase: 'plenaria' }), AGORA)).toEqual([]);
		expect(alertas(comite({ presidencia: chile, presidencia_ausente: true, mesa_assumiu: true }), AGORA)).toEqual([]);
	});
	it('presidência vazia não alerta', () => {
		expect(alertas(comite({ presidencia: null }), AGORA)).toEqual([]);
	});
});

describe('os grupos da sala de controle', () => {
	it('o parado vem primeiro, mesmo sem sessão; os outros se dividem por sessão', () => {
		const parado = comite({ id: 'p', numero: null, notas: 1, nota_mais_antiga: minutosAtras(11) });
		const emSessao = comite({ id: 's' });
		const fechado = comite({ id: 'f', numero: null });
		const g = agrupar([fechado, emSessao, parado], AGORA);
		expect(g.ajuda.map((x) => x.c.id)).toEqual(['p']);
		expect(g.emSessao.map((c) => c.id)).toEqual(['s']);
		expect(g.semSessao.map((c) => c.id)).toEqual(['f']);
	});
});
