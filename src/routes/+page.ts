import { semRede } from '#lib/cache-dados.ts';
import { noComite, papelPrincipal } from '#lib/papeis.ts';
import { comiteAtual } from '#lib/preferencias.svelte.ts';
import { carregarIncidentes } from '#lib/crise.ts';
import { carregarOrdem } from '#lib/ordem.ts';
import { propostasAbertas } from '#lib/pendencias.ts';
import { carregarSessao } from '#lib/sessao.ts';
import { supabase } from '#lib/supabase.ts';
import { TABELAS_SALA, type SalaDeControle } from '#lib/sala-de-controle.ts';
import { lerAoVivo } from '#lib/tempo-real.ts';
import type { PageLoad } from './$types';

// Contagens são extras: sem rede (o pedido HEAD não fica no cache), o Agora abre sem elas.
const contar = async (consulta: PromiseLike<{ count: number | null; error: unknown }>) => {
	const { count, error } = await consulta;
	return error ? null : (count ?? 0);
};

export const load: PageLoad = async ({ parent, depends }) => {
	depends('app:avisos');
	depends('app:sessao-ao-vivo');
	const { usuario, participacoes, duasEtapas } = await parent();
	// Passo 32: o Agora de cada papel. Delegado e mesa veem a sessão ao vivo do comitê.
	const principal = papelPrincipal(participacoes);
	// Passo 54: o bloco do comitê vem da participação no comitê, qualquer que seja o principal
	// (quem é secretaria e mesa vê a sessão da mesa). Passo 99: o último comitê aberto neste aparelho.
	const minha = noComite(participacoes, comiteAtual.sigla);
	const papel = minha?.papel ?? null;
	const comiteAoVivo = papel === 'delegado' || papel === 'mesa' ? (minha?.comite_id ?? null) : null;
	// Sem a hora na consulta: a mesma URL sempre, para a resposta guardada abrir o Agora sem
	// rede (passo 15). O que já passou sai aqui.
	const agoraIso = new Date().toISOString();
	const comites = [...new Set(participacoes.map((p) => p.comite_id).filter((id) => id !== null))];

	const delegacoes = participacoes.filter((p) => p.papel === 'delegado' && p.delegacao_id).map((p) => p.delegacao_id!);
	// Passo 40: uma mudança ao vivo (sessão ou aviso) só relê as leituras da tabela que mudou.
	const ler = <T>(nome: string, tabelas: string[], consulta: () => PromiseLike<T>) =>
		lerAoVivo(`agora:${usuario!.id}:${minha?.comite_id ?? ''}:${nome}`, tabelas, consulta);

	const [cronograma, avisos, pessoa, comitesAoVivo, respostasCrise, dpos, citacoes] = await Promise.all([
		ler('cronograma', ['cronograma_item'], () => supabase.from('cronograma_item').select('id, titulo, local, inicio, fim, comite_id, tipo').order('inicio')),
		ler('avisos', ['aviso'], () => supabase.from('aviso').select('id, texto, criado_em').order('criado_em', { ascending: false }).limit(20)),
		ler('avisos-vistos', ['aviso'], () => supabase.from('pessoa').select('avisos_vistos_em').eq('id', usuario!.id).single()),
		// O andamento de cada comitê da pessoa: plenária, tópico em debate ou fase de ação.
		ler('comites', ['estado_sessao'], () =>
			supabase.from('estado_sessao').select('comite_id, sessao_id, fase, topico_atual, comite(sigla, topicos)').in('comite_id', comites)
		),
		// As últimas respostas da crise às notas da delegação da pessoa.
		ler('respostas-crise', ['nota_crise'], () =>
			supabase
				.from('nota_crise')
				.select('id, tipo, titulo, texto, status, resposta, criado_em, comite_id')
				.in('delegacao_id', delegacoes)
				.not('resposta', 'is', null)
				.order('respondida_em', { ascending: false })
				.limit(3)
				// Nunca está no cache (passo 44): sem rede, falha na hora em vez de tentar de novo.
				.retry(false)
		),
		// Os DPOs da delegação da pessoa, um por tópico.
		ler('dpos', ['dpo'], () => supabase.from('dpo').select('id, topico, status, comite_id').in('delegacao_id', delegacoes).order('topico')),
		// As últimas matérias publicadas que citam a delegação da pessoa.
		ler('citacoes', ['noticia', 'citacao'], () =>
			supabase
				.from('citacao')
				.select('noticia!inner(id, titulo, publicada_em, status, veiculo(nome, comite(sigla)))')
				.in('delegacao_id', delegacoes)
				.eq('noticia.status', 'publicada')
				.order('noticia(publicada_em)', { ascending: false })
				.limit(3)
		)
	]);
	// Passo 107: a secretaria vê o estado do evento (a mesma consulta da Sala de controle). Sem o
	// código do autenticador, o banco recusa; e quem também é mesa vê o bloco do comitê dela.
	const evento = participacoes.find((p) => p.papel === 'secretaria')?.evento_id ?? null;
	const lerEvento =
		evento && duasEtapas && !papel
			? ler('evento', TABELAS_SALA, () => supabase.rpc('sala_de_controle', { p_evento: evento })).then(
					(r) => (r.error ? null : { id: evento, sala: r.data as unknown as SalaDeControle }),
					() => null
				)
			: null;
	const minhaDelegacao = papel === 'delegado' ? (minha?.delegacao_id ?? null) : null;
	const [aoVivo, bilhetes, crise, entrevistas, pedidosEntrevista, chamadaColetiva, sala, eventoAgora] = await Promise.all([
		comiteAoVivo
			? Promise.all([
					carregarSessao(comiteAoVivo),
					ler('restrita', ['comite'], () => supabase.from('comite').select('tecnologia_restrita, topicos').eq('id', comiteAoVivo).single()),
					carregarIncidentes(comiteAoVivo),
					carregarOrdem(comiteAoVivo)
				]).then(([sessao, comite, incidentes, ordem]) => ({ ...sessao, restrita: !!comite.data?.tecnologia_restrita, topicos: comite.data?.topicos.length ?? 0, incidentes, ordem }))
			: null,
		minhaDelegacao
			? ler('bilhetes', ['mensagem'], () =>
					supabase
						.from('mensagem')
						.select('id, texto, criado_em, de:delegacao!mensagem_de_delegacao_id_comite_id_fkey(nome)')
						.eq('tipo', 'bilhete')
						.eq('para_delegacao_id', minhaDelegacao)
						.order('criado_em', { ascending: false })
						.limit(3)
				)
			: { data: [], error: null },
		// Passo 70: a mesa de um comitê com crise vê as notas esperando resposta.
		papel === 'mesa' && minha?.comite_id && minha.crise_ligada
			? contar(
					ler('notas-pendentes', ['nota_crise'], () =>
						supabase.from('nota_crise').select('id', { count: 'exact', head: true }).eq('comite_id', minha.comite_id!).eq('status', 'pendente')
					)
				)
			: null,
		principal === 'press'
			? ler('entrevistas', ['entrevista'], () =>
					supabase
						.from('entrevista')
						.select('id, tema, horario, delegacao(nome)')
						.eq('status', 'aceita')
						.order('horario', { ascending: false })
						.limit(10)
				)
			: { data: [], error: null },
		// Passo 47: os pedidos de entrevista que esperam a resposta da delegação.
		minhaDelegacao
			? ler('pedidos-entrevista', ['entrevista'], () =>
					supabase.from('entrevista').select('id, tema, veiculo(nome)').eq('delegacao_id', minhaDelegacao).eq('status', 'pedida').order('criada_em')
				)
			: { data: [], error: null },
		// Passo 45, parte B: a delegação chamada na coletiva (sem a pergunta).
		minhaDelegacao
			? ler('coletiva-chamada', ['coletiva_pergunta'], () =>
					supabase.from('coletiva_pergunta').select('id, veiculo(nome)').eq('delegacao_id', minhaDelegacao).eq('status', 'chamando').limit(1)
				)
			: { data: [], error: null },
		// Passo 63: os documentos da sala e as propostas em debate neles (para quem preside, para o
		// redator e para a mesa). Leitura direta: essas tabelas avisam no canal do documento, não no
		// do comitê, e o cache do lerAoVivo ficaria velho.
		comiteAoVivo ? carregarSala(comiteAoVivo).catch(() => null) : null,
		lerEvento
	]);
	for (const r of [bilhetes, entrevistas, pedidosEntrevista, chamadaColetiva]) if (r.error) throw r.error;
	if (dpos.error) throw dpos.error;
	if (citacoes.error) throw citacoes.error;
	if (comitesAoVivo.error) throw comitesAoVivo.error;
	// Passo 44: as notas de crise nunca ficam no cache; sem rede, o cartão só fica vazio.
	if (respostasCrise.error && !semRede(respostasCrise.error)) throw respostasCrise.error;
	if (cronograma.error) throw cronograma.error;
	if (avisos.error) throw avisos.error;
	if (pessoa.error) throw pessoa.error;

	return {
		cronograma: cronograma.data,
		avisos: avisos.data,
		avisosVistosEm: pessoa.data.avisos_vistos_em,
		comitesAoVivo: comitesAoVivo.data,
		respostasCrise: respostasCrise.data ?? [],
		dpos: dpos.data,
		citacoes: citacoes.data.map((c) => c.noticia),
		principal,
		papel,
		secretaria: participacoes.some((p) => p.papel === 'secretaria'),
		minha: minha ?? null,
		aoVivo,
		bilhetes: bilhetes.data ?? [],
		notasPendentes: crise,
		entrevistas: (entrevistas.data ?? []).filter((e) => (e.horario ?? '') >= agoraIso).reverse().slice(0, 3),
		pedidosEntrevista: pedidosEntrevista.data ?? [],
		chamadaColetiva: chamadaColetiva.data?.[0] ?? null,
		sala,
		eventoAgora
	};
};

/** Passo 63: os documentos da sala do comitê e as propostas em debate neles (só leituras GET,
 * que o service worker guarda: sem rede, a Agora abre com a última versão). */
async function carregarSala(comite: string) {
	const [documentos, propostas] = await Promise.all([
		supabase
			.from('documento')
			.select('id, tipo, titulo, status, topico, bloco_id, incidente:incidente_crise(encerrado_em), assinaturas:assinatura(delegacao(id, situacao))')
			.eq('comite_id', comite)
			.is('bloco_id', null)
			.neq('status', 'rejeitado'),
		propostasAbertas(comite)
	]);
	// Extra, como as contagens: sem rede, a Agora abre sem os atalhos dos documentos da sala.
	if (documentos.error || propostas.error) return null;
	return { documentos: documentos.data, propostas: propostas.data };
}
