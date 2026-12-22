import { supabase } from '#lib/supabase.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent, depends }) => {
	depends('app:blocos');
	const { comite } = await parent();
	// Passo 69: os documentos antigos dos blocos, só para leitura; a RLS decide quais a pessoa vê.
	const [blocos, documentos] = await Promise.all([
		supabase
			.from('bloco')
			.select('id, nome, membros:bloco_membro(redator, delegacao(id, nome, bandeira, situacao))')
			.eq('comite_id', comite.id)
			.order('criado_em'),
		supabase
			.from('documento')
			.select('id, tipo, numero, titulo, status, bloco_id, assinaturas:assinatura(count)')
			.eq('comite_id', comite.id)
			.not('bloco_id', 'is', null)
			.order('criado_em', { ascending: false })
	]);
	for (const r of [blocos, documentos]) if (r.error) throw r.error;

	return {
		blocos: blocos.data!,
		documentos: documentos.data!
	};
};
