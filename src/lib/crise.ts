// Funções da crise (as puras, testadas em crise.test.ts).
import { bilingue, idioma, t } from './i18n.svelte.ts';
import { supabase } from './supabase.ts';
import { lerAoVivo } from './tempo-real.ts';

export type StatusNota = 'pendente' | 'em_analise' | 'aprovada' | 'rejeitada' | 'pede_ajuste';

export const STATUS_NOTA: Record<StatusNota, string> = bilingue({
	pendente: 'Na fila',
	em_analise: 'Em análise',
	aprovada: 'Aprovada',
	rejeitada: 'Rejeitada',
	pede_ajuste: 'Pede ajuste'
});

export const SELO_NOTA: Record<StatusNota, string> = {
	pendente: 'selo--info',
	em_analise: 'selo--alerta',
	aprovada: 'selo--ok',
	rejeitada: 'selo--erro',
	pede_ajuste: 'selo--alerta'
};

/** Notas esperando há mais que isto aparecem em alerta para a mesa (passo 70). */
// ponytail: um limite fixo; vira regra do comitê se a organização quiser ajustar.
export const ESPERA_MAXIMA_MIN = 10;

export const esperando = (status: string) => status === 'pendente' || status === 'em_analise';

/** Minutos desde `desde` (arredondados para baixo, nunca negativos). */
export const minutosDesde = (desde: string, agoraMs: number) =>
	Math.max(0, Math.floor((agoraMs - Date.parse(desde)) / 60_000));

/** Respostas prontas da mesa às notas de crise, no idioma da interface. */
export const respostasProntas = () => [
	t('Recebido. A mesa está analisando a sua ação.'),
	t('Aprovada. Os efeitos aparecem na próxima atualização de crise.'),
	t('Rejeitada: a ação não é plausível para a sua delegação neste momento.'),
	t('Precisamos de mais detalhes: quem executa, onde, quando e com quais recursos?')
];

export const formatarEspera = (min: number) =>
	idioma.atual === 'en'
		? min < 1
			? 'now'
			: min < 60
				? `${min} min ago`
				: `${Math.floor(min / 60)} h ${min % 60} min ago`
		: min < 1
			? 'agora'
			: min < 60
				? `há ${min} min`
				: `há ${Math.floor(min / 60)} h ${min % 60} min`;

type NotaNaFila = { status: string; criado_em: string };

/** A fila da equipe: as que esperam primeiro (da mais antiga), depois as respondidas (da mais nova). */
export function ordenarFila<T extends NotaNaFila>(notas: T[]): T[] {
	const espera = notas.filter((n) => esperando(n.status)).sort((a, b) => a.criado_em.localeCompare(b.criado_em));
	const feitas = notas.filter((n) => !esperando(n.status)).sort((a, b) => b.criado_em.localeCompare(a.criado_em));
	return [...espera, ...feitas];
}

/** Passo 103: a nota que a mesa responde agora, a que espera há mais tempo; com o filtro, a daquela delegação. */
export const proximaQueEspera = <T extends NotaNaFila & { delegacao: { id: string } | null }>(notas: T[], filtro = ''): T | undefined =>
	ordenarFila(notas).find((n) => esperando(n.status) && (!filtro || n.delegacao?.id === filtro));

/** Contador do topo: quantas esperam e há quanto tempo espera a mais antiga. */
export function resumoDaFila(notas: NotaNaFila[], agoraMs: number) {
	const espera = notas.filter((n) => n.status === 'pendente');
	const maisAntiga = espera.reduce<string | null>((m, n) => (!m || n.criado_em < m ? n.criado_em : m), null);
	const min = maisAntiga ? minutosDesde(maisAntiga, agoraMs) : 0;
	return { pendentes: espera.length, esperaMin: min, alerta: min >= ESPERA_MAXIMA_MIN };
}

// Passo 35: crise com prazo.

export type Efeito = { delegacao_id: string; texto: string; ate: string | null; delegacao: { nome: string } | null };
export type Incidente = {
	id: string;
	titulo: string;
	texto: string;
	prazo: string;
	desfecho: string | null;
	desfecho_texto: string | null;
	encerrado_em: string | null;
	efeitos: Efeito[];
	/** Passo 69: a resposta à crise deste comitê (o documento da sala). */
	resposta: string | null;
};

/** O desfecho fica na tela por este tempo depois do fim. */
export const DESFECHO_MS = 60_000;

/** As crises do comitê em andamento, e as que acabaram há menos de um minuto (o desfecho). */
export async function carregarIncidentes(comiteId: string, agoraMs = Date.now()): Promise<Incidente[]> {
	const { data, error } = await lerAoVivo(`incidentes:${comiteId}`, ['incidente_comite', 'incidente_efeito'], () =>
		supabase
			.from('incidente_comite')
			.select(
				'incidente:incidente_crise(id, titulo, texto, prazo, desfecho, desfecho_texto, encerrado_em, efeitos:incidente_efeito(delegacao_id, texto, ate, delegacao(nome)), respostas:documento(id, comite_id))'
			)
			.eq('comite_id', comiteId)
	);
	if (error) throw error;
	return (data ?? [])
		.flatMap((c) => (c.incidente ? [c.incidente] : []))
		.filter((i) => !i.encerrado_em || agoraMs - Date.parse(i.encerrado_em) < DESFECHO_MS)
		.map(({ respostas, ...i }) => ({ ...i, resposta: respostas.find((r) => r.comite_id === comiteId)?.id ?? null }) as Incidente)
		.sort((a, b) => Date.parse(a.prazo) - Date.parse(b.prazo));
}

/** Passo 70: as crises que a mesa deixou prontas para lançar com um toque. */
export async function carregarPreparadas(comiteId: string) {
	const { data, error } = await lerAoVivo(`preparadas:${comiteId}`, ['crise_preparada'], () =>
		supabase.from('crise_preparada').select('id, titulo, texto, minutos, efeitos').eq('comite_id', comiteId).order('criado_em')
	);
	if (error) throw error;
	return data;
}

/** Segundos até o prazo (0 quando passou). */
export const segundosAtePrazo = (prazo: string, agoraMs: number) => Math.max(0, Math.ceil((Date.parse(prazo) - agoraMs) / 1000));

/** Passo 69: o prazo acabou e a equipe ainda não registrou o desfecho (nada acontece sozinho). */
export const prazoEsgotado = (i: { prazo: string; encerrado_em: string | null }, agoraMs: number) =>
	!i.encerrado_em && Date.parse(i.prazo) <= agoraMs;

export type ItemDaLinha =
	| { tipo: 'atualizacao'; id: string; texto: string; quando: string }
	| { tipo: 'crise'; id: string; titulo: string; quando: string; prazo: string };

/** Passo 69: a linha do tempo da crise, da mais nova para a mais antiga. Os desfechos já chegam como atualização. */
export function linhaDoTempo(
	atualizacoes: { id: string; texto: string; publicada_em: string }[],
	incidentes: { id: string; titulo: string; criado_em: string; prazo: string }[]
): ItemDaLinha[] {
	return [
		...atualizacoes.map((a): ItemDaLinha => ({ tipo: 'atualizacao', id: a.id, texto: a.texto, quando: a.publicada_em })),
		...incidentes.map((i): ItemDaLinha => ({ tipo: 'crise', id: i.id, titulo: i.titulo, quando: i.criado_em, prazo: i.prazo }))
	].sort((a, b) => b.quando.localeCompare(a.quando));
}

/** O motivo de a delegação estar sem voz agora, ou null. */
export function semVoz(incidentes: Incidente[], delegacao: string | null | undefined, agoraMs: number) {
	if (!delegacao) return null;
	for (const i of incidentes) {
		if (i.encerrado_em) continue;
		const e = i.efeitos.find((x) => x.delegacao_id === delegacao && (!x.ate || Date.parse(x.ate) > agoraMs));
		if (e) return e.texto;
	}
	return null;
}
