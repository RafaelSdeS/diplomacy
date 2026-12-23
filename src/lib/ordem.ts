import { t } from './i18n.svelte.ts';
import { temConsenso } from './propostas.ts';
import { supabase } from './supabase.ts';
import { lerAoVivo } from './tempo-real.ts';

// Passo 56: a ordem do tópico. Passo 62 (lote 5): Agenda → Working papers → Projeto → Fase de ação
// → Resolução, com nomes em toda parte. A etapa atual
// sai do que as telas já carregam: a agenda adotada e os documentos do tópico (a RLS decide
// quais a pessoa vê).
export const ETAPAS = ['agenda', 'working_papers', 'projeto', 'acao', 'resolucao'] as const;
export type Etapa = (typeof ETAPAS)[number];
export type Doc = {
	tipo: string;
	status: string;
	topico: number | null;
	id?: string;
	bloco_id?: string | null;
	clausula_em_foco_id?: string | null;
	ponto_pauta?: { ordem: number } | null;
};
export type Resumo = { adotada: boolean; documentos: Doc[] };

/** A etapa em que o tópico está; 'encerrado' depois da resolução aprovada (uma por tópico). */
export function etapaAtual({ adotada, documentos }: Resumo): Etapa | 'encerrado' {
	if (!adotada) return 'agenda';
	// Passo 63: o projeto rejeitado fica no histórico; o tópico volta aos working papers.
	const projetos = documentos.filter((d) => d.tipo === 'projeto' && d.status !== 'rejeitado');
	if (projetos.some((p) => p.status === 'aprovado')) return 'encerrado';
	// Na fase de ação, o projeto vai a consenso ou a voto. A resolução aprovada fecha o tópico.
	if (projetos.some((p) => p.status === 'aprovado_mesa' || p.status === 'em_votacao')) return 'acao';
	if (projetos.length) return 'projeto';
	return 'working_papers';
}

/** feita, atual ou ainda não, para cada etapa. */
export function estadoDaEtapa(etapa: Etapa, atual: Etapa | 'encerrado'): 'feita' | 'atual' | 'depois' {
	if (atual === 'encerrado') return 'feita';
	const i = ETAPAS.indexOf(etapa);
	const j = ETAPAS.indexOf(atual);
	return i < j ? 'feita' : i === j ? 'atual' : 'depois';
}

export const ROTULO_ETAPA = (): Record<Etapa, string> => ({
	agenda: t('Agenda'),
	working_papers: t('Working papers'),
	projeto: t('Projeto'),
	acao: t('Fase de ação'),
	resolucao: t('Resolução')
});

/** O que fazer agora, por papel: uma linha sob a etapa atual. */
export function oQueFazer(atual: Etapa | 'encerrado', mesa: boolean): string {
	if (atual === 'encerrado') return t('Resolução aprovada: o comitê passa ao próximo tópico.');
	if (mesa)
		return {
			agenda: t('Adote uma agenda quando o comitê decidir.'),
			working_papers: t('Ouça a sala e transforme os working papers em projeto.'),
			projeto: t('Reúna as assinaturas e leve o projeto à fase de ação.'),
			acao: t('Pergunte se alguma delegação se opõe; com objeção, abra a votação.'),
			resolucao: t('Resolução aprovada: o comitê passa ao próximo tópico.')
		}[atual];
	return {
		agenda: t('Proponha ou apoie uma agenda.'),
		working_papers: t('Proponha pelo redator do seu bloco e marque a sua posição.'),
		projeto: t('Assine o projeto do tópico, se concordar com ele.'),
		acao: t('Acompanhe o consenso ou a votação do projeto.'),
		resolucao: t('Resolução aprovada: o comitê passa ao próximo tópico.')
	}[atual];
}

/** As agendas (propostas e adotadas) e os documentos do comitê, para a trilha de cada tópico. */
export async function carregarOrdem(comite: string) {
	const [agenda, documentos] = await Promise.all([
		lerAoVivo(`ordem-agenda:${comite}`, ['proposta_agenda', 'ponto_pauta'], () =>
			// Passo 90: de cada agenda, só os itens marcados "Em debate" (uma agenda sem nenhum continua na lista).
			supabase.from('proposta_agenda').select('topico, adotada, pontos:ponto_pauta(ordem)').eq('comite_id', comite).eq('pontos.status', 'em_debate')
		),
		lerAoVivo(`ordem-documentos:${comite}`, ['documento', 'ponto_pauta'], () =>
			supabase
				.from('documento')
				.select('id, tipo, status, topico, bloco_id, ponto_pauta_id, titulo, clausula_em_foco_id, ponto_pauta(ordem)')
				.eq('comite_id', comite)
		)
	]);
	if (agenda.error) throw agenda.error;
	if (documentos.error) throw documentos.error;
	return { agenda: agenda.data, documentos: documentos.data };
}
export type Ordem = Awaited<ReturnType<typeof carregarOrdem>>;

const naAgenda = (d: Doc) => d.ponto_pauta?.ordem ?? Infinity;

/**
 * Passo 90: o working paper em debate, entre os da sala num tópico. A sala diz qual é de dois jeitos:
 * a cláusula em foco e o item (ou subitem) marcado "Em debate" na agenda. Como o debate anda na ordem
 * da agenda, e o foco antigo de um texto não se apaga sozinho, vale o sinal mais adiante; sem nenhum,
 * o primeiro da agenda.
 */
export function workingPaperEmDebate<D extends Doc>(documentos: D[], itensEmDebate: number[] = []): D | undefined {
	const wps = documentos.filter((d) => d.tipo === 'working_paper' && !d.bloco_id).sort((a, b) => naAgenda(a) - naAgenda(b));
	// O subitem vem logo depois do item grande: o working paper dele é o último que começa antes.
	const marcados = new Set(itensEmDebate.map((n) => wps.findLast((d) => naAgenda(d) <= n)));
	return wps.findLast((d) => !!d.clausula_em_foco_id || marcados.has(d)) ?? wps[0];
}

/** O que a TrilhaDoTopico pede de um tópico, mais o projeto e o working paper em debate da sala. */
export function doTopico(ordem: Ordem, topico: number) {
	// Só os do tópico: com os de todos, a resolução aprovada num tópico dava o outro por encerrado.
	const documentos = ordem.documentos.filter((d) => d.topico === topico);
	const agendas = ordem.agenda.filter((a) => a.topico === topico);
	return {
		topico,
		adotada: agendas.some((a) => a.adotada),
		propostas: agendas.length,
		documentos,
		projeto: documentos.find((d) => d.tipo === 'projeto' && !d.bloco_id && d.status !== 'rejeitado'),
		workingPaper: workingPaperEmDebate(
			documentos,
			agendas.filter((a) => a.adotada).flatMap((a) => a.pontos.map((p) => p.ordem))
		)
	};
}

/** O texto em debate no tópico: o projeto ou, antes dele, o working paper em debate. */
export function textoEmDebate(ordem: Ordem, topico: number | null | undefined) {
	if (!topico) return undefined;
	const { projeto, workingPaper } = doTopico(ordem, topico);
	return projeto ?? workingPaper;
}

/**
 * Passo 93: o texto em debate para a Sessão e o painel, com a cláusula em foco. Com `delegacoes` (o painel),
 * também quantas propostas já têm consenso; elas avisam no canal do documento, não no do comitê.
 */
export async function carregarTextoEmDebate(ordem: Ordem, topico: number | null | undefined, delegacoes = 0) {
	const doc = textoEmDebate(ordem, topico);
	if (!doc) return null;
	const [foco, propostas] = await Promise.all([
		doc.clausula_em_foco_id
			? lerAoVivo(`foco:${doc.clausula_em_foco_id}`, ['documento', 'clausula'], () => supabase.from('clausula').select('texto').eq('id', doc.clausula_em_foco_id!).maybeSingle())
			: null,
		delegacoes && doc.status === 'rascunho'
			? lerAoVivo(`propostas-do-texto:${doc.id}`, ['documento', 'proposta_alteracao', 'posicao_proposta'], () =>
					supabase.from('proposta_alteracao').select('posicoes:posicao_proposta(delegacao_id, posicao)').eq('documento_id', doc.id).eq('status', 'aberta')
				)
			: null
	]);
	if (foco?.error) throw foco.error;
	if (propostas?.error) throw propostas.error;
	return {
		id: doc.id,
		tipo: doc.tipo,
		titulo: doc.titulo,
		foco: foco?.data?.texto ?? null,
		comConsenso: (propostas?.data ?? []).filter((p) => temConsenso(p.posicoes, delegacoes)).length
	};
}
export type TextoEmDebate = NonNullable<Awaited<ReturnType<typeof carregarTextoEmDebate>>>;
