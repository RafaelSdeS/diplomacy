import { describe, expect, it } from 'vitest';
import { pendenciasDaDelegacao, pendenciasDaMesa } from './pendencias.ts';

const assinou = (...ids: string[]) => ids.map((id) => ({ delegacao: { id, situacao: id.startsWith('obs') ? 'observadora' : 'membro' } }));
const doc = (id: string, tipo: string, status: string, resto = {}) => ({
	id,
	tipo,
	status,
	titulo: `Texto ${id}`,
	topico: 1 as number | null,
	bloco_id: null as string | null,
	incidente: null as { encerrado_em: string | null } | null,
	assinaturas: assinou(),
	...resto
});
const base = {
	sigla: 'CSNU',
	delegacao: { id: 'br', situacao: 'membro' },
	topicos: 2,
	dpos: [
		{ topico: 1, status: 'enviado' },
		{ topico: 2, status: 'aprovado' }
	],
	documentos: [],
	propostas: []
};
const chaves = (d: Partial<Parameters<typeof pendenciasDaDelegacao>[0]>) => pendenciasDaDelegacao({ ...base, ...d }).map((p) => p.chave);

describe('pendenciasDaDelegacao', () => {
	it('sem nada a fazer, a lista é vazia', () => expect(chaves({})).toEqual([]));

	it('o projeto fechado pede a assinatura de quem ainda não assinou, e não a da observadora', () => {
		const documentos = [doc('p', 'projeto', 'enviado')];
		expect(chaves({ documentos })).toEqual(['p']);
		expect(chaves({ documentos: [doc('p', 'projeto', 'enviado', { assinaturas: assinou('br') })] })).toEqual([]);
		expect(chaves({ documentos, delegacao: { id: 'obs', situacao: 'observadora' } })).toEqual([]);
		expect(chaves({ documentos, restrita: true })).toEqual([]);
		expect(chaves({ documentos: [doc('p', 'projeto', 'aprovado_mesa')] })).toEqual([]);
	});

	it('a resposta à crise pede a assinatura só enquanto a crise dura', () => {
		expect(chaves({ documentos: [doc('c', 'resolucao_crise', 'rascunho', { incidente: { encerrado_em: null } })] })).toEqual(['c']);
		expect(chaves({ documentos: [doc('c', 'resolucao_crise', 'rascunho', { incidente: { encerrado_em: '2026-12-23' } })] })).toEqual([]);
	});

	it('conta as propostas sem a posição da delegação e abre o texto em debate', () => {
		const documentos = [doc('a', 'working_paper', 'rascunho'), doc('b', 'working_paper', 'rascunho')];
		const de = (id: string, ...quem: string[]) => ({ documento: { id }, posicoes: quem.map((delegacao_id) => ({ delegacao_id })) });
		const [p] = pendenciasDaDelegacao({ ...base, documentos, propostas: [de('a', 'fr'), de('b'), de('b', 'br')], emDebate: 'b' });
		expect(p).toMatchObject({ texto: '2 propostas sem a sua posição', detalhe: 'Texto a, Texto b', href: '/documento/b/sala' });
		expect(chaves({ documentos, propostas: [de('a', 'br')] })).toEqual([]);
	});

	it('o DPO falta por tópico, e o retirado diz por quê', () => {
		const [p] = pendenciasDaDelegacao({ ...base, dpos: [{ topico: 2, status: 'retirado' }] });
		expect(p).toMatchObject({ chave: 'dpo', detalhe: 'Tópico 1, 2 · a mesa retirou o arquivo' });
	});
});

describe('pendenciasDaMesa', () => {
	it('mostra o projeto recolhendo assinaturas e diz quando está pronto; a observadora não conta', () => {
		const com = (...ids: string[]) => pendenciasDaMesa([doc('p', 'projeto', 'enviado', { assinaturas: assinou(...ids) })], 2)[0];
		expect(com('br', 'obs')).toMatchObject({ conta: '1 de 2', detalhe: 'recolhendo assinaturas' });
		expect(com('br', 'fr')).toMatchObject({ conta: '2 de 2', detalhe: 'pronto para a fase de ação' });
	});
	it('a resposta à crise só espera a mesa com as assinaturas; working paper e documento antigo de bloco, nunca', () => {
		const crise = (n: number) => doc('c', 'resolucao_crise', 'rascunho', { incidente: { encerrado_em: null }, assinaturas: assinou('br', 'fr').slice(0, n) });
		expect(pendenciasDaMesa([crise(1), doc('w', 'working_paper', 'rascunho'), doc('x', 'projeto', 'enviado', { bloco_id: 'b' })], 2)).toEqual([]);
		expect(pendenciasDaMesa([crise(2)], 2)).toHaveLength(1);
	});
});
