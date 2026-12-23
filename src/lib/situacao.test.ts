import { describe, expect, it } from 'vitest';
import { situacaoDaDelegacao, type DadosDaSituacao } from './situacao.ts';

const base: DadosDaSituacao = { fase: 'debate', noComite: { etapa: 'Agenda', agora: 'Proponha ou apoie uma agenda.' } };
const frase = (d: Partial<DadosDaSituacao>) => situacaoDaDelegacao({ ...base, ...d });

describe('situacaoDaDelegacao', () => {
	it('sem nada urgente, diz como pedir a palavra e o que o comitê faz', () => {
		expect(frase({})).toEqual({ tom: 'calmo', texto: 'Levante a placa para pedir a palavra', detalhe: base.noComite.agora });
		// Na plenária e na fase de ação, só o momento do comitê; com tecnologia restrita, não há placa a levantar.
		const doComite = { tom: 'calmo', texto: base.noComite.etapa, detalhe: base.noComite.agora };
		expect(frase({ fase: 'plenaria' })).toEqual(doComite);
		expect(frase({ restrita: true })).toEqual(doComite);
	});

	it('o voto que falta vem antes de tudo o que a delegação espera', () => {
		const votacao = { pode: true };
		expect(frase({ votacao, comAPalavra: true, vez: 2, placa: true }).texto).toBe('Vote agora');
		expect(frase({ votacao: { pode: true, voto: 'a_favor' } }).texto).toBe('Voto da sua delegação: A favor');
		expect(frase({ votacao: { pode: true, voto: 'a_favor', propria: true } }).detalhe).toMatch(/A moção é sua/);
		expect(frase({ votacao: { pode: false } }).texto).toMatch(/não vota nesta questão/);
		// Ausente, ela não vota: o caminho é avisar a mesa.
		expect(frase({ votacao: { pode: false }, ausente: 'sem-aviso' }).texto).toMatch(/ausente na chamada/);
		expect(frase({ ausente: 'avisou' }).tom).toBe('espera');
	});

	it('a crise que tira a voz vence as outras situações', () => {
		expect(frase({ impedida: 'Delegado retido', votacao: { pode: true }, comAPalavra: true }).texto).toMatch(/impedida pela crise: Delegado retido/);
	});

	it('a posição na fila vence a placa; a pausa e a lista especial chamam antes', () => {
		expect(frase({ comAPalavra: true, placa: true })).toEqual({ tom: 'vez', texto: 'A palavra é sua' });
		expect(frase({ vez: 1, placa: true }).texto).toBe('Sua delegação é a próxima a falar');
		expect(frase({ vez: 3 }).texto).toBe('Sua delegação é a 3ª a falar');
		expect(frase({ placa: true }).texto).toBe('Placa levantada');
		expect(frase({ pausa: true, vez: 1 }).tom).toBe('agir');
		expect(frase({ listaAberta: 'Moção de adiamento do debate' }).detalhe).toMatch(/^Moção de adiamento do debate\. Até 2/);
	});
});
