// Passo 101: o que ocupa o centro do Painel. Quando dois momentos valem, vence o mais específico:
// a votação aberta para tudo, e a moção em discussão passa na frente da pausa (a fala da lista
// especial também abre uma pausa, mas a pergunta "há moções?" já tem resposta).
import type { Fase } from './votacao.ts';

export type MomentoDoPainel = 'votacao' | 'mocao' | 'pausa' | 'acao' | 'plenaria' | 'debate';

export function momentoDoPainel(p: {
	fase: Fase | null | undefined;
	votando: boolean;
	emDiscussao: boolean;
	pausa: boolean;
	/** Há projeto à espera do consenso ou do voto. */
	projeto: boolean;
}): MomentoDoPainel {
	if (p.votando) return 'votacao';
	if (p.emDiscussao) return 'mocao';
	if (p.pausa) return 'pausa';
	if (p.fase === 'acao' && p.projeto) return 'acao';
	return p.fase === 'plenaria' ? 'plenaria' : 'debate';
}

/** O projeto que a fase de ação decide: aprovado pela mesa ou com a votação já anunciada. */
export const esperaASala = (p: { status: string }) => p.status === 'aprovado_mesa' || p.status === 'em_votacao';

/** Todos os inscritos da lista já falaram (uma lista vazia ainda espera inscrições). */
export const listaEsgotada = (lista: { falou: boolean }[]) => lista.length > 0 && lista.every((i) => i.falou);
