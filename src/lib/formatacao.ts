// Formatação de working papers, projetos e resoluções no formato dos documentos do
// UNOCT (funções puras, testadas em formatacao.test.ts).
import { bilingue, t } from './i18n.svelte.ts';
import { EN } from './i18n-en.ts';

export type ClausulaParaFormatar = { id: string; tipo: string; pai_id: string | null; ordem: number; texto: string };
export type Idioma = 'pt' | 'en';

export type DocumentoFormatado = {
	textos: { id: string; texto: string }[]; // blocos livres do working paper
	preambulares: { id: string; texto: string }[];
	linhaDoComite: string;
	operativas: { id: string; numero: number; texto: string; subitens: { id: string; letra: string; texto: string }[] }[];
	signatarios: string;
};

/** Troca a pontuação final do texto pela pedida. */
export const pontuar = (texto: string, final: string) => texto.trim().replace(/[\s.,;:]+$/, '') + final;

/**
 * Preambulares terminam com ponto e vírgula; operativas também, e a última com ponto.
 * Uma operativa com subitens termina com dois-pontos, e os subitens seguem a regra
 * (o último subitem da última operativa termina com ponto). Operativas numeradas
 * (1, 2...), subitens com letras (a, b...).
 */
export function formatarDocumento(
	clausulas: ClausulaParaFormatar[],
	comite: { nome_oficial: string; idioma: string },
	signatarios: string[]
): DocumentoFormatado {
	const ordenadas = [...clausulas].sort((a, b) => a.ordem - b.ordem);
	const de = (tipo: string) => ordenadas.filter((c) => c.tipo === tipo);
	const operativas = de('operativa');

	return {
		textos: de('texto').map((c) => ({ id: c.id, texto: c.texto.trim() })),
		preambulares: de('preambular').map((c) => ({ id: c.id, texto: pontuar(c.texto, ';') })),
		linhaDoComite: pontuar(comite.nome_oficial, ':'),
		operativas: operativas.map((c, i) => {
			const ultima = i === operativas.length - 1;
			const subitens = ordenadas.filter((s) => s.tipo === 'subitem' && s.pai_id === c.id);
			return {
				id: c.id,
				numero: i + 1,
				texto: pontuar(c.texto, subitens.length ? ':' : ultima ? '.' : ';'),
				subitens: subitens.map((s, j) => ({
					id: s.id,
					letra: String.fromCharCode(97 + j),
					texto: pontuar(s.texto, ultima && j === subitens.length - 1 ? '.' : ';')
				}))
			};
		}),
		signatarios: linhaDeSignatarios(signatarios, comite.idioma === 'en' ? 'en' : 'pt')
	};
}

/** "Signatários: A, B e C." ou "Signatories: A, B and C.", com os nomes oficiais. */
export function linhaDeSignatarios(nomes: string[], idioma: Idioma) {
	if (!nomes.length) return '';
	const lista = new Intl.ListFormat(idioma === 'en' ? 'en' : 'pt-BR', { type: 'conjunction' }).format(
		[...nomes].sort((a, b) => a.localeCompare(b, idioma === 'en' ? 'en' : 'pt-BR'))
	);
	return `${idioma === 'en' ? 'Signatories' : 'Signatários'}: ${lista}.`;
}

const TIPOS: Record<string, string> = {
	working_paper: 'Working paper',
	projeto: 'Projeto de resolução',
	resolucao_crise: 'Resolução de crise'
};
export const TIPOS_DOCUMENTO = bilingue(TIPOS);

const situacao = (rotulo: string, selo: string) => ({
	get rotulo() {
		return t(rotulo);
	},
	selo
});
/** Os documentos antigos dos blocos, que iam à mesa. Os da sala usam `situacaoDoDocumento`. */
export const STATUS_DOCUMENTO: Record<string, { rotulo: string; selo: string }> = {
	rascunho: situacao('Rascunho', ''),
	enviado: situacao('Enviado à mesa', 'selo--info'),
	aprovado_mesa: situacao('Aprovado pela mesa', 'selo--ok'),
	em_votacao: situacao('Em votação', 'selo--alerta'),
	aprovado: situacao('Aprovado', 'selo--ok'),
	rejeitado: situacao('Rejeitado', 'selo--erro')
};

/**
 * Passo 90: a situação de um documento da sala, no nome do que acontece com ele. O banco usa as
 * mesmas palavras para todos ("aprovado" é o working paper que virou projeto e também a resolução).
 */
export function situacaoDoDocumento(d: {
	tipo: string;
	status: string;
	bloco_id?: string | null;
	incidente?: { encerrado_em: string | null } | null;
}): { rotulo: string; selo: string } {
	if (d.bloco_id) return STATUS_DOCUMENTO[d.status];
	if (d.status === 'rascunho')
		return d.incidente?.encerrado_em ? { rotulo: t('Só para leitura'), selo: '' } : { rotulo: t('Aberto a propostas'), selo: 'selo--info' };
	if (d.tipo === 'working_paper') return { rotulo: t('Virou projeto'), selo: '' };
	if (d.status === 'enviado') return { rotulo: t('Recolhendo assinaturas'), selo: 'selo--info' };
	if (d.status === 'aprovado_mesa') return { rotulo: t('Na fase de ação'), selo: 'selo--alerta' };
	if (d.status === 'aprovado') return { rotulo: t('Resolução aprovada'), selo: 'selo--ok' };
	if (d.status === 'rejeitado') return { rotulo: t('Rejeitado na votação'), selo: 'selo--erro' };
	return STATUS_DOCUMENTO[d.status];
}

/** "Projeto de resolução 2: Financiamento" (o número vem no envio à mesa). */
/** No idioma da tela; com `idioma`, no do comitê (os documentos impressos). */
export function nomeDoDocumento(d: { tipo: string; numero: number | null; titulo: string }, idioma?: Idioma) {
	const tipo = idioma ? (idioma === 'en' ? EN[TIPOS[d.tipo]] : TIPOS[d.tipo]) : TIPOS_DOCUMENTO[d.tipo];
	return `${tipo ?? d.tipo}${d.numero ? ` ${d.numero}` : ''}: ${d.titulo}`;
}
