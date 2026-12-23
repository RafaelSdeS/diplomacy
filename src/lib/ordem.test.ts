import { describe, expect, it } from 'vitest';
import { doTopico, ETAPAS, estadoDaEtapa, etapaAtual, ROTULO_ETAPA, textoEmDebate, workingPaperEmDebate, type Ordem } from './ordem.ts';

const wp = (status = 'rascunho') => ({ tipo: 'working_paper', status, topico: 1 });
const projeto = (status = 'rascunho') => ({ tipo: 'projeto', status, topico: 1 });

describe('etapaAtual', () => {
	it('segue agenda → working papers → projeto → fase de ação → resolução', () => {
		expect(etapaAtual({ adotada: false, documentos: [] })).toBe('agenda');
		expect(etapaAtual({ adotada: true, documentos: [] })).toBe('working_papers');
		expect(etapaAtual({ adotada: true, documentos: [wp('aprovado_mesa')] })).toBe('working_papers');
		expect(etapaAtual({ adotada: true, documentos: [wp(), projeto('enviado')] })).toBe('projeto');
		expect(etapaAtual({ adotada: true, documentos: [projeto('em_votacao')] })).toBe('acao');
		expect(etapaAtual({ adotada: true, documentos: [projeto('rejeitado'), projeto('aprovado')] })).toBe('encerrado');
		// Passo 63: rejeitado, o tópico volta aos working papers.
		expect(etapaAtual({ adotada: true, documentos: [wp(), projeto('rejeitado')] })).toBe('working_papers');
	});
	it('marca as etapas antes da atual como feitas', () => {
		expect(estadoDaEtapa('agenda', 'projeto')).toBe('feita');
		expect(estadoDaEtapa('projeto', 'projeto')).toBe('atual');
		expect(estadoDaEtapa('resolucao', 'projeto')).toBe('depois');
		expect(estadoDaEtapa('resolucao', 'encerrado')).toBe('feita');
	});
	it('tem as cinco etapas com nome (passo 62, lote 5)', () => {
		expect(ETAPAS.map((e) => ROTULO_ETAPA()[e])).toEqual(['Agenda', 'Working papers', 'Projeto', 'Fase de ação', 'Resolução']);
	});
	it('a resolução aprovada num tópico não encerra o outro (passo 78)', () => {
		const documentos = [{ ...wp(), id: 'a', bloco_id: null, ponto_pauta_id: null }, { ...projeto('aprovado'), topico: 2, id: 'b', bloco_id: null, ponto_pauta_id: null }];
		const agenda = [1, 2].map((topico) => ({ topico, adotada: true, pontos: [] }));
		const ordem = { agenda, documentos } as unknown as Ordem;
		expect(etapaAtual(doTopico(ordem, 1))).toBe('working_papers');
		expect(etapaAtual(doTopico(ordem, 2))).toBe('encerrado');
	});
});

describe('o texto em debate (passo 90)', () => {
	// Três itens grandes na agenda, com subitens entre eles; o banco devolve em qualquer ordem.
	const item = (id: string, ordem: number, clausula_em_foco_id: string | null = null) => ({ ...wp(), id, bloco_id: null, clausula_em_foco_id, ponto_pauta: { ordem } });
	const [a, b, c] = [item('a', 1), item('b', 4), item('c', 7)];
	it('sem sinal, é o primeiro da agenda', () => expect(workingPaperEmDebate([c, a, b])?.id).toBe('a'));
	it('o item em debate leva ao working paper dele, e o subitem, ao do item grande', () => {
		expect(workingPaperEmDebate([c, a, b], [4])?.id).toBe('b');
		expect(workingPaperEmDebate([c, a, b], [6])?.id).toBe('b');
	});
	it('entre o foco e o item em debate, vale o mais adiante: o foco antigo não se apaga', () => {
		expect(workingPaperEmDebate([item('a', 1, 'x'), b, c], [4])?.id).toBe('b');
		expect(workingPaperEmDebate([a, b, item('c', 7, 'x')], [4])?.id).toBe('c');
	});
	it('com projeto, é o projeto; o rejeitado não conta, nem o documento antigo de bloco', () => {
		const ordem = (...outros: object[]) => ({ agenda: [{ topico: 1, adotada: true, pontos: [{ ordem: 4 }] }], documentos: [a, b, c, ...outros] }) as unknown as Ordem;
		expect(textoEmDebate(ordem({ ...projeto('enviado'), id: 'p', bloco_id: null }), 1)?.id).toBe('p');
		expect(textoEmDebate(ordem({ ...projeto('rejeitado'), id: 'p', bloco_id: null }), 1)?.id).toBe('b');
		expect(textoEmDebate(ordem({ ...projeto('enviado'), id: 'p', bloco_id: 'x' }), 1)?.id).toBe('b');
		expect(textoEmDebate(ordem(), null)).toBeUndefined();
	});
});
