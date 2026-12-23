import { carregarOrdem } from '#lib/ordem.ts';
import { supabase } from '#lib/supabase.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent, depends }) => {
	depends('app:blocos');
	const { comite } = await parent();
	const [delegacoes, mesa, daMesa, ordem, estado, blocos, documentos] = await Promise.all([
		supabase
			.from('delegacao')
			.select('id, nome, nome_oficial, bandeira, situacao')
			.eq('comite_id', comite.id)
			.order('nome'),
		supabase.from('participacao').select('id, pessoa(nome)').eq('comite_id', comite.id).eq('papel', 'mesa'),
		// Passo 58: os documentos publicados pela mesa, fixados primeiro (os rascunhos ficam em Documentos).
		supabase
			.from('documento_mesa')
			.select('id, titulo, versao, fixado, publicado_em')
			.eq('comite_id', comite.id)
			.gt('versao', 0)
			.order('fixado', { ascending: false })
			.order('publicado_em', { ascending: false })
			.limit(4),
		carregarOrdem(comite.id),
		supabase.from('estado_sessao').select('topico_atual').eq('comite_id', comite.id).maybeSingle(),
		supabase
			.from('bloco')
			.select('id, nome, membros:bloco_membro(redator, delegacao(id, nome, bandeira, situacao))')
			.eq('comite_id', comite.id)
			.order('criado_em'),
		// Passo 69: os documentos antigos dos blocos, só para leitura; a RLS decide quais a pessoa vê.
		supabase
			.from('documento')
			.select('id, tipo, numero, titulo, status, bloco_id, assinaturas:assinatura(count)')
			.eq('comite_id', comite.id)
			.not('bloco_id', 'is', null)
			.order('criado_em', { ascending: false })
	]);
	for (const r of [delegacoes, mesa, daMesa, estado, blocos, documentos]) if (r.error) throw r.error;

	return { delegacoes: delegacoes.data!, mesa: mesa.data!, daMesa: daMesa.data!, ordem, topicoAtual: estado.data?.topico_atual ?? null, blocos: blocos.data!, documentos: documentos.data! };
};
