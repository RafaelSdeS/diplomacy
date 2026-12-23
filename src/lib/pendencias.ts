import { t } from './i18n.svelte.ts';
import { supabase } from './supabase.ts';

// Passo 90: o que espera cada papel nos documentos, numa conta só. "Para você" (Documentos) e
// "Precisa de você" (Agora) saem daqui; antes, cada tela tinha a sua, e as duas se contradiziam.
export type Pendencia = { chave: string; texto: string; detalhe?: string; /** "3 de 5". */ conta?: string; href: string; dica: string };

type Documento = {
	id: string;
	tipo: string;
	titulo: string;
	status: string;
	topico: number | null;
	bloco_id: string | null;
	incidente: { encerrado_em: string | null } | null;
	assinaturas: { delegacao: { id: string; situacao: string } | null }[];
};
type Proposta = { documento: { id: string }; posicoes: { delegacao_id: string }[] };

/** As propostas em debate nos textos abertos da sala, com a posição de cada delegação. */
export const propostasAbertas = (comite: string) =>
	supabase
		.from('proposta_alteracao')
		.select('id, delegacao_id, documento!inner(id, status, bloco_id), posicoes:posicao_proposta(delegacao_id, posicao)')
		.eq('comite_id', comite)
		.eq('status', 'aberta')
		.is('documento.bloco_id', null)
		.eq('documento.status', 'rascunho');

/** A resposta à crise recebe propostas e assinaturas enquanto a crise dura. */
export const respostaAberta = (d: Pick<Documento, 'tipo' | 'status' | 'incidente'>) =>
	d.tipo === 'resolucao_crise' && d.status === 'rascunho' && !!d.incidente && !d.incidente.encerrado_em;

const sala = (id: string) => `/documento/${id}/sala`;

export function pendenciasDaDelegacao(d: {
	sigla: string;
	delegacao: { id: string; situacao: string };
	/** Quantos tópicos o comitê tem: é um DPO por tópico. */
	topicos: number;
	/** Os DPOs da delegação. */
	dpos: { topico: number; status: string }[];
	documentos: Documento[];
	propostas: Proposta[];
	/** Tecnologia restrita: durante a sessão, a mesa opera o app, e o banco recusa a assinatura. */
	restrita?: boolean;
	/** O texto em debate: entre vários com proposta sem posição, é o primeiro a abrir. */
	emDebate?: string;
}): Pendencia[] {
	const lista: Pendencia[] = [];
	const daSala = d.documentos.filter((x) => !x.bloco_id);

	const abertos = new Set(daSala.filter((x) => x.tipo === 'working_paper' || respostaAberta(x)).map((x) => x.id));
	const semPosicao = d.propostas.filter((p) => abertos.has(p.documento.id) && !p.posicoes.some((x) => x.delegacao_id === d.delegacao.id));
	if (semPosicao.length) {
		const textos = [...new Set(semPosicao.map((p) => p.documento.id))];
		const id = textos.find((x) => x === d.emDebate) ?? textos[0];
		lista.push({
			chave: 'posicoes',
			texto: semPosicao.length === 1 ? t('1 proposta sem a sua posição') : t('{n} propostas sem a sua posição', { n: semPosicao.length }),
			detalhe: textos.map((x) => daSala.find((y) => y.id === x)?.titulo).join(', '),
			href: sala(id),
			dica: t('Abre o texto, para marcar apoio, ressalva ou contra em cada proposta.')
		});
	}

	// A observadora não assina o projeto; a resposta à crise, toda delegação assina.
	const assinavel = (x: Documento) => (x.tipo === 'projeto' ? x.status === 'enviado' && d.delegacao.situacao === 'membro' : respostaAberta(x));
	for (const x of d.restrita ? [] : daSala)
		if (assinavel(x) && !x.assinaturas.some((a) => a.delegacao?.id === d.delegacao.id))
			lista.push({
				chave: x.id,
				texto: x.tipo === 'projeto' ? t('Assinar o projeto de resolução') : t('Assinar a resposta à crise'),
				detalhe: x.topico ? `${t('Tópico {n}', { n: x.topico })}: ${x.titulo}` : x.titulo,
				href: sala(x.id),
				dica: t('Abre o texto: leia e assine, se a sua delegação concordar.')
			});

	const dpoDe = (n: number) => d.dpos.find((x) => x.topico === n)?.status;
	const semDpo = Array.from({ length: d.topicos }, (_, i) => i + 1).filter((n) => !['enviado', 'aprovado'].includes(dpoDe(n) ?? ''));
	if (semDpo.length)
		lista.push({
			chave: 'dpo',
			texto: t('Enviar o seu DPO'),
			detalhe: [`${t('Tópico')} ${semDpo.join(', ')}`, semDpo.some((n) => dpoDe(n) === 'retirado') && t('a mesa retirou o arquivo')].filter(Boolean).join(' · '),
			href: `/comite/${d.sigla}/dpo`,
			dica: t('Enviar ou trocar o PDF do DPO da sua delegação.')
		});
	return lista;
}

/** A mesa leva à fase de ação o projeto com assinaturas bastantes, ou a resposta à crise. */
export function pendenciasDaMesa(documentos: Documento[], minimo: number): Pendencia[] {
	return documentos.flatMap((x) => {
		const contam = x.assinaturas.filter((a) => a.delegacao?.situacao === 'membro').length;
		const pronto = contam >= minimo;
		if (x.bloco_id || !((x.tipo === 'projeto' && x.status === 'enviado') || (respostaAberta(x) && pronto))) return [];
		return [
			{
				chave: x.id,
				texto: x.tipo !== 'projeto' ? t('Resposta à crise') : x.topico ? t('Projeto do tópico {n}', { n: x.topico }) : t('Projeto de resolução'),
				detalhe: pronto ? t('pronto para a fase de ação') : t('recolhendo assinaturas'),
				conta: t('{n} de {total}', { n: contam, total: minimo }),
				href: sala(x.id),
				dica: pronto ? t('Já tem as assinaturas: abra para levar à fase de ação.') : t('Abre o texto e as assinaturas que ele já tem.')
			}
		];
	});
}
