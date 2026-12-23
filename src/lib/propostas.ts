import { t } from './i18n.svelte.ts';

// Passo 92: as propostas da sala (working paper, resposta à crise) e as da agenda, com as mesmas
// palavras e o mesmo sinal: a delegação propõe, a sala marca posição, quem decide aceita ou rejeita.
export type Posicao = 'apoio' | 'ressalva' | 'contra';
export type Posicoes = { delegacao_id: string | null; posicao: string }[];

export const POSICOES = (): Record<Posicao, { nome: string; selo: string; dica: string }> => ({
	apoio: { nome: t('Apoio'), selo: 'selo--ok', dica: t('Sua delegação concorda com esta proposta.') },
	ressalva: { nome: t('Ressalva'), selo: 'selo--alerta', dica: t('Sua delegação aceita, mas com reservas.') },
	contra: { nome: t('Contra'), selo: 'selo--erro', dica: t('Sua delegação não aceita esta proposta.') }
});

export const contar = (posicoes: Posicoes, p: Posicao) => posicoes.filter((x) => x.posicao === p).length;

/**
 * O sinal de consenso: ninguém contra e o apoio de pelo menos metade das delegações. É o termômetro;
 * o consenso se forma no debate.
 */
export const temConsenso = (posicoes: Posicoes, delegacoes: number) => !contar(posicoes, 'contra') && contar(posicoes, 'apoio') >= Math.ceil(delegacoes / 2);

/** Passo 98: como uma proposta saiu do debate. */
export const DESFECHO = (): Record<string, { nome: string; selo: string }> => ({
	aceita: { nome: t('aceita'), selo: 'selo--ok' },
	recusada: { nome: t('rejeitada'), selo: 'selo--erro' },
	retirada: { nome: t('retirada'), selo: '' }
});
