import { semRede } from '#lib/cache-dados.ts';
import { esperando, linhaDoTempo } from '#lib/crise.ts';
import type { Regras } from '#lib/regras.ts';
import { supabase } from '#lib/supabase.ts';
import { lerAoVivo } from '#lib/tempo-real.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent, depends }) => {
	depends('app:crise');
	const { comite } = await parent();
	// A RLS mostra ao delegado só as notas da própria delegação e as diretivas conjuntas em que
	// ela foi convidada (passo 69).
	const [notas, atualizacoes, regras, incidentes, delegacoes] = await Promise.all([
		supabase
			.from('nota_crise')
			.select(
				'id, tipo, titulo, texto, status, resposta, criado_em, respondida_em, delegacao_id, delegacao(nome), coautoras:nota_coautora(delegacao_id, assinou_em, delegacao(nome))'
			)
			.eq('comite_id', comite.id)
			.order('criado_em', { ascending: false })
			// Nunca está no cache (passo 44): sem rede, falha na hora em vez de tentar de novo.
			.retry(false),
		// Passo 40: o que não é nota só se relê quando muda.
		lerAoVivo(`atualizacoes:${comite.id}`, ['atualizacao_comite'], () =>
			supabase.from('atualizacao_comite').select('atualizacao:atualizacao_crise(id, texto, publicada_em)').eq('comite_id', comite.id)
		),
		lerAoVivo(`regras:${comite.id}`, ['comite'], () => supabase.rpc('regras', { p_comite: comite.id }, { get: true })),
		// Passo 69: as crises lançadas entram na linha do tempo, junto com as atualizações.
		lerAoVivo(`linha-crise:${comite.id}`, ['incidente_comite'], () =>
			supabase.from('incidente_comite').select('incidente:incidente_crise(id, titulo, criado_em, prazo)').eq('comite_id', comite.id)
		),
		// Passo 69: as delegações que podem assinar uma diretiva conjunta.
		lerAoVivo(`delegacoes-crise:${comite.id}`, ['delegacao'], () => supabase.from('delegacao').select('id, nome').eq('comite_id', comite.id).order('nome'))
	]);
	// Passo 44: as notas nunca ficam no cache. Sem rede, a tela abre do mesmo jeito para
	// escrever uma nota (vai pela caixa de saída); a lista volta com a internet.
	const notasSemRede = semRede(notas.error);
	if (notas.error && !notasSemRede) throw notas.error;
	const lidas = notas.data ?? [];
	for (const r of [atualizacoes, regras, incidentes, delegacoes]) if (r.error) throw r.error;

	// A posição na fila de cada nota que ainda espera (no máximo o limite de pendentes).
	const posicoes = new Map<string, number | null>();
	await Promise.all(
		lidas
			.filter((n) => esperando(n.status))
			.map(async (n) => posicoes.set(n.id, (await supabase.rpc('posicao_na_fila', { p_id: n.id }, { get: true })).data ?? null))
	);

	return {
		regras: regras.data as Regras,
		notas: lidas.map((n) => ({ ...n, posicao: posicoes.get(n.id) ?? null })),
		notasSemRede,
		linha: linhaDoTempo(
			atualizacoes.data!.map((a) => a.atualizacao).filter((a) => a !== null),
			incidentes.data!.map((c) => c.incidente).filter((i) => i !== null)
		),
		delegacoes: delegacoes.data!
	};
};
