import { carregarIncidentes } from '#lib/crise.ts';
import { carregarSessao, comitePorSigla } from '#lib/sessao.ts';
import { supabase } from '#lib/supabase.ts';
import { lerAoVivo } from '#lib/tempo-real.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, depends }) => {
	depends('app:sessao-ao-vivo');
	const comite = await lerAoVivo(`comite:${params.sigla}`, ['comite'], () => comitePorSigla(params.sigla));
	const [sessao, plantoes, urgentes, incidentes, documento, focos] = await Promise.all([
		carregarSessao(comite.id),
		lerAoVivo(`atualizacoes:${comite.id}`, ['atualizacao_comite'], () =>
			supabase.from('atualizacao_comite').select('atualizacao:atualizacao_crise(id, texto, publicada_em)').eq('comite_id', comite.id)
		),
		lerAoVivo(`nota-urgente:${comite.id}`, ['noticia'], () =>
			supabase
				.from('noticia')
				.select('id, titulo, publicada_em, veiculo(nome)')
				.eq('comite_id', comite.id)
				.eq('tipo', 'nota_urgente')
				.eq('status', 'publicada')
				.order('publicada_em', { ascending: false })
				.limit(1)
		),
		carregarIncidentes(comite.id),
		// Passo 58: o documento da mesa que ela pôs no telão, no lugar do painel da sessão.
		lerAoVivo(`documento-no-telao:${comite.id}`, ['documento_mesa'], () =>
			supabase.from('documento_mesa').select('id, titulo, corpo').eq('comite_id', comite.id).eq('no_telao', true).maybeSingle()
		),
		// Passo 69: a cláusula em foco da resposta à crise fica ao lado da contagem.
		lerAoVivo(`foco-da-crise:${comite.id}`, ['documento'], () =>
			supabase
				.from('documento')
				.select('incidente_id, clausula:clausula!clausula_em_foco_id(texto)')
				.eq('comite_id', comite.id)
				.eq('tipo', 'resolucao_crise')
				.is('bloco_id', null)
				.not('clausula_em_foco_id', 'is', null)
		)
	]);
	if (documento.error) throw documento.error;
	if (focos.error) throw focos.error;
	if (plantoes.error) throw plantoes.error;
	if (urgentes.error) throw urgentes.error;
	// A atualização de crise ou a nota urgente da press mais recente vira plantão no telão.
	const plantao =
		[
			...plantoes.data
				.map((p) => p.atualizacao)
				.filter((a) => a !== null)
				.map((a) => ({ id: a.id, rotulo: 'Plantão de crise', texto: a.texto, publicada_em: a.publicada_em })),
			...urgentes.data.map((n) => ({
				id: n.id,
				rotulo: `Plantão da press · ${n.veiculo?.nome ?? ''}`,
				texto: n.titulo,
				publicada_em: n.publicada_em
			}))
		].sort((a, b) => b.publicada_em.localeCompare(a.publicada_em))[0] ?? null;
	return {
		comite,
		...sessao,
		plantao,
		incidentes,
		documento: documento.data,
		focos: new Map(focos.data.map((f) => [f.incidente_id, f.clausula?.texto ?? null] as const))
	};
};
