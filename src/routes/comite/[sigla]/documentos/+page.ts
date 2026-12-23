import { carregarOrdem } from '#lib/ordem.ts';
import { propostasAbertas } from '#lib/pendencias.ts';
import type { Regras } from '#lib/regras.ts';
import { supabase } from '#lib/supabase.ts';
import type { PageLoad } from './$types';

// Passo 43: tudo o que se escreve no comitê, num lugar só (DPO, documentos dos blocos,
// cartas, caderno). A RLS decide o que cada um vê; aqui só se separa "seu" de "do comitê".
export const load: PageLoad = async ({ parent, depends }) => {
	depends('app:documentos');
	const { comite, participacoes } = await parent();
	const minha = participacoes.find((p) => p.comite_id === comite.id && p.papel === 'delegado')?.delegacao_id ?? null;
	const ehMesa = participacoes.some((p) => p.papel === 'secretaria' || (p.papel === 'mesa' && p.comite_id === comite.id));

	const [dpos, documentos, meusBlocos, blocos, cartas, caderno, delegacoes, estado, ordem, daMesa, propostas, regras] = await Promise.all([
		supabase.from('dpo').select('id, topico, status, delegacao(id)').eq('comite_id', comite.id).order('topico'),
		supabase
			.from('documento')
			.select(
				'id, tipo, numero, titulo, status, topico, bloco_id, bloco(nome), ponto_pauta(ordem), incidente:incidente_crise(encerrado_em), assinaturas:assinatura(delegacao(id, nome, bandeira, situacao))'
			)
			.eq('comite_id', comite.id)
			.order('criado_em', { ascending: false }),
		minha ? supabase.from('bloco_membro').select('bloco_id').eq('delegacao_id', minha) : Promise.resolve({ data: [], error: null }),
		// Passo 81: as contas dos atalhos.
		supabase.from('bloco').select('id', { count: 'exact', head: true }).eq('comite_id', comite.id),
		supabase.from('carta').select('id', { count: 'exact', head: true }).eq('comite_id', comite.id),
		minha ? supabase.from('anotacao').select('id', { count: 'exact', head: true }).eq('comite_id', comite.id) : Promise.resolve({ count: 0, error: null }),
		supabase.from('delegacao').select('id, situacao').eq('comite_id', comite.id),
		supabase.from('estado_sessao').select('sessao_id, topico_atual').eq('comite_id', comite.id).maybeSingle(),
		// Passo 56: a ordem de cada tópico (agenda adotada e documentos).
		carregarOrdem(comite.id),
		// Passo 58: os documentos da mesa (a RLS mostra ao comitê só os publicados), fixados primeiro.
		supabase
			.from('documento_mesa')
			.select('id, titulo, versao, fixado, publicado_em')
			.eq('comite_id', comite.id)
			.order('fixado', { ascending: false })
			.order('publicado_em', { ascending: false, nullsFirst: true }),
		// Passo 90: as propostas sem a posição da delegação e, para a mesa, as assinaturas que faltam.
		propostasAbertas(comite.id),
		supabase.rpc('regras', { p_comite: comite.id }, { get: true })
	]);
	for (const r of [dpos, documentos, meusBlocos, blocos, cartas, caderno, delegacoes, estado, daMesa, propostas, regras]) if (r.error) throw r.error;

	return {
		minha,
		ehMesa,
		dpos: dpos.data!,
		documentos: documentos.data!,
		meusBlocos: meusBlocos.data!.map((b) => b.bloco_id),
		contas: { blocos: blocos.count ?? 0, cartas: cartas.count ?? 0, caderno: caderno.count ?? 0 },
		topicoAtual: estado.data?.sessao_id ? estado.data.topico_atual : null,
		// Passo 91: entre as sessões, o tópico em que o comitê parou.
		topicoDoComite: estado.data?.topico_atual ?? null,
		totalDelegacoes: delegacoes.data!.length,
		situacao: delegacoes.data!.find((d) => d.id === minha)?.situacao ?? 'membro',
		sessaoAberta: !!estado.data?.sessao_id,
		propostas: propostas.data!,
		assinaturasMin: (regras.data as Regras).assinaturas_projeto_min,
		ordem,
		daMesa: daMesa.data!
	};
};
